"""Hands private work to Claude Code, only after the user saw it and pressed send.

This is where the parts meet: `assist` writes the letter and checks the answer, the gateway sends
it, `runs` lets the user watch and stop, and the store keeps what came back. Nothing here changes
a task. That takes another press of the user.
"""

import hashlib
import json
import time
from collections.abc import Callable
from dataclasses import dataclass, field, replace
from threading import Lock
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, StringConstraints

from pertune.api.fields import known_fields
from pertune.api.pipelines import DAY, Pipelines, local_day
from pertune.api.tasks import Text
from pertune.assist import Letter, Lines, news, solve, split
from pertune.capture import Read, plain, read, sentences
from pertune.cards.languages import LANGUAGES, is_written_in
from pertune.fields.model import Language
from pertune.labels import Label
from pertune.llm import (
    CATALOG,
    Consent,
    Gateway,
    LlmError,
    Part,
    Pays,
    Provider,
    Purpose,
    Reason,
    Request,
    seal,
    tokens_of,
)
from pertune.llm.gateway import CLAUDE_EXTRA_TOKENS
from pertune.plan import Slot
from pertune.runs import Halt, Runner, Stage
from pertune.store import AiStore, Database, LanguageStore
from pertune.store.assist import AiRunRow, AssistStore, SuggestionRow
from pertune.store.cards import CardStore
from pertune.store.fields import FieldStore
from pertune.store.tasks import TaskRow
from pertune.tasks import Desk, Refused

CLAUDE = CATALOG["claude-code"]
KEEP_SECONDS = 90 * DAY
CALL_SECONDS = 180
# How long an answer about whether Claude Code is there holds.
CHECK_AGAIN_SECONDS = 600
MOST_WAYS = 40
ITEMS = ("todo", "problem", "decided", "question", "watch")
ADVICE = ("way", "ask", "query")
GOES_ON = ("stopped", "failed", "interrupted")

Extra = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class SplitWish(BaseModel):
    job: Literal["split"]
    note_id: int | None = None
    # A note that is not kept yet, only to say what sending it would take.
    text: Text | None = None
    ask: Extra = ""


class NewsWish(BaseModel):
    job: Literal["news"]
    tasks: Annotated[list[int], Field(max_length=100)]


class Replied(BaseModel):
    question: Annotated[str, StringConstraints(max_length=500)]
    answer: Extra


class SolveWish(BaseModel):
    job: Literal["solve"]
    task_id: int
    subtasks: bool = True
    raw: bool = True
    more: Extra = ""
    replies: Annotated[list[Replied], Field(max_length=2)] = []


Wish = Annotated[SplitWish | NewsWish | SolveWish, Field(discriminator="job")]


@dataclass(frozen=True)
class Prepared:
    """Exactly what would be sent, before anyone agreed to it."""

    job: Literal["split", "news", "solve"]
    subject: int
    letter: Letter
    request: Request
    # Tells whether a stopped run can go on where it was.
    input: str
    read_line: Callable[[Stage, str], bool]
    # The user may leave some of these out. A name, and what it says.
    rows: list[tuple[str, str]] = field(default_factory=list[tuple[str, str]])
    # Sentences of the note that need not be sent again, and how many it has.
    first: int = 0
    count: int = 0
    # Steps by the rules around the call: a name, and what it does.
    before: tuple[str, Callable[[], object]] | None = None
    after: tuple[str, Callable[[], object]] | None = None

    @property
    def usual_tokens(self) -> int:
        sent = tokens_of(self.letter.system + self.letter.text)
        return sent + CLAUDE_EXTRA_TOKENS + self.letter.usual


@dataclass(frozen=True)
class Readiness:
    # None: it is ready.
    problem: Reason | None
    version: str = ""
    account: Literal["plan", "api"] = "plan"


class Assistant:
    def __init__(
        self,
        database: Database,
        gateway: Gateway,
        desk: Desk,
        pipelines: Pipelines,
        languages: LanguageStore,
    ) -> None:
        self.store = AssistStore(database)
        self.ai = AiStore(database)
        self.desk = desk
        self._gateway = gateway
        self._cards = CardStore(database)
        self._fields = FieldStore(database)
        self._languages = languages
        self.clock = pipelines.clock
        self.runner = Runner(self.store, self.clock)
        self._ready: tuple[float, Pays, Readiness] | None = None
        self._lock = Lock()
        self.store.interrupt()
        self.store.forget(self.clock() - KEEP_SECONDS)

    def close(self) -> None:
        self._gateway.claude.close()
        self.runner.close()

    # Claude Code

    @property
    def on(self) -> bool:
        return self.ai.setting("claude_on") == "1"

    @property
    def model(self) -> str:
        wanted = self.ai.setting("claude_model")
        known = [model for model, _ in CLAUDE.models]
        return wanted if wanted in known else known[0]

    @property
    def pays(self) -> Pays:
        return "key" if self.ai.setting("claude_pays") == "key" else "plan"

    def ready(self, *, again: bool = False) -> Readiness:
        """Asks Claude Code itself, which costs nothing, and remembers the answer for a while."""
        with self._lock:
            now, pays = time.monotonic(), self.pays
            if self._ready and not again:
                at, asked, known = self._ready
                if asked == pays and now - at < CHECK_AGAIN_SECONDS:
                    return known
            try:
                found = self._gateway.claude.check(pays)
                known = Readiness(None, found.version, found.account)
            except LlmError as error:
                known = Readiness(error.reason)
            self._ready = (now, pays, known)
            return known

    def _request(self, purpose: Purpose, letter: Letter) -> Request:
        provider = Provider(
            CLAUDE.id, CLAUDE.kind, CLAUDE.base_url or "",
            enabled=self.on, catalog=CLAUDE.id, name=CLAUDE.name,
        )  # fmt: skip
        return Request(
            purpose=purpose,
            provider=provider,
            model=self.model,
            # Everything counts as private, also the news: it goes in one letter with the tasks.
            parts=[Part(letter.text, Label.PRIVATE)],
            max_output_tokens=letter.most,
            seconds=CALL_SECONDS,
            system=letter.system,
            pays=self.pays,
        )

    # What would be sent

    def prepare(self, wish: SplitWish | NewsWish | SolveWish) -> Prepared:
        match wish:
            case SplitWish():
                return self._prepare_split(wish)
            case NewsWish():
                return self._prepare_news(wish)
            case SolveWish():
                return self._prepare_solve(wish)

    def _prepare_split(self, wish: SplitWish) -> Prepared:
        note = self.desk.store.note(wish.note_id) if wish.note_id is not None else None
        if wish.note_id is not None and note is None:
            raise Refused("note-missing")
        found = sentences(note.text if note else wish.text or "")
        if not found:
            raise Refused("nothing-to-send")
        texts = [one.text for one in found]
        subject = note.id if note else 0
        fingerprint = print_of(*texts, wish.ask.strip())
        first = self.done_sentences(subject, fingerprint) if note else 0
        if first >= len(texts):
            raise Refused("nothing-to-send")
        letter = split.letter(texts, wish.ask, first)
        people = tuple(self.desk.store.people())
        replacing = [first == 0]

        def read_line(stage: Stage, line: str) -> bool:
            item = split.read_line(line, texts, first, people)
            if item is None:
                return False
            if replacing[0]:
                # Only now is there something to put in their place.
                self.store.drop_open(ITEMS, subject)
                replacing[0] = False
            start = found[item.sentence].start
            if first == 0 and item.group == "todo" and self._is_task(subject, start):
                return True  # the user has it already
            body = {"text": item.text, "sentence": item.sentence}
            self.store.suggest(stage.run, item.group, subject, start, body)
            return True

        return Prepared(
            "split", subject, letter, self._request(Purpose.SPLIT, letter), fingerprint, read_line,
            first=first, count=len(texts),
            before=("read", lambda: [read(text, self.desk.now) for text in texts]),
            after=("fit", lambda: self.items(subject, note.text if note else "")),
        )  # fmt: skip

    def _is_task(self, note: int, start: int) -> bool:
        return any(
            task.note_start == start and task.status != "dropped"
            for task in self.desk.store.tasks_of_note(note)
        )

    def done_sentences(self, note: int, input: str) -> int:
        """How many sentences the last run got through, if it can go on with the same wish."""
        runs = self.store.runs("split", note)
        if not runs or runs[0].state not in GOES_ON:
            return 0
        chain: set[int] = set()
        for run in runs:
            if run.input != input or run.state == "done":
                break
            chain.add(run.id)
        found = [
            item.body["sentence"] + 1
            for item in self.store.suggestions(ITEMS, note)
            if item.run_id in chain
        ]
        return max(found, default=0)

    def _prepare_news(self, wish: NewsWish) -> Prepared:
        tasks = [task for task in self.open_tasks() if task.id in wish.tasks]
        language: Language = "en" if self._languages.read() == "en" else "vi"
        titled = self.titles()
        cards = [card for card in self._cards.day(local_day(self.clock())) if not card.skipped]
        pages = [
            news.Page(
                card.link, card.title, card.excerpt,
                foreign=not is_written_in(card.title, language) and card.link not in titled,
            )
            for card in cards
        ]  # fmt: skip
        info = {
            card.link: {"source": card.sources[0] if card.sources else "", "link": card.link}
            for card in cards
        }
        for content in known_fields(self._fields):
            for problem in content.problems:
                ref = f"{content.id}/{problem.id}"
                title = problem.title.get(language) or next(iter(problem.title.values()))
                about = problem.about.get(language) or next(iter(problem.about.values()))
                pages.append(news.Page(ref, title, about, way=True))
                info[ref] = {"source": "", "link": ""}
        pages = [p for p in pages if not p.way] + [p for p in pages if p.way][:MOST_WAYS]
        if not tasks and not any(page.foreign for page in pages) or not pages:
            raise Refused("nothing-to-send")
        work = [
            news.Work(
                task.id,
                task.title,
                tuple(s.title for s in self.desk.store.subtasks(task.id) if s.status == "todo"),
            )
            for task in tasks
        ]
        written = news.NewsLetter(work, pages, LANGUAGES[language])
        unfit = self.store.unfit()
        replaced: set[int] = set()

        def read_line(stage: Stage, line: str) -> bool:
            found = written.read_line(line, unfit)
            if isinstance(found, news.Titled):
                body: dict[str, Any] = {"ref": found.page.ref, "title": found.title}
                if is_written_in(found.title, language):
                    titled[found.page.ref] = found.title
                    self.store.suggest(stage.run, "title", 0, 0, body)
                    return True
                return False
            if found is None:
                return False
            if found.work.id not in replaced:
                self.store.drop_open(("match",), found.work.id)
                replaced.add(found.work.id)
            page = found.page
            body = {
                "ref": page.ref, "title": page.title, "way": page.way, "why": found.why,
                "step": found.step, **info[page.ref],
            }  # fmt: skip
            self.store.suggest(stage.run, "match", found.work.id, 0, body)
            return True

        letter = written.letter
        rows = [(str(one.id), "; ".join((one.title, *one.subtasks))) for one in work]
        return Prepared(
            "news", 0, letter, self._request(Purpose.NEWS, letter), print_of(letter.text),
            read_line, rows=rows,
        )  # fmt: skip

    def open_tasks(self) -> list[TaskRow]:
        return [
            task
            for task in self.desk.store.tasks()
            if task.parent_id is None and task.status in ("todo", "doing", "waiting")
        ]

    def titles(self) -> dict[str, str]:
        """What the news is called in the language of the user, by link."""
        return {one.body["ref"]: one.body["title"] for one in self.store.suggestions(("title",))}

    def _prepare_solve(self, wish: SolveWish) -> Prepared:
        task = self.desk.store.task(wish.task_id)
        if task is None:
            raise Refused("task-missing")
        rows = [("Việc", task.title)]
        below = [s.title for s in self.desk.store.subtasks(task.id) if s.status != "dropped"]
        if below and wish.subtasks:
            rows.append(("Việc con", "; ".join(below)))
        if wish.raw and self.has_raw(task):
            rows.append(("Lời gốc", task.raw.strip()))
        if wish.more:
            rows.append(("Nói thêm", wish.more))
        rows += [("Trả lời", f"{r.question} {r.answer}") for r in wish.replies if r.answer]
        letter = solve.letter(rows, LANGUAGES[self._languages.read()])
        answers, replacing = solve.Answers(), [True]

        def read_line(stage: Stage, line: str) -> bool:
            found = answers.read_line(line)
            if found is None:
                return False
            if replacing[0]:
                self.store.drop_open(ADVICE, task.id)
                replacing[0] = False
            match found:
                case solve.Way():
                    kind, body = "way", dict(vars(found))
                case solve.Question():
                    kind, body = "ask", {"text": found.text}
                case solve.Query():
                    names = [
                        *self.desk.store.people(),
                        *(space.name for space in self.desk.store.spaces()),
                        *(one.project for one in self.desk.store.tasks()),
                        task.person,
                    ]
                    text, removed = solve.without_names(found.text, names)
                    kind, body = "query", {"text": text, "removed": removed}
            self.store.suggest(stage.run, kind, task.id, 0, body)
            return True

        return Prepared(
            "solve", task.id, letter, self._request(Purpose.SOLVE, letter), print_of(letter.text),
            read_line, rows=rows, before=("limit", self.ai.claude_tokens),
        )  # fmt: skip

    @staticmethod
    def has_raw(task: TaskRow) -> bool:
        return bool(task.raw.strip()) and plain(task.raw.strip()) != plain(task.title)

    # Sending it

    def start(self, wish: SplitWish | NewsWish | SolveWish, seen: str) -> int:
        """`seen` is the seal of what the user had on the screen when they pressed send."""
        ready = self.prepare(wish)
        if isinstance(wish, SplitWish) and wish.note_id is None:
            raise Refused("note-missing")
        if seal(ready.request) != seen:
            raise Refused("changed-since")
        if not self.ai.enabled():
            raise LlmError(Reason.AI_OFF)
        if not self.on:
            raise LlmError(Reason.PROVIDER_OFF)
        used, limit = self.ai.claude_tokens()
        if used + ready.usual_tokens > limit:
            raise LlmError(Reason.TOKEN_LIMIT)
        with self._lock:
            if any(run.state == "running" for run in self.store.runs(ready.job, ready.subject)):
                raise Refused("already-running")
            run = self.store.begin(
                ready.job, ready.subject, self.clock(),
                wish.model_dump(exclude={"job", "text"}),
                ready.letter.text, ready.input, self.model,
            )  # fmt: skip
        request = replace(ready.request, consent=Consent(seen))
        self.runner.start(run, lambda stage: self._work(stage, ready, request))
        return run

    def _work(self, stage: Stage, ready: Prepared, request: Request) -> None:
        if ready.before:
            name, do = ready.before
            with stage.step(name):
                do()
        with stage.step("claude"):
            good, bad = self._ask(stage, ready, request)
            if bad and not good:
                raise Halt("failed", Reason.CLAUDE_ODD)
        if ready.after:
            name, do = ready.after
            with stage.step(name):
                do()

    def _ask(self, stage: Stage, ready: Prepared, request: Request) -> tuple[int, int]:
        """How many lines of the answer were of use, and how many were not."""
        lines, counted = Lines(), [0, 0]

        def take(line: str) -> None:
            if ready.read_line(stage, line):
                counted[0] += 1
            else:
                counted[1] += 1
                self.store.refuse(stage.run)

        def hear(piece: str) -> None:
            for line in lines.add(piece):
                take(line)

        destination = f"anthropic/{CLAUDE.id}/{request.model}"
        self.store.note_send(self.clock(), ready.job, destination, seal(request))
        try:
            answer = self._gateway.write(request, hear, stage.stopping)
        except LlmError as error:
            if error.usage:
                used = (error.usage.input_tokens or 0) + (error.usage.output_tokens or 0)
                self.store.count(stage.run, used, error.usage.estimated)
            state = "stopped" if error.reason is Reason.STOPPED else "failed"
            raise Halt(state, error.reason) from None
        for line in lines.end():
            take(line)
        used = (answer.usage.input_tokens or 0) + (answer.usage.output_tokens or 0)
        self.store.count(stage.run, used, estimated=False)
        return counted[0], counted[1]

    # What came back

    def items(self, note: int, text: str) -> tuple[list["Found"], dict[int, Slot]]:
        """Every part of this note, and where the open ones would fit into the calendar."""
        rows = self.store.suggestions(ITEMS, note)
        told = {one.start: read(one.text, self.desk.now) for one in sentences(text)}
        first: dict[int, int] = {}
        for row in rows:
            if row.kind == "todo" and row.state != "dropped":
                first.setdefault(row.place, row.id)
        found = [Found(row, told[row.place], first.get(row.place) == row.id)
                 for row in rows if row.place in told]  # fmt: skip
        wishes = {
            one.row.id: (one.told, one.first)
            for one in found
            if one.row.kind == "todo" and one.row.state == "new"
        }
        return found, dict(self.desk.would_fit(wishes))

    def asked_today(self) -> list[AiRunRow]:
        today = local_day(self.clock())
        return [
            run
            for run in self.store.runs("news")
            if run.state == "done" and local_day(run.started_at) == today
        ]


@dataclass(frozen=True)
class Found:
    row: SuggestionRow
    # What the rules make of its sentence.
    told: Read
    first: bool


def print_of(*texts: str) -> str:
    return hashlib.sha256(json.dumps(texts).encode()).hexdigest()
