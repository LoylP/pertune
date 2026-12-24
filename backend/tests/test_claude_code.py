"""Using the Claude Code on this machine, with a pretend one."""

import json
import sys
from pathlib import Path

import pytest
from memory_keys import MemoryKeys

from pertune.api.ai import StoredLedger
from pertune.labels import Label
from pertune.llm import (
    ClaudeCode,
    Gateway,
    KeyStore,
    LlmError,
    Part,
    Provider,
    ProviderKind,
    Purpose,
    Reason,
    Request,
)
from pertune.store import AiStore, Database

FAKE = (sys.executable, str(Path(__file__).parent / "fake_claude.py"))
PROVIDER = Provider("c", ProviderKind.CLAUDE_CODE, "claude-code", catalog="claude-code")


@pytest.fixture
def store(tmp_path: Path) -> AiStore:
    return AiStore(Database(tmp_path))


def gateway(store: AiStore, *mood: str) -> Gateway:
    claude = ClaudeCode((*FAKE, *mood))
    return Gateway(StoredLedger(store), KeyStore(MemoryKeys()), claude=claude)


def request(text: str = "Xin chào", label: Label | None = Label.PUBLIC, model: str = "sonnet"):
    return Request(Purpose.CARDS, PROVIDER, model, [Part(text, label)], 1000)


def test_it_gets_the_text_and_no_way_to_do_anything(
    store: AiStore, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "CANARY")
    monkeypatch.setenv("CLAUDE_CODE_OAUTH_TOKEN", "CANARY")
    monkeypatch.setenv("CLAUDE_CONFIG_DIR", "/somewhere")
    answer = gateway(store, "echo").complete(request("--tools all; $(id)"))
    seen = json.loads(answer.text)
    assert seen["in"] == "--tools all; $(id)"
    assert "--tools all; $(id)" not in seen["arguments"]
    after = dict(zip(seen["arguments"], seen["arguments"][1:], strict=False))
    assert (after["--tools"], after["--setting-sources"], after["--max-turns"]) == ("", "", "1")
    assert {"--strict-mcp-config", "--no-session-persistence"} <= set(seen["arguments"])
    assert seen["files"] == []
    # A key would be charged instead of the plan.
    assert "CLAUDE_CONFIG_DIR" in seen["env"]
    assert not {"ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN"} & set(seen["env"])
    # Within a limit of zero, with the tokens counted.
    assert (answer.usage.cost, answer.usage.input_tokens, answer.usage.output_tokens) == (
        0,
        602,
        50,
    )


@pytest.mark.parametrize("label", [Label.PRIVATE, Label.TOPIC, None])
def test_only_public_text_reaches_it(store: AiStore, label: Label | None) -> None:
    with pytest.raises(LlmError, match="label-refused"):
        gateway(store).complete(request(label=label))


@pytest.mark.parametrize(
    ("mood", "reason"),
    [
        ("signed-out", Reason.NOT_SIGNED_IN),
        ("limit", Reason.PLAN_LIMIT),
        ("no-model", Reason.MODEL_MISSING),
        ("junk", Reason.PROVIDER_ERROR),
    ],
)
def test_what_can_go_wrong_has_a_name(store: AiStore, mood: str, reason: Reason) -> None:
    with pytest.raises(LlmError, match=reason.value):
        gateway(store, mood).complete(request())
    assert store.recent_calls()[0].outcome == reason


def test_connecting_asks_whether_someone_is_signed_in(store: AiStore) -> None:
    assert [m.id for m in gateway(store).connect(PROVIDER)] == ["sonnet", "haiku", "opus"]
    with pytest.raises(LlmError, match="not-signed-in"):
        gateway(store, "signed-out").connect(PROVIDER)


def test_a_missing_program_and_the_switch(
    store: AiStore, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("PATH", str(tmp_path))
    monkeypatch.setattr("pertune.llm.claude_code.USUAL_PLACES", (str(tmp_path),))
    real = Gateway(StoredLedger(store), KeyStore(None))
    with pytest.raises(LlmError, match="not-installed"):
        real.connect(PROVIDER)
    store.set_enabled(False)
    with pytest.raises(LlmError, match="ai-off"):
        gateway(store).complete(request())


def test_a_model_name_cannot_become_an_argument(store: AiStore) -> None:
    with pytest.raises(LlmError, match="model-missing"):
        gateway(store, "echo").complete(request(model="--dangerously-skip-permissions"))


def test_an_answer_that_takes_too_long(store: AiStore) -> None:
    slow = ClaudeCode((sys.executable, "-c", "import time; time.sleep(30)"))
    with pytest.raises(LlmError, match="interrupted"):
        slow.ask("sonnet", "x", 0.5)
