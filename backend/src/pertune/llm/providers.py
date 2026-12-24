"""Provider kinds, prices, and which data each destination may receive."""

from dataclasses import dataclass
from enum import StrEnum

from pertune.labels import Label

MILLION = 1_000_000


class ProviderKind(StrEnum):
    GEMINI = "gemini"
    OPENROUTER = "openrouter"
    OLLAMA = "ollama"
    CUSTOM = "custom"


# Starting addresses. Only Ollama's and custom ones can be changed, because the
# rules below depend on knowing who receives the data.
DEFAULT_ADDRESSES = {
    ProviderKind.GEMINI: "https://generativelanguage.googleapis.com/v1beta/openai",
    ProviderKind.OPENROUTER: "https://openrouter.ai/api/v1",
    ProviderKind.OLLAMA: "http://127.0.0.1:11434",
}


@dataclass(frozen=True)
class Provider:
    id: str
    kind: ProviderKind
    base_url: str
    enabled: bool = True
    has_key: bool = False
    # The user declared that this provider does not charge.
    free: bool = False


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
    match label:
        case Label.PUBLIC:
            return True
        case Label.TOPIC:
            return kind is ProviderKind.OPENROUTER or (
                kind is ProviderKind.OLLAMA and on_this_machine
            )
        case Label.PRIVATE:
            return False
