"""Asks the Claude Code that the user installed and signed in to, on this machine.

Pertune never reads, asks for or keeps the sign-in. Claude Code gets no tools, no settings, no
MCP servers and an empty folder, so an article cannot make it do anything but answer.
"""

import json
import os
import shutil
import subprocess
from collections.abc import Sequence
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any, cast

from pertune.llm.errors import LlmError, Reason
from pertune.llm.providers import FREE, Model

# Where its installers put it, for when Pertune was not started from a terminal.
USUAL_PLACES = ("~/.local/bin", "/opt/homebrew/bin", "/usr/local/bin")
# Nothing else is passed on. An ANTHROPIC_API_KEY would be charged instead of the plan.
PASSED_ON = (
    "HOME", "USER", "LOGNAME", "PATH", "TMPDIR", "LANG", "LC_ALL", "CLAUDE_CONFIG_DIR",
    "XDG_CONFIG_HOME", "DBUS_SESSION_BUS_ADDRESS", "HTTPS_PROXY", "NO_PROXY",
)  # fmt: skip
CHECK_SECONDS = 20
MODELS = (
    Model("sonnet", "Claude Sonnet", FREE),
    Model("haiku", "Claude Haiku", FREE),
    Model("opus", "Claude Opus", FREE),
)
REASONS = {
    401: Reason.NOT_SIGNED_IN,
    403: Reason.NOT_SIGNED_IN,
    404: Reason.MODEL_MISSING,
    429: Reason.PLAN_LIMIT,
}


class ClaudeCode:
    def __init__(self, command: Sequence[str] | None = None) -> None:
        self._command = command

    def models(self) -> list[Model]:
        """Asks whether someone is signed in. Costs nothing."""
        output = self._run(["auth", "status"], "", CHECK_SECONDS)
        if _read(output).get("loggedIn") is not True:
            raise LlmError(Reason.NOT_SIGNED_IN)
        return list(MODELS)

    def ask(self, model: str, text: str, seconds: float) -> dict[str, Any]:
        """The answer in the form other providers use."""
        if model not in {known.id for known in MODELS}:
            raise LlmError(Reason.MODEL_MISSING)
        output = self._run(
            [
                "-p", "--output-format", "json", "--model", model, "--max-turns", "1",
                "--tools", "", "--strict-mcp-config", "--setting-sources", "",
                "--no-session-persistence", "--system-prompt", "Làm đúng yêu cầu được giao.",
            ],
            text,
            seconds,
        )  # fmt: skip
        data = _read(output)
        if data.get("is_error") is not False:
            status = data.get("api_error_status")
            if status is None and "/login" in str(data.get("result")):
                raise LlmError(Reason.NOT_SIGNED_IN)
            raise LlmError(REASONS.get(status or 0, Reason.PROVIDER_ERROR))
        usage: dict[str, Any] = data.get("usage") or {}
        sent = sum(
            int(usage.get(name) or 0)
            for name in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")
        )
        written = int(usage.get("output_tokens") or 0)
        return {
            "choices": [{"message": {"content": data.get("result")}}],
            "usage": {
                "prompt_tokens": sent,
                "completion_tokens": written,
                "total_tokens": sent + written,
            },
        }

    def _find(self) -> list[str]:
        if self._command is not None:
            return list(self._command)
        places = os.pathsep.join(str(Path(place).expanduser()) for place in USUAL_PLACES)
        found = shutil.which("claude") or shutil.which("claude", path=places)
        if found is None:
            raise LlmError(Reason.NOT_INSTALLED)
        return [found]

    def _run(self, arguments: list[str], text: str, seconds: float) -> bytes:
        command = [*self._find(), *arguments]
        env = {name: os.environ[name] for name in PASSED_ON if name in os.environ}
        with TemporaryDirectory(prefix="pertune-") as empty:
            try:
                return subprocess.run(  # noqa: S603 - fixed arguments; the article goes in as text
                    command,
                    input=text.encode(),
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    cwd=empty,
                    env=env,
                    timeout=seconds,
                    check=False,
                ).stdout
            except subprocess.TimeoutExpired:
                raise LlmError(Reason.INTERRUPTED) from None
            except OSError:
                raise LlmError(Reason.NOT_INSTALLED) from None


def _read(output: bytes) -> dict[str, Any]:
    try:
        data = json.loads(output)
    except ValueError:
        raise LlmError(Reason.PROVIDER_ERROR) from None
    if not isinstance(data, dict):
        raise LlmError(Reason.PROVIDER_ERROR)
    return cast(dict[str, Any], data)
