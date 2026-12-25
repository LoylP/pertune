"""The news of the day, and what earlier versions kept, through the API."""

import asyncio
import json
from datetime import date
from pathlib import Path
from typing import Any

import httpx
import pytest
from fake_provider import field_answer
from fastapi import FastAPI
from test_news import NOW, FakeCollector, item

from pertune.api.ai import create_ai_routes
from pertune.api.cards import create_card_routes
from pertune.api.pipelines import DAY, HOUR, Pipelines
from pertune.collect import Item, SourceResult
from pertune.llm import Answer, KeyStore, LlmError, Purpose, Reason, Request, Usage
from pertune.store import AiStore, Database, ModelRow, ProviderRow
from pertune.store.cards import CardStore
from pertune.store.migrations import MIGRATIONS

MODEL = {"provider_id": "p1", "model": "demo"}
PROFILE = {"needs": ["update", "help"], "unwanted": "divert"}


class FakeGateway:
    """Remembers what it was sent."""

    def __init__(self) -> None:
        self.asked: list[Request] = []
        self.error: Reason | None = None
        self.write_field = field_answer

    def complete(self, request: Request) -> Answer:
        self.asked.append(request)
        if self.error:
            raise LlmError(self.error)
        assert request.purpose is Purpose.FIELDS
        return Answer(self.write_field(request.parts[0].text), Usage(3, True, 100, 20))


class Setup:
    def __init__(self, folder: Path) -> None:
        self.now = NOW
        self.database = Database(folder)
        self.collector = FakeCollector()
        self.pipelines = Pipelines(self.database, self.collector, lambda: self.now)
        self.gateway: Any = FakeGateway()
        ai = AiStore(self.database)
        ai.save_provider(
            ProviderRow("p1", "ollama", "http://127.0.0.1:1", True, False, False, "ollama", "Demo")
        )
        ai.save_models(ai.providers()[0], [ModelRow("demo", "Demo", (0, 0), True)])
        self.cards = CardStore(self.database)
        self.app = FastAPI()
        self.app.include_router(create_ai_routes(self.database, KeyStore(None), self.gateway))
        self.app.include_router(create_card_routes(self.pipelines, self.cards, self.database))

    def give(self, source: str, *items: Item) -> None:
        self.collector.answers[source] = SourceResult(source_id=source, items=list(items))

    def run(self, pipeline: str = "news") -> None:
        assert self.pipelines.run(pipeline)
        self.pipelines.wait(pipeline)

    def call(self, method: str, path: str, body: object = None, expect: int = 200) -> Any:
        async def send() -> httpx.Response:
            transport = httpx.ASGITransport(self.app)
            async with httpx.AsyncClient(transport=transport, base_url="http://x") as client:
                return await client.request(method, f"/api{path}", json=body)

        response = asyncio.run(send())
        assert response.status_code == expect, response.text
        return response.json()

    def today(self) -> list[Any]:
        return self.call("GET", "/today")["cards"]


@pytest.fixture
def setup(tmp_path: Path) -> Setup:
    setup = Setup(tmp_path)
    setup.give("openai", item("apple"), item("birch"), item("cedar"))
    setup.give("verge", item("daisy"), item("How to plant elder"))
    setup.give("techcrunch", item("fern"), item("Why grape matters"))
    return setup


# Today


def test_the_way_to_the_first_cards(setup: Setup) -> None:
    setup.call("PUT", "/profile", PROFILE)
    assert setup.call("GET", "/today")["state"] == "no-news"
    setup.collector.gate.clear()
    setup.pipelines.run("news")
    assert setup.call("GET", "/today")["state"] == "collecting"
    setup.collector.gate.set()
    setup.pipelines.wait("news")
    cards = setup.today()
    assert len(cards) == 7
    assert [card["why"] for card in cards[:5]].count("outside") == 1
    assert setup.gateway.asked == []


def test_news_needs_no_profile(setup: Setup) -> None:
    setup.run()
    cards = setup.today()
    assert len(cards) == 7
    assert {card["why"] for card in cards} == {"recent"}


def test_the_page_stays_the_same_all_day(setup: Setup) -> None:
    setup.run()
    setup.call("PUT", "/profile", PROFILE)
    morning = setup.today()
    setup.give("ars", *(item(f"How to do {name}") for name in ("iris", "hazel")))
    setup.now += HOUR
    setup.run()
    setup.call("PUT", "/profile", {"needs": ["perspective"]})
    assert setup.today() == morning
    setup.now += DAY
    setup.give("ars", item("Why jasmine", at=setup.now))
    setup.run()
    [tomorrow, *_] = setup.today()
    assert tomorrow["title"] == "Why jasmine"
    assert not {c["link"] for c in morning} & {c["link"] for c in setup.today()}


def test_stale_news_is_not_called_today(setup: Setup) -> None:
    setup.run()
    setup.call("PUT", "/profile", PROFILE)
    setup.now += 2 * DAY
    assert setup.call("GET", "/today")["state"] == "no-news"


def test_what_the_user_does_with_a_card(setup: Setup) -> None:
    setup.run()
    setup.call("PUT", "/profile", PROFILE)
    one, two, *_ = setup.today()
    assert setup.call("POST", f"/cards/{one['id']}/mark", {"mark": "skipped"})["skipped"]
    assert not setup.call("POST", f"/cards/{one['id']}/mark", {"mark": "skipped", "on": False})[
        "skipped"
    ]
    setup.call("POST", f"/cards/{two['id']}/mark", {"mark": "followed"})
    setup.call("POST", f"/cards/{two['id']}/mark", {"mark": "opened"})
    setup.call("POST", "/cards/999/mark", {"mark": "opened"}, expect=404)
    setup.call("POST", f"/cards/{two['id']}/mark", {"mark": "day"}, expect=422)
    old = setup.call("GET", "/old/news")
    assert [[c["id"] for c in old[part]] for part in ("followed", "seen", "briefed")] == [
        [two["id"]],
        [two["id"]],
        [],
    ]
    # The news behind it is deleted after 90 days, the followed card is not.
    setup.now += 91 * DAY
    setup.collector.answers.clear()
    setup.run()
    assert setup.pipelines.news.articles(0, public_only=False) == []
    [kept] = setup.call("GET", "/old/news")["followed"]
    assert (kept["title"], kept["link"]) == (two["title"], two["link"])


def test_a_followed_event_comes_back_only_with_something_newer(setup: Setup) -> None:
    title = "Friend's AI pendant now costs $999 per month"
    setup.collector.answers.clear()
    setup.give("openai", item("p1", title))
    setup.give("ars", item("apple"), item("birch"))
    setup.run()
    setup.call("PUT", "/profile", PROFILE)
    card = next(c for c in setup.today() if c["title"] == title)
    setup.call("POST", f"/cards/{card['id']}/mark", {"mark": "followed"})
    setup.now += DAY
    later = "Friend's AI pendant now costs $999 per month, buyers angry"
    setup.give("verge", item("p2", later, at=setup.now - HOUR))
    setup.run()
    [again] = [c for c in setup.today() if c["title"] == later]
    assert (again["why"], again["detail"]) == ("followed", title)


def test_the_profile_can_be_seen_changed_and_erased(setup: Setup) -> None:
    setup.run()
    body = PROFILE | {
        "goals": "Build an agent",
        "tools": "CANARY-tool",
        "picked": [{"won": "help", "lost": "update"}],
    }
    known = setup.call("PUT", "/profile", body)["profile"]
    assert known["words"] == ["CANARY-tool", "Build", "agent"]
    changed = setup.call("PUT", "/profile", PROFILE | {"words": ["CANARY-word"]})["profile"]
    assert (changed["words"], changed["picked"]) == (
        ["CANARY-word"],
        [{"won": "help", "lost": "update"}],
    )
    setup.call("PUT", "/profile", {"needs": []}, expect=422)
    setup.today()
    setup.call("DELETE", "/profile")
    assert setup.call("GET", "/profile")["profile"] is None
    assert setup.call("GET", "/old/news") == {"followed": [], "seen": [], "briefed": []}
    # Not even in the unused parts of the file.
    assert b"CANARY" not in setup.database.path.read_bytes()


def test_the_day_of_the_update_gets_the_larger_page(tmp_path: Path) -> None:
    old = Database(tmp_path, MIGRATIONS[:7])
    today = date.today().isoformat()
    row = "INSERT INTO cards VALUES (?, ?, ?, '[]', 'l', 't', '', '[]', 1, 1, 'update', 'need', '',"
    with old.transaction() as db:
        db.execute(f"{row} NULL, NULL, NULL, NULL)", (1, today, 0))
        db.execute(f"{row} NULL, NULL, 5, NULL)", (2, today, 1))
        db.execute(f"{row} NULL, NULL, NULL, NULL)", (3, "2020-01-01", 0))
    cards = CardStore(Database(tmp_path))
    assert cards.day(today) == []
    assert [card.id for card in cards.followed()] == [2]
    assert [getattr(cards.card(number), "id", None) for number in (1, 2, 3)] == [None, 2, 3]


def test_everything_from_the_previous_version_survives(tmp_path: Path) -> None:
    old = Database(tmp_path, MIGRATIONS[:6])
    with old.transaction() as db:
        db.execute(
            "INSERT INTO news VALUES (1, 'a.example/one?', 'l', 'one', '', ?, 1, 'public')",
            (NOW,),
        )
        db.execute(
            """INSERT INTO sources (id, name, url, kind, own, enabled, words, etag)
               VALUES ('openai', 'OpenAI', 'u', 'feed', 0, 1, '[]', 'x')"""
        )
        db.execute("INSERT INTO news_sources VALUES (1, 'openai', 1)")
    setup = Setup(tmp_path)
    longer = item("one").model_copy(update={"body": "The whole article."})
    setup.give("openai", longer)
    setup.run()
    assert setup.collector.asked[0][0].etag is None
    [row] = setup.pipelines.news.articles(0, public_only=True)
    assert row.body == "The whole article."


def test_an_update_leaves_nothing_of_claude_code_but_the_log(tmp_path: Path) -> None:
    old = Database(tmp_path, MIGRATIONS[:8])
    with old.transaction() as db:
        columns = [row["name"] for row in db.execute("PRAGMA table_info(providers)")]
        values = {"id": "c1", "kind": "claude-code", "catalog": "claude-code", "name": "Claude"}
        row = [values.get(c, "" if c == "base_url" else 1) for c in columns]
        db.execute(f"INSERT INTO providers VALUES ({', '.join('?' * len(row))})", row)  # noqa: S608
        db.execute("UPDATE ai_jobs SET enabled = 1, provider_id = 'c1', model = 'opus'")
    new = Database(tmp_path)
    assert AiStore(new).providers() == []
    with new.transaction() as db:
        assert not db.execute("SELECT 1 FROM ai_jobs WHERE enabled").fetchall()


def test_news_from_earlier_versions_looks_as_it_did(setup: Setup) -> None:
    setup.run()
    one, *_ = setup.today()
    setup.call("POST", f"/cards/{one['id']}/mark", {"mark": "briefed"})
    name = "0" * 32 + ".png"
    with setup.database.transaction() as db:
        [key] = json.loads(
            db.execute("SELECT keys FROM cards WHERE id = ?", (one["id"],)).fetchone()[0]
        )
        db.execute("INSERT INTO written VALUES (?, 'Tiêu đề', 'Ý chính', 'demo', 1, '{}')", (key,))
        db.execute("INSERT INTO pages VALUES (?, '', ?, 1, 1)", (key, name))
    [old] = setup.call("GET", "/old/news")["briefed"]
    assert (old["title"], old["text"], old["written_by"]) == ("Tiêu đề", "Ý chính", "demo")
    assert (old["picture"], old["link"]) == (f"/pictures/{name}", one["link"])
    # The page of the day keeps the words of the source.
    assert setup.today()[0]["title"] == one["title"]
