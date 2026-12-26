import os
import tempfile

# Set before the app is imported: a temporary database and no real API keys,
# so the tests can never touch your data or cost money.
_folder = tempfile.mkdtemp(prefix="datapilot-tests-")
os.environ.update(
    DATABASE_URL="sqlite:///" + os.path.join(_folder, "test.db").replace("\\", "/"),
    UPLOAD_DIR=os.path.join(_folder, "uploads"),
    SECRET_KEY="test-secret",
    GEMINI_API_KEY="",
    E2B_API_KEY="",
    MAX_UPLOAD_SIZE_MB="1",
    DAILY_QUESTION_LIMIT="20",
)

import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import pwd_context
from app.main import app
from app.routers.agent import get_llm, get_sandbox_factory
from tests.fakes import FakeLLM, FakeSandbox

pwd_context.update(bcrypt__rounds=4)  # fast hashing is fine for fake users


class User:
    """A signed-in user with helpers for the API."""

    def __init__(self, client):
        self.client = client
        self.email = f"{uuid.uuid4().hex}@example.com"
        password = "Password1"
        response = client.post("/auth/register", json={
            "email": self.email, "password": password, "password_confirm": password,
        })
        assert response.status_code == 201, response.text
        login = client.post("/auth/login", data={"username": self.email, "password": password})
        self.headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    def new_session(self):
        return self.client.post("/sessions", json={}, headers=self.headers).json()["id"]

    def sessions(self):
        return self.client.get("/sessions", headers=self.headers).json()

    def ask(self, session_id, prompt="Total sales?", file=None):
        files = {"file": file} if file else None
        return self.client.post(
            "/agent/analyze", data={"prompt": prompt, "session_id": session_id}, files=files, headers=self.headers,
        )


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def user(client):
    return User(client)


@pytest.fixture
def other_user(client):
    return User(client)


@pytest.fixture
def use_fakes(client):
    """use_fakes(llm, sandbox) replaces Gemini and E2B for this test."""
    def _use(llm=None, sandbox=None):
        llm, sandbox = llm or FakeLLM(), sandbox or FakeSandbox()
        app.dependency_overrides[get_llm] = lambda: llm
        app.dependency_overrides[get_sandbox_factory] = lambda: (lambda local, remote, sandbox_id: sandbox)
        return llm, sandbox
    return _use
