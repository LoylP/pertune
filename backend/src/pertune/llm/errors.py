from dataclasses import dataclass
from enum import StrEnum


@dataclass(frozen=True)
class Usage:
    cost: int
    estimated: bool
    input_tokens: int | None = None
    output_tokens: int | None = None


class Reason(StrEnum):
    """Why a call did not work. Fixed words only, never text from a provider."""

    # Refused before anything was sent
    AI_OFF = "ai-off"
    PROVIDER_OFF = "provider-off"
    MODEL_OFF = "model-off"
    LABEL_REFUSED = "label-refused"
    PRICE_UNKNOWN = "price-unknown"
    OVER_LIMIT = "over-limit"
    KEY_MISSING = "key-missing"
    KEY_STORE_UNAVAILABLE = "key-store-unavailable"
    ADDRESS_REFUSED = "address-refused"
    # Private data that the user did not approve, or not this way
    NOT_APPROVED = "not-approved"
    TOKEN_LIMIT = "token-limit"  # noqa: S105
    # Failed at the provider
    BAD_KEY = "bad-key"
    NO_CREDIT = "no-credit"
    MODEL_MISSING = "model-missing"
    RATE_LIMITED = "rate-limited"
    UNREACHABLE = "unreachable"
    INTERRUPTED = "interrupted"
    PROVIDER_ERROR = "provider-error"
    BAD_ANSWER = "bad-answer"
    ANSWER_CUT = "answer-cut"
    # Claude Code on this machine
    CLAUDE_MISSING = "claude-missing"
    CLAUDE_SIGNED_OUT = "claude-signed-out"
    CLAUDE_PLAN_LIMIT = "claude-plan-limit"
    CLAUDE_ODD = "claude-odd"
    # The user pressed stop
    STOPPED = "stopped"


class LlmError(Exception):
    def __init__(
        self, reason: Reason, *, may_have_cost: bool = False, usage: Usage | None = None
    ) -> None:
        super().__init__(reason.value)
        self.reason = reason
        # True when the provider may have charged for the call anyway.
        self.may_have_cost = may_have_cost
        self.usage = usage
