from pathlib import Path
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


DEFAULT_SECRET_KEY = "CHANGE-THIS-IN-PRODUCTION"

# `neon env pull` and `neon deploy` write DATABASE_URL to this file in the project root
NEON_ENV_FILE = Path(__file__).resolve().parents[3] / ".env.local"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    PROJECT_NAME: str = "DataPilot AI"

    # Database - PostgreSQL (production) or SQLite (dev fallback)
    POSTGRES_USER: str = ""
    POSTGRES_PASSWORD: str = ""
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: str = "5432"
    POSTGRES_DB: str = "ai_data_analyst"
    DATABASE_URL: Optional[str] = None  # Override full URL if provided

    # Auth / JWT
    SECRET_KEY: str = DEFAULT_SECRET_KEY
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # AI Services
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-3.8-flash"
    E2B_API_KEY: Optional[str] = None
    DAILY_QUESTION_LIMIT: int = 20  # questions per user per day (UTC)

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # File Storage
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 50

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        """Return DB URL: explicit override > PostgreSQL > SQLite fallback."""
        if self.DATABASE_URL:
            return self.DATABASE_URL
        if self.POSTGRES_USER and self.POSTGRES_PASSWORD:
            return (
                f"postgresql://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
                f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
            )
        # SQLite fallback for local development
        return "sqlite:///./datapilot.db"

    @property
    def MIGRATION_DATABASE_URI(self) -> str:
        """Direct Neon URL: migrations need session state, which Neon's connection pooler does not keep.

        It is derived from the app's own URL, so migrations can never run on a different database.
        """
        url = make_url(self.SQLALCHEMY_DATABASE_URI)
        endpoint, _, domain = (url.host or "").partition(".")
        if domain.endswith("neon.tech"):
            url = url.set(host=f"{endpoint.removesuffix('-pooler')}.{domain}")
        return url.render_as_string(hide_password=False)

    @property
    def is_sqlite(self) -> bool:
        return self.SQLALCHEMY_DATABASE_URI.startswith("sqlite")

    def check_secret_key(self) -> None:
        """PostgreSQL means a real deployment: a public default key would let anyone forge logins."""
        if not self.is_sqlite and self.SECRET_KEY in ("", DEFAULT_SECRET_KEY):
            raise RuntimeError("Set SECRET_KEY in .env before running with PostgreSQL.")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=(NEON_ENV_FILE, ".env"),  # the last file wins, so backend/.env can override Neon
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
settings.check_secret_key()