import json
import os
from queue import Empty
from typing import Callable, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.agent.llm import GeminiLLM
from app.agent.runner import Run, claim_run, release_run, start_run, stop_run
from app.agent.sandbox import E2BSandbox
from app.auth.models import User
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.datasets.models import AnalysisSession, ConversationMessage, Dataset, MessageRole
from app.services.quota import use_one_question
from app.services.uploads import save_dataset

router = APIRouter(prefix="/agent", tags=["AI Code Agent"])

HISTORY_MESSAGES = 6


# Tests replace these two dependencies with fakes
def get_llm():
    if not settings.GEMINI_API_KEY:
        raise HTTPException(status_code=503, detail="The AI service is not configured on the server.")
    return GeminiLLM(settings.GEMINI_API_KEY, settings.GEMINI_MODEL)


def get_sandbox_factory() -> Callable:
    if not settings.E2B_API_KEY:
        raise HTTPException(status_code=503, detail="The code sandbox is not configured on the server.")
    return lambda local_file, remote_file, sandbox_id: E2BSandbox(
        settings.E2B_API_KEY, local_file, remote_file, sandbox_id
    )


@router.post("/analyze")
def analyze_with_agent(
    prompt: str = Form(..., min_length=1, max_length=2000),
    session_id: int = Form(...),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    llm=Depends(get_llm),
    sandbox_factory: Callable = Depends(get_sandbox_factory),
):
    """Start an agent run and stream its steps as server-sent events."""
    session = _own_session(db, session_id, current_user)

    run = claim_run(session_id)
    if run is None:
        raise HTTPException(status_code=409, detail="This chat is still working on a question.")
    try:
        if file:
            session.dataset_id = save_dataset(db, current_user.id, file).id
            db.commit()
        dataset = session.dataset
        if dataset is None:
            raise HTTPException(status_code=400, detail="No dataset uploaded to this session yet.")
        if not os.path.exists(dataset.file_path):
            raise HTTPException(status_code=410, detail="The dataset file is no longer on the server. Please upload it again.")
        if not use_one_question(db, current_user.id):
            raise HTTPException(
                status_code=429,
                detail=f"You reached the limit of {settings.DAILY_QUESTION_LIMIT} questions for today.",
            )

        history = _history(session)
        db.add(ConversationMessage(role=MessageRole.USER, content=prompt, session_id=session_id))
        db.commit()

        # The user's file name is not used, so it cannot inject anything into the code
        remote_file = f"/home/user/dataset.{dataset.file_format}"
        sandbox = sandbox_factory(dataset.file_path, remote_file, session.sandbox_id)
        start_run(run, session_id, dataset.id, prompt, dataset.profiling_summary, remote_file, history, llm, sandbox)
        db.close()  # do not hold a database connection while streaming
    except BaseException:
        release_run(session_id)
        raise

    return StreamingResponse(
        _event_stream(run),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},  # no proxy buffering
    )


@router.post("/sessions/{session_id}/stop")
def stop_agent(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stop the active run of a session."""
    _own_session(db, session_id, current_user)
    return {"stopped": stop_run(session_id)}


def _own_session(db: Session, session_id: int, user: User) -> AnalysisSession:
    session = (
        db.query(AnalysisSession)
        .filter(AnalysisSession.id == session_id, AnalysisSession.user_id == user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    return session


def _history(session: AnalysisSession) -> list[dict]:
    """The last messages, with the code of the newest answer for follow-up questions."""
    messages = [m for m in session.messages if m.role in (MessageRole.USER, MessageRole.AI)][-HISTORY_MESSAGES:]
    history = [{"role": m.role.value, "text": (m.content or "")[:1500]} for m in messages]
    for message, entry in zip(reversed(messages), reversed(history)):
        if message.generated_code and message.execution_status == "success":
            entry["code"] = message.generated_code[:5000]
            break
    return history


def _event_stream(run: Run):
    while True:
        try:
            event = run.events.get(timeout=15)
        except Empty:
            yield ": still working\n\n"  # a comment line keeps the connection open
            continue
        if event is None:
            return
        name, data = event
        yield f"event: {name}\ndata: {json.dumps(data)}\n\n"
