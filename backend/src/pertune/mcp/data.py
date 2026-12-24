"""Reads the public copy, or made-up data for the demo. Never writes."""

import json
import sqlite3
from collections.abc import Callable
from contextlib import closing
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Protocol


class NoData(Exception):
    """Sharing is off, or the file cannot be read. Says nothing about where it was."""


@dataclass(frozen=True)
class Article:
    title: str
    link: str
    excerpt: str
    # None when the source gave no date.
    published: datetime | None
    sources: list[str]


@dataclass(frozen=True)
class Board:
    id: str
    title: str
    note: str
    source: str
    page: str
    license: str
    published: str | None
    # rank, model, organization, score
    ranked: list[tuple[int, str, str, float]]


class Library(Protocol):
    made_up: bool

    def news(self) -> list[Article]: ...
    def boards(self) -> list[Board]: ...


class PublicFile:
    """Opened again for every question, because Pertune replaces the file."""

    made_up = False

    def __init__(self, path: Path) -> None:
        self._path = path.absolute()

    def news(self) -> list[Article]:
        return self._read("SELECT title, link, excerpt, published, sources FROM news", _article)

    def boards(self) -> list[Board]:
        return self._read(
            "SELECT id, title, note, source, page, license, published, ranked FROM boards", _board
        )

    def _read[T](self, query: str, build: Callable[..., T]) -> list[T]:
        try:
            with closing(sqlite3.connect(f"{self._path.as_uri()}?mode=ro", uri=True)) as db:
                return [build(*row) for row in db.execute(query)]
        except (sqlite3.Error, ValueError, TypeError, LookupError):
            raise NoData from None


class Demo:
    """Made-up news from demo.json, always a few days old."""

    made_up = True

    def __init__(self) -> None:
        self._data = json.loads((Path(__file__).parent / "demo.json").read_text(encoding="utf-8"))

    def news(self) -> list[Article]:
        now = datetime.now(UTC)
        return [
            Article(
                entry["title"],
                entry["link"],
                entry["excerpt"],
                now - timedelta(hours=entry["hours_ago"]),
                entry["sources"],
            )
            for entry in self._data["news"]
        ]

    def boards(self) -> list[Board]:
        today = datetime.now(UTC).date().isoformat()
        return [
            _board(
                entry["id"],
                entry["title"],
                entry["note"],
                entry["source"],
                entry["page"],
                entry["license"],
                today,
                json.dumps(entry["ranked"]),
            )
            for entry in self._data["boards"]
        ]


def _article(title: str, link: str, excerpt: str, published: str | None, sources: str) -> Article:
    when = datetime.fromisoformat(published) if published else None
    return Article(title, link, excerpt, when, json.loads(sources))


def _board(
    id: str,
    title: str,
    note: str,
    source: str,
    page: str,
    license: str,
    published: str | None,
    ranked: str,
) -> Board:
    rows = [(row[0], row[1], row[2], row[3]) for row in json.loads(ranked)]
    return Board(id, title, note, source, page, license, published, rows)
