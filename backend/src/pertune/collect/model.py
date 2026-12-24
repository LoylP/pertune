"""What travels between Pertune and the collecting process."""

from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

MAX_TITLE = 300
MAX_EXCERPT = 500
# Enough for writing a card. The whole article stays at its source.
MAX_BODY = 6000

Kind = Literal["feed", "hackernews"]


class Failure(StrEnum):
    """Why a source gave nothing. Fixed words only, never text from the site."""

    ADDRESS_REFUSED = "address-refused"
    UNREACHABLE = "unreachable"
    INTERRUPTED = "interrupted"
    TOO_BIG = "too-big"
    MISSING = "missing"
    TURNED_AWAY = "turned-away"
    SITE_ERROR = "site-error"
    NOT_A_FEED = "not-a-feed"
    BAD_FORMAT = "bad-format"
    TIMED_OUT = "timed-out"


class CollectError(Exception):
    def __init__(self, failure: Failure) -> None:
        super().__init__(failure.value)
        self.failure = failure


class FeedJob(BaseModel):
    id: str
    kind: Kind
    url: str
    words: list[str] = []
    etag: str | None = None
    modified: str | None = None


class Item(BaseModel):
    link: Annotated[str, StringConstraints(pattern=r"^https?://", max_length=2000)]
    # The same for two links to one article.
    same: Annotated[str, StringConstraints(max_length=2000)]
    title: Annotated[str, StringConstraints(min_length=1, max_length=MAX_TITLE)]
    excerpt: Annotated[str, StringConstraints(max_length=MAX_EXCERPT)]
    # The longest text the feed gives, when that is more than the excerpt.
    body: Annotated[str, StringConstraints(max_length=MAX_BODY)] = ""
    # Seconds since 1970. When the source gives no date, the time it was read.
    published_at: float
    dated: bool


class SourceResult(BaseModel):
    source_id: str
    items: list[Item] = []
    failure: Failure | None = None
    etag: str | None = None
    modified: str | None = None


Text = Annotated[str, StringConstraints(min_length=1, max_length=120)]


class Ranked(BaseModel):
    rank: Annotated[int, Field(ge=1)]
    model: Text
    organization: Annotated[str, StringConstraints(max_length=120)]
    score: float


class Board(BaseModel):
    board_id: str
    # YYYY-MM-DD, when the source says so.
    published: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")] | None = None
    rows: list[Ranked] = []
    failure: Failure | None = None


PictureKind = Literal["jpg", "png", "gif", "webp"]


class Page(BaseModel):
    """What the page of one article adds to what its feed said."""

    link: str
    text: Annotated[str, StringConstraints(max_length=MAX_BODY)] = ""
    # Base64, because it travels as text.
    picture: str | None = None
    picture_kind: PictureKind | None = None
    failure: Failure | None = None


class Hit(BaseModel):
    """One page a search found, not read yet."""

    link: Annotated[str, StringConstraints(pattern=r"^https://", max_length=2000)]
    title: Annotated[str, StringConstraints(min_length=1, max_length=MAX_TITLE)]
    text: Annotated[str, StringConstraints(max_length=MAX_BODY)] = ""
    source: Annotated[str, StringConstraints(max_length=120)]
    # YYYY-MM, or nothing.
    date: Annotated[str, StringConstraints(pattern=r"^(\d{4}-\d{2})?$")] = ""


class Hits(BaseModel):
    place: str
    hits: list[Hit] = []
    failure: Failure | None = None


class FoundFeed(BaseModel):
    url: str
    title: str
    newest: list[Item]


class Found(BaseModel):
    feeds: list[FoundFeed] = []
    failure: Failure | None = None


class Work(BaseModel):
    """One order for the collecting process: addresses and nothing about the user."""

    news: list[FeedJob] = []
    boards: list[str] = []
    find: str | None = None
    pages: list[str] = []
    # Whether to load the pictures of these pages too.
    pictures: bool = True
    # Phrases the user approved, for every place that can be searched.
    phrases: list[str] = []


class Line(BaseModel):
    """One finished part, sent at once so a later problem cannot lose it."""

    news: SourceResult | None = None
    board: Board | None = None
    found: Found | None = None
    page: Page | None = None
    hits: Hits | None = None
