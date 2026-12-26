from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload
from typing import List

from app.core.database import get_db
from app.core.security import get_current_user
from app.auth.models import User
from app.agent.runner import stop_run
from app.datasets.models import AnalysisSession, ConversationMessage, Dataset
from app.datasets.schemas import SessionCreate, SessionUpdate, SessionResponse
from app.services.charts import delete_charts, load_charts

router = APIRouter()

@router.get("", response_model=List[SessionResponse])
def get_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all analysis sessions for the current user."""
    sessions = (
        db.query(AnalysisSession)
        .filter(AnalysisSession.user_id == current_user.id)
        .options(selectinload(AnalysisSession.messages).selectinload(ConversationMessage.results))
        .order_by(AnalysisSession.created_at.desc())
        .all()
    )
    return sessions

@router.post("", response_model=SessionResponse)
def create_session(
    session_in: SessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new analysis session, optionally for a dataset the user already uploaded."""
    if session_in.dataset_id is not None:
        dataset = db.query(Dataset).filter(
            Dataset.id == session_in.dataset_id, Dataset.owner_id == current_user.id
        ).first()
        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")
    session = AnalysisSession(
        title=session_in.title or "New Analysis",
        user_id=current_user.id,
        dataset_id=session_in.dataset_id
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session

@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete an analysis session."""
    session = (
        db.query(AnalysisSession)
        .filter(AnalysisSession.id == session_id, AnalysisSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    stop_run(session_id)
    chart_names = [name for result in session.results for name in (result.chart_paths or [])]
    db.delete(session)
    db.commit()
    delete_charts(chart_names)
    return None

@router.get("/{session_id}/messages/{message_id}/charts")
def get_message_charts(
    session_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Return the saved charts of one message as base64 PNG images."""
    message = (
        db.query(ConversationMessage)
        .join(AnalysisSession)
        .filter(
            ConversationMessage.id == message_id,
            AnalysisSession.id == session_id,
            AnalysisSession.user_id == current_user.id,
        )
        .first()
    )
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")
    names = message.results[0].chart_paths if message.results else None
    return {"images": load_charts(names or [])}

@router.put("/{session_id}", response_model=SessionResponse)
def update_session(
    session_id: int,
    session_in: SessionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update an analysis session's title."""
    session = (
        db.query(AnalysisSession)
        .filter(AnalysisSession.id == session_id, AnalysisSession.user_id == current_user.id)
        .options(selectinload(AnalysisSession.messages).selectinload(ConversationMessage.results))
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    session.title = session_in.title
    db.commit()
    db.refresh(session)
    return session

