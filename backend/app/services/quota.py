"""Daily question limit per user."""
from datetime import datetime, timezone

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.datasets.models import DailyUsage


def use_one_question(db: Session, user_id: int) -> bool:
    """Count one question for today. Returns False when the limit is already reached."""
    today = datetime.now(timezone.utc).date()

    if db.get(DailyUsage, (user_id, today)) is None:
        try:
            db.add(DailyUsage(user_id=user_id, day=today, question_count=0))
            db.commit()
        except IntegrityError:
            db.rollback()  # a parallel request created the row first

    # The check and the increment are one SQL statement, so two parallel
    # requests can never both take the last question.
    result = db.execute(
        update(DailyUsage)
        .where(
            DailyUsage.user_id == user_id,
            DailyUsage.day == today,
            DailyUsage.question_count < settings.DAILY_QUESTION_LIMIT,
        )
        .values(question_count=DailyUsage.question_count + 1)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    return result.rowcount == 1
