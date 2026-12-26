"""Starts the real app with a FAKE model and sandbox. For trying the user interface for free.

    python -m tests.demo_server

The answers are prepared texts and do not come from your file. The word in the question decides
what happens: "fix" = first script fails, "slow" = long script (try Stop), "fail" = gives up,
"clarify" = asks back, "missing" = cannot answer, anything else = works at the first try.
"""
import base64
import os
import struct
import tempfile
import threading
import time
import zlib

folder = os.environ.get("DEMO_FOLDER") or tempfile.mkdtemp(prefix="datapilot-demo-")
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(folder, "demo.db").replace("\\", "/")
os.environ["UPLOAD_DIR"] = os.path.join(folder, "uploads")
os.environ["CORS_ORIGINS"] = "http://localhost:5173,http://localhost:5199"

import uvicorn

from app.agent.prompts import Plan
from app.agent.sandbox import RunResult
from app.main import app
from app.routers.agent import get_llm, get_sandbox_factory
from tests.fakes import FakeLLM, ok


def _png(width=480, height=240) -> str:
    """A small bar picture, made without any chart library."""
    rows = b"".join(
        b"\x00" + b"".join(b"\x25\x63\xeb" if x % 80 > 20 and y > 200 - (x // 80) * 30 else b"\xff\xff\xff" for x in range(width))
        for y in range(height)
    )
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
    return base64.b64encode(png).decode()


class DemoLLM(FakeLLM):
    def __init__(self):
        super().__init__(explanations=["**Demo answer:** the total is **600**.\n\n| Month | Sales |\n|---|---|\n| Jan | 100 |\n| Mar | 300 |\n\n![tracker](https://example.com/x.png)"])

    def generate(self, system, prompt, schema=None):
        time.sleep(0.5)
        if schema is Plan:
            question = prompt.split("User's question:")[1].split("Choose one action")[0].strip()
            self.plan.question = question
            if "clarify" in question:
                self.plan.action, self.plan.message = "clarify", "Do you mean total or average sales?"
            if "missing" in question and "missing data" not in question:
                self.plan.action, self.plan.message = "cannot_answer", "The dataset has no customer ages."
            if "fix" in question or "slow" in question or "fail" in question:
                self.codes = [f"```python\nprint('demo: {word}')\n```" for word in ("fix", "slow", "fail") if word in question]
        return super().generate(system, prompt, schema)


class DemoSandbox:
    sandbox_id = None

    def __init__(self):
        self.closed = threading.Event()
        self.runs = 0

    def run(self, code):
        self.runs += 1
        self.closed.wait(60 if "slow" in code else 0.5)
        if "fail" in code or self.closed.is_set() or ("fix" in code and self.runs == 1):
            return RunResult(error="KeyError: 'Sales'", traceback="demo traceback")
        result = ok(extra="Jan 100\nFeb 200\nMar 300\ntotal: 600\n")
        result.images = [_png()]
        return result

    def kill(self):
        self.closed.set()


app.dependency_overrides[get_llm] = DemoLLM
app.dependency_overrides[get_sandbox_factory] = lambda: (lambda local, remote, sandbox_id: DemoSandbox())

if __name__ == "__main__":
    print("DEMO MODE: the AI is fake and the answers are prepared.")
    uvicorn.run(app, port=int(os.environ.get("PORT", "8000")))
