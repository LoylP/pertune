"""Reading public pages: limits and redirects, against a pretend site."""

from collections.abc import Generator

import pytest
from demo_worker import allow
from fake_site import FakeSite

from pertune.net import NetError, fetch, http


@pytest.fixture
def site(monkeypatch: pytest.MonkeyPatch) -> Generator[FakeSite]:
    # Both are put back afterwards.
    monkeypatch.setattr(http, "site_address", http.site_address)
    monkeypatch.setattr(http, "send", http.send)
    fake = FakeSite()
    allow(fake.url)
    yield fake
    fake.closing.set()
    fake.shutdown()


def test_a_redirect_is_followed(site: FakeSite) -> None:
    response = fetch(f"{site.url}/moved")
    assert response.url == f"{site.url}/site/rss.xml"
    assert b"Demo Lab" in response.body


@pytest.mark.parametrize("path", ["/inside", "/inside-https", "/unencrypted", "/loop"])
def test_a_redirect_cannot_lead_inside_or_go_on_for_ever(site: FakeSite, path: str) -> None:
    with pytest.raises(NetError, match="address-refused"):
        fetch(site.url + path)


@pytest.mark.parametrize("path", ["/huge", "/bomb"])
def test_too_much_content_is_refused(site: FakeSite, path: str) -> None:
    with pytest.raises(NetError, match="too-big"):
        fetch(site.url + path)


def test_packed_content_is_unpacked(site: FakeSite) -> None:
    assert b"Demo Lab" in fetch(f"{site.url}/packed").body


def test_a_silent_site_is_given_up(site: FakeSite) -> None:
    with pytest.raises(NetError, match="interrupted"):
        fetch(f"{site.url}/hang", seconds=0.5)


def test_nothing_about_the_user_is_sent(site: FakeSite) -> None:
    fetch(f"{site.url}/empty")
    _, headers = site.requests[-1]
    assert set(headers) == {"host", "user-agent", "accept-encoding"}
    assert headers["user-agent"] == "pertune"
