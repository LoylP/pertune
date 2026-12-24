"""Read the public price list. Its content only ever becomes numbers, never addresses."""

from dataclasses import dataclass
from decimal import ROUND_CEILING, Decimal, InvalidOperation
from typing import Any, cast

from pertune.llm.providers import CATALOG, MILLION, Price


@dataclass(frozen=True)
class ReferencePrice:
    # None: unknown, or listed as free, which only the user can confirm.
    price: Price | None
    writes_text: bool


# By name in the price list, then by model.
type ReferencePrices = dict[str, dict[str, ReferencePrice]]


def read_reference_prices(data: dict[str, Any]) -> ReferencePrices:
    wanted = [entry.prices for entry in CATALOG.values() if entry.prices]
    return {
        source: {name: _read(model) for name, model in _dict(_dict(data, source), "models").items()}
        for source in wanted
    }


def _read(model: object) -> ReferencePrice:
    outputs = _dict(model, "modalities").get("output")
    cost = _dict(model, "cost")
    writes_text = not isinstance(outputs, list) or "text" in outputs
    tiers = cost.get("tiers")
    levels = [cost, _dict(cost, "context_over_200k")]
    levels += cast(list[Any], tiers) if isinstance(tiers, list) else []
    try:
        price = Price(
            _highest(levels, "input"),
            max(_highest(levels, "output"), _highest(levels, "reasoning", missing=0)),
        )
    except (InvalidOperation, ValueError):
        return ReferencePrice(None, writes_text)
    if price.output == 0:
        # Charging only for what goes in means it computes numbers, not text.
        return ReferencePrice(None, writes_text and price.input == 0)
    return ReferencePrice(price, writes_text)


def _highest(levels: list[Any], side: str, missing: int | None = None) -> int:
    """In millionths of a dollar. Some models cost more for long input."""
    amounts = [
        Decimal(str(amounts[side])) * MILLION
        for amounts in (cast(dict[str, Any], level) for level in levels if isinstance(level, dict))
        if side in amounts
    ]
    if not amounts and missing is not None:
        return missing
    if not amounts or any(not amount.is_finite() or amount < 0 for amount in amounts):
        raise ValueError(side)
    return int(max(amounts).to_integral_value(ROUND_CEILING))


def _dict(data: object, field: str) -> dict[str, Any]:
    value = cast(dict[str, Any], data).get(field) if isinstance(data, dict) else None
    return cast(dict[str, Any], value) if isinstance(value, dict) else {}
