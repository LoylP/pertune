"""Today, the library, and what the user told Pertune about themselves. All private."""

from collections.abc import Iterable
from datetime import date, timedelta
from threading import Lock
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints

from pertune.api.ai import Problem
from pertune.api.pipelines import DAY, Pipelines, local_day
from pertune.api.words import Newsroom, OtherView, language_of, other_view
from pertune.api.writing import Job, to_article
from pertune.cards.article import Kind, Need, guess_kind
from pertune.cards.rank import (
    CARDS,
    LARGE,
    MAX_WORDS,
    RECENT_SECONDS,
    Pick,
    Profile,
    Why,
    choose,
    make_pairs,
    suggest_words,
)
from pertune.cards.topics import Topic, find_topics, matching_words
from pertune.handoff import write_brief
from pertune.store import Database, WritingStore
from pertune.store.cards import CardRow, CardStore, Mark, NewCard

LIBRARY_CARDS = 150
# A new list has to bring this many more cards that the AI wrote.
WORTH_RENEWING = 5
FOLLOWED_AT_ONCE = 30


Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Lines = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Words = Annotated[
    list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]],
    Field(max_length=MAX_WORDS),
]


class Picked(BaseModel):
    """Of two real articles, the need served by the one the user wanted to read more."""

    won: Need
    lost: Need


Picks = Annotated[list[Picked], Field(max_length=20)]


class ProfileBase(BaseModel):
    needs: Annotated[list[Need], Field(min_length=1, max_length=3)]
    unwanted: Need | None = None
    role: Line = ""
    goals: Lines = ""
    tools: Lines = ""


class ProfileView(ProfileBase):
    words: Words = []
    picked: Picks = []


class NewProfile(ProfileBase):
    # Null: let Pertune suggest words from the goals and tools.
    words: Words | None = None
    # Null: keep what was picked before.
    picked: Picks | None = None


class Known(BaseModel):
    profile: ProfileView | None


class PairSide(BaseModel):
    need: Need
    title: str
    excerpt: str
    sources: list[str]


class Pair(BaseModel):
    one: PairSide
    other: PairSide


class FactView(BaseModel):
    name: str
    value: str


class CardView(BaseModel):
    id: int
    day: str
    link: str
    title: str
    text: str
    # Of title and text. None: the source's own words.
    language: str | None
    other: OtherView | None
    # Set when an AI wrote title and text; the source's own words are then in original_*.
    written_by: str | None
    original_title: str
    original_text: str
    sources: list[str]
    published_at: float
    dated: bool
    need: Need
    why: Why
    detail: str
    kind: Kind
    # One of the five at the top.
    large: bool
    # A path on this machine.
    picture: str | None
    # From here on written by the AI, each part empty when there is none.
    short: str
    hook: str
    hook_note: str
    value: str
    # The words between ** are the important ones.
    points: list[str]
    facts: list[FactView]
    keywords: list[str]
    opened: bool
    skipped: bool
    followed: bool
    briefed: bool


class Writing(BaseModel):
    done: int
    total: int


class Today(BaseModel):
    state: Literal["welcome", "collecting", "writing", "no-news", "nothing", "ready"]
    news_at: float | None
    cards: list[CardView]
    # While the AI writes, once it is known how much.
    progress: Writing | None = None
    # The AI wrote about other news after this list was made.
    can_renew: bool = False


class StoryArticle(BaseModel):
    title: str
    link: str
    sources: list[str]
    published_at: float


class StoryClaim(BaseModel):
    kind: Literal["view", "evidence", "counter"]
    who: str
    says: str
    article: int


class StoryView(BaseModel):
    idea: str
    articles: list[StoryArticle]
    claims: list[StoryClaim]
    written_by: str
    # Words of the user that appear in it, found on this machine.
    yours: list[str]


class WeekView(BaseModel):
    days: int
    shown: int
    opened: int
    briefed: int


class Library(BaseModel):
    followed: list[CardView]
    # What the user opened, the last first, and what they made a brief of.
    seen: list[CardView]
    briefed: list[CardView]
    # From the lists of earlier days.
    earlier: list[CardView]
    stories: list[StoryView]
    stories_on: bool
    stories_at: float | None
    week: WeekView


class MarkChange(BaseModel):
    mark: Mark
    on: bool = True


class OpenArticle(BaseModel):
    link: Annotated[str, StringConstraints(max_length=2000)]


class BriefWish(BaseModel):
    why: Lines = ""
    want: Lines
    repo: Line = ""
    done: Lines


class Brief(BaseModel):
    text: str


def create_card_routes(pipelines: Pipelines, store: CardStore, database: Database) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api", responses=problems)
    writing = WritingStore(database)
    newsroom = Newsroom(database, pipelines.pages)
    choosing = Lock()

    def topics(seconds: float) -> list[Topic]:
        rows = pipelines.news.articles(pipelines.clock() - seconds, public_only=False)
        return find_topics(to_article(row) for row in rows)

    def view(cards: Iterable[CardRow]) -> list[CardView]:
        cards = list(cards)
        written = writing.written(key for card in cards for key in card.keys)
        pictures = pipelines.pages.pictures(key for card in cards for key in card.keys)
        result: list[CardView] = []
        for card in cards:
            text = next((written[key] for key in card.keys if key in written), None)
            picture = next((pictures[key] for key in card.keys if key in pictures), None)
            more = text.more if text else {}
            need, why = Need(card.need), Why(card.why)
            matched = card.detail.split(", ") if why is Why.WORDS else []
            result.append(
                CardView(
                    id=card.id,
                    day=card.day,
                    link=card.link,
                    title=text.title if text else card.title,
                    text=text.point if text else card.excerpt,
                    language=language_of(text) if text else None,
                    other=other_view(text) if text else None,
                    written_by=text.model if text else None,
                    original_title=card.title,
                    original_text=card.excerpt,
                    sources=card.sources,
                    published_at=card.published_at,
                    dated=card.dated,
                    need=need,
                    why=why,
                    detail=card.detail,
                    kind=Kind(more.get("kind") or guess_kind(card.title, need)),
                    large=card.place < LARGE,
                    picture=f"/pictures/{picture}" if picture else None,
                    short=more.get("short", ""),
                    hook=more.get("hook", ""),
                    hook_note=more.get("hook_note", ""),
                    value=more.get("value", ""),
                    points=more.get("points", []),
                    facts=[FactView.model_validate(fact) for fact in more.get("facts", [])],
                    keywords=more.get("keywords") or matched,
                    opened=card.opened,
                    skipped=card.skipped,
                    followed=card.followed,
                    briefed=card.briefed,
                )
            )
        return result

    def find(card_id: int) -> CardRow:
        card = store.card(card_id)
        if card is None:
            raise HTTPException(404, "card-missing")
        return card

    def unwritten(topics: list[Topic]) -> set[str]:
        """What the AI could have read but has not, when it writes at all."""
        keys = {article.key for topic in topics for article in topic.articles}
        written = set(writing.written(keys))
        if not written:
            return set()
        rows = pipelines.news.articles(0, public_only=True)
        return {row.key for row in rows if row.key in keys} - written

    def best(known: ProfileView, instead_of: Iterable[CardRow] = ()) -> list[Pick]:
        """What to show now, as if the cards in `instead_of` had never been shown."""
        followed = store.followed()[:FOLLOWED_AT_ONCE]
        shown = store.shown_keys() - {key for card in instead_of for key in card.keys}
        fresh = _not_shown(topics(RECENT_SECONDS + 2 * DAY), shown, followed)
        leaning: dict[Need, int] = {}
        for pick in known.picked:
            leaning[pick.won] = leaning.get(pick.won, 0) + 1
            leaning[pick.lost] = leaning.get(pick.lost, 0) - 1
        profile = Profile(tuple(known.needs), known.unwanted, tuple(known.words), leaning)
        titles = [card.title for card in followed]
        return choose(fresh, profile, titles, pipelines.clock(), unwritten(fresh))

    def can_renew(cards: list[CardRow], known: ProfileView) -> bool:
        writer = pipelines.writer
        if writer is None or not writer.writes_cards() or pipelines.running("cards"):
            return False
        untouched = [card.keys for card in cards if not card.touched]
        most = len(untouched) - count_written(untouched)
        if most < WORTH_RENEWING:
            return False
        picks = best(known, [card for card in cards if not card.touched])[: len(untouched)]
        new = [[a.key for a in pick.topic.articles] for pick in picks]
        return count_written(new) - count_written(untouched) >= WORTH_RENEWING

    def count_written(cards: list[list[str]]) -> int:
        written = writing.written(key for keys in cards for key in keys).keys()
        return sum(not written.isdisjoint(keys) for keys in cards)

    def progress() -> Writing | None:
        done = pipelines.writer.progress() if pipelines.writer else None
        return Writing(done=done[0], total=done[1]) if done else None

    def choose_today(day: str, known: ProfileView, count: int = CARDS) -> None:
        store.add_day(
            day,
            [
                NewCard(
                    keys=[a.key for a in pick.topic.articles],
                    link=pick.topic.main.link,
                    title=pick.topic.main.title,
                    excerpt=pick.topic.main.excerpt,
                    sources=list(pick.topic.sources),
                    published_at=pick.topic.main.published_at,
                    dated=pick.topic.main.dated,
                    need=pick.topic.main.need,
                    why=pick.why,
                    detail=pick.detail,
                )
                for pick in best(known)[:count]
            ],
        )

    @routes.get("/today", operation_id="getToday")
    def today(at_once: bool = False) -> Today:  # pyright: ignore[reportUnusedFunction]
        """`at_once` chooses now, without waiting for the AI."""
        news_at = pipelines.fresh_news_at()
        content = store.profile()
        if content is None:
            return Today(state="welcome", news_at=news_at, cards=[])
        known = ProfileView.model_validate(content)
        day = local_day(pipelines.clock())
        with choosing:
            cards = store.day(day)
            if not cards:
                if pipelines.running("news"):
                    return Today(state="collecting", news_at=news_at, cards=[])
                if news_at is None:
                    return Today(state="no-news", news_at=None, cards=[])
                if not at_once and pipelines.awaiting_cards():
                    return Today(state="writing", news_at=news_at, cards=[], progress=progress())
                choose_today(day, known)
                cards = store.day(day)
        return Today(
            state="ready" if cards else "nothing",
            news_at=news_at,
            cards=view(cards),
            progress=progress(),
            can_renew=can_renew(cards, known),
        )

    @routes.post("/today", operation_id="renewToday")
    def renew_today() -> Today:  # pyright: ignore[reportUnusedFunction]
        """The user asked for a new list. Cards they already did something with stay."""
        content = store.profile()
        day = local_day(pipelines.clock())
        with choosing:
            if content is not None:
                known = ProfileView.model_validate(content)
                if can_renew(store.day(day), known):
                    choose_today(day, known, CARDS - store.clear_day(day))
        return today()

    @routes.get("/library", operation_id="getLibrary")
    def library() -> Library:  # pyright: ignore[reportUnusedFunction]
        now = pipelines.clock()
        day = local_day(now)
        content = store.profile()
        words = ProfileView.model_validate(content).words if content else []
        stories = writing.stories()
        followed = store.followed()
        ids = {card.id for card in followed}
        week = store.activity((date.fromisoformat(day) - timedelta(days=6)).isoformat())
        return Library(
            followed=view(followed),
            seen=view(store.opened(LIBRARY_CARDS)),
            briefed=view(store.briefed()),
            earlier=view(c for c in store.before(day, LIBRARY_CARDS) if c.id not in ids),
            stories=[
                StoryView(
                    **content,
                    written_by=model,
                    yours=matching_words(words, " ".join(a["title"] for a in content["articles"])),
                )
                for _, model, content in stories
            ],
            stories_on=writing.job(Job.STORIES).enabled,
            stories_at=stories[0][0] if stories else None,
            week=WeekView(**vars(week)),
        )

    @routes.post("/cards", operation_id="openArticle")
    def open_article(asked: OpenArticle) -> CardView:  # pyright: ignore[reportUnusedFunction]
        """A card for an article of the news page, so everything a card can do works there too."""
        row = next((r for r in pipelines.news.news(None) if r.link == asked.link), None)
        if row is None:
            raise HTTPException(404, "card-missing")
        with choosing:
            if store.with_key(row.key) is None:
                card = NewCard(
                    keys=[row.key],
                    link=row.link,
                    title=row.title,
                    excerpt=row.excerpt,
                    sources=row.sources,
                    published_at=row.published_at,
                    dated=row.dated,
                    need=newsroom.need(row),
                    why=Why.OPENED,
                    detail="",
                )
                store.add_extra(local_day(pipelines.clock()), card)
        found = store.with_key(row.key)
        assert found is not None  # noqa: S101
        return view([found])[0]

    @routes.get("/cards/{card_id}", operation_id="getCard")
    def get_card(card_id: int) -> CardView:  # pyright: ignore[reportUnusedFunction]
        return view([find(card_id)])[0]

    @routes.post("/cards/{card_id}/mark", operation_id="markCard")
    def mark(card_id: int, change: MarkChange) -> CardView:  # pyright: ignore[reportUnusedFunction]
        find(card_id)
        store.mark(card_id, change.mark, pipelines.clock() if change.on else None)
        return view([find(card_id)])[0]

    @routes.post("/cards/{card_id}/brief", operation_id="writeBrief")
    def brief(card_id: int, wish: BriefWish) -> Brief:  # pyright: ignore[reportUnusedFunction]
        """Only the link comes from the card."""
        if not wish.want or not wish.done:
            raise HTTPException(409, "brief-incomplete")
        link = find(card_id).link
        text = write_brief(link=link, why=wish.why, want=wish.want, repo=wish.repo, done=wish.done)
        return Brief(text=text)

    @routes.get("/profile", operation_id="getProfile")
    def get_profile() -> Known:  # pyright: ignore[reportUnusedFunction]
        content = store.profile()
        return Known(profile=ProfileView.model_validate(content) if content else None)

    @routes.put("/profile", operation_id="saveProfile")
    def save_profile(new: NewProfile) -> Known:  # pyright: ignore[reportUnusedFunction]
        before = store.profile()
        needs = list(dict.fromkeys(new.needs))
        words = new.words
        if words is None:
            words = suggest_words(new.tools, new.goals, new.role)
        picked = new.picked
        if picked is None:
            picked = ProfileView.model_validate(before).picked if before else []
        known = ProfileView.model_validate(
            {
                **new.model_dump(),
                "needs": needs,
                "unwanted": None if new.unwanted in needs else new.unwanted,
                "words": words,
                "picked": picked,
            }
        )
        store.save_profile(known.model_dump(mode="json"))
        return Known(profile=known)

    @routes.delete("/profile", operation_id="forgetProfile")
    def forget_profile() -> Known:  # pyright: ignore[reportUnusedFunction]
        store.forget()
        return Known(profile=None)

    @routes.get("/profile/pairs", operation_id="listPairs")
    def pairs() -> list[Pair]:  # pyright: ignore[reportUnusedFunction]
        found = make_pairs(topics(7 * DAY), pipelines.clock())
        return [Pair(one=_side(one), other=_side(other)) for one, other in found]

    return routes


def _side(topic: Topic) -> PairSide:
    return PairSide(
        need=topic.main.need,
        title=topic.main.title,
        excerpt=topic.main.excerpt,
        sources=list(topic.sources),
    )


def _not_shown(topics: list[Topic], shown: set[str], followed: list[CardRow]) -> list[Topic]:
    """An event comes back only when the user follows it and there is something newer."""
    since = {key: card.published_at for card in followed for key in card.keys}
    result: list[Topic] = []
    for topic in topics:
        known = [a.key for a in topic.articles if a.key in shown]
        if not known:
            result.append(topic)
        elif moments := [since[key] for key in known if key in since]:
            newer = [
                a for a in topic.articles if a.key not in shown and a.published_at > max(moments)
            ]
            if newer:
                result.append(Topic(newer[0], tuple(newer[1:])))
    return result
