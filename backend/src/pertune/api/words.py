"""How a piece of news is told: with the words of its source."""

from collections.abc import Sequence

from pydantic import BaseModel

from pertune.cards.article import Article, Need, guess_need
from pertune.collect import PRESETS
from pertune.store import ArticleRow, NewsRow

USUAL_NEED = {preset.id: Need(preset.need) for preset in PRESETS}


class NewsView(BaseModel):
    link: str
    title: str
    excerpt: str
    published_at: float
    # False when the source gave no date, so this is when Pertune first saw it.
    dated: bool
    sources: list[str]


def to_article(row: ArticleRow) -> Article:
    usual = next((USUAL_NEED[i] for i in row.source_ids if i in USUAL_NEED), Need.UPDATE)
    return Article(**vars(row), need=guess_need(row.title, usual))


def news_views(rows: Sequence[NewsRow], search: str = "") -> list[NewsView]:
    """Every searched word must appear somewhere."""
    words = search.casefold().split()
    return [
        NewsView.model_validate(row, from_attributes=True)
        for row in rows
        if all(word in f"{row.title} {row.excerpt}".casefold() for word in words)
    ]
