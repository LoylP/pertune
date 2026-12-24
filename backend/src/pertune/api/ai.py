"""Settings for AI: joins the private store and the gateway, which cannot see each other."""

import re
import time
from dataclasses import replace
from typing import Annotated, Any
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
from pydantic import AfterValidator, BaseModel, Field, SecretStr, StringConstraints

from pertune.labels import Label
from pertune.llm import (
    DEFAULT_ADDRESSES,
    Call,
    Gateway,
    KeyStore,
    LlmError,
    Model,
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
from pertune.store import AiStore, Database, NewCall, ProviderRow

TRY_PROMPT = "Trả lời bằng một câu tiếng Việt ngắn: vì sao bầu trời có màu xanh?"
TRY_OUTPUT_TOKENS = 1000

# Amounts are millionths of a US dollar; prices are those per million tokens.
Amount = Annotated[int, Field(ge=0, le=10**13)]
Address = Annotated[str, StringConstraints(max_length=500)]
ModelId = Annotated[str, StringConstraints(min_length=1, max_length=300)]


class Problem(BaseModel):
    detail: str


class ProviderView(BaseModel):
    id: str
    kind: ProviderKind
    base_url: str
    enabled: bool
    has_key: bool
    free: bool


class DefaultModel(BaseModel):
    provider_id: str
    model: ModelId


class PriceView(BaseModel):
    input: Amount
    output: Amount


class AiSettings(BaseModel):
    enabled: bool
    monthly_limit: int
    spent: int
    key_store_available: bool
    providers: list[ProviderView]
    default_model: DefaultModel | None
    declared_price: PriceView | None


class AiChange(BaseModel):
    enabled: bool | None = None
    monthly_limit: Amount | None = None


class NewProvider(BaseModel):
    kind: ProviderKind
    base_url: Address | None = None


class ProviderChange(BaseModel):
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


class CheckResult(BaseModel):
    key_confirmed: bool


class ModelView(BaseModel):
    id: str
    name: str
    price: PriceView | None
    on_this_machine: bool


class TryResult(BaseModel):
    prompt: str
    answer: str
    model: str
    seconds: float
    cost: int
    estimated: bool


class UsageLine(BaseModel):
    provider_kind: ProviderKind
    model: str
    purpose: Purpose
    calls: int
    failed: int
    blocked: int
    without_tokens: int
    input_tokens: int
    output_tokens: int
    cost: int
    estimated: bool


class UsageReport(BaseModel):
    month: str
    months: list[str]
    lines: list[UsageLine]


class CallView(BaseModel):
    started_at: str
    purpose: Purpose
    provider_kind: ProviderKind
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

    def refuse(self, call: Call, reason: Reason) -> None:
        self._store.add_refused(_new_call(call), reason)

    def reserve(self, call: Call, amount: int) -> int | None:
        return self._store.reserve(_new_call(call), amount)

    def settle(self, reservation: int, usage: Usage, reason: Reason | None) -> None:
        tokens = (usage.input_tokens, usage.output_tokens)
        self._store.settle(reservation, reason or "ok", usage.cost, usage.estimated, tokens)


def _new_call(call: Call) -> NewCall:
    return NewCall(call.provider, call.model, call.label, call.purpose)


def _to_provider(row: ProviderRow) -> Provider:
    return Provider(
        row.id, ProviderKind(row.kind), row.base_url, row.enabled, row.has_key, row.free
    )


def _model_view(model: Model) -> ModelView:
    price = PriceView(input=model.price.input, output=model.price.output) if model.price else None
    return ModelView(
        id=model.id, name=model.name, price=price, on_this_machine=model.on_this_machine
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
        price = store.declared_price(*default) if default else None
        return AiSettings(
            enabled=store.enabled(),
            monthly_limit=store.monthly_limit(),
            spent=store.spent(),
            key_store_available=keys.available,
            providers=[
                ProviderView.model_validate(row, from_attributes=True) for row in store.providers()
            ],
            default_model=DefaultModel(provider_id=default[0], model=default[1])
            if default
            else None,
            declared_price=PriceView(input=price[0], output=price[1]) if price else None,
        )

    def clean(kind: ProviderKind, address: str) -> str:
        if kind not in (ProviderKind.OLLAMA, ProviderKind.CUSTOM):
            raise LlmError(Reason.ADDRESS_REFUSED)
        return clean_address(address, only_this_machine=kind is ProviderKind.OLLAMA)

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
        if new.base_url is not None:
            address = clean(new.kind, new.base_url)
        elif new.kind in DEFAULT_ADDRESSES:
            address = DEFAULT_ADDRESSES[new.kind]
        else:
            raise LlmError(Reason.ADDRESS_REFUSED)
        store.save_provider(ProviderRow(uuid4().hex, new.kind, address, True, False, False))
        return view()

    @routes.patch("/providers/{provider_id}", operation_id="changeProvider")
    def change_provider(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, change: ProviderChange
    ) -> AiSettings:
        row = find(provider_id)
        if change.base_url is not None:
            address = clean(ProviderKind(row.kind), change.base_url)
            if address != row.base_url:
                # A key belongs to the address it was typed for.
                if row.has_key:
                    keys.delete(_to_provider(row))
                row = replace(row, base_url=address, has_key=False, free=False)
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
            keys.delete(_to_provider(row))
        store.delete_provider(provider_id)
        return view()

    @routes.put("/providers/{provider_id}/key", operation_id="saveKey")
    def save_key(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, new: NewKey
    ) -> AiSettings:
        row = find(provider_id)
        keys.save(_to_provider(row), new.key.get_secret_value())
        # A new key may be on a different plan, so ask again whether it is free.
        store.save_provider(replace(row, has_key=True, free=False))
        return view()

    @routes.put("/providers/{provider_id}/price", operation_id="declarePrice")
    def declare_price(  # pyright: ignore[reportUnusedFunction]
        provider_id: str, price: DeclaredPrice
    ) -> AiSettings:
        find(provider_id)
        store.set_declared_price(provider_id, price.model, (price.input, price.output))
        return view()

    @routes.post("/providers/{provider_id}/check", operation_id="checkProvider")
    def check_provider(provider_id: str) -> CheckResult:  # pyright: ignore[reportUnusedFunction]
        return CheckResult(key_confirmed=llm.check(_to_provider(find(provider_id))))

    @routes.get("/providers/{provider_id}/models", operation_id="listModels")
    def models(provider_id: str) -> list[ModelView]:  # pyright: ignore[reportUnusedFunction]
        return [_model_view(model) for model in llm.models(_to_provider(find(provider_id)))]

    @routes.put("/default-model", operation_id="setDefaultModel")
    def set_default(choice: DefaultModel) -> AiSettings:  # pyright: ignore[reportUnusedFunction]
        find(choice.provider_id)
        store.set_default_model(choice.provider_id, choice.model)
        return view()

    @routes.post("/try", operation_id="tryModel")
    def try_model() -> TryResult:  # pyright: ignore[reportUnusedFunction]
        default = store.default_model()
        if default is None:
            raise HTTPException(404, "default-model-missing")
        provider_id, model = default
        price = store.declared_price(provider_id, model)
        started = time.monotonic()
        answer = llm.complete(
            Request(
                purpose=Purpose.TRY,
                provider=_to_provider(find(provider_id)),
                model=model,
                parts=[Part(TRY_PROMPT, Label.PUBLIC)],
                max_output_tokens=TRY_OUTPUT_TOKENS,
                declared_price=Price(*price) if price else None,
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
        return UsageReport(month=shown, months=months, lines=lines)

    @routes.get("/calls", operation_id="listCalls")
    def calls() -> list[CallView]:  # pyright: ignore[reportUnusedFunction]
        return [CallView.model_validate(row, from_attributes=True) for row in store.recent_calls()]

    return routes
