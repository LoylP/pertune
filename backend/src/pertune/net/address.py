"""Which addresses Pertune may connect to."""

import socket
from collections.abc import Iterable
from ipaddress import IPv4Address, IPv6Address, IPv6Network, ip_address
from urllib.parse import parse_qsl, quote, urlencode, urljoin, urlsplit, urlunsplit

import httpcore

from pertune.net.errors import Fault, NetError

LOOPBACK_NAMES = {"127.0.0.1", "localhost", "::1"}
NAT64 = IPv6Network("64:ff9b::/96")


def clean_address(address: str, *, only_this_machine: bool = False) -> str:
    """Check an address typed by the user and return its normal form."""
    refused = NetError(Fault.ADDRESS_REFUSED)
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


TRACKING = {"fbclid", "gclid", "mc_cid", "mc_eid"}


def site_address(address: str) -> str:
    """Check the address of a public page or feed. Unlike a provider, it may have a query."""
    refused = NetError(Fault.ADDRESS_REFUSED)
    address = quote(address.strip(), safe="%/:=&?~#+!$,;'@()*[]")
    try:
        parts = urlsplit(address)
        host, port = parts.hostname, parts.port
    except ValueError:
        raise refused from None
    if parts.scheme != "https" or not host or "@" in parts.netloc or len(address) > 2000:
        raise refused
    netloc = f"[{host}]" if ":" in host else host
    return urlunsplit(
        ("https", f"{netloc}:{port}" if port else netloc, parts.path or "/", parts.query, "")
    )


def absolute(base: str, link: str) -> str:
    try:
        return urljoin(base, link.strip())
    except ValueError:
        return ""


def article_link(link: str) -> tuple[str, str] | None:
    """A link that is safe to show, and what makes two links the same article."""
    link = link.strip()
    try:
        parts = urlsplit(link)
        host = parts.hostname
    except ValueError:
        return None
    if parts.scheme not in ("http", "https") or not host or "@" in parts.netloc:
        return None
    if len(link) > 2000 or not link.isprintable() or " " in link:
        return None
    kept = [
        (name, value)
        for name, value in parse_qsl(parts.query, keep_blank_values=True)
        if not name.lower().startswith("utm_") and name.lower() not in TRACKING
    ]
    query = parts.query if len(kept) == len(parts.query.split("&")) else urlencode(kept)
    shown = urlunsplit((parts.scheme, parts.netloc, parts.path, query, parts.fragment))
    same = f"{host.removeprefix('www.')}{parts.path.rstrip('/')}?{query}"
    return shown, same


def quoted(text: str) -> str:
    """Text as a part of an address."""
    return quote(text, safe="")


def host_name(link: str) -> str:
    return (urlsplit(link).hostname or "").removeprefix("www.")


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
    """Resolve a name once, check every result, then connect to exactly those.

    Programs on this machine can be reached only when `local` allows it.
    """

    def __init__(self, *, local: bool = False) -> None:
        self._local = local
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
        local = self._local and host in LOOPBACK_NAMES
        if not all(ip.is_loopback if local else is_public(ip) for ip in addresses):
            raise NetError(Fault.ADDRESS_REFUSED)
        failure: Exception = httpcore.ConnectError("no address")
        for ip in addresses:
            try:
                return self._network.connect_tcp(
                    str(ip), port, timeout, local_address, socket_options
                )
            except (httpcore.ConnectError, httpcore.ConnectTimeout) as error:
                failure = error
        raise failure
