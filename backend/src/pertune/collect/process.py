"""Runs the collecting process and gives up on it after a while."""

import os
import subprocess
import sys
from collections.abc import Sequence
from threading import Lock

from pydantic import ValidationError

from pertune.collect.model import (
    Board,
    Failure,
    FeedJob,
    Found,
    Line,
    Page,
    SourceResult,
    Work,
)

NEWS_SECONDS = 90
SHORT_SECONDS = 45
PAGES_SECONDS = 120
WORKER = (sys.executable, "-I", "-m", "pertune.collect.worker")


class Collector:
    """Strange content is read in another process, which knows nothing but addresses."""

    def __init__(self, command: Sequence[str] = WORKER, seconds: float | None = None) -> None:
        self._command = command
        self._seconds = seconds
        self._running: set[subprocess.Popen[bytes]] = set()
        self._stopped = False
        self._lock = Lock()

    def news(self, jobs: list[FeedJob]) -> list[SourceResult]:
        """One result for every source, whatever happens to the process."""
        lines = self._run(Work(news=jobs), NEWS_SECONDS)
        done = {line.news.source_id: line.news for line in lines if line.news}
        lost = Failure.TIMED_OUT
        return [done.get(job.id, SourceResult(source_id=job.id, failure=lost)) for job in jobs]

    def boards(self, ids: list[str]) -> list[Board]:
        lines = self._run(Work(boards=ids), SHORT_SECONDS)
        done = {line.board.board_id: line.board for line in lines if line.board}
        return [done.get(i, Board(board_id=i, failure=Failure.TIMED_OUT)) for i in ids]

    def pages(self, links: list[str]) -> list[Page]:
        lines = self._run(Work(pages=links), PAGES_SECONDS)
        done = {line.page.link: line.page for line in lines if line.page}
        return [done.get(i, Page(link=i, failure=Failure.TIMED_OUT)) for i in links]

    def find(self, address: str) -> Found:
        lines = self._run(Work(find=address), SHORT_SECONDS)
        return next((line.found for line in lines if line.found), Found(failure=Failure.TIMED_OUT))

    def stop(self) -> None:
        with self._lock:
            self._stopped = True
            for process in self._running:
                process.kill()

    def _run(self, work: Work, seconds: float) -> list[Line]:
        with self._lock:
            if self._stopped:
                return []
            process = subprocess.Popen(  # noqa: S603 - a fixed command, never text from outside
                self._command,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                # Not told where the data is. Ctrl+C reaches only Pertune, which then stops it.
                env={"PATH": os.defpath, "PYTHONUTF8": "1"},
                cwd="/",
                start_new_session=True,
            )
            self._running.add(process)
        try:
            with process:
                try:
                    output, _ = process.communicate(
                        work.model_dump_json().encode(), timeout=self._seconds or seconds
                    )
                except subprocess.TimeoutExpired:
                    process.kill()
                    output, _ = process.communicate()
        finally:
            with self._lock:
                self._running.discard(process)
        return _read(output)


def _read(output: bytes) -> list[Line]:
    lines: list[Line] = []
    for raw in output.splitlines():
        try:
            lines.append(Line.model_validate_json(raw))
        except ValidationError:
            continue  # cut off in the middle, or not ours
    return lines
