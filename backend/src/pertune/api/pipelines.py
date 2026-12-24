"""Runs the pipelines: by hand, or by themselves while Pertune is open."""

import sqlite3
import sys
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from threading import Event, Lock, Thread
from typing import Protocol

from pertune.collect import BOARDS, PRESETS, Board, FeedJob, Found, SourceResult
from pertune.labels import Label
from pertune.store import (
    Database,
    NewNews,
    NewsStore,
    PublicBoard,
    PublicCopy,
    RunStore,
    SourceRow,
    StoreError,
)

HOUR = 3600
DAY = 24 * HOUR
ORIGINAL_WORDS = {preset.id: preset.words for preset in PRESETS}
KEEP_NEWS = 90 * 24 * HOUR
RETRY = HOUR // 4
LOOK_EVERY = 30


class Collects(Protocol):
    def news(self, jobs: list[FeedJob]) -> list[SourceResult]: ...
    def boards(self, ids: list[str]) -> list[Board]: ...
    def find(self, address: str) -> Found: ...
    def stop(self) -> None: ...


@dataclass(frozen=True)
class Result:
    total: int
    failed: int
    added: int

    @property
    def outcome(self) -> str:
        if self.failed == 0:
            return "ok"
        return "failed" if self.failed == self.total else "partial"


def local_day(moment: float) -> str:
    """The date on the user's clock."""
    return datetime.fromtimestamp(moment).astimezone().date().isoformat()


def is_shareable(source: SourceRow) -> bool:
    """The user's own sources, and words they chose, tell what they care about."""
    return not source.own and source.words == ORIGINAL_WORDS.get(source.id)


class Writes(Protocol):
    def wanted(self) -> bool: ...
    def write(self, stopping: Event) -> Result | None: ...
    def stop(self) -> None: ...


class Pipelines:
    def __init__(
        self, database: Database, collector: Collects, clock: Callable[[], float] = time.time
    ) -> None:
        self.news = NewsStore(database)
        self.runs = RunStore(database)
        self.public = PublicCopy(
            database,
            (
                PublicBoard(b.id, b.title, b.note, b.source, b.page, b.license)
                for b in BOARDS.values()
            ),
        )
        self.collector = collector
        self.clock = clock
        # Set by the app. The only pipeline that may use AI.
        self.writer: Writes | None = None
        # Hours between runs, and the work itself.
        self.every = {"news": 6, "rankings": 24, "cards": 24}
        self._work = {
            "news": self._collect_news,
            "rankings": self._collect_rankings,
            "cards": self._write,
        }
        self._threads: dict[str, Thread] = {}
        self._again: set[str] = set()
        self._stopping = Event()
        self._lock = Lock()
        self.runs.close_interrupted()
        self.news.sync_presets(
            SourceRow(p.id, p.name, p.url, p.kind, False, p.enabled, p.words) for p in PRESETS
        )
        self.share()

    def share(self) -> None:
        """Renew the public copy. Trouble with it must not stop anything else."""
        try:
            self.public.refresh()
        except (OSError, sqlite3.Error, StoreError) as error:
            print(f"public copy: {type(error).__name__}", file=sys.stderr)

    def running(self, pipeline: str) -> bool:
        with self._lock:
            return pipeline in self._threads

    def run(self, pipeline: str, *, again: bool = False) -> bool:
        """Start in the background. False when it is already running.

        `again` asks a running pipeline for one more round, for something it may have missed.
        """
        with self._lock:
            if self._stopping.is_set():
                return False
            if pipeline in self._threads:
                if again:
                    self._again.add(pipeline)
                return False
            thread = Thread(target=self._run, args=(pipeline,), daemon=True)
            self._threads[pipeline] = thread
        thread.start()
        return True

    def due(self, pipeline: str) -> bool:
        if not self.runs.enabled(pipeline):
            return False
        if pipeline == "cards":
            return self._cards_due()
        last = next(iter(self.runs.recent(pipeline, 1)), None)
        if last is None or last.outcome == "interrupted":
            return True
        waited = self.clock() - last.started_at
        # A clock that was set back must not stop the pipeline for good.
        return waited < 0 or waited >= (
            RETRY if last.outcome == "failed" else self.every[pipeline] * HOUR
        )

    def fresh_news_at(self) -> float | None:
        """When news last arrived, if that is recent enough to choose from."""
        good = (r for r in self.runs.recent("news") if r.outcome in ("ok", "partial"))
        last = next(good, None)
        if last is None or self.clock() - last.started_at > DAY:
            return None
        return last.started_at

    def _cards_due(self) -> bool:
        """Once a day, after news has arrived, and only when the user turned it on."""
        if self.writer is None or not self.writer.wanted():
            return False
        if self.running("news") or self.fresh_news_at() is None:
            return False
        last = next(iter(self.runs.recent("cards", 1)), None)
        if last is None or local_day(last.started_at) != local_day(self.clock()):
            return True
        return last.outcome == "interrupted" or (
            last.outcome == "failed" and self.clock() - last.started_at >= HOUR
        )

    def _write(self) -> Result | None:
        return self.writer.write(self._stopping) if self.writer else Result(0, 0, 0)

    def start(self) -> None:
        """Keep looking for pipelines whose time has come."""

        def look() -> None:
            if self._nothing_marked():
                self.run("news")
            while True:
                for pipeline in self.every:
                    if self.due(pipeline):
                        self.run(pipeline)
                if self._stopping.wait(LOOK_EVERY):
                    return

        Thread(target=look, daemon=True).start()

    def _nothing_marked(self) -> bool:
        """News from before sharing existed. Without this Claude would see none for hours."""
        return (
            self.runs.enabled("news")
            and self.news.lacks_shareable()
            and any(row.enabled and is_shareable(row) for row in self.news.sources())
        )

    def stop(self) -> None:
        self._stopping.set()
        self.collector.stop()
        if self.writer:
            self.writer.stop()
        with self._lock:
            threads = list(self._threads.values())
        for thread in threads:
            thread.join(timeout=5)

    def wait(self, pipeline: str) -> None:
        with self._lock:
            thread = self._threads.get(pipeline)
        if thread:
            thread.join()

    def _run(self, pipeline: str) -> None:
        while True:
            try:
                self._run_once(pipeline)
            finally:
                with self._lock:
                    again = pipeline in self._again and not self._stopping.is_set()
                    self._again.discard(pipeline)
                    if not again:
                        del self._threads[pipeline]
            if not again:
                return

    def _run_once(self, pipeline: str) -> None:
        run_id = self.runs.begin(pipeline, self.clock())
        outcome, result = "failed", Result(0, 0, 0)
        try:
            found = self._work[pipeline]()
            if found is not None:
                outcome, result = found.outcome, found
            else:
                outcome = "interrupted"
        except Exception as error:
            # The message could contain an address the user added, so only its kind is shown.
            print(f"pipeline {pipeline}: {type(error).__name__}", file=sys.stderr)
        finally:
            self.runs.finish(
                run_id, self.clock(), outcome, result.total, result.failed, result.added
            )
        self.share()

    def _collect_news(self) -> Result | None:
        sources = {source.id: source for source in self.news.sources() if source.enabled}
        jobs = [
            FeedJob.model_validate(
                {
                    "id": s.id,
                    "kind": s.kind,
                    "url": s.url,
                    "words": s.words,
                    "etag": s.etag,
                    "modified": s.modified,
                }
            )
            for s in sources.values()
        ]
        results = self.collector.news(jobs) if jobs else []
        if self._stopping.is_set():
            return None
        now = self.clock()
        added = failed = 0
        for result in results:
            source = sources[result.source_id]
            failed += result.failure is not None
            added += self.news.save_result(
                source,
                [
                    # Everything here comes from public pages.
                    NewNews(
                        item.same,
                        item.link,
                        item.title,
                        item.excerpt,
                        item.published_at,
                        item.dated,
                        Label.PUBLIC,
                        item.body,
                    )
                    for item in result.items
                ],
                now=now,
                problem=result.failure,
                etag=result.etag,
                modified=result.modified,
                shareable=is_shareable(source),
            )
        self.news.delete_older(now - KEEP_NEWS)
        return Result(len(results), failed, added)

    def _collect_rankings(self) -> Result | None:
        boards = self.collector.boards(list(BOARDS))
        if self._stopping.is_set():
            return None
        now = self.clock()
        for board in boards:
            if board.failure is not None:
                self.news.save_board_problem(board.board_id, board.failure)
            else:
                ranked = [(r.rank, r.model, r.organization, r.score) for r in board.rows]
                self.news.save_board(board.board_id, board.published, ranked, now)
        failed = sum(board.failure is not None for board in boards)
        return Result(len(boards), failed, len(boards) - failed)
