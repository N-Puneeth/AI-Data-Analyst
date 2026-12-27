"""Login, uploads, limits and saved results over HTTP."""
import base64
import io
import json
import threading
from concurrent.futures import ThreadPoolExecutor

import pandas as pd
import pytest

from app.agent.runner import claim_run, release_run
from app.agent.sandbox import RunResult
from app.core.config import DEFAULT_SECRET_KEY, Settings, settings
from app.core.database import SessionLocal
from app.core.security import get_password_hash, verify_password
from app.datasets.models import Dataset
from app.auth.models import User as UserRow
from app.services.quota import use_one_question
from tests.fakes import FakeLLM, FakeSandbox, ok

CSV = ("sales.csv", b"month,sales\nJan,100\nFeb,200\nMar,300\n", "text/csv")
PNG = base64.b64encode(b"\x89PNG fake image").decode()


def events(response):
    """Parse server-sent events into (name, data) pairs."""
    pairs = []
    for block in response.text.strip().split("\n\n"):
        if block.startswith("event:"):
            name, data = block.split("\n", 1)
            pairs.append((name[7:], json.loads(data[6:])))
    return pairs


def test_run_is_streamed_and_saved_with_charts(user, use_fakes):
    fixed = ok()
    fixed.images = [PNG]
    use_fakes(sandbox=FakeSandbox(RunResult(error="KeyError: 'x'"), fixed))
    session_id = user.new_session()
    stream = events(user.ask(session_id, file=CSV))
    assert {name for name, _ in stream} == {"step", "done"}
    assert any(step["status"] == "problem" and "KeyError" in step["detail"] for name, step in stream if name == "step")

    # The same message is there after a page reload, including steps, tokens and charts
    saved = user.sessions()[0]["messages"]
    assert [m["role"] for m in saved] == ["user", "ai"]
    assert saved[1] == stream[-1][1]
    assert saved[1]["chart_count"] == 1
    assert len(saved[1]["run"]["attempts"]) == 2 and saved[1]["run"]["input_tokens"] > 0
    charts = user.client.get(f"/sessions/{session_id}/messages/{saved[1]['id']}/charts", headers=user.headers)
    assert charts.json() == {"images": [PNG]}


def test_follow_up_uses_saved_history(user, use_fakes):
    llm, _ = use_fakes()
    session_id = user.new_session()
    user.ask(session_id, "Total sales?", file=CSV)
    user.ask(session_id, "now only for March")
    second_plan = llm.sent("plan")[1]
    assert "Total sales?" in second_plan and "print('total: 600')" in second_plan


def test_other_users_session_is_not_accessible(user, other_user, use_fakes):
    use_fakes()
    session_id = user.new_session()
    user.ask(session_id, file=CSV)
    message_id = user.sessions()[0]["messages"][1]["id"]
    client, headers = other_user.client, other_user.headers
    assert other_user.ask(session_id).status_code == 404
    assert client.get(f"/sessions/{session_id}/messages/{message_id}/charts", headers=headers).status_code == 404
    assert client.post(f"/agent/sessions/{session_id}/stop", headers=headers).status_code == 404
    assert client.delete(f"/sessions/{session_id}", headers=headers).status_code == 404
    assert other_user.sessions() == []


def test_login_is_required(client):
    assert client.post("/agent/analyze", data={"prompt": "x", "session_id": 1}).status_code == 401
    assert client.post("/ai/chat", json={}).status_code == 404  # removed


@pytest.mark.parametrize("name, contents, status", [
    ("notes.txt", b"hello", 400),
    ("old.xls", b"hello", 400),
    ("noextension", b"a,b\n1,2\n", 400),
    ("empty.csv", b"", 400),
    ("header_only.csv", b"a,b\n", 400),
    ("fake.xlsx", b"this is not excel", 400),
    ("binary.csv", b"\xff\xfe\x00\x01\x02", 400),
    ("big.csv", b"a\n" + b"1\n" * 600_000, 413),
    ("huge.csv", b"a\n" + b"1\n" * 1_500_000, 413),
])
def test_bad_uploads(user, use_fakes, name, contents, status):
    use_fakes()
    response = user.ask(user.new_session(), file=(name, contents, "text/csv"))
    assert response.status_code == status
    assert "Traceback" not in response.text and "pandas" not in response.text


def test_file_name_is_never_a_path(user, use_fakes):
    use_fakes()
    response = user.ask(user.new_session(), file=("../../evil.csv", CSV[1], "text/csv"))
    assert response.status_code == 200
    with SessionLocal() as db:
        dataset = db.query(Dataset).order_by(Dataset.id.desc()).first()
    assert "evil" not in dataset.file_path and dataset.original_filename == "evil.csv"


def test_xlsx_upload(user, use_fakes):
    use_fakes()
    buffer = io.BytesIO()
    pd.DataFrame({"month": ["Jan", "Feb"], 2024: [1, 2]}).to_excel(buffer, index=False)
    response = user.ask(user.new_session(), file=("book.xlsx", buffer.getvalue(), "application/octet-stream"))
    assert response.status_code == 200


def test_failed_upload_does_not_block_the_session(user, use_fakes):
    use_fakes()
    session_id = user.new_session()
    assert user.ask(session_id, file=("bad.txt", b"x", "text/plain")).status_code == 400
    assert user.ask(session_id, file=CSV).status_code == 200


def test_second_question_waits_for_the_first(user, use_fakes):
    use_fakes()
    session_id = user.new_session()
    claim_run(session_id)
    try:
        assert user.ask(session_id, file=CSV).status_code == 409
    finally:
        release_run(session_id)


def test_stop_button(user, use_fakes):
    started, killed = threading.Event(), threading.Event()

    class SlowSandbox(FakeSandbox):
        def run(self, code):
            started.set()
            killed.wait(10)
            return RunResult(error="Sandbox was closed")

        def kill(self):
            killed.set()

    use_fakes(sandbox=SlowSandbox())
    session_id = user.new_session()
    with ThreadPoolExecutor() as pool:
        question = pool.submit(user.ask, session_id, "Total?", CSV)
        assert started.wait(10)
        stopped = user.client.post(f"/agent/sessions/{session_id}/stop", headers=user.headers)
        assert stopped.json() == {"stopped": True}
        name, message = events(question.result(timeout=10))[-1]
    assert name == "done" and message["execution_status"] == "stopped"


def test_crash_details_stay_on_the_server(user, use_fakes):
    class CrashingLLM(FakeLLM):
        def generate(self, *args):
            raise RuntimeError("secret path C:/server")
    use_fakes(CrashingLLM())
    response = user.ask(user.new_session(), file=CSV)
    assert events(response)[-1][0] == "failed"
    assert "secret" not in response.text


def test_daily_limit(user, use_fakes, monkeypatch):
    monkeypatch.setattr(settings, "DAILY_QUESTION_LIMIT", 1)
    use_fakes()
    session_id = user.new_session()
    assert user.ask(session_id, file=CSV).status_code == 200
    assert user.ask(session_id).status_code == 429


def test_daily_limit_with_parallel_requests(user, monkeypatch):
    monkeypatch.setattr(settings, "DAILY_QUESTION_LIMIT", 5)
    with SessionLocal() as db:
        user_id = db.query(UserRow).filter(UserRow.email == user.email).one().id

    def ask(_):
        with SessionLocal() as db:
            return use_one_question(db, user_id)

    with ThreadPoolExecutor(max_workers=10) as pool:
        assert sum(pool.map(ask, range(30))) == 5


def test_plaintext_passwords_are_refused():
    assert verify_password("Password1", get_password_hash("Password1"))
    assert not verify_password("Password1", "Password1")


def test_default_secret_key_is_refused_with_postgres():
    with pytest.raises(RuntimeError):
        Settings(_env_file=None, DATABASE_URL="postgresql://u:p@host/db", SECRET_KEY=DEFAULT_SECRET_KEY).check_secret_key()
    Settings(_env_file=None, DATABASE_URL="sqlite:///x.db", SECRET_KEY=DEFAULT_SECRET_KEY).check_secret_key()


def test_migrations_use_the_direct_neon_connection():
    def migration_url(url):
        return Settings(_env_file=None, DATABASE_URL=url).MIGRATION_DATABASE_URI

    assert migration_url("postgresql://u:p%40ss@ep-a-1-pooler.c-10.us-east-2.aws.neon.tech/db?sslmode=require") == \
        "postgresql://u:p%40ss@ep-a-1.c-10.us-east-2.aws.neon.tech/db?sslmode=require"
    for unchanged in ("postgresql://u:p@ep-a-1.us-east-2.aws.neon.tech/db", "postgresql://u:p@my-pooler.example.com/db",
                      "postgresql://u:p@localhost:5432/db", "sqlite:///./datapilot.db"):
        assert migration_url(unchanged) == unchanged


def test_chat_can_start_from_an_uploaded_dataset(user, other_user, use_fakes):
    use_fakes()
    upload = user.client.post("/data/upload", files={"file": CSV}, headers=user.headers)
    dataset_id = upload.json()["dataset_id"]
    body = {"title": "Sales", "dataset_id": dataset_id}

    # Another user cannot attach it to a chat
    assert user.client.post("/sessions", json=body, headers=other_user.headers).status_code == 404

    session = user.client.post("/sessions", json=body, headers=user.headers).json()
    assert session["dataset_id"] == dataset_id
    assert user.ask(session["id"]).status_code == 200

    dataset = user.client.get("/datasets", headers=user.headers).json()[0]
    assert [column["name"] for column in dataset["columns"]] == ["month", "sales"]
    assert dataset["columns"][1]["type"] == "number"
