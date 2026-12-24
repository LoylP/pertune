"""The profile, the cards that were shown, and what the user did with them. All private."""

import json
import sqlite3
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Literal, get_args

from pertune.store.database import Database

Mark = Literal["opened", "skipped", "followed", "briefed"]


@dataclass(frozen=True)
class NewCard:
    keys: list[str]
    link: str
    title: str
    excerpt: str
    sources: list[str]
    published_at: float
    dated: bool
    need: str
    why: str
    detail: str


@dataclass(frozen=True)
class CardRow(NewCard):
    id: int
    day: str
    opened: bool
    skipped: bool
    followed: bool
    briefed: bool
    place: int
    touched: bool


@dataclass(frozen=True)
class Activity:
    days: int
    shown: int
    opened: int
    briefed: int


# Cards from the news page come after all others of their day.
EXTRA_PLACE = 1000


class CardStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def profile(self) -> Any | None:
        with self._database.transaction() as db:
            row = db.execute("SELECT content FROM profile").fetchone()
        return json.loads(row["content"]) if row else None

    def save_profile(self, content: Any) -> None:
        with self._database.transaction() as db:
            db.execute("INSERT OR REPLACE INTO profile VALUES (1, ?)", (json.dumps(content),))

    def forget(self) -> None:
        """The profile, every card and everything done with them."""
        with self._database.transaction() as db:
            db.execute("PRAGMA secure_delete = ON")
            db.execute("DELETE FROM profile")
            db.execute("DELETE FROM cards")

    def add_day(self, day: str, cards: Sequence[NewCard]) -> None:
        self._add(day, list(enumerate(cards)), extra=False)

    def _add(self, day: str, cards: Sequence[tuple[int, NewCard]], *, extra: bool) -> None:
        with self._database.transaction() as db:
            db.executemany(
                """INSERT INTO cards (day, place, keys, link, title, excerpt, sources,
                     published_at, dated, need, why, detail, extra)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                [
                    (
                        day,
                        place,
                        json.dumps(card.keys),
                        card.link,
                        card.title,
                        card.excerpt,
                        json.dumps(card.sources),
                        card.published_at,
                        card.dated,
                        card.need,
                        card.why,
                        card.detail,
                        extra,
                    )
                    for place, card in cards
                ],
            )

    def clear_day(self, day: str) -> int:
        """Drop the cards nobody touched. The others move to the end. Returns how many stay."""
        touched = "coalesce(opened_at, skipped_at, followed_at, briefed_at) IS NOT NULL"
        with self._database.transaction() as db:
            db.execute(f"DELETE FROM cards WHERE day = ? AND NOT extra AND NOT ({touched})", (day,))  # noqa: S608
            kept = db.execute(
                "SELECT id FROM cards WHERE day = ? AND NOT extra ORDER BY place DESC", (day,)
            ).fetchall()
            top = db.execute(
                "SELECT max(place) FROM cards WHERE day = ? AND NOT extra", (day,)
            ).fetchone()[0]
            for number, row in enumerate(kept):
                place = (top or 0) + 100 + len(kept) - number
                db.execute("UPDATE cards SET place = ? WHERE id = ?", (place, row["id"]))
        return len(kept)

    def day(self, day: str) -> list[CardRow]:
        return self._cards("day = ? AND NOT extra ORDER BY place", (day,))

    def card(self, card_id: int) -> CardRow | None:
        return next(iter(self._cards("id = ?", (card_id,))), None)

    def followed(self) -> list[CardRow]:
        return self._cards("followed_at IS NOT NULL ORDER BY followed_at DESC", ())

    def before(self, day: str, limit: int) -> list[CardRow]:
        return self._cards("day < ? AND NOT extra ORDER BY day DESC, place LIMIT ?", (day, limit))

    def opened(self, limit: int) -> list[CardRow]:
        return self._cards("opened_at IS NOT NULL ORDER BY opened_at DESC LIMIT ?", (limit,))

    def briefed(self) -> list[CardRow]:
        return self._cards("briefed_at IS NOT NULL ORDER BY briefed_at DESC", ())

    def with_key(self, key: str) -> CardRow | None:
        """The newest card about this article."""
        found = self._cards(
            "EXISTS (SELECT 1 FROM json_each(cards.keys) WHERE value = ?) ORDER BY id DESC LIMIT 1",
            (key,),
        )
        return next(iter(found), None)

    def add_extra(self, day: str, card: NewCard) -> None:
        """A card for an article the user opened from the news page."""
        with self._database.transaction() as db:
            top = db.execute("SELECT max(place) FROM cards WHERE day = ?", (day,)).fetchone()[0]
        place = max(EXTRA_PLACE, (top or 0) + 1)
        self._add(day, [(place, card)], extra=True)

    def shown_keys(self) -> set[str]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT DISTINCT value FROM cards, json_each(cards.keys)").fetchall()
        return {row[0] for row in rows}

    def mark(self, card_id: int, mark: Mark, at: float | None) -> None:
        """The first time counts. None takes the mark away."""
        column = f"{mark}_at"
        with self._database.transaction() as db:
            db.execute(
                f"UPDATE cards SET {column} = iif(? IS NULL, NULL, ifnull({column}, ?)) "  # noqa: S608
                "WHERE id = ?",
                (at, at, card_id),
            )

    def activity(self, since_day: str) -> Activity:
        with self._database.transaction() as db:
            row = db.execute(
                """SELECT count(DISTINCT iif(opened_at OR skipped_at OR followed_at OR briefed_at,
                       day, NULL)), count(iif(extra, NULL, 1)), count(opened_at), count(briefed_at)
                   FROM cards WHERE day >= ?""",
                (since_day,),
            ).fetchone()
        return Activity(*row)

    def _cards(self, where: str, values: tuple[Any, ...]) -> list[CardRow]:
        with self._database.transaction() as db:
            rows = db.execute(f"SELECT * FROM cards WHERE {where}", values).fetchall()  # noqa: S608
        return [_card(row) for row in rows]


def _card(row: sqlite3.Row) -> CardRow:
    return CardRow(
        keys=json.loads(row["keys"]),
        link=row["link"],
        title=row["title"],
        excerpt=row["excerpt"],
        sources=json.loads(row["sources"]),
        published_at=row["published_at"],
        dated=bool(row["dated"]),
        need=row["need"],
        why=row["why"],
        detail=row["detail"],
        id=row["id"],
        day=row["day"],
        opened=row["opened_at"] is not None,
        skipped=row["skipped_at"] is not None,
        followed=row["followed_at"] is not None,
        briefed=row["briefed_at"] is not None,
        place=row["place"],
        touched=any(row[f"{mark}_at"] is not None for mark in get_args(Mark)),
    )
