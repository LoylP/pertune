"""Reading feeds and rankings, with made-up content from fixtures/."""

import sys
import time
from collections.abc import Generator
from pathlib import Path

import pytest
from fake_site import FakeSite, fixture

from pertune.collect import BOARDS, PRESETS, Collector, Failure, FeedJob
from pertune.collect.boards import read_arena, read_epoch
from pertune.collect.feeds import Feed, read_feed, read_hacker_news
from pertune.collect.model import CollectError
from pertune.collect.pages import picture_kind, read_page
from pertune.collect.text import mentions, plain, shorten
from pertune.net import Response, site_address

WORKER = str(Path(__file__).parent / "demo_worker.py")


@pytest.fixture
def site() -> Generator[FakeSite]:
    fake = FakeSite()
    yield fake
    fake.closing.set()
    fake.shutdown()


def collector(site: FakeSite, seconds: float = 30) -> Collector:
    return Collector((sys.executable, WORKER, site.url), seconds)


def job(site: FakeSite, path: str, **more: object) -> FeedJob:
    values = {"id": path, "kind": "feed", "url": site.url + path, **more}
    return FeedJob.model_validate(values)


def read(name: str) -> Feed:
    return read_feed(Response(200, {}, fixture(name), "https://site.example/feed"), time.time())


# The list of sources that comes with Pertune


def test_every_known_source_is_a_public_https_address() -> None:
    addresses = [preset.url for preset in PRESETS] + [board.url for board in BOARDS.values()]
    assert [site_address(address) for address in addresses] == addresses
    assert len({preset.id for preset in PRESETS}) == len({p.url for p in PRESETS}) == len(PRESETS)


# Feeds


def test_rss_becomes_plain_items_newest_first() -> None:
    feed = read("rss.xml")
    assert feed.title == "Demo Lab"
    first = feed.items[0]
    assert first.title == "Demo Lab ra mắt model Sao Mai 2"
    assert first.link == "https://lab.example/sao-mai-2"
    assert first.excerpt == "Model nhỏ, chạy được trên máy cá nhân."
    assert first.dated
    assert abs(time.time() - 2 * 3600 - first.published_at) < 60
    assert [item.published_at for item in feed.items] == sorted(
        (item.published_at for item in feed.items), reverse=True
    )


def test_atom_with_relative_links() -> None:
    items = {item.title: item for item in read("atom.xml").items}
    assert items["Thử Sao Mai 2 trong một buổi chiều"].link == "https://lan.example/thu-sao-mai-2"
    assert "tiếng Việt còn vấp" in items["Thử Sao Mai 2 trong một buổi chiều"].excerpt


def test_strange_content_becomes_harmless_text() -> None:
    feed = read("nasty.xml")
    everything = " ".join([feed.title, *(f"{i.title} {i.excerpt} {i.link}" for i in feed.items)])
    for trace in ("<", "alert", "onerror", "display", "javascript", "\u202e"):
        assert trace not in everything
    titles = [item.title for item in feed.items]
    assert "Tiêu đề có mã" in titles
    assert "Link chạy mã" not in titles
    assert "Không có tiêu đề, chỉ có nội dung." in titles


def test_missing_and_future_dates_become_now() -> None:
    now = time.time()
    items = {item.title: item for item in read("nasty.xml").items}
    assert not items["Không có ngày"].dated
    assert abs(items["Không có ngày"].published_at - now) < 60
    assert items["Tiêu đề có mã"].published_at <= now + 60


def test_a_feed_that_was_cut_off_still_gives_its_whole_items() -> None:
    assert "Tin còn nguyên" in [item.title for item in read("cut.xml").items]


@pytest.mark.parametrize("body", [b"", b"<html><body>Hi</body></html>", b"/etc/passwd", b"{}"])
def test_other_content_is_not_a_feed(body: bytes) -> None:
    with pytest.raises(CollectError, match="not-a-feed"):
        read_feed(Response(200, {}, body, "https://site.example/"), 0)


def test_hacker_news() -> None:
    items = read_hacker_news(fixture("hackernews.json"), time.time())
    assert items[0].excerpt == "240 điểm, 31 bình luận trên Hacker News."
    assert items[2].link == "https://news.ycombinator.com/item?id=103"


@pytest.mark.parametrize("body", [b"[]", b"{}", b"x", b'{"hits": [{"title": "x"}]}'])
def test_hacker_news_in_another_format(body: bytes) -> None:
    with pytest.raises(CollectError, match="bad-format"):
        read_hacker_news(body, 0)


def test_words_match_whole_words_in_any_case() -> None:
    assert mentions(["ai"], "New AI model")
    assert not mentions(["AI"], "He said it rains")
    assert mentions(["trí tuệ"], "Trí tuệ nhân tạo")
    assert mentions(["c++"], "Learn C++ today")
    assert mentions([], "anything")


def test_long_text_is_cut_between_words() -> None:
    assert shorten("một hai ba bốn năm", 12) == "một hai ba…"
    assert len(plain("<p>" + "x" * 5000, 500)) == 500


# Rankings


def test_arena_keeps_names_and_uses_the_overall_ranking() -> None:
    board = read_arena("chat", fixture("arena.json"))
    assert [(row.rank, row.model) for row in board.rows][:2] == [
        (1, "Sao Mai 2 Pro"),
        (2, "Trăng Non 4"),
    ]
    assert "Chỉ giỏi toán" not in [row.model for row in board.rows]
    assert board.published


def test_epoch_is_ranked_by_score() -> None:
    board = read_epoch("general", fixture("epoch.csv"))
    assert [(row.rank, row.model, row.score) for row in board.rows] == [
        (1, "Sao Mai 2 Pro", 150.25),
        (2, "Trăng Non 4", 140),
        (3, "Biển Đông 7B", 101.5),
    ]


@pytest.mark.parametrize(
    "body",
    [
        b"",
        b"{}",
        b'{"rows": []}',
        fixture("arena.json").replace(b"model_name", b"name"),
        fixture("arena.json").replace(b'"rank": 1.0', b'"rank": 5.0'),
        fixture("arena.json").replace(b"1510.4", b'"high"'),
    ],
)
def test_arena_in_another_format(body: bytes) -> None:
    with pytest.raises(CollectError, match="bad-format"):
        read_arena("chat", body)


@pytest.mark.parametrize("body", [b"", b"a,b\n1,2\n", b"\xff\xfe", b"<html>"])
def test_epoch_in_another_format(body: bytes) -> None:
    with pytest.raises(CollectError, match="bad-format"):
        read_epoch("general", body)


# The separate process


def test_broken_sources_do_not_touch_the_others(site: FakeSite) -> None:
    paths = [
        "/site/rss.xml",
        "/crash",
        "/missing",
        "/closed",
        "/inside",
        "/huge",
        "/site/page.html",
    ]
    results = collector(site).news([job(site, path) for path in [*paths, "/empty"]])
    failures = {result.source_id: result.failure for result in results}
    assert failures == {
        "/site/rss.xml": None,
        "/crash": Failure.SITE_ERROR,
        "/missing": Failure.MISSING,
        "/closed": Failure.TURNED_AWAY,
        "/inside": Failure.ADDRESS_REFUSED,
        "/huge": Failure.TOO_BIG,
        "/site/page.html": Failure.NOT_A_FEED,
        "/empty": None,
    }
    # The article from last month is left out.
    assert [item.title for item in results[0].items] == [
        "Demo Lab ra mắt model Sao Mai 2",
        "Cách Demo Lab đo độ tin cậy của agent",
    ]


def test_a_hanging_source_does_not_lose_the_others(site: FakeSite) -> None:
    started = time.monotonic()
    good, hanging = collector(site, 4).news([job(site, "/site/rss.xml"), job(site, "/hang")])
    assert time.monotonic() - started < 10
    assert len(good.items) == 2
    assert hanging.failure == Failure.TIMED_OUT


def test_unchanged_feeds_are_not_sent_again(site: FakeSite) -> None:
    [first] = collector(site).news([job(site, "/tagged")])
    assert first.etag == '"v1"'
    [second] = collector(site).news([job(site, "/tagged", etag=first.etag)])
    assert (second.items, second.failure, second.etag) == ([], None, '"v1"')


def test_words_choose_items(site: FakeSite) -> None:
    [result] = collector(site).news(
        [job(site, "/site/hackernews.json", kind="hackernews", words=["agent", "LLM"])]
    )
    assert [item.title for item in result.items] == [
        "Show HN: An agent that waters my plants",
        "Ask HN: Which local LLM do you use?",
    ]


def test_the_feed_of_a_page_is_found(site: FakeSite) -> None:
    found = collector(site).find(f"{site.url}/site/page.html")
    assert [(feed.url, feed.title) for feed in found.feeds] == [
        (f"{site.url}/site/atom.xml", "Sổ tay của Lan Demo")
    ]
    assert len(found.feeds[0].newest) == 2


def test_a_feed_address_is_used_as_it_is(site: FakeSite) -> None:
    assert collector(site).find(f"{site.url}/moved").feeds[0].url == f"{site.url}/site/rss.xml"


@pytest.mark.parametrize(
    ("address", "failure"),
    [
        ("/site/README.md", Failure.NOT_A_FEED),
        ("/nothing", Failure.MISSING),
        ("https://192.168.1.1/feed", Failure.ADDRESS_REFUSED),
        ("file:///etc/passwd", Failure.ADDRESS_REFUSED),
        ("localhost", Failure.ADDRESS_REFUSED),
    ],
)
def test_no_feed_is_explained(site: FakeSite, address: str, failure: Failure) -> None:
    address = site.url + address if address.startswith("/") else address
    found = collector(site).find(address)
    assert (found.feeds, found.failure) == ([], failure)


def test_a_repo_means_its_releases(site: FakeSite, monkeypatch: pytest.MonkeyPatch) -> None:
    from pertune.collect import feeds

    asked: list[str] = []

    def download(url: str, headers: dict[str, str] | None = None) -> Response:
        asked.append(url)
        return Response(200, {}, fixture("atom.xml"), url)

    monkeypatch.setattr(feeds, "download", download)
    for typed in (
        "github.com/demo/tool",
        "https://github.com/demo/tool.git",
        "https://github.com/demo/tool/issues",
    ):
        feeds.find_feeds(typed, time.time())
    assert asked == ["https://github.com/demo/tool/releases.atom"] * 3


def test_a_process_that_dies_is_reported(site: FakeSite) -> None:
    broken = Collector((sys.executable, "-c", "print('{\"news\":'); raise SystemExit(1)"))
    [result] = broken.news([job(site, "/empty")])
    assert result.failure == Failure.TIMED_OUT
    assert broken.find("https://news.example").failure == Failure.TIMED_OUT


def test_the_process_is_not_told_where_the_data_is(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PERTUNE_DATA_DIR", "/secret-place")
    seen = tmp_path / "seen"
    code = (
        f"import os,sys; open({str(seen)!r},'w').write(repr(dict(os.environ)) + sys.stdin.read())"
    )
    Collector((sys.executable, "-c", code)).boards(["chat"])
    assert "chat" in seen.read_text()
    assert "secret-place" not in seen.read_text()


# Pages of articles


def test_a_page_gives_its_text_and_picture_without_the_rest() -> None:
    text, picture = read_page(fixture("article.html").decode())
    assert text.startswith("Demo Lab nói Sao Mai 2 chạy nhanh hơn 2 lần trên máy")
    assert text.endswith("còn vấp ở câu dài.")
    for around in ("Trang chủ", "Không được đọc", "Bài liên quan", "Bản quyền"):
        assert around not in text
    assert picture == "/picture.png"


def test_a_page_without_an_article_or_with_broken_html_still_works() -> None:
    long = "Một đoạn văn đủ dài để được coi là nội dung thật của một bài viết trên mạng."
    assert read_page(f"<nav><p>{long}</nav><p>{long}<div><p>Ngắn") == (long, None)
    assert read_page("<p" * 1000) == ("", None)
    teaser = "<article><p>Một bài khác, chỉ là lời giới thiệu nằm ở cuối trang này.</p></article>"
    assert read_page(f"<p>{long} {long}</p>{teaser}")[0].startswith(long)


@pytest.mark.parametrize(
    ("data", "kind"),
    [
        (b"\xff\xd8\xff\xe0", "jpg"),
        (fixture("picture.png"), "png"),
        (b"RIFF1234WEBPVP8 ", "webp"),
        (b"<svg onload=alert(1)>", None),
        (b"<html>", None),
    ],
)
def test_a_picture_is_what_its_bytes_say(data: bytes, kind: str | None) -> None:
    assert picture_kind(data) == kind


def test_pages_come_from_the_other_process(site: FakeSite) -> None:
    links = [site.url + path for path in ("/site/article.html", "/not-a-picture", "/closed")]
    # The first one asks for its picture at the top of the site, where there is none.
    good, plain_page, closed = collector(site).pages(links)
    assert good.text and good.picture is None
    assert plain_page.failure is None and plain_page.picture is None
    assert closed.failure is Failure.TURNED_AWAY
    [made_up] = collector(site).pages(["https://lab.example/sao-mai-2"])
    assert made_up.picture_kind == "png"
    [inside] = collector(site).pages(["https://127.0.0.1/private"])
    assert inside.failure is Failure.ADDRESS_REFUSED


# Searching


def test_searching_keeps_only_what_is_about_the_words(site: FakeSite) -> None:
    hits = collector(site).search(["accounting AI", "accounting LLM benchmark"])
    assert hits is not None
    assert [(hit.source, hit.link, hit.date) for hit in hits] == [
        # Named in the title first. "Accountable" is something else, and no place gives odd links.
        ("arXiv", "https://arxiv.org/abs/0000.00003", "2026-04"),
        ("GitHub", "https://github.com/demo/accounting-helper", "2026-05"),
        ("accounting.example", "https://www.accounting.example/story", "2026-06"),
        ("arXiv", "https://arxiv.org/abs/0000.00002", "2026-03"),
    ]
    # Every place got the phrases and nothing else.
    assert all("accounting" in path for path in site.paths())
    assert len(site.paths()) == 6


def test_nothing_found_is_not_the_same_as_nobody_answering(
    site: FakeSite, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert collector(site).search(["basket weaving"]) == []
    silent = Collector((sys.executable, "-c", ""))
    assert silent.search(["basket weaving"]) is None
