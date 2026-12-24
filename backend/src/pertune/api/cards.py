"""Today, the library, and what the user told Pertune about themselves. All private."""

from collections.abc import Iterable
from datetime import date, timedelta
from threading import Lock
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints

from pertune.api.ai import Problem
from pertune.api.pipelines import DAY, Pipelines, local_day
from pertune.api.writing import Job, to_article
from pertune.cards.article import Need
from pertune.cards.rank import (
    MAX_WORDS,
    RECENT_SECONDS,
    Profile,
    Why,
    choose,
    make_pairs,
    matching_words,
    suggest_words,
)
from pertune.cards.topics import Topic, find_topics
from pertune.handoff import write_brief
from pertune.store import Database, WritingStore
from pertune.store.cards import CardRow, CardStore, Mark, NewCard

LIBRARY_CARDS = 60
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


class CardView(BaseModel):
    id: int
    day: str
    link: str
    title: str
    text: str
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
    skipped: bool
    followed: bool


class Today(BaseModel):
    state: Literal["welcome", "collecting", "no-news", "nothing", "ready"]
    news_at: float | None
    cards: list[CardView]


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
    earlier: list[CardView]
    stories: list[StoryView]
    stories_on: bool
    stories_at: float | None
    week: WeekView


class MarkChange(BaseModel):
    mark: Mark
    on: bool = True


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
    choosing = Lock()

    def topics(seconds: float) -> list[Topic]:
        rows = pipelines.news.articles(pipelines.clock() - seconds, public_only=False)
        return find_topics(to_article(row) for row in rows)

    def view(cards: Iterable[CardRow]) -> list[CardView]:
        cards = list(cards)
        written = writing.written(key for card in cards for key in card.keys)
        result: list[CardView] = []
        for card in cards:
            text = next((written[key] for key in card.keys if key in written), None)
            result.append(
                CardView(
                    id=card.id,
                    day=card.day,
                    link=card.link,
                    title=text.title if text else card.title,
                    text=text.point if text else card.excerpt,
                    written_by=text.model if text else None,
                    original_title=card.title,
                    original_text=card.excerpt,
                    sources=card.sources,
                    published_at=card.published_at,
                    dated=card.dated,
                    need=Need(card.need),
                    why=Why(card.why),
                    detail=card.detail,
                    skipped=card.skipped,
                    followed=card.followed,
                )
            )
        return result

    def find(card_id: int) -> CardRow:
        card = store.card(card_id)
        if card is None:
            raise HTTPException(404, "card-missing")
        return card

    def choose_today(day: str, known: ProfileView) -> None:
        followed = store.followed()[:FOLLOWED_AT_ONCE]
        fresh = _not_shown(topics(RECENT_SECONDS + 2 * DAY), store.shown_keys(), followed)
        leaning: dict[Need, int] = {}
        for pick in known.picked:
            leaning[pick.won] = leaning.get(pick.won, 0) + 1
            leaning[pick.lost] = leaning.get(pick.lost, 0) - 1
        profile = Profile(tuple(known.needs), known.unwanted, tuple(known.words), leaning)
        picks = choose(fresh, profile, [card.title for card in followed], pipelines.clock())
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
                for pick in picks
            ],
        )

    @routes.get("/today", operation_id="getToday")
    def today() -> Today:  # pyright: ignore[reportUnusedFunction]
        news_at = pipelines.fresh_news_at()
        content = store.profile()
        if content is None:
            return Today(state="welcome", news_at=news_at, cards=[])
        day = local_day(pipelines.clock())
        with choosing:
            cards = store.day(day)
            if not cards:
                if pipelines.running("news"):
                    return Today(state="collecting", news_at=news_at, cards=[])
                if news_at is None:
                    return Today(state="no-news", news_at=None, cards=[])
                choose_today(day, ProfileView.model_validate(content))
                cards = store.day(day)
        return Today(state="ready" if cards else "nothing", news_at=news_at, cards=view(cards))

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
