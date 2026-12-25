"""The gateway to Claude Code, with a program that only pretends to be it."""

import json
import os
import sys
import time
from dataclasses import replace
from pathlib import Path
from threading import Event, Thread
from typing import Any

import pytest

from pertune.api.ai import StoredLedger
from pertune.labels import Label
from pertune.llm import (
    CATALOG,
    ClaudeCode,
    Consent,
    Gateway,
    KeyStore,
    LlmError,
    Part,
    Provider,
    Purpose,
    Reason,
    Request,
    seal,
)
from pertune.store import AiStore, Database

CLAUDE = CATALOG["claude-code"]
TEXT = "1. Gọi anh Nam\n2. Số tồn bị lệch\n3. In phiếu\n4. Mua giấy"


class Fake:
    def __init__(self, folder: Path) -> None:
        self.mode = folder / "claude.mode"
        self.code = ClaudeCode(
            [sys.executable, str(Path(__file__).with_name("fake_claude.py")), str(self.mode)]
        )

    def be(self, mode: str) -> None:
        self.mode.write_text(mode)

    def answer(self, *lines: str) -> None:
        self.mode.with_suffix(".answer").write_text("\n".join(lines))

    @property
    def seen(self) -> list[dict[str, Any]]:
        """Every call, but not the free questions about the sign-in."""
        path = self.mode.with_suffix(".seen")
        return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


class Desk:
    def __init__(self, folder: Path) -> None:
        self.store = AiStore(Database(folder / "data"))
        self.fake = Fake(folder)
        self.gateway = Gateway(StoredLedger(self.store), KeyStore(None), claude=self.fake.code)
        self.heard: list[str] = []
        self.stop = Event()
        self.stopped_at = 0.0

    def request(self, text: str = TEXT, **changes: Any) -> Request:
        provider = Provider(CLAUDE.id, CLAUDE.kind, CLAUDE.base_url or "", catalog=CLAUDE.id)
        base = Request(
            Purpose.SPLIT, provider, "sonnet", [Part(text, Label.PRIVATE)], 1000,
            system="Bạn tách ghi chú", seconds=20,
        )  # fmt: skip
        return replace(base, **changes)

    def approved(self, **changes: Any) -> Request:
        request = self.request(**changes)
        return replace(request, consent=Consent(seal(request)))

    def write(self, request: Request) -> Any:
        return self.gateway.write(request, self.heard.append, self.stop)

    def refusal(self, request: Request) -> LlmError:
        with pytest.raises(LlmError) as caught:
            self.write(request)
        return caught.value

    def after(self, lines: int) -> None:
        """Presses stop once that many lines are in."""

        def wait() -> None:
            while "".join(self.heard).count("\n") < lines:
                time.sleep(0.01)
            self.stopped_at = time.monotonic()
            self.stop.set()

        Thread(target=wait, daemon=True).start()


@pytest.fixture
def desk(tmp_path: Path) -> Desk:
    return Desk(tmp_path)


def alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


def gone(pid: int) -> bool:
    """A child whose parent died is cleaned up by the system a moment later."""
    until = time.monotonic() + 3
    while alive(pid) and time.monotonic() < until:
        time.sleep(0.02)
    return not alive(pid)


# What Claude Code gets


def test_answer_comes_in_pieces_and_is_counted(desk: Desk) -> None:
    answer = desk.write(desk.approved())
    assert answer.text.splitlines()[0] == "1 | việc | Gọi anh Nam"
    assert len(desk.heard) == 8
    assert "".join(desk.heard) == answer.text
    assert (answer.usage.input_tokens, answer.usage.output_tokens) == (800, 200)
    assert answer.usage.cost == 0
    assert desk.store.claude_tokens() == (1000, 200_000)
    [call] = desk.store.recent_calls()
    assert (call.outcome, call.label, call.purpose) == ("ok", "private", "split")


def test_it_gets_no_tools_no_settings_and_an_empty_folder(desk: Desk) -> None:
    desk.write(desk.approved())
    [seen] = desk.fake.seen
    arguments = seen["arguments"]
    assert arguments[arguments.index("--tools") + 1] == ""
    assert arguments[arguments.index("--setting-sources") + 1] == ""
    for flag in ("--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence"):
        assert flag in arguments
    assert seen["folder"] == []


def test_the_text_is_never_an_argument(desk: Desk) -> None:
    desk.write(desk.approved())
    [seen] = desk.fake.seen
    assert seen["text"] == TEXT
    assert "anh Nam" not in " ".join(seen["arguments"])


def test_a_key_in_the_environment_stays_out_unless_the_user_wants_it(
    desk: Desk, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "made-up-key")
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "https://elsewhere.example")
    desk.write(desk.approved())
    desk.store.set_monthly_limit(1_000_000)
    answer = desk.write(desk.approved(pays="key"))
    by_plan, by_key = desk.fake.seen
    assert by_plan["key"] is None
    assert by_key["key"] == "made-up-key"
    assert not {"ANTHROPIC_BASE_URL"} & {*by_plan["env"], *by_key["env"]}
    assert "--max-budget-usd" in by_key["arguments"]
    # A key is charged, so it counts as money too.
    assert (answer.usage.cost, answer.usage.estimated) == (12_300, True)
    assert desk.store.spent() == 12_300


def test_a_key_needs_room_in_the_limit_for_money(desk: Desk) -> None:
    assert desk.refusal(desk.approved(pays="key")).reason is Reason.OVER_LIMIT
    assert desk.fake.seen == []


def test_tools_out_of_nowhere_end_the_call(desk: Desk) -> None:
    desk.fake.be("tools")
    assert desk.refusal(desk.approved()).reason is Reason.CLAUDE_ODD
    assert desk.heard == []


# Consent


def test_nothing_goes_without_consent(desk: Desk) -> None:
    assert desk.refusal(desk.request()).reason is Reason.NOT_APPROVED
    assert desk.fake.seen == []


@pytest.mark.parametrize(
    "change",
    [
        {"parts": [Part(TEXT + ".", Label.PRIVATE)]},
        {"model": "opus"},
        {"system": "Bạn làm việc khác"},
        {"pays": "key"},
        {"purpose": Purpose.SOLVE},
    ],
    ids=["letter", "model", "orders", "who-pays", "job"],
)
def test_consent_is_for_exactly_what_was_seen(desk: Desk, change: dict[str, Any]) -> None:
    changed = replace(desk.approved(), **change)
    assert desk.refusal(changed).reason is Reason.NOT_APPROVED
    assert desk.fake.seen == []


def test_consent_is_for_one_destination(desk: Desk) -> None:
    request = desk.approved()
    elsewhere = replace(request.provider, base_url="https://elsewhere.example")
    refused = desk.refusal(replace(request, provider=elsewhere))
    assert refused.reason is Reason.NOT_APPROVED


def test_consent_works_once(desk: Desk) -> None:
    request = desk.approved()
    desk.write(request)
    assert desk.refusal(request).reason is Reason.NOT_APPROVED
    assert len(desk.fake.seen) == 1


def test_consent_opens_no_other_way_out(desk: Desk) -> None:
    """Not through the ordinary calls, and not to another provider."""
    request = desk.approved()
    with pytest.raises(LlmError) as caught:
        desk.gateway.complete(request)
    assert caught.value.reason is Reason.LABEL_REFUSED
    other = CATALOG["openai"]
    provider = Provider("x", other.kind, other.base_url or "", has_key=True, catalog=other.id)
    moved = replace(request, provider=provider)
    moved = replace(moved, consent=Consent(seal(moved)))
    assert desk.refusal(moved).reason is Reason.LABEL_REFUSED


@pytest.mark.parametrize("off", ["ai", "claude"])
def test_switched_off_means_nothing_starts(desk: Desk, off: str) -> None:
    request = desk.approved()
    if off == "ai":
        desk.store.set_enabled(False)
    else:
        request = replace(request, provider=replace(request.provider, enabled=False))
    expected = Reason.AI_OFF if off == "ai" else Reason.PROVIDER_OFF
    assert desk.refusal(request).reason is expected
    assert desk.fake.seen == []


# Tokens


def test_the_highest_count_is_set_aside_before_the_call(desk: Desk) -> None:
    desk.store.save_setting("claude_limit", "1500")
    assert desk.refusal(desk.approved()).reason is Reason.TOKEN_LIMIT
    assert desk.fake.seen == []
    desk.store.save_setting("claude_limit", "3000")
    desk.write(desk.approved())
    assert desk.store.claude_tokens() == (1000, 3000)


def test_two_at_once_cannot_share_the_last_tokens(desk: Desk) -> None:
    desk.store.save_setting("claude_limit", "3000")
    desk.fake.be("slow")
    first = Thread(target=lambda: desk.refusal(desk.approved()))
    first.start()
    while not desk.heard:
        time.sleep(0.01)
    assert desk.refusal(desk.approved()).reason is Reason.TOKEN_LIMIT
    desk.stop.set()
    first.join()


# Stopping


@pytest.mark.parametrize("mode", ["slow", "stubborn"])
def test_stop_really_ends_it_and_keeps_whole_lines(desk: Desk, mode: str) -> None:
    desk.fake.be(mode)
    desk.after(2)
    error = desk.refusal(desk.approved())
    assert time.monotonic() - desk.stopped_at < 3
    assert error.reason is Reason.STOPPED
    [seen] = desk.fake.seen
    assert gone(seen["pid"])
    assert seen["child"] is None or gone(seen["child"])
    assert "".join(desk.heard).count("\n") == 2
    # Claude Code says nothing about the cost, so this is a guess and says so.
    assert error.usage and error.usage.estimated
    assert 0 < desk.store.claude_tokens()[0] < 2000
    [call] = desk.store.recent_calls()
    assert (call.outcome, call.estimated) == ("stopped", True)


def test_closing_pertune_leaves_no_program_behind(desk: Desk) -> None:
    desk.fake.be("stubborn")
    errors: list[LlmError] = []
    thread = Thread(target=lambda: errors.append(desk.refusal(desk.approved())))
    thread.start()
    while not desk.heard:
        time.sleep(0.01)
    started = time.monotonic()
    desk.fake.code.close()
    thread.join()
    assert time.monotonic() - started < 3
    [seen] = desk.fake.seen
    assert gone(seen["pid"])
    assert gone(seen["child"])
    assert errors[0].reason is Reason.STOPPED
    assert desk.refusal(desk.approved()).reason is Reason.STOPPED
    assert len(desk.fake.seen) == 1


def test_too_long_is_given_up(desk: Desk) -> None:
    desk.fake.be("slow")
    assert desk.refusal(desk.approved(seconds=0.6)).reason is Reason.INTERRUPTED


def test_an_endless_answer_is_cut(desk: Desk) -> None:
    desk.fake.answer(*["1 | việc | " + "dài " * 500] * 5)
    assert desk.refusal(desk.approved()).reason is Reason.ANSWER_CUT


# When something is wrong


@pytest.mark.parametrize(
    ("mode", "reason", "tokens"),
    [
        ("signed-out", Reason.CLAUDE_SIGNED_OUT, False),
        ("plan-limit", Reason.CLAUDE_PLAN_LIMIT, False),
        ("error", Reason.PROVIDER_ERROR, True),
        ("odd", Reason.CLAUDE_ODD, True),
    ],
)
def test_says_what_is_wrong_and_does_not_try_again(
    desk: Desk, mode: str, reason: Reason, tokens: bool
) -> None:
    desk.fake.be(mode)
    assert desk.refusal(desk.approved()).reason is reason
    assert len(desk.fake.seen) == 1
    assert (desk.store.claude_tokens()[0] > 0) is tokens


def test_ready_missing_and_signed_out(desk: Desk) -> None:
    ready = desk.fake.code.check()
    assert (ready.version, ready.account) == ("9.9.9", "plan")
    desk.fake.be("signed-out")
    for code, reason in (
        (desk.fake.code, Reason.CLAUDE_SIGNED_OUT),
        (ClaudeCode(["/nowhere/claude"]), Reason.CLAUDE_MISSING),
    ):
        with pytest.raises(LlmError) as caught:
            code.check()
        assert caught.value.reason is reason
