"""The news of the day, the news kept by earlier versions, and what to look for. All private."""

from threading import Lock
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints

from pertune.api.ai import Problem
from pertune.api.pipelines import DAY, Pipelines, local_day
from pertune.api.words import to_article
from pertune.cards.article import Need
from pertune.cards.rank import (
    MAX_WORDS,
    RECENT_SECONDS,
    Pick,
    Profile,
    Why,
    choose,
    suggest_words,
)
from pertune.cards.topics import Topic, find_topics
from pertune.store import Database, WritingStore
from pertune.store.cards import CardRow, CardStore, Mark, NewCard

SEEN_AT_MOST = 150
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


class CardView(BaseModel):
    id: int
    day: str
    link: str
    # The words of the source.
    title: str
    text: str
    sources: list[str]
    published_at: float
    dated: bool
    why: Why
    detail: str
    skipped: bool


class Today(BaseModel):
    state: Literal["collecting", "no-news", "nothing", "ready"]
    news_at: float | None
    cards: list[CardView]


class OldCard(CardView):
    """As an earlier version showed it, which may be in the words of an AI."""

    written_by: str | None
    # A path on this machine.
    picture: str | None


class OldNews(BaseModel):
    followed: list[OldCard]
    # What the user opened, the last first, and what they made a brief of.
    seen: list[OldCard]
    briefed: list[OldCard]


class MarkChange(BaseModel):
    mark: Mark
    on: bool = True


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

    def old(cards: list[CardRow]) -> list[OldCard]:
        written = writing.written(key for card in cards for key in card.keys)
        pictures = pipelines.pages.pictures(key for card in cards for key in card.keys)
        result: list[OldCard] = []
        for card in cards:
            text = next((written[key] for key in card.keys if key in written), None)
            picture = next((pictures[key] for key in card.keys if key in pictures), None)
            shown = _view(card).model_dump()
            if text:
                shown |= {"title": text.title, "text": text.point}
            result.append(
                OldCard(
                    **shown,
                    written_by=text.model if text else None,
                    picture=f"/pictures/{picture}" if picture else None,
                )
            )
        return result

    def find(card_id: int) -> CardRow:
        card = store.card(card_id)
        if card is None:
            raise HTTPException(404, "card-missing")
        return card

    def best(known: ProfileView | None) -> list[Pick]:
        followed = store.followed()[:FOLLOWED_AT_ONCE]
        fresh = _not_shown(topics(RECENT_SECONDS + 2 * DAY), store.shown_keys(), followed)
        leaning: dict[Need, int] = {}
        for pick in known.picked if known else []:
            leaning[pick.won] = leaning.get(pick.won, 0) + 1
            leaning[pick.lost] = leaning.get(pick.lost, 0) - 1
        profile = (
            Profile(tuple(known.needs), known.unwanted, tuple(known.words), leaning)
            if known
            else Profile()
        )
        titles = [card.title for card in followed]
        return choose(fresh, profile, titles, pipelines.clock())

    def choose_today(day: str) -> None:
        content = store.profile()
        known = ProfileView.model_validate(content) if content else None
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
                for pick in best(known)
            ],
        )

    @routes.get("/today", operation_id="getToday")
    def today() -> Today:  # pyright: ignore[reportUnusedFunction]
        news_at = pipelines.fresh_news_at()
        day = local_day(pipelines.clock())
        with choosing:
            cards = store.day(day)
            if not cards:
                if pipelines.running("news"):
                    return Today(state="collecting", news_at=news_at, cards=[])
                if news_at is None:
                    return Today(state="no-news", news_at=None, cards=[])
                choose_today(day)
                cards = store.day(day)
        return Today(
            state="ready" if cards else "nothing", news_at=news_at, cards=[_view(c) for c in cards]
        )

    @routes.get("/old/news", operation_id="getOldNews")
    def old_news() -> OldNews:  # pyright: ignore[reportUnusedFunction]
        return OldNews(
            followed=old(store.followed()),
            seen=old(store.opened(SEEN_AT_MOST)),
            briefed=old(store.briefed()),
        )

    @routes.post("/cards/{card_id}/mark", operation_id="markCard")
    def mark(card_id: int, change: MarkChange) -> CardView:  # pyright: ignore[reportUnusedFunction]
        find(card_id)
        store.mark(card_id, change.mark, pipelines.clock() if change.on else None)
        return _view(find(card_id))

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

    return routes


def _view(card: CardRow) -> CardView:
    return CardView(
        id=card.id,
        day=card.day,
        link=card.link,
        title=card.title,
        text=card.excerpt,
        sources=card.sources,
        published_at=card.published_at,
        dated=card.dated,
        why=Why(card.why),
        detail=card.detail,
        skipped=card.skipped,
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
