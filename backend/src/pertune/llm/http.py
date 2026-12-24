"""One JSON request to a provider. No redirects, proxies, retries or raw errors."""

import json
import time
from typing import Any, Protocol, cast

import httpcore

from pertune.llm.address import CheckedNetwork
from pertune.llm.errors import LlmError, Reason

MAX_BYTES = 10_000_000
CONNECT_SECONDS = 10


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
            status, raw = self._send(
                method, url, headers, content, seconds, max_bytes or self._max_bytes
            )
        except (httpcore.ConnectError, httpcore.ConnectTimeout, httpcore.UnsupportedProtocol):
            raise LlmError(Reason.UNREACHABLE) from None
        except (httpcore.NetworkError, httpcore.TimeoutException, httpcore.ProtocolError):
            raise LlmError(Reason.INTERRUPTED, may_have_cost=True) from None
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

    def _send(
        self,
        method: str,
        url: str,
        headers: dict[str, str],
        content: bytes | None,
        seconds: float,
        max_bytes: int,
    ) -> tuple[int, bytes]:
        deadline = time.monotonic() + seconds
        timeout = {"connect": CONNECT_SECONDS, "read": seconds, "write": seconds, "pool": seconds}
        with (
            httpcore.ConnectionPool(network_backend=CheckedNetwork()) as pool,
            pool.stream(
                method,
                url,
                headers=list(headers.items()),
                content=content,
                extensions={"timeout": timeout},
            ) as response,
        ):
            received = bytearray()
            for chunk in response.iter_stream():
                received += chunk
                if len(received) > max_bytes:
                    raise LlmError(Reason.BAD_ANSWER, may_have_cost=True)
                if time.monotonic() > deadline:
                    raise LlmError(Reason.INTERRUPTED, may_have_cost=True)
            return response.status, bytes(received)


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
