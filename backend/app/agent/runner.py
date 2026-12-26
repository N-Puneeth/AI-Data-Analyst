"""Runs the agent in a background thread and hands its steps to the web request.

The run does not depend on the browser connection: if the user reloads the page,
the run finishes and its answer is in the chat. Only the Stop button ends it.
Active runs are kept in memory, so the API must run as one process.
"""
import logging
import threading
from queue import Queue
from typing import Optional

from app.agent.graph import DataAgent
from app.core.database import SessionLocal
from app.datasets.models import AnalysisResult, AnalysisSession, ConversationMessage, MessageRole
from app.datasets.schemas import ConversationMessageResponse
from app.services.charts import save_charts

logger = logging.getLogger(__name__)


class Run:
    def __init__(self):
        self.events: Queue = Queue()  # (event name, data) pairs; None means finished
        self.stop = threading.Event()
        self.sandbox = None


_active_runs: dict[int, Run] = {}
_lock = threading.Lock()


def claim_run(session_id: int) -> Optional[Run]:
    """Reserve the session for one run. Returns None if a run is already active."""
    with _lock:
        if session_id in _active_runs:
            return None
        _active_runs[session_id] = Run()
        return _active_runs[session_id]


def release_run(session_id: int) -> None:
    with _lock:
        _active_runs.pop(session_id, None)


def stop_run(session_id: int) -> bool:
    with _lock:
        run = _active_runs.get(session_id)
    if run is None:
        return False
    run.stop.set()
    if run.sandbox:
        run.sandbox.kill()  # interrupts a script that is running right now
    return True


def start_run(run: Run, session_id: int, dataset_id: int, question: str,
              profile: dict, file_path: str, history: list[dict], llm, sandbox) -> None:
    run.sandbox = sandbox

    def work():
        try:
            agent = DataAgent(
                llm, sandbox,
                on_step=lambda step: run.events.put(("step", step)),
                should_stop=run.stop.is_set,
            )
            result = agent.run(question, profile, file_path, history)
            message = _save_result(session_id, dataset_id, result, sandbox.sandbox_id)
            if message:
                run.events.put(("done", message))
        except Exception:
            logger.exception("Agent run crashed")
            run.events.put(("failed", {"detail": "Something went wrong. Please try again."}))
        finally:
            release_run(session_id)
            run.events.put(None)

    threading.Thread(target=work, daemon=True).start()


def _save_result(session_id: int, dataset_id: int, result: dict, sandbox_id: Optional[str]) -> Optional[dict]:
    """Save the answer, its charts and how the agent got there."""
    with SessionLocal() as db:  # a thread needs its own database session
        session = db.get(AnalysisSession, session_id)
        if session is None:
            return None  # the chat was deleted during the run
        session.sandbox_id = sandbox_id
        message = ConversationMessage(
            role=MessageRole.ERROR if result["status"] == "error" else MessageRole.AI,
            content=result["reply"],
            generated_code=result["code"],
            execution_status=result["status"],
            session_id=session_id,
        )
        keep = ("status", "output", "answer", "attempts", "steps", "input_tokens", "output_tokens", "seconds")
        message.results.append(AnalysisResult(
            summary=result["reply"],
            result_metadata={key: result[key] for key in keep},
            chart_paths=save_charts(result["images"]),
            session_id=session_id,
            dataset_id=dataset_id,
        ))
        db.add(message)
        db.commit()
        db.refresh(message)
        return ConversationMessageResponse.model_validate(message).model_dump(mode="json")
