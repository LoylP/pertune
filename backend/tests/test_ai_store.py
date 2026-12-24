from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

import pytest

from pertune.store import AiStore, Database, ModelRow, NewCall, ProviderRow
from pertune.store import ai as ai_module
from pertune.store.migrations import MIGRATIONS

CALL = NewCall("custom", "m", "public", "try")


@pytest.fixture
def store(tmp_path: Path) -> AiStore:
    return AiStore(Database(tmp_path))


def test_nothing_may_be_spent_until_the_user_says_so(store: AiStore) -> None:
    assert store.enabled()
    assert store.monthly_limit() == 0
    assert store.reserve(CALL, 1) is None
    assert store.reserve(CALL, 0) is not None


def test_calls_at_once_cannot_share_the_last_of_the_limit(store: AiStore) -> None:
    store.set_monthly_limit(100)
    with ThreadPoolExecutor(8) as pool:
        calls = [pool.submit(store.reserve, CALL, 60) for _ in range(8)]
        results = [call.result() for call in calls]
    assert len([result for result in results if result is not None]) == 1
    assert store.spent() == 60


def test_settling_frees_what_was_not_used(store: AiStore) -> None:
    store.set_monthly_limit(100)
    call = store.reserve(CALL, 90)
    assert call is not None
    store.settle(call, "ok", 10, True, (1, 2))
    assert store.spent() == 10
    assert store.reserve(CALL, 90) is not None


def test_a_new_month_starts_at_zero_and_keeps_history(
    store: AiStore, monkeypatch: pytest.MonkeyPatch
) -> None:
    class Clock(datetime):
        current = datetime(2027, 1, 31, 23, 59)

        @classmethod
        def now(cls, tz: object = None) -> datetime:
            return cls.current

    monkeypatch.setattr(ai_module, "datetime", Clock)
    store.set_monthly_limit(100)
    assert store.reserve(CALL, 100) is not None
    assert store.reserve(CALL, 1) is None
    Clock.current = datetime(2027, 2, 1, 0, 0)
    assert store.spent() == 0
    assert store.reserve(CALL, 100) is not None
    assert len(store.recent_calls()) == 2


def test_deleting_a_provider_clears_the_default_model_and_prices(store: AiStore) -> None:
    row = ProviderRow("p1", "custom", "https://ai.example", True, False, False)
    store.save_provider(row)
    store.set_default_model("p1", "m")
    store.set_declared_price("p1", "m", (1, 2))
    store.delete_provider("p1")
    assert store.default_model() is None
    assert store.declared_price("p1", "m") is None


def test_usage_adds_up_by_model_and_job(store: AiStore) -> None:
    store.set_monthly_limit(1000)
    other = NewCall("ollama", "small", "public", "try")

    def finish(
        call: NewCall, outcome: str, cost: int, tokens: tuple[int | None, int | None]
    ) -> None:
        reserved = store.reserve(call, 100)
        assert reserved is not None
        store.settle(reserved, outcome, cost, False, tokens)

    finish(CALL, "ok", 10, (100, 20))
    finish(CALL, "ok", 5, (50, 10))
    finish(CALL, "interrupted", 100, (None, None))
    store.add_refused(CALL, "over-limit")
    finish(other, "ok", 0, (7, 3))

    month = store.months()[0]
    first, second = store.usage(month)
    assert (first.model, first.calls, first.failed, first.blocked) == ("m", 3, 1, 1)
    assert (first.input_tokens, first.output_tokens, first.without_tokens) == (150, 30, 1)
    assert first.cost == 115
    assert (second.model, second.calls, second.cost) == ("small", 1, 0)
    assert store.spent() == first.cost + second.cost
    assert store.usage("2001-01") == []


def test_calls_from_the_previous_version_are_sorted_correctly(tmp_path: Path) -> None:
    old = Database(tmp_path, MIGRATIONS[:2])
    with old.transaction() as db:
        for outcome in ("ok", "over-limit"):
            db.execute(
                """INSERT INTO llm_calls (started_at, month, provider_kind, model, label, outcome,
                   cost, estimated) VALUES ('t', '2026-12', 'custom', 'm', 'public', ?, 0, 0)""",
                (outcome,),
            )
    (line,) = AiStore(Database(tmp_path)).usage("2026-12")
    assert (line.calls, line.blocked, line.purpose) == (1, 1, "try")


def test_everything_from_the_previous_version_survives(tmp_path: Path) -> None:
    old = Database(tmp_path, MIGRATIONS[:3])
    with old.transaction() as db:
        for kind in ("gemini", "custom"):
            db.execute(
                "INSERT INTO providers VALUES (?, ?, 'https://ai.example/v1', 1, 1, 0)",
                (kind, kind),
            )
        db.execute("INSERT INTO declared_prices VALUES ('gemini', 'm', 1, 2)")
        db.execute("INSERT INTO settings VALUES ('default_provider', 'gemini')")
        db.execute("INSERT INTO settings VALUES ('default_model', 'm')")
        db.execute(
            """INSERT INTO llm_calls (started_at, month, provider_kind, model, label, outcome,
               cost, estimated) VALUES ('t', '2026-12', 'gemini', 'm', 'public', 'ok', 0, 0)"""
        )
    store = AiStore(Database(tmp_path))
    gemini, custom = store.providers()
    assert (gemini.catalog, gemini.name, gemini.has_key) == ("gemini", "Gemini", True)
    assert (custom.catalog, custom.name) == ("custom", "https://ai.example/v1")
    assert store.default_model() == ("gemini", "m")
    assert store.declared_price("gemini", "m") == (1, 2)
    assert store.usage("2026-12")[0].provider_name == "Gemini"


def test_a_late_answer_for_an_old_address_is_ignored(store: AiStore) -> None:
    asked = ProviderRow("p1", "custom", "https://one.example", True, False, False)
    store.save_provider(asked)
    store.save_provider(ProviderRow("p1", "custom", "https://two.example", True, False, False))
    store.save_models(asked, [ModelRow("m", "m", None, False)])
    store.save_problem(asked, "bad-key")
    assert store.models("p1") == []
    assert store.providers()[0].problem is None
    store.delete_provider("p1")
    store.save_models(asked, [ModelRow("m", "m", None, False)])
