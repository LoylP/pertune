"""How a piece of news is told: by the AI when it has read it, by its source otherwise."""

from collections.abc import Iterable, Sequence

from pydantic import BaseModel

from pertune.api.writing import USUAL_NEED
from pertune.cards.article import Kind, Need, guess_kind, guess_need
from pertune.store import Database, NewsRow, PageStore, WritingStore, WrittenRow


class OtherView(BaseModel):
    """The same words in the second language. Each part is empty when there is none."""

    language: str
    title: str
    text: str
    value: str
    points: list[str]


class NewsView(BaseModel):
    link: str
    title: str
    excerpt: str
    # None: the source's own words, in whatever language it uses.
    language: str | None
    other: OtherView | None
    kind: Kind
    # A path on this machine.
    picture: str | None
    published_at: float
    # False when the source gave no date, so this is when Pertune first saw it.
    dated: bool
    sources: list[str]


def other_view(text: WrittenRow) -> OtherView | None:
    other = text.more.get("other")
    if not other:
        return None
    return OtherView(
        language=other["language"],
        title=other["title"],
        text=other["line"],
        value=other.get("value", ""),
        points=other.get("points", []),
    )


def language_of(text: WrittenRow) -> str:
    # Before there was a choice, everything was written in Vietnamese.
    return text.more.get("language", "vi")


class Newsroom:
    """Turns stored news into what the news page and the fields show."""

    def __init__(self, database: Database, pages: PageStore) -> None:
        self._writing = WritingStore(database)
        self._pages = pages

    def need(self, row: NewsRow) -> Need:
        usual = next((USUAL_NEED[i] for i in row.source_ids if i in USUAL_NEED), Need.UPDATE)
        return guess_need(row.title, usual)

    def views(
        self, rows: Sequence[NewsRow], *, kind: Kind | None = None, search: str = ""
    ) -> list[NewsView]:
        """Every searched word must appear somewhere, in either language."""
        written = self._writing.written(row.key for row in rows)
        words = search.casefold().split()
        kept: list[tuple[NewsRow, WrittenRow | None, Kind]] = []
        for row in rows:
            text = written.get(row.key)
            found = Kind((text and text.more.get("kind")) or guess_kind(row.title, self.need(row)))
            if kind in (None, found) and _matches(words, _everything(row, text)):
                kept.append((row, text, found))
        pictures = self._pages.pictures(row.key for row, _, _ in kept)
        return [
            NewsView(
                link=row.link,
                title=text.title if text else row.title,
                excerpt=text.point if text else row.excerpt,
                language=language_of(text) if text else None,
                other=other_view(text) if text else None,
                kind=found,
                picture=f"/pictures/{pictures[row.key]}" if row.key in pictures else None,
                published_at=row.published_at,
                dated=row.dated,
                sources=row.sources,
            )
            for row, text, found in kept
        ]


def _everything(row: NewsRow, text: WrittenRow | None) -> str:
    parts = [row.title, row.excerpt]
    if text:
        other: dict[str, str] = text.more.get("other") or {}
        parts += [text.title, text.point, other.get("title", ""), other.get("line", "")]
    return " ".join(parts).casefold()


def _matches(words: Iterable[str], text: str) -> bool:
    return all(word in text for word in words)
