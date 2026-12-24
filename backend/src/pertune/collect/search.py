"""Search places that need no key. Sends the phrases the user approved and nothing else."""

import json
import re
import time
from collections.abc import Callable
from io import BytesIO
from typing import Any, cast

import feedparser  # pyright: ignore[reportMissingTypeStubs]

from pertune import net
from pertune.collect.catalog import SEARCHES
from pertune.collect.feeds import download
from pertune.collect.model import MAX_BODY, MAX_TITLE, CollectError, Failure, Hit, Hits
from pertune.collect.text import mentions, plain, shorten

EACH = 8
# Words that say nothing about the trade.
GENERAL = {"ai", "llm", "llms", "benchmark", "automation", "agent", "agents", "study", "tool"}
# arXiv asks for one request every three seconds.
PAUSE = {"arxiv": 3.1}


def search(place: str, phrases: list[str]) -> Hits:
    """One place, all phrases. A phrase that fails does not lose the others."""
    info, found = SEARCHES[place], Hits(place=place)
    for number, phrase in enumerate(phrases):
        if number:
            time.sleep(PAUSE.get(place, 0))
        try:
            query = _all_words(phrase) if place == "arxiv" else net.quoted(phrase)
            body = download(info.url.replace("{phrase}", query)).body
            about = [w for w in _words(phrase) if w.casefold() not in GENERAL]
            fitting = [h for h in READERS[place](body) if _is_about(h, about)]
            # "Accounting for" is in many summaries, but not in many titles.
            fitting.sort(key=lambda hit: not all(mentions([word], hit.title) for word in about))
            found.hits += fitting[:EACH]
        except CollectError as error:
            found.failure = error.failure
    return found


def _words(phrase: str) -> list[str]:
    return re.findall(r"[\w-]+", phrase)


def _is_about(hit: Hit, words: list[str]) -> bool:
    """These places also return "accountable" to whoever asks for "accounting"."""
    return all(mentions([word, f"{word}s"], hit.title, hit.text) for word in words)


def _all_words(phrase: str) -> str:
    """arXiv would otherwise be happy with any one of the words."""
    return net.quoted(" AND ".join(f"all:{word}" for word in _words(phrase)))


def _arxiv(body: bytes) -> list[Hit]:
    parsed = cast(
        Any,
        feedparser.parse(BytesIO(body)),  # pyright: ignore[reportUnknownMemberType]
    )
    hits: list[Hit] = []
    for entry in parsed.entries:
        title = shorten(plain(str(entry.get("title") or ""), MAX_TITLE), MAX_TITLE)
        link = _link(
            re.sub(r"v\d+$", "", str(entry.get("link") or "")).replace("http://", "https://")
        )
        if link and title:
            text = plain(str(entry.get("summary") or ""), MAX_BODY)
            date = str(entry.get("published") or "")[:7]
            hits.append(Hit(link=link, title=title, text=text, source="arXiv", date=_date(date)))
    return hits


def _github(body: bytes) -> list[Hit]:
    hits: list[Hit] = []
    for item in _json(body)["items"]:
        link = _link(str(item["html_url"]))
        if link:
            about = plain(str(item.get("description") or ""), 500)
            date = _date(str(item.get("pushed_at") or "")[:7])
            hits.append(
                Hit(
                    link=link,
                    title=shorten(str(item["full_name"]), MAX_TITLE),
                    text=about,
                    source="GitHub",
                    date=date,
                )
            )
    return hits


def _hacker_news(body: bytes) -> list[Hit]:
    hits: list[Hit] = []
    for item in _json(body)["hits"]:
        link = _link(str(item.get("url") or ""))
        title = shorten(str(item.get("title") or ""), MAX_TITLE)
        if link and title:
            date = _date(str(item.get("created_at") or "")[:7])
            hits.append(Hit(link=link, title=title, source=net.host_name(link), date=date))
    return hits


READERS: dict[str, Callable[[bytes], list[Hit]]] = {
    "arxiv": _arxiv,
    "github": _github,
    "hacker-news": _hacker_news,
}


def _json(body: bytes) -> Any:
    try:
        return json.loads(body)
    except ValueError:
        raise CollectError(Failure.BAD_FORMAT) from None


def _link(address: str) -> str | None:
    found = net.article_link(address)
    return found[0] if found and found[0].startswith("https://") else None


def _date(text: str) -> str:
    return text if re.fullmatch(r"\d{4}-\d{2}", text) else ""
