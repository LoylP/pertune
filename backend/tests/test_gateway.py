from collections.abc import Generator, Sequence
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from fake_provider import ANSWER, GOOD_KEY, FakeProvider, completion
from memory_keys import MemoryKeys

from pertune.api.ai import StoredLedger
from pertune.labels import Label
from pertune.llm import (
    Approval,
    Gateway,
    KeyStore,
    LlmError,
    Part,
    Price,
    Provider,
    ProviderKind,
    Purpose,
    Reason,
    Request,
)
from pertune.llm.http import SafeHttp
from pertune.llm.keys import system_backend
from pertune.store import AiStore, Database

PUBLIC, TOPIC, PRIVATE = Label.PUBLIC, Label.TOPIC, Label.PRIVATE
GEMINI, OPENROUTER = ProviderKind.GEMINI, ProviderKind.OPENROUTER
OLLAMA, CUSTOM = ProviderKind.OLLAMA, ProviderKind.CUSTOM
LIMIT = 1_000_000
PRICE = Price(1_000_000, 2_000_000)


class FakeHttp:
    """Records what would be sent. `reply` may be an answer or an error."""

    def __init__(self, reply: dict[str, Any] | LlmError | None = None) -> None:
        self.sent: list[tuple[str, dict[str, Any] | None]] = []
        self.reply = reply or completion(ANSWER)

    def request(
        self, method: str, url: str, *, body: dict[str, Any] | None = None, **_: object
    ) -> dict[str, Any]:
        self.sent.append((url, body))
        if url.endswith("/api/show") and body:
            return {
                "local": {"model_info": {"a": 1}},
                "far": {"model_info": {"a": 1}, "remote_host": "https://ollama.com"},
            }.get(body["model"], {})
        if url.endswith("/models"):
            return {
                "data": [
                    {"id": "paid", "pricing": {"prompt": "0.000001", "completion": "0.000002"}},
                    {"id": "free", "pricing": {"prompt": "0", "completion": "0"}},
                    {"id": "auto", "pricing": {"prompt": "-1", "completion": "-1"}},
                    {"id": "fee", "pricing": {"prompt": "0", "completion": "0", "request": "1"}},
                    {
                        "id": "tiered",
                        "pricing": {
                            "prompt": "0.000001",
                            "completion": "0.000002",
                            "overrides": [{"min_prompt_tokens": 9, "prompt": "0.000005"}],
                        },
                    },
                ]
            }
        if isinstance(self.reply, LlmError):
            raise self.reply
        return self.reply

    @property
    def questions(self) -> list[dict[str, Any]]:
        return [body for url, body in self.sent if url.endswith("/chat/completions") and body]


@pytest.fixture
def store(tmp_path: Path) -> AiStore:
    store = AiStore(Database(tmp_path))
    store.set_monthly_limit(LIMIT)
    return store


@pytest.fixture
def fake() -> Generator[FakeProvider]:
    server = FakeProvider()
    yield server
    server.shutdown()
    server.server_close()


def provider(
    kind: ProviderKind,
    url: str = "https://ai.example",
    *,
    enabled: bool = True,
    has_key: bool | None = None,
    free: bool = False,
) -> Provider:
    if has_key is None:
        has_key = kind is not OLLAMA
    return Provider("p1", kind, url, enabled, has_key, free)


def gateway(store: AiStore, http: Any) -> Gateway:
    keys = KeyStore(MemoryKeys())
    for kind in ProviderKind:
        keys.save(provider(kind), GOOD_KEY)
    return Gateway(StoredLedger(store), keys, http)


def ask(
    kind: ProviderKind,
    labels: Sequence[Any] = (PUBLIC,),
    model: str = "paid",
    price: Price | None = PRICE,
    *,
    enabled: bool = True,
    has_key: bool | None = None,
    free: bool = False,
) -> Request:
    parts = [Part(f"secret text {number}", label) for number, label in enumerate(labels)]
    return Request(
        Purpose.TRY,
        provider(kind, enabled=enabled, has_key=has_key, free=free),
        model,
        parts,
        100,
        price,
    )


def refusal(gateway: Gateway, request: Request) -> Reason:
    with pytest.raises(LlmError) as caught:
        gateway.complete(request)
    return caught.value.reason


# Labels


@pytest.mark.parametrize("kind", ProviderKind)
@pytest.mark.parametrize("labels", [[PRIVATE], [PUBLIC] * 9 + [PRIVATE], [PUBLIC, None], ["x"], []])
def test_private_or_unlabeled_text_never_opens_a_connection(
    store: AiStore, kind: ProviderKind, labels: list[Any]
) -> None:
    http = FakeHttp()
    request = ask(kind, labels, model="local", free=True)
    assert refusal(gateway(store, http), request) is Reason.LABEL_REFUSED
    assert http.sent == []
    assert store.recent_calls()[0].outcome == "label-refused"
    assert store.recent_calls()[0].label == "private"


@pytest.mark.parametrize(
    ("kind", "model", "allowed"),
    [
        (OPENROUTER, "paid", True),
        (OLLAMA, "local", True),
        (OLLAMA, "far", False),
        (OLLAMA, "unknown", False),
        (OLLAMA, "local-cloud", False),
        (GEMINI, "any", False),
        (CUSTOM, "any", False),
    ],
)
def test_topic_goes_only_where_nothing_is_kept(
    store: AiStore, kind: ProviderKind, model: str, allowed: bool
) -> None:
    http = FakeHttp()
    request = ask(kind, [PUBLIC, TOPIC], model=model, free=True)
    if allowed:
        assert gateway(store, http).complete(request).text == ANSWER
    else:
        assert refusal(gateway(store, http), request) is Reason.LABEL_REFUSED
        assert http.questions == []
        assert "secret" not in str(http.sent)


def test_openrouter_is_told_not_to_keep_topic_data_nor_to_exceed_the_price(store: AiStore) -> None:
    http = FakeHttp()
    llm = gateway(store, http)
    llm.complete(ask(OPENROUTER, [TOPIC]))
    llm.complete(ask(OPENROUTER, [PUBLIC]))
    price = {"max_price": {"prompt": 1.0, "completion": 2.0}}
    assert http.questions[0]["provider"] == {**price, "zdr": True, "data_collection": "deny"}
    assert http.questions[1]["provider"] == price


# Switches and keys


def test_switches_stop_everything_before_the_network(store: AiStore) -> None:
    http = FakeHttp()
    llm = gateway(store, http)
    off = provider(OLLAMA, enabled=False)
    assert refusal(llm, ask(OLLAMA, model="local", enabled=False)) is Reason.PROVIDER_OFF
    store.set_enabled(False)
    assert refusal(llm, ask(OPENROUTER, model="free")) is Reason.AI_OFF
    for action in (llm.models, llm.connect):
        with pytest.raises(LlmError, match="ai-off"):
            action(off)
    assert http.sent == []


def test_missing_key_is_reported_before_the_network(store: AiStore) -> None:
    http = FakeHttp()
    assert refusal(gateway(store, http), ask(GEMINI, has_key=False)) is Reason.KEY_MISSING
    empty = Gateway(StoredLedger(store), KeyStore(None), http)
    assert refusal(empty, ask(GEMINI)) is Reason.KEY_STORE_UNAVAILABLE
    assert http.sent == []


def test_a_key_is_only_for_its_own_address() -> None:
    keys = KeyStore(MemoryKeys())
    keys.save(provider(CUSTOM, "https://one.example"), GOOD_KEY)
    with pytest.raises(LlmError, match="key-missing"):
        keys.read(provider(CUSTOM, "https://two.example"))


def test_only_real_key_stores_are_used(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("sys.platform", "win32")
    assert system_backend() is None
    monkeypatch.setenv("PYTHON_KEYRING_BACKEND", "keyring.backends.null.Keyring")
    monkeypatch.undo()
    backend = system_backend()
    assert backend is None or type(backend).__module__ in {
        "keyring.backends.macOS",
        "keyring.backends.SecretService",
    }


@pytest.mark.parametrize("reason", [Reason.UNREACHABLE, Reason.MODEL_MISSING])
def test_ollama_problems_are_named_and_nothing_is_sent(store: AiStore, reason: Reason) -> None:
    class Broken(FakeHttp):
        def request(self, method: str, url: str, **more: Any) -> dict[str, Any]:
            super().request(method, url, **more)
            raise LlmError(reason)

    http = Broken()
    assert refusal(gateway(store, http), ask(OLLAMA, model="local", price=None)) is reason
    assert http.questions == []


# Money


@pytest.mark.parametrize("model", ["auto", "fee"])
def test_models_without_a_clear_price_are_refused(store: AiStore, model: str) -> None:
    http = FakeHttp()
    assert refusal(gateway(store, http), ask(OPENROUTER, model=model)) is Reason.PRICE_UNKNOWN
    assert http.questions == []


@pytest.mark.parametrize("kind", [GEMINI, CUSTOM])
def test_unknown_price_needs_the_users_word(store: AiStore, kind: ProviderKind) -> None:
    llm = gateway(store, FakeHttp())
    store.set_monthly_limit(0)
    assert refusal(llm, ask(kind, price=None)) is Reason.PRICE_UNKNOWN
    assert llm.complete(ask(kind, price=None, free=True)).usage.cost == 0
    assert refusal(llm, ask(kind)) is Reason.OVER_LIMIT


def test_ollama_model_that_runs_elsewhere_has_no_known_price(store: AiStore) -> None:
    llm = gateway(store, FakeHttp())
    assert refusal(llm, ask(OLLAMA, model="far", price=None)) is Reason.PRICE_UNKNOWN


def test_the_highest_tier_counts(store: AiStore) -> None:
    models = gateway(store, FakeHttp()).models(provider(OPENROUTER))
    prices = {model.id: model.price for model in models}
    assert prices["tiered"] == Price(5_000_000, 2_000_000)


def test_zero_limit_allows_only_free_models(store: AiStore) -> None:
    http = FakeHttp()
    llm = gateway(store, http)
    store.set_monthly_limit(0)
    assert refusal(llm, ask(OPENROUTER, model="paid")) is Reason.OVER_LIMIT
    assert http.questions == []
    assert llm.complete(ask(OPENROUTER, model="free")).usage.cost == 0


def test_reported_cost_is_exact_and_computed_cost_is_an_estimate(store: AiStore) -> None:
    llm = gateway(store, FakeHttp(completion(ANSWER, cost=0.0000123)))
    usage = llm.complete(ask(OPENROUTER)).usage
    assert (usage.cost, usage.estimated) == (13, False)

    usage = gateway(store, FakeHttp()).complete(ask(CUSTOM)).usage
    assert (usage.cost, usage.estimated) == (20 * 1 + 10 * 2, True)
    assert store.spent() == 13 + 40


def test_hidden_reasoning_tokens_are_paid_for(store: AiStore) -> None:
    reply = completion(ANSWER)
    reply["usage"]["total_tokens"] = 120
    usage = gateway(store, FakeHttp(reply)).complete(ask(CUSTOM)).usage
    assert usage.output_tokens == 100


@pytest.mark.parametrize(("may_have_cost", "charged"), [(True, True), (False, False)])
def test_an_unclear_ending_counts_as_spent(
    store: AiStore, may_have_cost: bool, charged: bool
) -> None:
    http = FakeHttp(LlmError(Reason.INTERRUPTED, may_have_cost=may_have_cost))
    assert refusal(gateway(store, http), ask(CUSTOM)) is Reason.INTERRUPTED
    assert (store.spent() > 0) is charged


def test_answer_cut_by_thinking_is_explained(store: AiStore) -> None:
    reply = completion("")
    reply["choices"][0]["finish_reason"] = "length"
    assert refusal(gateway(store, FakeHttp(reply)), ask(CUSTOM)) is Reason.ANSWER_CUT
    assert refusal(gateway(store, FakeHttp({"odd": 1})), ask(CUSTOM)) is Reason.BAD_ANSWER


# The network itself


def through(fake: FakeProvider, store: AiStore, area: str, **more: Any) -> LlmError:
    target = provider(CUSTOM, f"{fake.url}/{area}")
    keys = KeyStore(MemoryKeys())
    keys.save(target, GOOD_KEY)
    llm = Gateway(StoredLedger(store), keys, SafeHttp(**more))
    with pytest.raises(LlmError) as caught:
        llm.complete(
            Request(Purpose.TRY, target, "m", [Part("hi", PUBLIC)], 10, Price(1, 1), seconds=3)
        )
    return caught.value


@pytest.mark.parametrize(
    ("area", "reason", "may_have_cost"),
    [
        ("redirect", Reason.ADDRESS_REFUSED, False),
        ("error", Reason.PROVIDER_ERROR, True),
        ("busy", Reason.RATE_LIMITED, False),
        ("drop", Reason.INTERRUPTED, True),
    ],
)
def test_provider_failures_become_fixed_reasons(
    fake: FakeProvider, store: AiStore, area: str, reason: Reason, may_have_cost: bool
) -> None:
    error = through(fake, store, area)
    assert (error.reason, error.may_have_cost) == (reason, may_have_cost)
    assert GOOD_KEY not in str(error)
    assert error.__cause__ is None
    assert not [path for _, path, _ in fake.requests if "stolen" in path]


def test_oversized_answers_are_dropped(fake: FakeProvider, store: AiStore) -> None:
    assert through(fake, store, "huge", max_bytes=1000).reason is Reason.BAD_ANSWER


def test_nobody_listening_is_unreachable(store: AiStore) -> None:
    gone = FakeProvider()
    gone.shutdown()
    gone.server_close()
    error = through(gone, store, "x")
    assert (error.reason, error.may_have_cost) == (Reason.UNREACHABLE, False)


def test_proxy_settings_are_ignored(
    fake: FakeProvider, store: AiStore, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("HTTP_PROXY", "http://127.0.0.1:9")
    assert through(fake, store, "busy").reason is Reason.RATE_LIMITED


# What the user agreed to


def approved(kind: ProviderKind, **other: Any) -> Request:
    request = replace(ask(kind, [TOPIC], model="any"), purpose=Purpose.FIELDS)
    asked = Approval(request.provider.id, request.provider.base_url, request.model)
    return replace(request, approval=replace(asked, **other))


@pytest.mark.parametrize("kind", [OPENROUTER, GEMINI, CUSTOM])
def test_an_approved_provider_gets_the_words_about_a_field(
    store: AiStore, kind: ProviderKind
) -> None:
    request = replace(approved(kind), model="paid")
    request = replace(request, approval=Approval("p1", request.provider.base_url, "paid"))
    assert gateway(store, FakeHttp()).complete(request).text == ANSWER


@pytest.mark.parametrize(
    "other", [{"provider_id": "p2"}, {"base_url": "https://moved.example"}, {"model": "new"}]
)
def test_an_approval_holds_for_nothing_else(store: AiStore, other: dict[str, str]) -> None:
    http = FakeHttp()
    assert refusal(gateway(store, http), approved(GEMINI, **other)) is Reason.LABEL_REFUSED
    assert http.sent == []


def test_an_approval_covers_neither_other_work_nor_private_text(store: AiStore) -> None:
    http = FakeHttp()
    for request in (
        replace(approved(GEMINI), purpose=Purpose.CARDS),
        replace(approved(GEMINI), approval=None),
        replace(approved(GEMINI), parts=[Part("x", TOPIC), Part("y", PRIVATE)]),
    ):
        assert refusal(gateway(store, http), request) is Reason.LABEL_REFUSED
    assert http.sent == []
