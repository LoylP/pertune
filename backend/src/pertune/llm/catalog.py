"""Ask a provider which models it has, what they cost and where they run."""

from decimal import ROUND_CEILING, Decimal, InvalidOperation
from typing import Any

from pertune.llm.errors import LlmError, Reason
from pertune.llm.http import Http
from pertune.llm.providers import FREE, MILLION, Model, Price, Provider, ProviderKind


def list_models(http: Http, provider: Provider, key: str | None) -> list[Model]:
    if provider.kind is ProviderKind.OLLAMA:
        entries = _entries(http.request("GET", f"{provider.base_url}/api/tags"), "models")
        models = [_ollama_model(http, provider, str(entry.get("name", ""))) for entry in entries]
    else:
        url = f"{provider.base_url}{provider.entry.models_path}"
        entries = _entries(http.request("GET", url, key=key), "data")
        models = [
            Model(
                id=str(entry.get("id", "")),
                name=str(entry.get("name") or entry.get("display_name") or entry.get("id", "")),
                price=_openrouter_price(entry)
                if provider.kind is ProviderKind.OPENROUTER
                else None,
            )
            for entry in entries
            if _writes_text(entry)
        ]
    return sorted((m for m in models if m.id), key=lambda model: model.name.lower())


def runs_on_this_machine(http: Http, provider: Provider, model: str) -> bool:
    """Ollama also offers models that run on its servers. When unsure, say no."""
    if provider.kind is not ProviderKind.OLLAMA or model.lower().endswith("cloud"):
        return False
    try:
        details = http.request("POST", f"{provider.base_url}/api/show", body={"model": model})
    except LlmError as error:
        if error.reason in (Reason.UNREACHABLE, Reason.MODEL_MISSING):
            raise  # nothing can be sent anyway, so tell the user the real problem
        return False
    return (
        bool(details.get("model_info"))
        and not details.get("remote_host")
        and not details.get("remote_model")
    )


def _ollama_model(http: Http, provider: Provider, name: str) -> Model:
    try:
        local = runs_on_this_machine(http, provider, name)
    except LlmError:
        local = False
    return Model(id=name, name=name, price=FREE if local else None, on_this_machine=local)


def _entries(data: dict[str, Any], field: str) -> list[dict[str, Any]]:
    entries = data.get(field)
    if not isinstance(entries, list):
        return []
    return [entry for entry in entries if isinstance(entry, dict)]  # pyright: ignore


def _writes_text(entry: dict[str, Any]) -> bool:
    architecture = entry.get("architecture")
    if not isinstance(architecture, dict):
        return True
    return "text" in (architecture.get("output_modalities") or ["text"])  # pyright: ignore


def _openrouter_price(entry: dict[str, Any]) -> Price | None:
    """The highest listed price: some models cost more for long input or at some hours."""
    pricing: Any = entry.get("pricing")
    if not isinstance(pricing, dict):
        return None
    try:
        levels: list[Any] = [pricing, *(pricing.get("overrides") or [])]  # pyright: ignore
        if Decimal(str(pricing.get("request") or 0)) != 0:  # pyright: ignore
            return None
        highest = [
            max(Decimal(str(level[side])) for level in levels if side in level)
            for side in ("prompt", "completion")
        ]
        lowest = min(Decimal(str(pricing[side])) for side in ("prompt", "completion"))  # pyright: ignore
    except (InvalidOperation, KeyError, TypeError, ValueError):
        return None
    # -1 marks a router whose price depends on the model it picks.
    if lowest < 0 or not all(price.is_finite() for price in highest):
        return None
    prompt, completion = (
        int((price * MILLION * MILLION).to_integral_value(ROUND_CEILING)) for price in highest
    )
    return Price(prompt, completion)
