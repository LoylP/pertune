import socket
from ipaddress import ip_address
from typing import Any

import httpcore
import pytest

from pertune.llm import LlmError, clean_address
from pertune.net import CheckedNetwork, NetError, article_link, is_public, site_address


@pytest.mark.parametrize(
    ("typed", "clean"),
    [
        ("https://ai.example/v1/", "https://ai.example/v1"),
        (" https://AI.example:8443 ", "https://ai.example:8443"),
        ("http://127.0.0.1:1234/v1", "http://127.0.0.1:1234/v1"),
        ("http://localhost:1234", "http://localhost:1234"),
        ("http://[::1]:1234", "http://[::1]:1234"),
    ],
)
def test_good_addresses(typed: str, clean: str) -> None:
    assert clean_address(typed) == clean


@pytest.mark.parametrize(
    "typed",
    [
        "",
        "ai.example",
        "http://ai.example/v1",
        "http://192.168.1.10:1234",
        "http://127.0.0.1.evil.example",
        "ftp://ai.example",
        "file:///etc/passwd",
        "https://user:pass@ai.example",
        "https://ai.example/v1?key=1",
        "https://ai.example/v1#x",
        "https://ai.example:99999",
        "https://ai.example\\@evil.example",
        "https://ai.exam ple",
        "https://ai.example/\r\nHost: evil",
    ],
)
def test_bad_addresses(typed: str) -> None:
    with pytest.raises(LlmError, match="address-refused"):
        clean_address(typed)


def test_ollama_must_be_on_this_machine() -> None:
    with pytest.raises(LlmError):
        clean_address("https://ollama.example", only_this_machine=True)


@pytest.mark.parametrize(
    ("ip", "public"),
    [
        ("8.8.8.8", True),
        ("2606:4700::1111", True),
        ("127.0.0.1", False),
        ("10.0.0.5", False),
        ("192.168.1.1", False),
        ("169.254.169.254", False),
        ("100.64.0.1", False),
        ("0.0.0.0", False),  # noqa: S104
        ("224.0.0.1", False),
        ("::1", False),
        ("fd00::1", False),
        ("fe80::1", False),
        ("::ffff:192.168.1.1", False),
        ("64:ff9b::c0a8:101", False),
        ("64:ff9b::808:808", True),
        ("2002:c0a8:101::1", False),
    ],
)
def test_internal_addresses_are_recognized(ip: str, public: bool) -> None:
    assert is_public(ip_address(ip)) is public


def pretend_dns(monkeypatch: pytest.MonkeyPatch, *answers: list[str]) -> list[str]:
    """Each lookup returns the next answer. Returns the list of addresses connected to."""
    remaining = list(answers)
    connected: list[str] = []

    def lookup(_host: str, port: int, **_: Any) -> list[Any]:
        return [(socket.AF_INET, socket.SOCK_STREAM, 0, "", (ip, port)) for ip in remaining.pop(0)]

    def connect(_self: object, host: str, *_: object) -> httpcore.NetworkStream:
        connected.append(host)
        return httpcore.MockStream([])

    monkeypatch.setattr(socket, "getaddrinfo", lookup)
    monkeypatch.setattr(httpcore.SyncBackend, "connect_tcp", connect)
    return connected


@pytest.mark.parametrize("answer", [["192.168.1.1"], ["8.8.8.8", "127.0.0.1"]])
def test_a_name_that_points_inside_is_not_contacted(
    monkeypatch: pytest.MonkeyPatch, answer: list[str]
) -> None:
    connected = pretend_dns(monkeypatch, answer)
    with pytest.raises(NetError, match="address-refused"):
        CheckedNetwork().connect_tcp("ai.example", 443)
    assert connected == []


def test_the_checked_address_is_the_one_used(monkeypatch: pytest.MonkeyPatch) -> None:
    # A second lookup would answer with an internal address.
    connected = pretend_dns(monkeypatch, ["8.8.8.8"], ["127.0.0.1"])
    CheckedNetwork().connect_tcp("ai.example", 443)
    assert connected == ["8.8.8.8"]


def test_localhost_must_really_be_this_machine(monkeypatch: pytest.MonkeyPatch) -> None:
    connected = pretend_dns(monkeypatch, ["8.8.8.8"])
    with pytest.raises(NetError, match="address-refused"):
        CheckedNetwork(local=True).connect_tcp("localhost", 80)
    assert connected == []


def test_a_public_site_never_leads_to_this_machine(monkeypatch: pytest.MonkeyPatch) -> None:
    connected = pretend_dns(monkeypatch, ["127.0.0.1"])
    with pytest.raises(NetError, match="address-refused"):
        CheckedNetwork().connect_tcp("localhost", 443)
    assert connected == []


@pytest.mark.parametrize(
    ("typed", "clean"),
    [
        ("https://News.example", "https://news.example/"),
        ("https://news.example/feed?format=rss#top", "https://news.example/feed?format=rss"),
        ("https://news.example/tin mới", "https://news.example/tin%20m%E1%BB%9Bi"),
    ],
)
def test_good_site_addresses(typed: str, clean: str) -> None:
    assert site_address(typed) == clean


@pytest.mark.parametrize(
    "typed",
    [
        "",
        "http://news.example",
        "file:///etc/passwd",
        "https://user:pass@news.example/",
        "https://news.example:99999/",
        "https://",
    ],
)
def test_bad_site_addresses(typed: str) -> None:
    with pytest.raises(NetError, match="address-refused"):
        site_address(typed)


def test_the_same_article_is_recognized() -> None:
    plain = article_link("https://news.example/a?id=7")
    tracked = article_link("http://www.news.example/a/?utm_source=x&id=7&fbclid=1")
    assert plain and tracked
    assert plain[1] == tracked[1]
    assert tracked[0] == "http://www.news.example/a/?id=7"
    other = article_link("https://news.example/a?id=8")
    assert other and other[1] != plain[1]


@pytest.mark.parametrize(
    "link",
    [
        "javascript:alert(1)",
        "javascript://a.example/%0aalert(1)",
        "ftp://a.example/x",
        "data:text/html,x",
        "/a",
        "https://a@b.example/",
        "https://[",
    ],
)
def test_unsafe_article_links_are_dropped(link: str) -> None:
    assert article_link(link) is None
