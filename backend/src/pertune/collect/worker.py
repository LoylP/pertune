"""The collecting process: reads one order, prints each part as soon as it is ready."""

import sys
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from threading import Lock

from pertune.collect.boards import collect_board
from pertune.collect.catalog import BOARDS, SEARCHES
from pertune.collect.feeds import collect_source, find_feeds
from pertune.collect.model import (
    Board,
    Failure,
    FeedJob,
    Found,
    Hits,
    Line,
    Page,
    SourceResult,
    Work,
)
from pertune.collect.pages import collect_page
from pertune.collect.search import search

AT_ONCE = 12


def main() -> None:
    work = Work.model_validate_json(sys.stdin.buffer.read())
    now = time.time()
    parts: list[Callable[[], Line]] = [
        *(partial(_news, job, now) for job in work.news),
        *(partial(_board, board) for board in work.boards),
        *(partial(_page, link, work.pictures) for link in work.pages),
        *(partial(_search, place, work.phrases) for place in SEARCHES if work.phrases),
    ]
    if work.find is not None:
        parts.append(partial(_find, work.find, now))
    lock = Lock()

    def finish(part: Callable[[], Line]) -> None:
        line = part().model_dump_json(exclude_none=True)
        with lock:
            sys.stdout.write(line + "\n")
            sys.stdout.flush()

    with ThreadPoolExecutor(AT_ONCE) as pool:
        list(pool.map(finish, parts))


# Content from anywhere may break a reader in ways nobody thought of. That is one
# source's problem, never the others'.


def _news(job: FeedJob, now: float) -> Line:
    try:
        return Line(news=collect_source(job, now))
    except Exception:
        return Line(news=SourceResult(source_id=job.id, failure=Failure.BAD_FORMAT))


def _board(board_id: str) -> Line:
    try:
        return Line(board=collect_board(BOARDS[board_id]))
    except Exception:
        return Line(board=Board(board_id=board_id, failure=Failure.BAD_FORMAT))


def _find(address: str, now: float) -> Line:
    try:
        return Line(found=find_feeds(address, now))
    except Exception:
        return Line(found=Found(failure=Failure.BAD_FORMAT))


def _search(place: str, phrases: list[str]) -> Line:
    try:
        return Line(hits=search(place, phrases))
    except Exception:
        return Line(hits=Hits(place=place, failure=Failure.BAD_FORMAT))


def _page(link: str, pictures: bool) -> Line:
    try:
        return Line(page=collect_page(link, pictures=pictures))
    except Exception:
        return Line(page=Page(link=link, failure=Failure.BAD_FORMAT))


if __name__ == "__main__":
    main()
