"""Provider kinds, prices, and which data each destination may receive."""

import json
from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import Any, Literal

from pertune.labels import Label

MILLION = 1_000_000


class ProviderKind(StrEnum):
    """How to treat a provider. Everything without special rules is CUSTOM."""

    GEMINI = "gemini"
    OPENROUTER = "openrouter"
    OLLAMA = "ollama"
    CUSTOM = "custom"
    # The program the user installed and signed in to. What it gets goes to Anthropic.
    CLAUDE_CODE = "claude-code"


@dataclass(frozen=True)
class CatalogEntry:
    """A provider the user can connect. Adding one is adding a line to providers.json."""

    id: str
    name: str
    base_url: str | None = None
    kind: ProviderKind = ProviderKind.CUSTOM
    key: Literal["required", "optional", "none"] = "required"
    key_url: str | None = None
    # Runs on this machine, so its address can be changed but only to this machine.
    local: bool = False
    # False when the provider lists models even for a wrong key.
    confirms_key: bool = True
    models_path: str = "/models"
    max_tokens_field: str = "max_tokens"
    # Its name in the public price list.
    prices: str | None = None
    # [what the provider calls it, name], for a provider that has no list to ask for.
    models: Sequence[tuple[str, str]] = ()

    @property
    def address_can_change(self) -> bool:
        return self.local or self.base_url is None


def _read_catalog() -> tuple[str, dict[str, CatalogEntry]]:
    data: dict[str, Any] = json.loads(Path(__file__).with_name("providers.json").read_text("utf-8"))
    entries = [
        CatalogEntry(kind=ProviderKind(item.pop("kind", ProviderKind.CUSTOM)), **item)
        for item in data["providers"]
    ]
    # Any other OpenAI-compatible service; the user types its name and address.
    entries.append(CatalogEntry("custom", "Hãng khác", key="optional", confirms_key=False))
    return data["prices_url"], {entry.id: entry for entry in entries}


PRICES_URL, CATALOG = _read_catalog()


@dataclass(frozen=True)
class Provider:
    id: str
    kind: ProviderKind
    base_url: str
    enabled: bool = True
    has_key: bool = False
    # The user declared that this provider does not charge.
    free: bool = False
    catalog: str = ""
    name: str = ""

    @property
    def entry(self) -> CatalogEntry:
        # An entry may disappear from the file in a later version.
        return CATALOG.get(self.catalog or self.kind) or CATALOG["custom"]


@dataclass(frozen=True)
class Price:
    """Millionths of a US dollar per million tokens."""

    input: int
    output: int

    def cost(self, input_tokens: int, output_tokens: int) -> int:
        """Millionths of a US dollar, rounded up."""
        total = input_tokens * self.input + output_tokens * self.output
        return -(-total // MILLION)


FREE = Price(0, 0)


@dataclass(frozen=True)
class Model:
    id: str
    name: str
    price: Price | None = None
    # False means the data leaves this machine, or that we could not make sure.
    on_this_machine: bool = False


def may_receive(label: Label, kind: ProviderKind, *, on_this_machine: bool) -> bool:
    if kind is ProviderKind.CLAUDE_CODE:
        # Only what the user approved each time, which is checked in another place.
        return False
    match label:
        case Label.PUBLIC:
            return True
        case Label.TOPIC:
            return kind is ProviderKind.OPENROUTER or (
                kind is ProviderKind.OLLAMA and on_this_machine
            )
        case Label.PRIVATE:
            return False
