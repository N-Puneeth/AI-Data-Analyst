"""Runs generated code in an E2B cloud sandbox. Tests pass in a fake with the same run() method."""
import logging
import re
from dataclasses import dataclass, field
from typing import Optional

from e2b import TimeoutException
from e2b_code_interpreter import Sandbox

logger = logging.getLogger(__name__)

RUN_TIMEOUT_SECONDS = 60
SANDBOX_LIFETIME_SECONDS = 15 * 60  # an idle sandbox closes itself after this
ANSI_COLORS = re.compile(r"\x1b\[[0-9;]*m")


class SandboxError(Exception):
    """The sandbox itself failed (not the script inside it)."""


@dataclass
class RunResult:
    stdout: str = ""
    images: list[str] = field(default_factory=list)  # base64 PNG
    error: Optional[str] = None  # short, for example "KeyError: 'price'"
    traceback: str = ""


class E2BSandbox:
    """Opens on the first run() call, so questions that need no code never start a sandbox."""

    def __init__(self, api_key: str, local_file: str, remote_file: str, sandbox_id: Optional[str] = None):
        self.api_key = api_key
        self.local_file = local_file
        self.remote_file = remote_file
        self.sandbox_id = sandbox_id  # reused between questions of one chat
        self._sandbox: Optional[Sandbox] = None

    def run(self, code: str) -> RunResult:
        try:
            if self._sandbox is None:
                self._open()
            # A new context per run, so no script depends on variables of an earlier one
            context = self._sandbox.create_code_context()
        except Exception as e:
            raise SandboxError(f"Could not start the sandbox: {e}") from e

        try:
            execution = self._sandbox.run_code(code, context=context, timeout=RUN_TIMEOUT_SECONDS)
        except TimeoutException:
            self.kill()  # the script may still be running inside
            return RunResult(error=f"The script did not finish within {RUN_TIMEOUT_SECONDS} seconds.")
        except Exception as e:
            raise SandboxError(f"The sandbox stopped working: {e}") from e

        result = RunResult(
            stdout="".join(execution.logs.stdout).replace("\x00", ""),
            images=[r.png for r in execution.results if r.png],
        )
        if execution.error:
            result.error = f"{execution.error.name}: {execution.error.value}".replace("\x00", "")
            result.traceback = ANSI_COLORS.sub("", execution.error.traceback or "").replace("\x00", "")
        return result

    def kill(self) -> None:
        """Close the sandbox. This also interrupts a script that is running in it."""
        sandbox, self._sandbox, self.sandbox_id = self._sandbox, None, None
        if sandbox:
            try:
                sandbox.kill()
            except Exception:
                logger.exception("Could not close the sandbox")

    def _open(self) -> None:
        if self.sandbox_id:
            try:
                self._sandbox = Sandbox.connect(
                    self.sandbox_id, timeout=SANDBOX_LIFETIME_SECONDS, api_key=self.api_key
                )
            except Exception:
                logger.info("The old sandbox is gone, starting a new one")
        if self._sandbox is None:
            self._sandbox = Sandbox.create(
                timeout=SANDBOX_LIFETIME_SECONDS, allow_internet_access=False, api_key=self.api_key
            )
        self.sandbox_id = self._sandbox.sandbox_id
        # Always upload again: an earlier script may have changed the file
        with open(self.local_file, "rb") as f:
            self._sandbox.files.write(self.remote_file, f)
