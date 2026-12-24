"""What leaves the main database for other programs, and what must not."""

import json
import os
import shlex
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from threading import Event, Thread
from typing import Any

import pytest
from test_news import NOW, Setup, item

from pertune.api.pipelines import Pipelines
from pertune.collect import PRESETS
from pertune.store import Database, NewNews, NewsStore
from pertune.store.migrations import MIGRATIONS


@pytest.fixture
def setup(tmp_path: Path) -> Setup:
    return Setup(tmp_path)


def turn(setup: Setup, on: bool) -> Any:
    return setup.call("PATCH", "/api/claude", {"enabled": on})


def exported(setup: Setup, table: str = "news") -> list[dict[str, Any]]:
    with closing(sqlite3.connect(setup.pipelines.public.path)) as db:
        db.row_factory = sqlite3.Row
        return [dict(row) for row in db.execute(f"SELECT * FROM {table}")]  # noqa: S608


def add_own(setup: Setup, name: str, *words: str) -> str:
    with setup.database.transaction() as db:
        db.execute(
            """INSERT INTO sources (id, name, url, kind, own, enabled, words)
               VALUES ('own-x', ?, 'https://own.example/feed', 'feed', 1, 1, ?)""",
            (name, json.dumps(words)),
        )
    return "own-x"


def test_nothing_is_shared_until_the_user_says_so(setup: Setup) -> None:
    setup.give("openai", item("one"))
    setup.run()
    assert not setup.pipelines.public.path.exists()
    assert setup.call("GET", "/api/claude")["enabled"] is False
    seen = turn(setup, True)
    assert (seen["enabled"], seen["news"], seen["kept_back"]) == (True, 1, [])
    assert setup.pipelines.public.path.exists()
    assert turn(setup, False)["news"] == 0
    assert not setup.pipelines.public.path.exists()
    setup.run()
    assert not list(setup.pipelines.public.path.parent.iterdir())


def test_only_public_text_is_anywhere_in_the_file(setup: Setup) -> None:
    turn(setup, True)
    add_own(setup, "CANARY-own-name", "CANARY-words")
    news = setup.store
    labels = ["public", "topic", "private", "", "PUBLIC", "public "]
    with setup.database.transaction() as db:
        for number, label in enumerate(labels):
            text = "shown-text" if label == "public" else f"CANARY-{number}"
            db.execute(
                "INSERT INTO news VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)",
                (number + 1, text, f"https://{text}/", text, text, NOW, label, "CANARY-body"),
            )
            db.execute("INSERT INTO news_sources VALUES (?, 'openai', 1)", (number + 1,))
        db.execute("INSERT INTO settings VALUES ('CANARY-setting', 'CANARY-value')")
    # An own source is never public, whatever its mark says.
    source = next(row for row in news.sources() if row.own)
    news.save_result(
        source,
        [NewNews("CANARY-l", "CANARY-s", "CANARY-t", "CANARY-e", NOW, True, "public", "CANARY-b")],
        now=NOW,
        problem=None,
        etag="CANARY-etag",
        modified=None,
        shareable=True,
    )
    setup.pipelines.share()
    raw = setup.pipelines.public.path.read_bytes()
    assert b"shown-text" in raw
    assert b"CANARY" not in raw
    assert {name for name in exported(setup)[0]} == {
        "title",
        "link",
        "excerpt",
        "published",
        "sources",
    }
    with closing(sqlite3.connect(setup.pipelines.public.path)) as db:
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master")}
    assert tables == {"news", "boards"}


@pytest.mark.parametrize("own_first", [True, False])
def test_an_own_source_leaves_no_trace_in_a_shared_article(setup: Setup, own_first: bool) -> None:
    turn(setup, True)
    own = add_own(setup, "Secret blog")
    secret = item("one", "Secret title", link="https://a.example/one?secret")
    order = [(own, secret), ("openai", item("one", "Known title"))]
    for source, article in order if own_first else reversed(order):
        setup.collector.answers.clear()
        setup.give(source, article)
        setup.run()
    setup.give(own, secret, item("two", "Only there"))
    setup.run()
    [row] = exported(setup)
    assert (row["title"], row["link"]) == ("Known title", "https://a.example/one")
    assert row["sources"] == '["OpenAI"]'
    assert b"ecret" not in setup.pipelines.public.path.read_bytes()
    assert setup.call("GET", "/api/claude")["kept_back"] == ["Secret blog"]


def test_words_of_the_user_keep_news_back(setup: Setup) -> None:
    turn(setup, True)
    setup.give("openai", item("before"))
    setup.run()
    setup.call("PATCH", "/api/sources/openai", {"words": ["my hobby"]})
    setup.give("openai", item("after my hobby"))
    setup.run()
    assert [row["title"] for row in exported(setup)] == ["before"]
    assert setup.call("GET", "/api/claude")["kept_back"] == ["OpenAI"]
    # The same article from a source with its original words is fine.
    setup.give("verge", item("after my hobby"))
    setup.run()
    assert sorted(row["title"] for row in exported(setup)) == ["after my hobby", "before"]
    assert {row["sources"] for row in exported(setup)} == {'["OpenAI"]', '["The Verge, mục AI"]'}


def test_the_time_of_reading_is_not_shared(setup: Setup) -> None:
    undated = item("undated")
    undated.dated = False
    setup.give("openai", item("dated"), undated)
    setup.run()
    setup.run("rankings")
    turn(setup, True)
    assert [row["published"] for row in exported(setup)] == ["2027-01-15T08:00:00Z", None]
    boards = exported(setup, "boards")
    assert len(boards) == 7
    assert "fetched_at" not in boards[0]
    assert boards[0]["published"] is None


def test_the_file_is_only_for_this_user_and_replaced_at_once(setup: Setup) -> None:
    turn(setup, True)
    public = setup.pipelines.public
    assert public.path.stat().st_mode & 0o777 == 0o600
    assert public.path.parent.stat().st_mode & 0o777 == 0o700
    done = Event()
    problems: list[Exception] = []

    def read() -> None:
        while not done.is_set():
            try:
                exported(setup)
                exported(setup, "boards")
            except Exception as error:
                problems.append(error)

    reader = Thread(target=read)
    reader.start()
    for _ in range(50):
        public.refresh()
    done.set()
    reader.join()
    assert problems == []
    assert os.listdir(public.path.parent) == ["public.db"]


def test_a_failing_export_does_not_fail_the_run(
    setup: Setup, capsys: pytest.CaptureFixture[str]
) -> None:
    turn(setup, True)
    public = setup.pipelines.public.path
    public.unlink()
    public.mkdir()
    setup.give("openai", item("one"))
    setup.run()
    assert setup.last().outcome == "ok"
    printed = capsys.readouterr().err
    assert printed.startswith("public copy: ")
    assert str(public) not in printed


def test_deleting_and_starting_renew_the_file(setup: Setup) -> None:
    turn(setup, True)
    setup.pipelines.public.path.unlink()
    Pipelines(setup.database, setup.collector)
    assert setup.pipelines.public.path.exists()


def test_the_command_is_for_this_machine(setup: Setup) -> None:
    seen = setup.call("GET", "/api/claude")
    words = shlex.split(seen["connect"])
    assert words[:7] == ["claude", "mcp", "add", "--scope", "user", "pertune", "--"]
    assert words[7:] == [
        sys.executable,
        "-I",
        "-m",
        "pertune.mcp",
        str(setup.database.data_dir / "public" / "public.db"),
    ]
    assert seen["disconnect"] == "claude mcp remove --scope user pertune"


def test_news_from_the_previous_version_waits_for_a_source(tmp_path: Path) -> None:
    url = next(preset.url for preset in PRESETS if preset.id == "openai")
    old = Database(tmp_path, MIGRATIONS[:5])
    with old.transaction() as db:
        db.execute(
            """INSERT INTO sources (id, name, url, kind, own, enabled, words, etag)
               VALUES ('openai', 'OpenAI', ?, 'feed', 0, 1, '[]', 'x')""",
            (url,),
        )
        db.execute(
            "INSERT INTO news VALUES (1, 'a.example/one?', 'l', 'one', '', ?, 1, 'public')", (NOW,)
        )
        db.execute("INSERT INTO news_sources VALUES (1, 'openai')")
    setup = Setup(tmp_path)
    assert NewsStore(setup.database).news(None, "", 0, 10)[0].title == "one"
    assert turn(setup, True)["news"] == 0
    setup.give("openai", item("one"))
    setup.run()
    # Asked for everything again, not only for what changed.
    assert all(job.etag is None for job in setup.collector.asked[0])
    assert setup.last().added == 0
    assert [row["title"] for row in exported(setup)] == ["one"]


def test_an_upgraded_app_collects_again_at_once(setup: Setup) -> None:
    setup.give("openai", item("one"))
    setup.run()
    setup.run("rankings")
    with setup.database.transaction() as db:
        db.execute("UPDATE news_sources SET shareable = 0")
    turn(setup, True)
    # The last run was just now, so the clock alone would wait for hours.
    assert not setup.pipelines.due("news")
    setup.collector.started.clear()
    setup.pipelines.start()
    assert setup.collector.started.wait(5)
    setup.pipelines.wait("news")
    setup.pipelines.stop()
    assert [row["title"] for row in exported(setup)] == ["one"]
    assert len(setup.collector.asked) == 2

    # Once it has its marks, opening the app again waits for the clock.
    again = Pipelines(setup.database, setup.collector, lambda: setup.now)
    again.start()
    setup.collector.started.clear()
    assert not setup.collector.started.wait(0.3)
    again.stop()
    assert len(setup.collector.asked) == 2
