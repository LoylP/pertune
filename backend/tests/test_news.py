"""Pipelines, stored news and their API, with a pretend collector."""

import sqlite3
import time
from base64 import b64encode
from pathlib import Path
from threading import Event
from typing import Any
from urllib.parse import urlencode

import httpx
import pytest
from test_api import call_app

from pertune.api.pipelines import HOUR, KEEP_NEWS, Pipelines
from pertune.collect import (
    BOARDS,
    Board,
    Failure,
    FeedJob,
    Found,
    Hit,
    Item,
    Page,
    Ranked,
    SourceResult,
)
from pertune.store import Database, NewNews, NewsStore
from pertune.store.migrations import MIGRATIONS

NOW = 1_800_000_000.0


def item(name: str, title: str | None = None, at: float = NOW, link: str | None = None) -> Item:
    return Item(
        link=link or f"https://a.example/{name}",
        same=f"a.example/{name}?",
        title=title or name,
        excerpt="",
        published_at=at,
        dated=True,
    )


class FakeCollector:
    def __init__(self) -> None:
        self.answers: dict[str, SourceResult] = {}
        self.board_failure: Failure | None = None
        self.asked: list[list[FeedJob]] = []
        self.boards_asked = 0
        self.page_answers: dict[str, Page] = {}
        self.pages_asked: list[list[str]] = []
        self.searched: list[list[str]] = []
        self.search_answer: list[Hit] | None = []
        self.gate = Event()
        self.gate.set()
        self.started = Event()
        self.stopped = False
        self.error: Exception | None = None

    def news(self, jobs: list[FeedJob]) -> list[SourceResult]:
        self.asked.append(jobs)
        self.started.set()
        self.gate.wait(10)
        if self.error:
            raise self.error
        return [self.answers.get(job.id, SourceResult(source_id=job.id)) for job in jobs]

    def boards(self, ids: list[str]) -> list[Board]:
        self.boards_asked += 1
        rows = [Ranked(rank=1, model="Sao Mai", organization="Demo", score=5)]
        failure = self.board_failure
        return [Board(board_id=i, rows=[] if failure else rows, failure=failure) for i in ids]

    def search(self, phrases: list[str]) -> list[Hit] | None:
        self.searched.append(phrases)
        return self.search_answer

    def pages(self, links: list[str], *, pictures: bool = True) -> list[Page]:
        self.pages_asked.append(links)
        return [self.page_answers.get(link, Page(link=link)) for link in links]

    def find(self, address: str) -> Found:
        return Found(failure=Failure.NOT_A_FEED)

    def stop(self) -> None:
        self.stopped = True
        self.gate.set()


class Setup:
    def __init__(self, folder: Path) -> None:
        self.database = Database(folder)
        self.collector = FakeCollector()
        self.now = NOW
        self.pipelines = Pipelines(self.database, self.collector, lambda: self.now)
        self.store = self.pipelines.news

    def give(self, source: str, *items: Item, failure: Failure | None = None) -> None:
        self.collector.answers[source] = SourceResult(
            source_id=source, items=list(items), failure=failure
        )

    def run(self, pipeline: str = "news") -> None:
        assert self.pipelines.run(pipeline)
        self.pipelines.wait(pipeline)

    def titles(self, source: str | None = None, search: str = "") -> list[str]:
        params = {"search": search} | ({"source": source} if source else {})
        return [row["title"] for row in self.call("GET", f"/api/news?{urlencode(params)}")["items"]]

    def last(self, pipeline: str = "news") -> Any:
        return self.pipelines.runs.recent(pipeline)[0]

    def call(self, method: str, path: str, body: object = None, expect: int = 200) -> Any:
        response: httpx.Response = call_app(self.database, self.pipelines, method, path, body)
        assert response.status_code == expect, response.text
        return response.json()


@pytest.fixture
def setup(tmp_path: Path) -> Setup:
    return Setup(tmp_path)


# Collecting


def test_one_failing_source_keeps_the_news_of_the_others(setup: Setup) -> None:
    setup.give("openai", item("one"))
    setup.give("verge", failure=Failure.SITE_ERROR)
    setup.run()
    assert setup.titles() == ["one"]
    last = setup.last()
    assert (last.outcome, last.failed, last.added) == ("partial", 1, 1)
    problems = {row.id: row.problem for row in setup.store.sources() if row.problem}
    assert problems == {"verge": "site-error"}
    # The problem goes away once the source works again.
    setup.give("verge")
    setup.run()
    assert setup.last().outcome == "ok"
    assert not any(row.problem for row in setup.store.sources())


def test_the_same_article_appears_once_with_all_its_sources(setup: Setup) -> None:
    setup.give("openai", item("one", "First title"))
    setup.give("verge", item("one", "Other title", link="https://a.example/one?ref=x"))
    setup.run()
    [row] = setup.store.news(None)
    assert row.title == "First title"
    assert sorted(row.sources) == ["OpenAI", "The Verge, mục AI"]
    assert setup.titles("verge") == ["First title"]
    setup.run()
    assert setup.last().added == 0


def test_news_is_searched_in_vietnamese_and_newest_first(setup: Setup) -> None:
    setup.give("openai", item("a", "Đo độ tin cậy", NOW - 50), item("b", "ĐỘ khó 100%", NOW - 10))
    setup.run()
    assert setup.titles() == ["ĐỘ khó 100%", "Đo độ tin cậy"]
    assert setup.titles(search="độ TIN") == ["Đo độ tin cậy"]
    assert setup.titles(search="100%") == ["ĐỘ khó 100%"]
    assert setup.titles(search="không có") == []


def test_old_news_is_deleted(setup: Setup) -> None:
    setup.give("openai", item("old"), item("new", at=NOW + KEEP_NEWS))
    setup.run()
    setup.give("openai")
    setup.now += KEEP_NEWS + 1
    setup.run()
    assert setup.titles() == ["new"]


def test_everything_collected_is_labeled_public(setup: Setup) -> None:
    setup.give("openai", item("one"))
    setup.run()
    with setup.database.transaction() as db:
        assert [row[0] for row in db.execute("SELECT label FROM news")] == ["public"]


def test_a_source_that_is_off_is_not_visited_and_keeps_its_news(setup: Setup) -> None:
    setup.give("openai", item("one"))
    setup.run()
    setup.call("PATCH", "/api/sources/openai", {"enabled": False})
    setup.run()
    assert "openai" not in [job.id for job in setup.collector.asked[-1]]
    assert setup.titles() == ["one"]


def test_other_words_mean_reading_everything_again(setup: Setup) -> None:
    setup.collector.answers["openai"] = SourceResult(source_id="openai", etag='"v1"')
    setup.run()
    assert setup.store.source("openai").etag == '"v1"'  # pyright: ignore[reportOptionalMemberAccess]
    setup.call("PATCH", "/api/sources/openai", {"enabled": True})
    assert setup.store.source("openai").etag == '"v1"'  # pyright: ignore[reportOptionalMemberAccess]
    setup.call("PATCH", "/api/sources/openai", {"words": [" agent ", "agent"]})
    row = setup.store.source("openai")
    assert row and (row.etag, row.words) == (None, ["agent"])


def test_a_new_version_keeps_the_choices_of_the_user(setup: Setup, tmp_path: Path) -> None:
    setup.call("PATCH", "/api/sources/openai", {"enabled": False, "words": ["agent"]})
    again = Pipelines(Database(tmp_path), FakeCollector())
    row = again.news.source("openai")
    assert row and (row.enabled, row.words) == (False, ["agent"])
    again.news.sync_presets([])
    assert again.news.sources() == []


# Rankings


def test_a_failed_download_keeps_the_ranking(setup: Setup) -> None:
    setup.run("rankings")
    setup.collector.board_failure = Failure.BAD_FORMAT
    setup.run("rankings")
    assert setup.last("rankings").outcome == "failed"
    board = setup.call("GET", "/api/rankings")[0]
    assert board["ranked"][0]["model"] == "Sao Mai"
    assert board["problem"] == "bad-format"
    [pipeline] = [p for p in setup.call("GET", "/api/pipelines") if p["id"] == "rankings"]
    assert len(pipeline["problems"]) == len(BOARDS)


def test_an_old_ranking_says_so(setup: Setup) -> None:
    rows = [(1, "Sao Mai", "Demo", 5.0)]
    setup.store.save_board("chat", "2026-01-01", rows, NOW)
    setup.store.save_board("webdev", time.strftime("%Y-%m-%d"), rows, NOW)
    boards = {board["id"]: board for board in setup.call("GET", "/api/rankings")}
    assert boards["chat"]["old"]
    assert not boards["webdev"]["old"]
    assert boards["general"]["ranked"] == []


# Running


def test_a_pipeline_never_runs_twice_at_once(setup: Setup) -> None:
    setup.collector.gate.clear()
    assert setup.pipelines.run("news")
    assert setup.collector.started.wait(5)
    assert not setup.pipelines.run("news")
    assert setup.call("POST", "/api/pipelines/news/run")[0]["running"]
    setup.collector.gate.set()
    setup.pipelines.wait("news")
    assert len(setup.collector.asked) == 1
    assert not setup.call("GET", "/api/pipelines")[0]["running"]


def test_a_source_added_during_a_run_is_read_right_after(setup: Setup) -> None:
    setup.collector.gate.clear()
    setup.pipelines.run("news")
    assert setup.collector.started.wait(5)
    setup.call("POST", "/api/sources", {"name": "Lan", "url": "https://lan.example/feed"})
    setup.collector.gate.set()
    setup.pipelines.wait("news")
    assert [
        "https://lan.example/feed" in [job.url for job in jobs] for jobs in setup.collector.asked
    ] == [
        False,
        True,
    ]


@pytest.mark.parametrize(
    ("outcome", "hours", "due"),
    [
        ("ok", 5.9, False),
        ("ok", 6, True),
        ("partial", 1, False),
        ("failed", 0.1, False),
        ("failed", 0.3, True),
        ("interrupted", 0, True),
        ("ok", -100, True),
    ],
)
def test_when_news_is_due(setup: Setup, outcome: str, hours: float, due: bool) -> None:
    run = setup.pipelines.runs.begin("news", setup.now)
    setup.pipelines.runs.finish(run, setup.now, outcome)
    setup.now += hours * HOUR
    assert setup.pipelines.due("news") is due


def test_pipelines_run_by_themselves_unless_they_are_off(setup: Setup) -> None:
    assert setup.pipelines.due("rankings")
    setup.call("PATCH", "/api/pipelines/rankings", {"enabled": False})
    assert not setup.pipelines.due("rankings")
    setup.pipelines.start()
    assert setup.collector.started.wait(5)
    setup.pipelines.stop()
    assert len(setup.collector.asked) == 1
    assert setup.collector.boards_asked == 0
    assert setup.call("POST", "/api/pipelines/rankings/run", expect=409)["detail"] == "pipeline-off"


def test_stopping_pertune_interrupts_a_run(setup: Setup, tmp_path: Path) -> None:
    setup.collector.gate.clear()
    setup.pipelines.run("news")
    assert setup.collector.started.wait(5)
    setup.pipelines.stop()
    assert setup.last().outcome == "interrupted"
    assert not setup.pipelines.run("news")


def test_a_crash_leaves_no_run_going_on_for_ever(setup: Setup, tmp_path: Path) -> None:
    setup.pipelines.runs.begin("news", NOW)
    again = Pipelines(Database(tmp_path), FakeCollector())
    assert again.runs.recent("news")[0].outcome == "interrupted"
    assert again.due("news")


def test_an_unexpected_error_is_recorded_without_its_text(
    setup: Setup, capfd: pytest.CaptureFixture[str]
) -> None:
    setup.collector.error = RuntimeError("https://private-choice.example")
    setup.run()
    assert setup.last().outcome == "failed"
    assert not setup.pipelines.running("news")
    captured = capfd.readouterr()
    assert "RuntimeError" in captured.err
    assert "private-choice" not in captured.out + captured.err


def test_only_the_latest_runs_are_kept(setup: Setup) -> None:
    for _ in range(55):
        setup.pipelines.runs.begin("news", NOW)
    assert len(setup.pipelines.runs.recent("news", 100)) == 50


# The user's own sources


def test_adding_and_deleting_a_source(setup: Setup) -> None:
    new = {"name": "Lan", "url": "https://lan.example/feed"}
    added = setup.call("POST", "/api/sources", new)[0]
    assert (added["name"], added["own"], added["enabled"]) == ("Lan", True, True)
    setup.pipelines.wait("news")
    assert setup.call("POST", "/api/sources", new, expect=409)["detail"] == "source-exists"

    setup.give(added["id"], item("own"), item("both"))
    setup.give("openai", item("both"))
    setup.run()
    setup.call("DELETE", f"/api/sources/{added['id']}")
    assert setup.titles() == ["both"]
    setup.call("DELETE", "/api/sources/openai", expect=404)


def test_a_source_deleted_while_it_is_read_leaves_nothing(setup: Setup) -> None:
    setup.store.add_source("mine", "Lan", "https://lan.example/feed", [])
    row = setup.store.source("mine")
    assert row
    setup.store.delete_own_source("mine")
    news = NewNews("a", "https://a.example", "a", "", NOW, True, "public")
    saved = setup.store.save_result(row, [news], now=NOW, problem=None, etag=None, modified=None)
    assert (saved, setup.titles()) == (0, [])


def test_adding_a_source_connects_nowhere_when_news_is_off(setup: Setup) -> None:
    setup.call("PATCH", "/api/pipelines/news", {"enabled": False})
    setup.call("POST", "/api/sources", {"name": "Lan", "url": "https://lan.example/feed"})
    setup.pipelines.wait("news")
    assert setup.collector.asked == []


def test_there_is_a_limit_to_own_sources(setup: Setup) -> None:
    for number in range(40):
        setup.store.add_source(f"s{number}", "x", f"https://x.example/{number}", [])
    new = {"name": "x", "url": "https://x.example/more"}
    assert setup.call("POST", "/api/sources", new, expect=409)["detail"] == "too-many-sources"


def test_news_comes_in_pages(setup: Setup) -> None:
    setup.give("openai", *(item(f"n{number}", at=NOW - number) for number in range(60)))
    setup.run()
    first = setup.call("GET", "/api/news")
    assert (len(first["items"]), first["more"]) == (50, True)
    second = setup.call("GET", "/api/news?skip=50")
    assert (len(second["items"]), second["more"]) == (10, False)


def test_data_from_before_news_existed_is_kept(tmp_path: Path) -> None:
    old = Database(tmp_path, MIGRATIONS[:4])
    with old.transaction() as db:
        db.execute("INSERT INTO settings VALUES ('monthly_limit', '5000000')")
    with sqlite3.connect(Database(tmp_path).path) as db:
        assert db.execute("SELECT value FROM settings").fetchall() == [("5000000",)]
    assert NewsStore(Database(tmp_path)).news(None) == []


# Pages of articles

PICTURE = b"\x89PNG\r\n\x1a\n picture"


def page(name: str, **more: Any) -> Page:
    return Page.model_validate({"link": f"https://a.example/{name}", **more})


def test_every_shareable_article_is_read_and_nothing_else(setup: Setup) -> None:
    setup.store.add_source("own", "Mine", "https://own.example/feed", [])
    setup.give("openai", item("one"), item("two"), item("old", at=NOW - 80 * HOUR))
    setup.give("own", item("CANARY"))
    longer = "Cả bài viết. " * 20
    setup.collector.page_answers["https://a.example/one"] = page(
        "one", text=longer, picture=b64encode(PICTURE).decode(), picture_kind="png"
    )
    setup.run()
    setup.pipelines.wait("pages")
    assert [sorted(links) for links in setup.collector.pages_asked] == [
        ["https://a.example/one", "https://a.example/two"]
    ]
    bodies = {row.key: row.body for row in setup.store.articles(0, public_only=True)}
    assert bodies["a.example/one?"] == longer
    [name] = setup.pipelines.pages.pictures(["a.example/one?", "a.example/two?"]).values()
    file = setup.pipelines.pages.picture_file(name)
    assert file and file.read_bytes() == PICTURE
    assert file.stat().st_mode & 0o777 == 0o600
    for other in ("x.png", f"../{name}", "../pertune.db", "0" * 32 + ".png"):
        assert setup.pipelines.pages.picture_file(other) is None
    # Read once. When the news goes, so does the picture.
    setup.run("pages")
    assert len(setup.collector.pages_asked) == 1
    setup.now += KEEP_NEWS + HOUR
    setup.collector.answers.clear()
    setup.run()
    setup.pipelines.wait("pages")
    assert not file.exists()


def test_a_page_out_of_reach_is_tried_three_times(setup: Setup) -> None:
    setup.give("openai", item("one"), item("two"))
    away = page("one", failure=Failure.UNREACHABLE)
    setup.collector.page_answers["https://a.example/one"] = away
    setup.run()
    setup.pipelines.wait("pages")
    # Now it is the only one asked for, so this looks like being offline and does not count.
    setup.run("pages")
    assert setup.last("pages").outcome == "failed"
    for number in range(3):
        setup.give("openai", item(f"new {number}"))
        setup.run()
        setup.pipelines.wait("pages")
    asked = [link for links in setup.collector.pages_asked for link in links]
    assert asked.count("https://a.example/one") == 4
    assert asked.count("https://a.example/two") == 1


def test_a_picture_needs_its_name_and_nothing_else(setup: Setup) -> None:
    setup.pipelines.pages.save("k", "", (PICTURE, "png"), done=True)
    [name] = setup.pipelines.pages.pictures(["k"]).values()
    good = call_app(setup.database, setup.pipelines, "GET", f"/pictures/{name}", None)
    assert (good.status_code, good.headers["content-type"]) == (200, "image/png")
    for wrong in ("0" * 32 + ".png", "..%2Fpertune.db"):
        answer = call_app(setup.database, setup.pipelines, "GET", f"/pictures/{wrong}", None)
        assert answer.status_code == 404
