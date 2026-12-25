"""Settings for AI: joins the private store and the gateway, which cannot see each other."""

import re
import time
from dataclasses import replace
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
from pydantic import AfterValidator, BaseModel, SecretStr, StringConstraints

from pertune.api.models import (
    Amount,
    ModelId,
    Models,
    PriceView,
    available_models,
    known_price,
)
from pertune.labels import Label
from pertune.llm import (
    CATALOG,
    Call,
    CatalogEntry,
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
    Usage,
    clean_address,
)
from pertune.store import AiStore, Database, ModelRow, NewCall, ProviderRow, ReferenceRow

TRY_PROMPT = "Trả lời bằng một câu tiếng Việt ngắn: vì sao bầu trời có màu xanh?"
TRY_OUTPUT_TOKENS = 1000

Address = Annotated[str, StringConstraints(max_length=500)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class Problem(BaseModel):
    detail: str


class CatalogView(BaseModel):
    """What the user may connect, and what to ask for."""

    id: str
    name: str
    key: Literal["required", "optional", "none"]
    key_url: str | None
    # Null when the address is fixed.
    address: str | None
    on_this_machine: bool


class ProviderView(BaseModel):
    id: str
    catalog: str
    name: str
    kind: ProviderKind
    key: Literal["required", "optional", "none"]
    key_url: str | None
    # Whether listing models proves that the key is right.
    confirms_key: bool
    address_can_change: bool
    base_url: str
    enabled: bool
    has_key: bool
    free: bool


class DefaultModel(BaseModel):
    provider_id: str
    model: ModelId


class AiSettings(BaseModel):
    enabled: bool
    monthly_limit: int
    spent: int
    key_store_available: bool
    providers: list[ProviderView]
    catalog: list[CatalogView]
    default_model: DefaultModel | None


class AiChange(BaseModel):
    enabled: bool | None = None
    monthly_limit: Amount | None = None


class NewProvider(BaseModel):
    catalog: str
    name: Name | None = None
    base_url: Address | None = None


class ProviderChange(BaseModel):
    name: Name | None = None
    enabled: bool | None = None
    base_url: Address | None = None
    free: bool | None = None


def _check_key(key: SecretStr) -> SecretStr:
    """Printable ASCII without spaces, so a key can never break out of its header."""
    if not re.fullmatch(r"[!-~]{1,500}", key.get_secret_value()):
        raise ValueError("not a usable key")
    return key


class NewKey(BaseModel):
    key: Annotated[SecretStr, AfterValidator(_check_key)]


class DeclaredPrice(PriceView):
    model: ModelId


class ModelSwitch(BaseModel):
    model: ModelId
    enabled: bool


class TryResult(BaseModel):
    prompt: str
    answer: str
    model: str
    seconds: float
    cost: int
    estimated: bool


class UsageLine(BaseModel):
    provider_name: str
    model: str
    purpose: Purpose
    calls: int
    failed: int
    blocked: int
    without_tokens: int
    input_tokens: int
    output_tokens: int
    cost: int
    # The model ran on this machine.
    local: bool
    estimated: bool


class DayUsage(BaseModel):
    day: str
    tokens: int
    cost: int


class UsageReport(BaseModel):
    month: str
    months: list[str]
    # Days without calls are left out.
    days: list[DayUsage]
    lines: list[UsageLine]


class CallView(BaseModel):
    started_at: str
    purpose: Purpose
    provider_name: str
    model: str
    label: str
    outcome: str
    cost: int
    estimated: bool
    input_tokens: int | None
    output_tokens: int | None


class StoredLedger:
    """Lets the gateway count money and write the log without seeing the database."""

    def __init__(self, store: AiStore) -> None:
        self._store = store

    def ai_enabled(self) -> bool:
        return self._store.enabled()

    def model_enabled(self, provider: Provider, model: str) -> bool:
        return model not in self._store.models_off(provider.id)

    def refuse(self, call: Call, reason: Reason) -> None:
        self._store.add_refused(_new_call(call), reason)

    def reserve(self, call: Call, amount: int) -> int | None:
        return self._store.reserve(_new_call(call), amount)

    def reserve_tokens(self, call: Call, tokens: int, amount: int) -> int | Reason:
        found = self._store.reserve_tokens(_new_call(call), tokens, amount)
        return Reason(found) if isinstance(found, str) else found

    def settle(self, reservation: int, usage: Usage, reason: Reason | None) -> None:
        tokens = (usage.input_tokens, usage.output_tokens)
        self._store.settle(reservation, reason or "ok", usage.cost, usage.estimated, tokens)


def _new_call(call: Call) -> NewCall:
    return NewCall(
        call.provider, call.model, call.label, call.purpose, call.provider_name, call.local
    )


def to_provider(row: ProviderRow) -> Provider:
    return Provider(
        row.id,
        ProviderKind(row.kind),
        row.base_url,
        row.enabled,
        row.has_key,
        row.free,
        row.catalog,
        row.name,
    )


def _provider_view(row: ProviderRow) -> ProviderView:
    entry = to_provider(row).entry
    return ProviderView(
        id=row.id,
        catalog=entry.id,
        name=row.name,
        kind=ProviderKind(row.kind),
        key=entry.key,
        key_url=entry.key_url,
        confirms_key=entry.confirms_key,
        address_can_change=entry.address_can_change,
        base_url=row.base_url,
        enabled=row.enabled,
        has_key=row.has_key,
        free=row.free,
    )


def _catalog_view(entry: CatalogEntry) -> CatalogView:
    return CatalogView(
        id=entry.id,
        name=entry.name,
        key=entry.key,
        key_url=entry.key_url,
        address=(entry.base_url or "") if entry.address_can_change else None,
        on_this_machine=entry.local,
    )


def create_ai_routes(  # noqa: C901
    database: Database, keys: KeyStore, gateway: Gateway | None = None
) -> APIRouter:
    store = AiStore(database)
    llm = gateway or Gateway(StoredLedger(store), keys)
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api/ai", responses=problems)

    def find(provider_id: str) -> ProviderRow:
        row = store.provider(provider_id)
        if row is None:
            raise HTTPException(404, "provider-missing")
        return row

    def view() -> AiSettings:
        default = store.default_model()
        return AiSettings(
            enabled=store.enabled(),
            monthly_limit=store.monthly_limit(),
            spent=store.spent(),
            key_store_available=keys.available,
            providers=[_provider_view(row) for row in store.providers()],
            catalog=[_catalog_view(entry) for entry in CATALOG.values() if not entry.models],
            default_model=DefaultModel(provider_id=default[0], model=default[1])
            if default
            else None,
        )

    def clean(entry: CatalogEntry, address: str | None) -> str:
        if address is None and entry.base_url:
            return entry.base_url
        if address is None or not entry.address_can_change:
            raise LlmError(Reason.ADDRESS_REFUSED)
        return clean_address(address, only_this_machine=entry.local)

    @routes.get("", operation_id="getAi")
    def get_ai() -> AiSettings:  # pyright: ignore[reportUnusedFunction]
        return view()

    @routes.patch("", operation_id="changeAi")
    def change_ai(change: AiChange) -> AiSettings:  # pyright: ignore[reportUnusedFunction]
        if change.enabled is not None:
            store.set_enabled(change.enabled)
        if change.monthly_limit is not None:
            store.set_monthly_limit(change.monthly_limit)
        return view()

    @routes.post("/providers", operation_id="addProvider")
    def add_provider(new: NewProvider) -> AiSettings:  # pyright: ignore[reportUnusedFunction]
        entry = CATALOG.get(new.catalog)
        if entry is None or entry.models:
            raise HTTPException(404, "provider-missing")
        address = clean(entry, new.base_url)
        name = entry.name if entry.base_url else new.name or address.split("/")[2]
        store.save_provider(
            ProviderRow(uuid4().hex, entry.kind, address, True, False, False, entry.id, name)
        )
        return view()

    @routes.patch("/providers/{provider_id}", operation_id="changeProvider")
    def change_provider(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, change: ProviderChange
    ) -> AiSettings:
        row = find(provider_id)
        if change.base_url is not None:
            address = clean(to_provider(row).entry, change.base_url)
            if address != row.base_url:
                # A key belongs to the address it was typed for.
                if row.has_key:
                    keys.delete(to_provider(row))
                row = replace(row, base_url=address, has_key=False, free=False)
                store.forget_models(provider_id)
        if change.name is not None:
            row = replace(row, name=change.name)
        if change.enabled is not None:
            row = replace(row, enabled=change.enabled)
        if change.free is not None:
            row = replace(row, free=change.free)
        store.save_provider(row)
        return view()

    @routes.delete("/providers/{provider_id}", operation_id="deleteProvider")
    def delete_provider(provider_id: str) -> AiSettings:  # pyright: ignore[reportUnusedFunction]
        row = find(provider_id)
        if row.has_key:
            keys.delete(to_provider(row))
        store.delete_provider(provider_id)
        return view()

    @routes.put("/providers/{provider_id}/key", operation_id="saveKey")
    def save_key(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, new: NewKey
    ) -> AiSettings:
        row = find(provider_id)
        keys.save(to_provider(row), new.key.get_secret_value())
        # A new key may be on a different plan, so ask again whether it is free.
        store.save_provider(replace(row, has_key=True, free=False))
        store.forget_models(provider_id)
        return view()

    @routes.put("/providers/{provider_id}/price", operation_id="declarePrice")
    def declare_price(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, price: DeclaredPrice
    ) -> Models:
        find(provider_id)
        store.set_declared_price(provider_id, price.model, (price.input, price.output))
        return available_models(store)

    @routes.put("/providers/{provider_id}/models", operation_id="switchModel")
    def switch_model(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, switch: ModelSwitch
    ) -> Models:
        find(provider_id)
        store.set_model_enabled(provider_id, switch.model, switch.enabled)
        return available_models(store)

    @routes.post("/providers/{provider_id}/connect", operation_id="connectProvider")
    def connect(provider_id: str) -> Models:  # pyright: ignore[reportUnusedFunction]
        """Check the key and load the models. What went wrong is part of the answer."""
        row = find(provider_id)
        try:
            found = llm.connect(to_provider(row))
        except LlmError as error:
            # Switches are read afresh each time, so only remember what the provider said.
            if error.reason not in (Reason.AI_OFF, Reason.PROVIDER_OFF):
                store.save_problem(row, error.reason)
        else:
            store.save_models(
                row,
                [
                    ModelRow(
                        m.id,
                        m.name,
                        (m.price.input, m.price.output) if m.price else None,
                        m.on_this_machine,
                    )
                    for m in found
                ],
            )
        return available_models(store)

    @routes.get("/models", operation_id="listModels")
    def models() -> Models:  # pyright: ignore[reportUnusedFunction]
        return available_models(store)

    @routes.post("/prices", operation_id="refreshPrices")
    def refresh_prices() -> Models:  # pyright: ignore[reportUnusedFunction]
        prices = llm.reference_prices()
        store.save_reference_prices(
            ReferenceRow(
                source,
                model,
                (found.price.input, found.price.output) if found.price else None,
                found.writes_text,
            )
            for source, by_model in prices.items()
            for model, found in by_model.items()
        )
        return available_models(store)

    @routes.put("/default-model", operation_id="setDefaultModel")
    def set_default(choice: DefaultModel) -> AiSettings:  # pyright: ignore[reportUnusedFunction]
        find(choice.provider_id)
        store.set_default_model(choice.provider_id, choice.model)
        return view()

    @routes.post("/try", operation_id="tryModel")
    def try_model(  # pyright: ignore[reportUnusedFunction]
        choice: DefaultModel | None = None,
    ) -> TryResult:
        chosen = (choice.provider_id, choice.model) if choice else store.default_model()
        if chosen is None:
            raise HTTPException(404, "default-model-missing")
        provider_id, model = chosen
        row = find(provider_id)
        price = known_price(store, row, model)
        started = time.monotonic()
        answer = llm.complete(
            Request(
                purpose=Purpose.TRY,
                provider=to_provider(row),
                model=model,
                parts=[Part(TRY_PROMPT, Label.PUBLIC)],
                max_output_tokens=TRY_OUTPUT_TOKENS,
                other_price=Price(*price) if price else None,
            )
        )
        return TryResult(
            prompt=TRY_PROMPT,
            answer=answer.text,
            model=model,
            seconds=round(time.monotonic() - started, 1),
            cost=answer.usage.cost,
            estimated=answer.usage.estimated,
        )

    @routes.get("/usage", operation_id="getUsage")
    def usage(  # pyright: ignore[reportUnusedFunction]
        month: Annotated[str | None, Query(pattern=r"^\d{4}-\d{2}$")] = None,
    ) -> UsageReport:
        months = store.months()
        shown = month or months[0]
        lines = [UsageLine.model_validate(row, from_attributes=True) for row in store.usage(shown)]
        days = [DayUsage.model_validate(d, from_attributes=True) for d in store.usage_by_day(shown)]
        return UsageReport(month=shown, months=months, days=days, lines=lines)

    @routes.get("/calls", operation_id="listCalls")
    def calls() -> list[CallView]:  # pyright: ignore[reportUnusedFunction]
        return [CallView.model_validate(row, from_attributes=True) for row in store.recent_calls()]

    return routes
