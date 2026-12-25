"""Runs the Claude Code that the user installed and signed in to, only to get text back.

Pertune never asks for, reads or keeps the sign-in. Claude Code gets no tools, no settings, no
MCP servers and an empty folder, so nothing in a note or an article can make it do more than
answer. What it is sent goes in through STDIN: other users of this machine can see arguments.
"""

import json
import os
import shutil
import signal
import subprocess
from collections.abc import Callable, Sequence
from contextlib import suppress
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, Lock, Thread
from time import monotonic
from typing import Any, Literal, cast

from pertune.llm.errors import LlmError, Reason

# Where its installers put it, for when Pertune was not started from a terminal.
USUAL_PLACES = ("~/.local/bin", "/opt/homebrew/bin", "/usr/local/bin")
KEY = "ANTHROPIC_API_KEY"
# Nothing else is passed on, so nothing else can change who pays or where it goes.
PASSED_ON = (
    "HOME", "USER", "LOGNAME", "PATH", "TMPDIR", "LANG", "LC_ALL", "CLAUDE_CONFIG_DIR",
    "XDG_CONFIG_HOME", "DBUS_SESSION_BUS_ADDRESS", "HTTPS_PROXY", "NO_PROXY",
)  # fmt: skip
CHECK_SECONDS = 20
# How long Claude Code gets to end by itself, and then how long until it is made to.
POLITE_SECONDS, FIRM_SECONDS = 1.5, 0.5
# More than any answer Pertune asks for has in one token.
MOST_LETTERS_PER_TOKEN = 6
REASONS = {
    401: Reason.CLAUDE_SIGNED_OUT,
    403: Reason.CLAUDE_SIGNED_OUT,
    404: Reason.MODEL_MISSING,
    429: Reason.CLAUDE_PLAN_LIMIT,
}
Pays = Literal["plan", "key"]


@dataclass(frozen=True)
class Ready:
    """What Claude Code says about itself. Costs nothing to ask."""

    version: str
    # "plan", or "api" when it is charged by use. Never who it is.
    account: Literal["plan", "api"]


@dataclass(frozen=True)
class Reported:
    input_tokens: int
    output_tokens: int
    # Millionths of a US dollar, by the count of Claude Code itself.
    cost: int


def has_key() -> bool:
    """Whether the user started Pertune with a key for Claude. The key itself stays there."""
    return bool(os.environ.get(KEY))


class ClaudeCode:
    def __init__(self, command: Sequence[str] | None = None) -> None:
        self._command = command
        self._lock = Lock()
        self._running: set[subprocess.Popen[bytes]] = set()
        self._closed = False

    def check(self, pays: Pays = "plan") -> Ready:
        version = self._quick(["--version"], pays).decode(errors="replace").split()
        status = _object(self._quick(["auth", "status"], pays))
        if status is None or not version:
            raise LlmError(Reason.CLAUDE_ODD)
        if status.get("loggedIn") is not True:
            raise LlmError(Reason.CLAUDE_SIGNED_OUT)
        by_plan = pays == "plan" and status.get("authMethod") in ("claude.ai", "oauth_token")
        return Ready(version[0][:20], "plan" if by_plan else "api")

    def ask(
        self,
        model: str,
        system: str,
        text: str,
        *,
        seconds: float,
        most_tokens: int,
        heard: Callable[[str], None],
        stop: Event,
        pays: Pays = "plan",
        most_cost: int = 0,
    ) -> Reported:
        """Tells `heard` every piece of the answer as it comes."""
        arguments = [
            "-p", "--output-format", "stream-json", "--include-partial-messages", "--verbose",
            "--model", model, "--effort", "low", "--system-prompt", system,
            "--tools", "", "--strict-mcp-config", "--setting-sources", "",
            "--disable-slash-commands", "--no-session-persistence",
        ]  # fmt: skip
        if pays == "key":
            arguments += ["--max-budget-usd", f"{most_cost / 1_000_000:.2f}"]
        with TemporaryDirectory(prefix="pertune-") as empty:
            process = self._start(arguments, pays, empty)
            over, late = Event(), Event()
            watcher = Thread(
                target=self._watch, args=(process, stop, over, late, monotonic() + seconds)
            )
            watcher.start()
            try:
                last = self._talk(process, text, heard, most_tokens * MOST_LETTERS_PER_TOKEN)
            finally:
                over.set()
                watcher.join()
                self._end(process)
                if process.stdout:
                    process.stdout.close()
        if stop.is_set() or self._closed:
            raise LlmError(Reason.STOPPED, may_have_cost=True)
        if late.is_set():
            raise LlmError(Reason.INTERRUPTED, may_have_cost=True)
        return _reported(last)

    def close(self) -> None:
        """Pertune ends, so nothing it started may go on."""
        with self._lock:
            self._closed = True
            running = list(self._running)
        for process in running:
            self._end(process)

    # One program

    def _find(self) -> list[str]:
        if self._command is not None:
            return list(self._command)
        places = os.pathsep.join(str(Path(place).expanduser()) for place in USUAL_PLACES)
        found = shutil.which("claude") or shutil.which("claude", path=places)
        if found is None:
            raise LlmError(Reason.CLAUDE_MISSING)
        return [found]

    def _env(self, pays: Pays) -> dict[str, str]:
        names = (*PASSED_ON, KEY) if pays == "key" else PASSED_ON
        return {name: os.environ[name] for name in names if name in os.environ}

    def _quick(self, arguments: list[str], pays: Pays) -> bytes:
        with TemporaryDirectory(prefix="pertune-") as empty:
            try:
                return subprocess.run(  # noqa: S603 - fixed arguments only
                    [*self._find(), *arguments],
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    cwd=empty,
                    env=self._env(pays),
                    timeout=CHECK_SECONDS,
                    check=False,
                ).stdout
            except subprocess.TimeoutExpired:
                raise LlmError(Reason.CLAUDE_ODD) from None
            except OSError:
                raise LlmError(Reason.CLAUDE_MISSING) from None

    def _start(self, arguments: list[str], pays: Pays, folder: str) -> subprocess.Popen[bytes]:
        command = [*self._find(), *arguments]
        with self._lock:
            if self._closed:
                raise LlmError(Reason.STOPPED)
            try:
                process = subprocess.Popen(  # noqa: S603 - fixed arguments; the rest is STDIN
                    command,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    cwd=folder,
                    env=self._env(pays),
                    # Its own group, so that whatever it starts ends with it.
                    start_new_session=True,
                )
            except OSError:
                raise LlmError(Reason.CLAUDE_MISSING) from None
            self._running.add(process)
        return process

    def _talk(
        self,
        process: subprocess.Popen[bytes],
        text: str,
        heard: Callable[[str], None],
        most_letters: int,
    ) -> dict[str, Any] | None:
        """The last thing Claude Code says, which is its report."""
        assert process.stdin and process.stdout  # noqa: S101
        # Broken: it ended early. Its report, or the lack of one, says why.
        with suppress(OSError):
            process.stdin.write(text.encode())
        with suppress(OSError):
            process.stdin.close()
        letters, refused = 0, False
        for line in process.stdout:
            event = _object(line)
            if event is None:
                continue
            if event.get("type") == "system" and event.get("subtype") == "init":
                if event.get("tools"):
                    # It should have none. Better no answer than one that can do things.
                    raise LlmError(Reason.CLAUDE_ODD, may_have_cost=True)
            elif event.get("type") == "rate_limit_event":
                refused = _part(event, "rate_limit_info").get("status") == "rejected"
            elif event.get("type") == "result":
                return event | {"api_error_status": 429} if refused else event
            elif piece := _piece(event):
                letters += len(piece)
                if letters > most_letters:
                    raise LlmError(Reason.ANSWER_CUT, may_have_cost=True)
                heard(piece)
        return None

    def _watch(
        self,
        process: subprocess.Popen[bytes],
        stop: Event,
        over: Event,
        late: Event,
        until: float,
    ) -> None:
        while not over.wait(0.05):
            if monotonic() > until:
                late.set()
            if stop.is_set() or late.is_set():
                self._end(process)
                return

    def _end(self, process: subprocess.Popen[bytes]) -> None:
        for sign, seconds in (
            (signal.SIGINT, POLITE_SECONDS),
            (signal.SIGTERM, FIRM_SECONDS),
            (signal.SIGKILL, FIRM_SECONDS),
        ):
            if process.poll() is not None:
                break
            _tell_group(process, sign)
            with suppress(subprocess.TimeoutExpired):
                process.wait(seconds)
        # Also what it may have started and left behind.
        _tell_group(process, signal.SIGKILL)
        with self._lock:
            self._running.discard(process)


def _tell_group(process: subprocess.Popen[bytes], sign: signal.Signals) -> None:
    with suppress(ProcessLookupError, PermissionError):
        os.killpg(process.pid, sign)


def _object(line: bytes) -> dict[str, Any] | None:
    try:
        data = json.loads(line)
    except ValueError:
        return None
    return cast(dict[str, Any], data) if isinstance(data, dict) else None


def _part(data: object, name: str) -> dict[str, Any]:
    found: object = cast(dict[str, Any], data).get(name) if isinstance(data, dict) else None
    return cast(dict[str, Any], found) if isinstance(found, dict) else {}


def _piece(event: dict[str, Any]) -> str:
    """A piece of the answer, never of what Claude may have thought before it."""
    if event.get("type") != "stream_event":
        return ""
    delta = _part(_part(event, "event"), "delta")
    text = delta.get("text") if delta.get("type") == "text_delta" else None
    return text if isinstance(text, str) else ""


def _reported(last: dict[str, Any] | None) -> Reported:
    if last is None:
        raise LlmError(Reason.CLAUDE_ODD, may_have_cost=True)
    if last.get("is_error") is not False:
        status = last.get("api_error_status")
        if status is None and "/login" in str(last.get("result")):
            raise LlmError(Reason.CLAUDE_SIGNED_OUT)
        if status in REASONS:
            raise LlmError(REASONS[status])
        raise LlmError(Reason.PROVIDER_ERROR, may_have_cost=True)
    usage = _part(last, "usage")
    sent = sum(
        _count(usage.get(name))
        for name in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")
    )
    cost = last.get("total_cost_usd")
    return Reported(
        sent,
        _count(usage.get("output_tokens")),
        round(cost * 1_000_000) if isinstance(cost, int | float) and cost > 0 else 0,
    )


def _count(value: object) -> int:
    return value if isinstance(value, int) and value > 0 else 0
