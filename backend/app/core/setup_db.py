"""Creates or upgrades the database tables when the API starts."""
import logging
import os

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from app.core.base import Base  # importing it registers every model
from app.core.config import settings
from app.core.database import engine

logger = logging.getLogger(__name__)
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def prepare_database() -> None:
    # The migrations use PostgreSQL-only features, so SQLite (local dev) skips them
    if settings.is_sqlite:
        _reject_outdated_sqlite_file()
    else:
        _run_migrations()
    Base.metadata.create_all(bind=engine)


def _reject_outdated_sqlite_file() -> None:
    """create_all never adds columns to an existing table, so an old file would break signup."""
    inspector = inspect(engine)
    if inspector.has_table("users"):
        columns = {column["name"] for column in inspector.get_columns("users")}
        if "is_active" not in columns:
            raise RuntimeError(
                "Your local SQLite file was made by an old version of this app. "
                "Rename or delete backend/datapilot.db and start again."
            )


def _run_migrations() -> None:
    config = Config(os.path.join(BACKEND_DIR, "alembic.ini"))
    config.set_main_option("script_location", os.path.join(BACKEND_DIR, "alembic"))
    try:
        command.upgrade(config, "head")
    except Exception:
        logger.exception("Alembic upgrade failed, adding missing columns instead")
        _add_missing_columns()


def _add_missing_columns() -> None:
    """Fallback for databases that were first created without Alembic."""
    queries = [
        "ALTER TABLE users ADD COLUMN hashed_password VARCHAR(255) DEFAULT ''",
        "ALTER TABLE users ADD COLUMN name VARCHAR(100)",
        "ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE",
        "ALTER TABLE users ADD COLUMN updated_at TIMESTAMP",
        "ALTER TABLE analysis_sessions ADD COLUMN sandbox_id VARCHAR(255)",
        "ALTER TABLE analysis_sessions ADD COLUMN sandbox_expires_at TIMESTAMP",
        "ALTER TABLE datasets ADD COLUMN original_filename VARCHAR(255) DEFAULT 'dataset'",
        "ALTER TABLE datasets ADD COLUMN file_format VARCHAR(20) DEFAULT 'csv'",
        "ALTER TABLE datasets ADD COLUMN file_size INTEGER",
        "ALTER TABLE datasets ADD COLUMN row_count INTEGER",
        "ALTER TABLE datasets ADD COLUMN col_count INTEGER",
    ]
    for query in queries:
        try:
            with engine.begin() as conn:
                conn.execute(text(query))
        except Exception:
            pass  # the column already exists
