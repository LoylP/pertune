"""Every LLM call goes through here: switch, label, price, limit, key, then network."""

import time
from collections.abc import Sequence
from dataclasses import dataclass, replace
from decimal import ROUND_CEILING, Decimal
from enum import StrEnum
from typing import Any, Protocol, cast

from pertune.labels import Label, strictest
from pertune.llm.catalog import list_models, runs_on_this_machine
from pertune.llm.errors import LlmError, Reason
from pertune.llm.http import Http, SafeHttp
from pertune.llm.keys import KeyStore
from pertune.llm.prices import ReferencePrices, read_reference_prices
from pertune.llm.providers import (
    FREE,
    MILLION,
    PRICES_URL,
    Model,
    Price,
    Provider,
    ProviderKind,
    may_receive,
)

# Room for the wrapping each provider adds around the text.
EXTRA_INPUT_TOKENS = 500
PRICES_LAST_SECONDS = 3600
PRICE_LIST_BYTES = 40_000_000


@dataclass(frozen=True)
class Part:
    text: str
    label: Label | None = None


class Purpose(StrEnum):
    """Every job that uses an LLM. Adding one here makes it visible on the usage page."""

    TRY = "try"
    CARDS = "cards"
    STORIES = "stories"
    GRADE = "grade"
    FIELDS = "fields"


@dataclass(frozen=True)
class Approval:
    """The user saw this provider and model and agreed that they get the words about a field."""

    provider_id: str
    base_url: str
    model: str


@dataclass(frozen=True)
class Request:
    purpose: Purpose
    provider: Provider
    model: str
    parts: Sequence[Part]
    max_output_tokens: int
    # Typed by the user or from the public price list. Used only when the provider
    # does not publish its prices.
    other_price: Price | None = None
    seconds: float = 120
    # Lets TOPIC through to one more provider, for work on a field only.
    approval: Approval | None = None


@dataclass(frozen=True)
class Call:
    """What the log keeps about a call. Never what was asked or answered."""

    provider: ProviderKind
    model: str
    label: Label
    purpose: Purpose
    provider_name: str
    # Nothing left this machine. Unknown until the call is let through.
    local: bool = False


@dataclass(frozen=True)
class Usage:
    cost: int
    estimated: bool
    input_tokens: int | None = None
    output_tokens: int | None = None


@dataclass(frozen=True)
class Answer:
    text: str
    usage: Usage


class Ledger(Protocol):
    """Implemented by the caller, so the gateway never touches the main database."""

    def ai_enabled(self) -> bool: ...
    def model_enabled(self, provider: Provider, model: str) -> bool: ...
    def refuse(self, call: Call, reason: Reason) -> None: ...
    def reserve(self, call: Call, amount: int) -> int | None:
        """Set money aside. None when the monthly limit does not allow it."""
        ...

    def settle(self, reservation: int, usage: Usage, reason: Reason | None) -> None: ...


class Gateway:
    def __init__(
        self,
        ledger: Ledger,
        keys: KeyStore,
        http: Http | None = None,
    ) -> None:
        self._ledger = ledger
        self._keys = keys
        self._http = http or SafeHttp()
        self._prices: dict[tuple[str, str], tuple[float, dict[str, Price | None]]] = {}

    def models(self, provider: Provider) -> list[Model]:
        self._require_on(provider)
        models = list_models(self._http, provider, self._key(provider))
        self._prices[provider.id, provider.base_url] = (
            time.monotonic(),
            {model.id: model.price for model in models},
        )
        return models

    def connect(self, provider: Provider) -> list[Model]:
        """Check the key where that is possible, for free, then list the models."""
        self._require_on(provider)
        if provider.kind is ProviderKind.OPENROUTER:
            # Its model list is public, so only this address proves the key.
            url = f"{provider.base_url}/key"
            self._http.request("GET", url, key=self._key(provider))
        return self.models(provider)

    def reference_prices(self) -> ReferencePrices:
        """Public prices for everyone. Says nothing about who asks or what they use."""
        if not self._ledger.ai_enabled():
            raise LlmError(Reason.AI_OFF)
        data = self._http.request("GET", PRICES_URL, seconds=60, max_bytes=PRICE_LIST_BYTES)
        return read_reference_prices(data)

    def complete(self, request: Request) -> Answer:
        label = strictest(part.label for part in request.parts)
        provider = request.provider
        name = provider.name or provider.entry.name
        call = Call(provider.kind, request.model, label, request.purpose, name)
        size = len("".join(part.text for part in request.parts).encode())
        try:
            price, local = self._admit(request, label)
            key = self._key(request.provider)
            # A token is at least one byte, so this is never too low.
            most = price.cost(size + EXTRA_INPUT_TOKENS, request.max_output_tokens)
            reservation = self._ledger.reserve(replace(call, local=local), most)
            if reservation is None:
                raise LlmError(Reason.OVER_LIMIT)
        except LlmError as error:
            self._ledger.refuse(call, error.reason)
            raise

        try:
            data = self._send(request, label, price, key)
        except LlmError as error:
            cost = most if error.may_have_cost else 0
            self._ledger.settle(reservation, Usage(cost, estimated=cost > 0), error.reason)
            raise
        usage = _usage(data, price, most)
        text, problem = _text(data)
        self._ledger.settle(reservation, usage, problem)
        if problem is not None:
            raise LlmError(problem, may_have_cost=True)
        return Answer(text, usage)

    def _admit(self, request: Request, label: Label) -> tuple[Price, bool]:
        """The price, and whether the model runs on this machine."""
        provider = request.provider
        self._require_on(provider)
        if not self._ledger.model_enabled(provider, request.model):
            raise LlmError(Reason.MODEL_OFF)
        # First without asking anyone: could this kind of provider ever receive it?
        approved = _approved(request, label)
        if not approved and not may_receive(label, provider.kind, on_this_machine=True):
            raise LlmError(Reason.LABEL_REFUSED)
        local = runs_on_this_machine(self._http, provider, request.model)
        if not approved and not may_receive(label, provider.kind, on_this_machine=local):
            raise LlmError(Reason.LABEL_REFUSED)
        if local:
            return FREE, True
        if provider.kind is ProviderKind.OPENROUTER:
            price = self._listed_price(provider, request.model)
        else:
            price = FREE if provider.free else request.other_price
        if price is None:
            raise LlmError(Reason.PRICE_UNKNOWN)
        return price, provider.entry.local and provider.kind is not ProviderKind.OLLAMA

    def _require_on(self, provider: Provider) -> None:
        if not self._ledger.ai_enabled():
            raise LlmError(Reason.AI_OFF)
        if not provider.enabled:
            raise LlmError(Reason.PROVIDER_OFF)

    def _key(self, provider: Provider) -> str | None:
        if provider.has_key:
            return self._keys.read(provider)
        if provider.entry.key == "required":
            raise LlmError(Reason.KEY_MISSING)
        return None

    def _listed_price(self, provider: Provider, model: str) -> Price | None:
        known = self._prices.get((provider.id, provider.base_url))
        if known is None or time.monotonic() - known[0] > PRICES_LAST_SECONDS:
            self.models(provider)
            known = self._prices[provider.id, provider.base_url]
        if model not in known[1]:
            raise LlmError(Reason.MODEL_MISSING)
        return known[1][model]

    def _send(
        self, request: Request, label: Label, price: Price, key: str | None
    ) -> dict[str, Any]:
        provider = request.provider
        text = "\n\n".join(part.text for part in request.parts)
        body: dict[str, Any] = {
            "model": request.model,
            "messages": [{"role": "user", "content": text}],
            provider.entry.max_tokens_field: request.max_output_tokens,
        }
        if provider.kind is ProviderKind.OPENROUTER:
            # Without this, routing may pick someone dearer than the listed price.
            body["provider"] = {
                "max_price": {
                    "prompt": price.input / MILLION,
                    "completion": price.output / MILLION,
                }
            }
            if label is not Label.PUBLIC:
                body["provider"] |= {"zdr": True, "data_collection": "deny"}
        version = "/v1" if provider.kind is ProviderKind.OLLAMA else ""
        url = f"{provider.base_url}{version}/chat/completions"
        return self._http.request("POST", url, key=key, body=body, seconds=request.seconds)


def _approved(request: Request, label: Label) -> bool:
    """The address counts too, so an approval ends when a provider is pointed elsewhere."""
    asked = Approval(request.provider.id, request.provider.base_url, request.model)
    return label is Label.TOPIC and request.purpose is Purpose.FIELDS and request.approval == asked


def _usage(data: dict[str, Any], price: Price, most: int) -> Usage:
    raw: Any = data.get("usage")
    usage = cast(dict[str, Any], raw) if isinstance(raw, dict) else {}
    sent, total = _count(usage.get("prompt_tokens")), _count(usage.get("total_tokens"))
    written = _count(usage.get("completion_tokens"))
    if sent is not None and total is not None:
        # Some providers count hidden reasoning only in the total.
        written = max(written or 0, total - sent)
    reported = usage.get("cost")
    if isinstance(reported, int | float) and not isinstance(reported, bool) and reported >= 0:
        cost = (Decimal(str(reported)) * MILLION).to_integral_value(ROUND_CEILING)
        return Usage(int(cost), False, sent, written)
    if price == FREE:
        return Usage(0, False, sent, written)
    if sent is None or written is None:
        return Usage(most, True, sent, written)
    return Usage(price.cost(sent, written), True, sent, written)


def _count(value: object) -> int | None:
    is_count = isinstance(value, int) and not isinstance(value, bool) and value >= 0
    return value if is_count else None  # pyright: ignore[reportReturnType]


def _text(data: dict[str, Any]) -> tuple[str, Reason | None]:
    try:
        choice = data["choices"][0]
        text = choice["message"].get("content")
        cut = choice.get("finish_reason") == "length"
    except (KeyError, IndexError, TypeError, AttributeError):
        return "", Reason.BAD_ANSWER
    if isinstance(text, str) and text.strip():
        return text, None
    return "", Reason.ANSWER_CUT if cut else Reason.BAD_ANSWER
