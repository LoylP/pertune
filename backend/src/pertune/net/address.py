"""Which addresses Pertune may connect to."""

import socket
from collections.abc import Iterable
from ipaddress import IPv4Address, IPv6Address, IPv6Network, ip_address
from urllib.parse import urlsplit

import httpcore

from pertune.llm.errors import LlmError, Reason

LOOPBACK_NAMES = {"127.0.0.1", "localhost", "::1"}
NAT64 = IPv6Network("64:ff9b::/96")


def clean_address(address: str, *, only_this_machine: bool = False) -> str:
    """Check an address typed by the user and return its normal form."""
    refused = LlmError(Reason.ADDRESS_REFUSED)
    address = address.strip()
    if not address.isascii() or not address.isprintable() or " " in address or "\\" in address:
        raise refused
    try:
        parts = urlsplit(address)
        host, port = parts.hostname, parts.port
    except ValueError:
        raise refused from None
    if not host or parts.username is not None or parts.password is not None:
        raise refused
    if parts.query or parts.fragment or "?" in address or "#" in address:
        raise refused
    local = host in LOOPBACK_NAMES
    if parts.scheme != "https" and not (parts.scheme == "http" and local):
        raise refused
    if only_this_machine and not local:
        raise refused
    shown = f"[{host}]" if ":" in host else host
    return f"{parts.scheme}://{shown}{f':{port}' if port else ''}{parts.path.rstrip('/')}"


def is_public(ip: IPv4Address | IPv6Address) -> bool:
    if isinstance(ip, IPv6Address):
        # An internal IPv4 address can hide inside an IPv6 one.
        if ip in NAT64:
            return is_public(IPv4Address(int(ip) & 0xFFFFFFFF))
        inner = ip.ipv4_mapped or ip.sixtofour
        if inner is not None:
            return is_public(inner)
        if ip.teredo is not None:
            return False
    return ip.is_global and not ip.is_multicast


class CheckedNetwork(httpcore.NetworkBackend):
    """Resolve a name once, check every result, then connect to exactly those."""

    def __init__(self) -> None:
        self._network = httpcore.SyncBackend()

    def connect_tcp(
        self,
        host: str,
        port: int,
        timeout: float | None = None,
        local_address: str | None = None,
        socket_options: Iterable[httpcore.SOCKET_OPTION] | None = None,
    ) -> httpcore.NetworkStream:
        try:
            found = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        except OSError:
            raise httpcore.ConnectError("name not found") from None
        addresses = list(dict.fromkeys(ip_address(str(entry[4][0])) for entry in found))
        local = host in LOOPBACK_NAMES
        if not all(ip.is_loopback if local else is_public(ip) for ip in addresses):
            raise LlmError(Reason.ADDRESS_REFUSED)
        failure: Exception = httpcore.ConnectError("no address")
        for ip in addresses:
            try:
                return self._network.connect_tcp(
                    str(ip), port, timeout, local_address, socket_options
                )
            except (httpcore.ConnectError, httpcore.ConnectTimeout) as error:
                failure = error
        raise failure
