"""Read RSS, Atom and Hacker News, and find the feed of a web page."""

import calendar
import json
import re
from dataclasses import dataclass, field
from html.parser import HTMLParser
from io import BytesIO
from typing import Any, cast

import feedparser  # pyright: ignore[reportMissingTypeStubs]

from pertune import net
from pertune.collect.model import (
    MAX_BODY,
    MAX_EXCERPT,
    MAX_TITLE,
    CollectError,
    Failure,
    FeedJob,
    Found,
    FoundFeed,
    Item,
    SourceResult,
)
from pertune.collect.text import mentions, plain, shorten

KEEP_SECONDS = 7 * 86400
MAX_ITEMS = 30
SHOWN_FEEDS = 3
SHOWN_ITEMS = 3
GUESSES = ("/feed", "/rss.xml", "/feed.xml", "/atom.xml")


@dataclass
class Feed:
    title: str
    items: list[Item] = field(default_factory=list[Item])


def download(
    url: str, headers: dict[str, str] | None = None, max_bytes: int = 8_000_000
) -> net.Response:
    try:
        response = net.fetch(url, headers=headers, max_bytes=max_bytes)
    except net.NetError as error:
        raise CollectError(Failure(error.fault.value)) from None
    if response.status in (200, 304):
        return response
    known = {401: Failure.TURNED_AWAY, 403: Failure.TURNED_AWAY, 429: Failure.TURNED_AWAY}
    known |= {404: Failure.MISSING, 410: Failure.MISSING}
    raise CollectError(known.get(response.status, Failure.SITE_ERROR))


def collect_source(job: FeedJob, now: float) -> SourceResult:
    headers: dict[str, str] = {}
    if job.etag:
        headers["If-None-Match"] = job.etag
    if job.modified:
        headers["If-Modified-Since"] = job.modified
    try:
        response = download(job.url, headers)
        if response.status == 304:
            return SourceResult(source_id=job.id, etag=job.etag, modified=job.modified)
        if job.kind == "hackernews":
            items = read_hacker_news(response.body, now)
        else:
            items = read_feed(response, now).items
    except CollectError as error:
        return SourceResult(source_id=job.id, failure=error.failure)
    recent = [
        item
        for item in items
        if item.published_at > now - KEEP_SECONDS and mentions(job.words, item.title, item.excerpt)
    ]
    return SourceResult(
        source_id=job.id,
        items=recent[:MAX_ITEMS],
        etag=_header(response, "etag"),
        modified=_header(response, "last-modified"),
    )


def _header(response: net.Response, name: str) -> str | None:
    value = response.headers.get(name, "")
    # It is sent back later, so it must not be able to break out of its header.
    return value if re.fullmatch(r"[ -~]{1,300}", value) else None


def read_feed(response: net.Response, now: float) -> Feed:
    """Newest first. Entries without a title or a safe link are dropped."""
    parsed = cast(
        Any,
        feedparser.parse(  # pyright: ignore[reportUnknownMemberType]
            # Given plain bytes, feedparser would first try to open a file with that name.
            BytesIO(response.body),
            response_headers={
                "content-type": response.headers.get("content-type", ""),
                "content-location": response.url,
            },
        ),
    )
    if not parsed.get("version"):
        raise CollectError(Failure.NOT_A_FEED)
    items = [item for entry in parsed.entries if (item := _entry(entry, response.url, now))]
    items.sort(key=lambda item: item.published_at, reverse=True)
    return Feed(plain(str(parsed.feed.get("title", "")), 100), items)


def _entry(entry: Any, base: str, now: float) -> Item | None:
    link = net.article_link(net.absolute(base, str(entry.get("link") or "")))
    title = str(entry.get("title") or "")
    # Titles are often said to be plain text while they are not. A lone "<canvas>" is kept.
    if entry.get("title_detail", {}).get("type") != "text/plain" or re.search(r"</\w", title):
        title = plain(title, MAX_TITLE)
    body = entry.get("summary") or next(
        (part.get("value") for part in entry.get("content", [])), ""
    )
    excerpt = plain(str(body or ""), MAX_EXCERPT)
    title = shorten(title, MAX_TITLE) or shorten(excerpt, 80)
    if link is None or not title:
        return None
    texts = [str(part.get("value") or "") for part in entry.get("content", [])]
    full = plain(max([*texts, str(entry.get("summary") or "")], key=len), MAX_BODY)
    excerpt = excerpt.removeprefix(title).lstrip(" :.-–—")
    # Asking for a missing "updated" gives the published date, with a warning.
    found = next((entry[k] for k in ("published_parsed", "updated_parsed") if k in entry), None)
    try:
        when = float(calendar.timegm(found)) if found else None
    except (ValueError, OverflowError):
        when = None
    return Item(
        link=link[0],
        same=link[1],
        title=title,
        excerpt=excerpt,
        body=full if len(full) > len(excerpt) else "",
        published_at=now if when is None else min(when, now),
        dated=when is not None,
    )


def read_hacker_news(body: bytes, now: float) -> list[Item]:
    try:
        hits = json.loads(body)["hits"]
        items: list[Item] = []
        for hit in hits:
            page = f"https://news.ycombinator.com/item?id={int(hit['objectID'])}"
            link = net.article_link(str(hit.get("url") or page))
            title = shorten(str(hit["title"]), MAX_TITLE)
            if link is None or not title:
                continue
            items.append(
                Item(
                    link=link[0],
                    same=link[1],
                    title=title,
                    excerpt=f"{int(hit['points'])} điểm, "
                    f"{int(hit.get('num_comments') or 0)} bình luận trên Hacker News.",
                    published_at=min(float(hit["created_at_i"]), now),
                    dated=True,
                )
            )
    except (ValueError, KeyError, TypeError, AttributeError):
        raise CollectError(Failure.BAD_FORMAT) from None
    return items


class _FeedLinks(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "link":
            return
        values = {name: value or "" for name, value in attrs}
        kind = values.get("type", "").lower()
        if (
            "alternate" in values.get("rel", "").lower().split()
            and kind in ("application/rss+xml", "application/atom+xml")
            and values.get("href")
        ):
            self.links.append(values["href"])


def find_feeds(address: str, now: float) -> Found:
    """What a pasted address offers: the feed itself, or the feeds its page points to."""
    address = address.strip()
    if "://" not in address:
        address = f"https://{address}"
    if repo := re.match(r"https://(?:www\.)?github\.com/([\w.-]+)/([\w.-]+)", address):
        owner, name = repo.groups()
        address = f"https://github.com/{owner}/{name.removesuffix('.git')}/releases.atom"
    try:
        page = download(address)
    except CollectError as error:
        return Found(failure=error.failure)
    try:
        return Found(feeds=[_found(read_feed(page, now), page.url)])
    except CollectError:
        pass
    links = _FeedLinks()
    links.feed(page.body[:1_000_000].decode("utf-8", "replace"))
    declared = list(dict.fromkeys(net.absolute(page.url, link) for link in links.links))
    # Many sites have a feed without saying so.
    candidates = declared or [net.absolute(page.url, guess) for guess in GUESSES]
    feeds: list[FoundFeed] = []
    for candidate in candidates[: max(SHOWN_FEEDS, len(GUESSES))]:
        try:
            response = download(candidate)
            feed = read_feed(response, now)
        except CollectError:
            continue
        if response.url not in [known.url for known in feeds]:
            feeds.append(_found(feed, response.url))
        if len(feeds) == SHOWN_FEEDS or not declared:
            break
    return Found(feeds=feeds) if feeds else Found(failure=Failure.NOT_A_FEED)


def _found(feed: Feed, url: str) -> FoundFeed:
    return FoundFeed(url=url, title=feed.title, newest=feed.items[:SHOWN_ITEMS])
