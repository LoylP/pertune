"""Work that takes a while and that the user can watch and stop.

Knows nothing about what the work is. Whoever starts it hands over what to do and where to
write down how it goes.
"""

import sys
from collections.abc import Callable, Generator
from contextlib import contextmanager
from threading import Event, Lock, Thread
from typing import Literal, Protocol

__all__ = ["Book", "Halt", "Runner", "Stage"]

End = Literal["done", "stopped", "failed"]


class Book(Protocol):
    def begin_step(self, run: int, name: str, now: float) -> None: ...
    def end_step(self, run: int, now: float) -> None: ...
    def end(self, run: int, now: float, state: End, problem: str | None) -> None: ...


class Halt(Exception):
    """The work ends here. `problem` is a fixed word, never what someone wrote."""

    def __init__(self, state: End, problem: str | None = None) -> None:
        super().__init__(problem or state)
        self.state: End = state
        self.problem = problem


class Stage:
    """What the work sees of the run it belongs to."""

    def __init__(self, run: int, book: Book, clock: Callable[[], float]) -> None:
        self.run = run
        self.stopping = Event()
        self._book, self._clock = book, clock

    @contextmanager
    def step(self, name: str) -> Generator[None]:
        if self.stopping.is_set():
            raise Halt("stopped")
        self._book.begin_step(self.run, name, self._clock())
        try:
            yield
        finally:
            self._book.end_step(self.run, self._clock())


class Runner:
    def __init__(self, book: Book, clock: Callable[[], float]) -> None:
        self._book, self._clock = book, clock
        self._lock = Lock()
        self._stages: dict[int, tuple[Stage, Thread]] = {}
        self._closed = False

    def start(self, run: int, work: Callable[[Stage], None]) -> None:
        stage = Stage(run, self._book, self._clock)
        thread = Thread(target=self._run, args=(stage, work), daemon=True)
        with self._lock:
            if self._closed:
                raise RuntimeError("Pertune is closing")
            self._stages[run] = (stage, thread)
            # Inside the lock, so that nobody waits for a thread that has not started.
            thread.start()

    def _run(self, stage: Stage, work: Callable[[Stage], None]) -> None:
        state, problem = "done", None
        try:
            work(stage)
        except Halt as halt:
            state, problem = halt.state, halt.problem
        except Exception as error:
            # Only what kind of error: its text may repeat what the user wrote.
            print(f"A run broke off: {type(error).__name__}", file=sys.stderr, flush=True)
            state, problem = "failed", "app-error"
        finally:
            self._book.end(stage.run, self._clock(), state, problem)  # pyright: ignore[reportArgumentType]
            with self._lock:
                self._stages.pop(stage.run, None)

    def running(self, run: int) -> bool:
        with self._lock:
            return run in self._stages

    def stop(self, run: int, seconds: float = 5) -> None:
        """Returns once it has ended, so that what is shown next is final."""
        with self._lock:
            found = self._stages.get(run)
        if found:
            stage, thread = found
            stage.stopping.set()
            thread.join(seconds)

    def close(self) -> None:
        with self._lock:
            self._closed = True
            runs = list(self._stages)
        for run in runs:
            self.stop(run)
