"""One JSON request to a provider. No redirects, proxies, retries or raw errors."""

import json
from typing import Any, Protocol, cast

from pertune.llm.errors import LlmError, Reason
from pertune.net import Fault, NetError, send

MAX_BYTES = 10_000_000

# What went wrong on the way, and whether the provider may have charged anyway.
FAULTS = {
    Fault.ADDRESS_REFUSED: (Reason.ADDRESS_REFUSED, False),
    Fault.UNREACHABLE: (Reason.UNREACHABLE, False),
    Fault.INTERRUPTED: (Reason.INTERRUPTED, True),
    Fault.TOO_BIG: (Reason.BAD_ANSWER, True),
}


class Http(Protocol):
    def request(
        self,
        method: str,
        url: str,
        *,
        key: str | None = None,
        body: dict[str, Any] | None = None,
        seconds: float = 20,
        max_bytes: int | None = None,
    ) -> dict[str, Any]: ...


class SafeHttp:
    def __init__(self, max_bytes: int = MAX_BYTES) -> None:
        self._max_bytes = max_bytes

    def request(
        self,
        method: str,
        url: str,
        *,
        key: str | None = None,
        body: dict[str, Any] | None = None,
        seconds: float = 20,
        max_bytes: int | None = None,
    ) -> dict[str, Any]:
        headers = {"Accept": "application/json", "User-Agent": "pertune"}
        if key is not None:
            headers["Authorization"] = f"Bearer {key}"
        content = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            content = json.dumps(body).encode()
        try:
            response = send(
                method,
                url,
                headers=headers,
                content=content,
                seconds=seconds,
                max_bytes=max_bytes or self._max_bytes,
                local=True,
            )
        except NetError as error:
            reason, may_have_cost = FAULTS[error.fault]
            raise LlmError(reason, may_have_cost=may_have_cost) from None
        status, raw = response.status, response.body
        if key is not None:
            # A provider may repeat the key. Drop it before anyone can see it.
            raw = raw.replace(key.encode(), b"[key]")
        _check_status(status, raw)
        try:
            data = json.loads(raw)
        except ValueError:
            data = None
        if isinstance(data, list):
            data = {
                "data": cast(list[Any], data)
            }  # some providers list models without the usual wrapper
        if not isinstance(data, dict):
            raise LlmError(Reason.BAD_ANSWER, may_have_cost=True)
        return data  # pyright: ignore[reportUnknownVariableType]


def _check_status(status: int, raw: bytes) -> None:
    if 200 <= status < 300:
        return
    if 300 <= status < 400:
        raise LlmError(Reason.ADDRESS_REFUSED)
    # Gemini reports a wrong key as 400 "Please pass a valid API key".
    if status in (401, 403) or (status == 400 and b"api key" in raw.lower()):
        raise LlmError(Reason.BAD_KEY)
    known = {402: Reason.NO_CREDIT, 404: Reason.MODEL_MISSING, 429: Reason.RATE_LIMITED}
    raise LlmError(known.get(status, Reason.PROVIDER_ERROR), may_have_cost=status >= 500)
