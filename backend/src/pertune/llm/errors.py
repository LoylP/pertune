from enum import StrEnum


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
    NOT_INSTALLED = "not-installed"
    NOT_SIGNED_IN = "not-signed-in"
    # Failed at the provider
    PLAN_LIMIT = "plan-limit"
    BAD_KEY = "bad-key"
    NO_CREDIT = "no-credit"
    MODEL_MISSING = "model-missing"
    RATE_LIMITED = "rate-limited"
    UNREACHABLE = "unreachable"
    INTERRUPTED = "interrupted"
    PROVIDER_ERROR = "provider-error"
    BAD_ANSWER = "bad-answer"
    ANSWER_CUT = "answer-cut"


class LlmError(Exception):
    def __init__(self, reason: Reason, *, may_have_cost: bool = False) -> None:
        super().__init__(reason.value)
        self.reason = reason
        # True when the provider may have charged for the call anyway.
        self.may_have_cost = may_have_cost
