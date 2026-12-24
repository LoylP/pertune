"""Which models can be used right now, and why the others cannot. Asks nobody."""

import time
from enum import StrEnum
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from pertune.llm import CATALOG, Reason
from pertune.store import AiStore, ProviderRow, ReferenceRow

STALE_SECONDS = 3600
PRICES_STALE_SECONDS = 24 * 3600

# Amounts are millionths of a US dollar; prices are those per million tokens.
Amount = Annotated[int, Field(ge=0, le=10**13)]
ModelId = Annotated[str, StringConstraints(min_length=1, max_length=300)]


class PriceView(BaseModel):
    input: Amount
    output: Amount


class PriceSource(StrEnum):
    PROVIDER = "provider"
    USER = "user"
    REFERENCE = "reference"
    # Counts against a subscription the user already pays for.
    PLAN = "plan"


class ModelView(BaseModel):
    id: str
    name: str
    price: PriceView | None
    price_source: PriceSource | None
    on_this_machine: bool
    enabled: bool
    # None: it can be used.
    problem: Reason | None


class ProviderModels(BaseModel):
    provider_id: str
    name: str
    # Stops every model of this provider.
    problem: Reason | None
    # Never asked, asked long ago, or the last time failed.
    stale: bool
    loaded: bool
    models: list[ModelView]


class Models(BaseModel):
    providers: list[ProviderModels]
    prices_at: float | None
    prices_stale: bool


def known_price(store: AiStore, row: ProviderRow, model: str) -> tuple[int, int] | None:
    """What the gateway may use when the provider does not publish prices."""
    declared = store.declared_price(row.id, model)
    if declared:
        return declared
    reference = _references(store, row).get(_plain(model))
    return reference.price if reference else None


def available_models(store: AiStore) -> Models:
    enabled = store.enabled()
    prices_at = store.reference_prices_at()
    has_budget = store.monthly_limit() > 0
    return Models(
        providers=[_provider(store, row, enabled, has_budget) for row in store.providers()],
        prices_at=prices_at,
        prices_stale=enabled and _older(prices_at, PRICES_STALE_SECONDS),
    )


def _provider(
    store: AiStore, row: ProviderRow, ai_enabled: bool, has_budget: bool
) -> ProviderModels:
    problem = _provider_problem(row, ai_enabled)
    can_ask = problem not in (Reason.AI_OFF, Reason.PROVIDER_OFF, Reason.KEY_MISSING)
    declared, off = store.declared_prices(row.id), store.models_off(row.id)
    references = _references(store, row)
    models: list[ModelView] = []
    for model in store.models(row.id):
        reference = references.get(_plain(model.model))
        if reference and not reference.writes_text:
            continue
        price, source = model.price, PriceSource.PROVIDER
        if row.kind == "claude-code":
            source = PriceSource.PLAN
        if price is None and row.free and row.kind != "openrouter":
            price, source = (0, 0), PriceSource.USER
        if price is None and row.kind != "openrouter":
            price, source = declared.get(model.model), PriceSource.USER
            if price is None and reference:
                price, source = reference.price, PriceSource.REFERENCE
        enabled = model.model not in off
        models.append(
            ModelView(
                id=model.model,
                name=model.name,
                price=PriceView(input=price[0], output=price[1]) if price else None,
                price_source=source if price else None,
                on_this_machine=model.on_this_machine,
                enabled=enabled,
                problem=problem or _model_problem(enabled, price, has_budget),
            )
        )
    return ProviderModels(
        provider_id=row.id,
        name=row.name,
        problem=problem,
        stale=can_ask and (row.problem is not None or _older(row.loaded_at, STALE_SECONDS)),
        loaded=row.loaded_at is not None,
        models=models,
    )


def _provider_problem(row: ProviderRow, ai_enabled: bool) -> Reason | None:
    if not ai_enabled:
        return Reason.AI_OFF
    if not row.enabled:
        return Reason.PROVIDER_OFF
    if not row.has_key and CATALOG.get(row.catalog, CATALOG["custom"]).key == "required":
        return Reason.KEY_MISSING
    return Reason(row.problem) if row.problem else None


def _model_problem(enabled: bool, price: tuple[int, int] | None, has_budget: bool) -> Reason | None:
    if not enabled:
        return Reason.MODEL_OFF
    if price is None:
        return Reason.PRICE_UNKNOWN
    if any(price) and not has_budget:
        return Reason.OVER_LIMIT
    return None


def _references(store: AiStore, row: ProviderRow) -> dict[str, ReferenceRow]:
    source = CATALOG.get(row.catalog, CATALOG["custom"]).prices
    return store.reference_prices(source) if source else {}


def _plain(model: str) -> str:
    return model.removeprefix("models/")  # how Gemini writes its names


def _older(moment: float | None, seconds: int) -> bool:
    # abs: a clock set back must not freeze an old list.
    return moment is None or abs(time.time() - moment) > seconds
