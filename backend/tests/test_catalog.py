from typing import Any

import pytest

from pertune.labels import Label
from pertune.llm import CATALOG, Price, ProviderKind, clean_address
from pertune.llm.prices import read_reference_prices
from pertune.llm.providers import may_receive


def test_every_entry_can_be_connected() -> None:
    assert len(CATALOG) == 20
    for entry in CATALOG.values():
        # No address: the user's own. And a program on this computer, not connected with a key.
        if entry.id in ("custom", "claude-code"):
            continue
        assert entry.base_url
        assert clean_address(entry.base_url, only_this_machine=entry.local) == entry.base_url
        assert entry.local or entry.base_url.startswith("https://")
        assert entry.local or (entry.key_url or "").startswith("https://")


def test_only_openrouter_and_ollama_have_special_data_rules() -> None:
    kinds = {entry.id: entry.kind for entry in CATALOG.values()}
    for name, kind in kinds.items():
        gets_topic = may_receive(Label.TOPIC, kind, on_this_machine=True)
        assert gets_topic is (name in ("openrouter", "ollama")), name
        assert not may_receive(Label.PRIVATE, kind, on_this_machine=True)
    assert kinds["openai"] is ProviderKind.CUSTOM


def price(cost: Any, output: Any = None) -> Any:
    model: dict[str, Any] = {"cost": cost, "modalities": {"output": output or ["text"]}}
    found = read_reference_prices({"openai": {"models": {"m": model}}})["openai"]["m"]
    return found.price, found.writes_text


def test_the_dearest_listed_price_counts() -> None:
    tiers = {"input": 1, "output": 2, "tiers": [{"input": 3}], "context_over_200k": {"output": 5}}
    assert price(tiers) == (Price(3_000_000, 5_000_000), True)
    assert price({"input": 0.1, "output": 2, "reasoning": 7}) == (Price(100_000, 7_000_000), True)


def test_what_does_not_write_text_is_recognized() -> None:
    assert price({"input": 1, "output": 2}, ["audio"])[1] is False
    assert price({"input": 1, "output": 0}) == (None, False)


@pytest.mark.parametrize(
    "cost",
    [None, {}, "5", {"input": 1}, {"input": 0, "output": 0}, {"input": -1, "output": 2}]
    + [
        {"input": "x", "output": 2},
        {"input": 1, "output": float("nan")},
        {"input": [], "output": 1},
    ],
)
def test_a_strange_or_zero_price_is_unknown(cost: Any) -> None:
    assert price(cost) == (None, True)


@pytest.mark.parametrize("data", [{}, {"openai": []}, {"openai": {"models": [1]}}])
def test_a_strange_price_list_is_empty(data: dict[str, Any]) -> None:
    assert not any(read_reference_prices(data).values())
