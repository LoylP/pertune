"""HTTP requests with limits. No proxies, no retries, no text from the other side in errors."""

import time
import zlib
from dataclasses import dataclass

import httpcore

from pertune.net.address import CheckedNetwork, absolute, site_address
from pertune.net.errors import Fault, NetError

CONNECT_SECONDS = 10
MAX_REDIRECTS = 5


@dataclass(frozen=True)
class Response:
    status: int
    # Names are in lower case.
    headers: dict[str, str]
    body: bytes
    url: str


def send(
    method: str,
    url: str,
    *,
    headers: dict[str, str],
    seconds: float,
    max_bytes: int,
    content: bytes | None = None,
    local: bool = False,
) -> Response:
    """One request. Redirects are returned, not followed."""
    deadline = time.monotonic() + seconds
    connect = min(CONNECT_SECONDS, seconds)
    timeout = {"connect": connect, "read": seconds, "write": seconds, "pool": seconds}
    try:
        with (
            httpcore.ConnectionPool(network_backend=CheckedNetwork(local=local)) as pool,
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
                    raise NetError(Fault.TOO_BIG)
                if time.monotonic() > deadline:
                    raise NetError(Fault.INTERRUPTED)
            found = {
                name.decode("latin-1").lower(): value.decode("latin-1")
                for name, value in response.headers
            }
            return Response(response.status, found, bytes(received), url)
    except (httpcore.ConnectError, httpcore.ConnectTimeout, httpcore.UnsupportedProtocol):
        raise NetError(Fault.UNREACHABLE) from None
    except (httpcore.NetworkError, httpcore.TimeoutException, httpcore.ProtocolError):
        raise NetError(Fault.INTERRUPTED) from None


def fetch(
    url: str,
    *,
    headers: dict[str, str] | None = None,
    seconds: float = 15,
    max_bytes: int = 8_000_000,
) -> Response:
    """Read a public page. Every redirect is checked like the first address."""
    deadline = time.monotonic() + seconds
    sent = {"User-Agent": "pertune", "Accept-Encoding": "gzip", **(headers or {})}
    for _ in range(MAX_REDIRECTS + 1):
        url = site_address(url)
        left = deadline - time.monotonic()
        if left <= 0:
            raise NetError(Fault.INTERRUPTED)
        response = send("GET", url, headers=sent, seconds=left, max_bytes=max_bytes)
        target = response.headers.get("location")
        if response.status not in (301, 302, 303, 307, 308) or not target:
            return _unpacked(response, max_bytes)
        url = absolute(url, target)
    raise NetError(Fault.ADDRESS_REFUSED)


def _unpacked(response: Response, max_bytes: int) -> Response:
    if response.headers.get("content-encoding", "").lower() != "gzip" or not response.body:
        return response
    # A small file can unpack into a huge one, so the limit applies here too.
    unpacker = zlib.decompressobj(wbits=31)
    try:
        body = unpacker.decompress(response.body, max_bytes)
    except zlib.error:
        raise NetError(Fault.INTERRUPTED) from None
    if unpacker.unconsumed_tail:
        raise NetError(Fault.TOO_BIG)
    return Response(response.status, response.headers, body, response.url)
