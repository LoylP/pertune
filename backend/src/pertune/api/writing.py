"""Runs the two jobs that use AI: writing cards and finding stories.

Nothing in this file may know the profile, the chosen cards or what the user did; a boundary
check watches over that. What is sent is the same for everyone with the same sources.
"""

import sys
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, replace
from datetime import datetime
from enum import StrEnum
from threading import Event, Lock, Thread
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from pertune.api.ai import DefaultModel, Problem, to_provider
from pertune.api.models import known_price
from pertune.api.pipelines import DAY, Pipelines, Result
from pertune.cards.article import Article, Need, guess_need
from pertune.cards.languages import Pair
from pertune.cards.write import (
    PER_DAY,
    POOL_SECONDS,
    Ask,
    Rejected,
    WrittenCard,
    find_stories,
    pool,
    story_articles,
    write_card,
)
from pertune.cards.write.grade import Grade, grade_cards, grade_stories
from pertune.collect import PRESETS
from pertune.labels import Label
from pertune.llm import Gateway, LlmError, Part, Price, Purpose, Reason, Request, Usage
from pertune.store import AiStore, ArticleRow, LanguageStore, NewsStore, WritingStore

STORY_SECONDS = 7 * DAY
KEEP_WRITTEN = 90 * DAY
CALL_SECONDS = 180
# This machine has one processor to share. Providers can answer several at once.
AT_ONCE = 4
USUAL_NEED = {preset.id: Need(preset.need) for preset in PRESETS}
# The answer was no use, but asking for another article may still work.
ONLY_THIS_ANSWER = (Reason.BAD_ANSWER, Reason.ANSWER_CUT)


class Job(StrEnum):
    CARDS = "cards"
    STORIES = "stories"


def to_article(row: ArticleRow) -> Article:
    usual = next((USUAL_NEED[i] for i in row.source_ids if i in USUAL_NEED), Need.UPDATE)
    return Article(**vars(row), need=guess_need(row.title, usual))


@dataclass
class Spent:
    input_tokens: int = 0
    output_tokens: int = 0
    cost: int = 0
    estimated: bool = False

    def add(self, usage: Usage) -> None:
        self.input_tokens += usage.input_tokens or 0
        self.output_tokens += usage.output_tokens or 0
        self.cost += usage.cost
        self.estimated |= usage.estimated


class GradeView(BaseModel):
    good: bool
    passed: int
    total: int
    traps: int
    traps_passed: int
    # The case and why it failed, both fixed words.
    failed: dict[str, str]
    seconds: float
    input_tokens: int
    output_tokens: int
    cost: int
    estimated: bool


class Grading(BaseModel):
    """The model that is being graded, or was last."""

    job: Job
    provider_id: str
    model: str
    running: bool = True
    done: int = 0
    total: int = 0
    problem: Reason | None = None


class JobView(BaseModel):
    id: Job
    enabled: bool
    chosen: DefaultModel | None
    last_at: float | None
    problem: str | None
    # How the chosen model did.
    grade: GradeView | None


class WritingView(BaseModel):
    jobs: list[JobView]
    grading: Grading | None
    per_day: int


class JobChange(BaseModel):
    enabled: bool
    chosen: DefaultModel | None
    # The user saw that this model did badly, or was never graded.
    anyway: bool = False


class Writer:
    def __init__(
        self,
        news: NewsStore,
        store: WritingStore,
        ai: AiStore,
        gateway: Gateway,
        languages: LanguageStore,
        clock: Callable[[], float] = time.time,
    ) -> None:
        self.store = store
        self._news = news
        self._ai = ai
        self._gateway = gateway
        self._languages = languages
        self._clock = clock
        self._lock = Lock()
        self._grading: Grading | None = None
        self._stop_grading = Event()
        self._thread: Thread | None = None
        self._progress: tuple[int, int] | None = None

    def wanted(self) -> bool:
        return self._ai.enabled() and any(self.store.job(job).enabled for job in Job)

    def writes_cards(self) -> bool:
        return self._ai.enabled() and self.store.job(Job.CARDS).enabled

    def cards_written_at(self) -> float | None:
        """When the last round ended, whether or not it went well."""
        return self.store.job(Job.CARDS).last_at

    def write(self, stopping: Event) -> Result | None:
        """One round of both jobs. None when it was interrupted."""
        self.store.delete_older(self._clock() - KEEP_WRITTEN)
        results = [self._write_cards(stopping), self._find_stories(stopping)]
        if stopping.is_set():
            return None
        return Result(
            sum(r.total for r in results),
            sum(r.failed for r in results),
            sum(r.added for r in results),
        )

    def public_articles(self, seconds: float) -> list[Article]:
        rows = self._news.articles(self._clock() - seconds, public_only=True)
        return [to_article(row) for row in rows]

    def _write_cards(self, stopping: Event) -> Result:
        job = self.store.job(Job.CARDS)
        if not job.enabled or not job.model:
            return Result(0, 0, 0)
        now = self._clock()
        today = datetime.fromtimestamp(now).replace(hour=0, minute=0, second=0, microsecond=0)
        left = PER_DAY - self.store.tried_since(today.timestamp())
        articles = self.public_articles(POOL_SECONDS)
        if not articles:
            return Result(0, 0, 0)  # the news has not arrived yet
        tried = self.store.tried(a.key for a in articles)
        chosen = pool(articles, now, tried, left)
        self._progress = (0, len(chosen))
        provider_id, model = job.provider_id or "", job.model
        languages = self._pair()
        done: list[bool] = []
        problems: list[str] = []

        def write(article: Article) -> None:
            if stopping.is_set() or problems:
                return
            card = None
            try:
                ask = self._ask(provider_id, model, Purpose.CARDS)
                text = article.body or article.excerpt
                card = _to_store(write_card(ask, article.title, text, languages))
            except Rejected:
                pass
            except LlmError as error:
                if error.reason not in ONLY_THIS_ANSWER:
                    problems.append(error.reason)
                    done.append(False)
                    return
            self.store.save_written(article.key, card, model, self._clock())
            done.append(card is not None)
            self._progress = (len(done), len(chosen))

        try:
            if self._ai.runs_here(provider_id, model):
                for article in chosen:
                    write(article)
            else:
                with ThreadPoolExecutor(AT_ONCE) as together:
                    list(together.map(write, chosen))
        finally:
            self._progress = None
        self.store.finish_job(Job.CARDS, self._clock(), next(iter(problems), None))
        return Result(len(done), done.count(False), done.count(True))

    def _pair(self) -> Pair:
        languages = self._languages.read()
        return Pair(languages.main, languages.second)

    def progress(self) -> tuple[int, int] | None:
        """How many of the cards of this round are done."""
        return self._progress

    def _find_stories(self, stopping: Event) -> Result:
        job = self.store.job(Job.STORIES)
        now = self._clock()
        done_today = (
            job.last_at is not None
            and not job.problem
            and datetime.fromtimestamp(job.last_at).date() == datetime.fromtimestamp(now).date()
        )
        articles = story_articles(self.public_articles(STORY_SECONDS), now)
        if not job.enabled or not job.model or done_today or stopping.is_set() or not articles:
            return Result(0, 0, 0)
        problem: str | None = None
        found: list[dict[str, Any]] = []
        try:
            ask = self._ask(job.provider_id, job.model, Purpose.STORIES)
            for story in find_stories(ask, articles, self._pair()):
                used = {n: articles[n - 1] for n in story.articles}
                found.append(
                    {
                        "idea": story.idea,
                        "articles": [
                            {
                                "key": a.key,
                                "title": a.title,
                                "link": a.link,
                                "sources": a.sources,
                                "published_at": a.published_at,
                            }
                            for a in used.values()
                        ],
                        "claims": [
                            {**claim.model_dump(), "article": list(used).index(claim.article)}
                            for claim in story.claims
                        ],
                    }
                )
            self.store.replace_stories(found, job.model, now)
        except Rejected:
            problem = "answer-rejected"
        except LlmError as error:
            problem = error.reason
        self.store.finish_job(Job.STORIES, self._clock(), problem)
        return Result(1, int(problem is not None), len(found))

    def _ask(
        self, provider_id: str | None, model: str, purpose: Purpose, spent: Spent | None = None
    ) -> Ask:
        row = self._ai.provider(provider_id or "")
        if row is None:
            raise LlmError(Reason.MODEL_MISSING)
        price = known_price(self._ai, row, model)

        def ask(text: str, most: int) -> str:
            answer = self._gateway.complete(
                Request(
                    purpose=purpose,
                    provider=to_provider(row),
                    model=model,
                    # Only public_articles and the made-up cases ever come here.
                    parts=[Part(text, Label.PUBLIC)],
                    max_output_tokens=most,
                    other_price=Price(*price) if price else None,
                    seconds=CALL_SECONDS,
                )
            )
            if spent:
                spent.add(answer.usage)
            return answer.text

        return ask

    # Grading

    def grading(self) -> Grading | None:
        with self._lock:
            return self._grading

    def start_grading(self, job: Job, provider_id: str, model: str) -> bool:
        """In the background: on this machine it takes minutes. False when one is running."""
        with self._lock:
            if self._grading and self._grading.running:
                return False
            self._stop_grading.clear()
            self._grading = Grading(job=job, provider_id=provider_id, model=model)
            self._thread = Thread(target=self._grade, args=(self._grading,), daemon=True)
        self._thread.start()
        return True

    def stop(self) -> None:
        self._stop_grading.set()

    def wait(self) -> None:
        if self._thread:
            self._thread.join()

    def _grade(self, state: Grading) -> None:
        started = time.monotonic()
        spent = Spent()
        problem: Reason | None = None

        def report(grade: Grade) -> bool:
            self._update(done=grade.done, total=grade.total)
            return not self._stop_grading.is_set()

        try:
            ask = _forgiving(self._ask(state.provider_id, state.model, Purpose.GRADE, spent))
            if state.job is Job.CARDS:
                grade = grade_cards(ask, report, self._pair())
            else:
                grade = grade_stories(ask, report)
            if not self._stop_grading.is_set():
                view = GradeView(
                    **{k: v for k, v in asdict(grade).items() if k != "done"},
                    seconds=round(time.monotonic() - started, 1),
                    **asdict(spent),
                )
                self.store.save_grade(state.job, state.provider_id, state.model, view.model_dump())
        except LlmError as error:
            problem = error.reason
        except Exception as error:
            print(f"grading: {type(error).__name__}", file=sys.stderr)
            problem = Reason.BAD_ANSWER
        finally:
            self._update(running=False, problem=problem)

    def _update(self, **changes: Any) -> None:
        with self._lock:
            if self._grading:
                self._grading = self._grading.model_copy(update=changes)


def _to_store(card: WrittenCard) -> tuple[str, str, dict[str, Any]]:
    more = asdict(card)
    return more.pop("title"), more.pop("point"), more


def _forgiving(ask: Ask) -> Ask:
    """An unusable answer is one failed case, not the end of the grading."""

    def safe(text: str, most: int) -> str:
        try:
            return ask(text, most)
        except LlmError as error:
            if error.reason in ONLY_THIS_ANSWER:
                raise Rejected(error.reason) from None
            raise

    return safe


def create_writing_routes(pipelines: Pipelines, writer: Writer) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 409)
    }
    routes = APIRouter(prefix="/api/writing", responses=problems)
    store = writer.store

    def job_view(job: Job) -> JobView:
        row = store.job(job)
        grade = store.grade(job, row.provider_id, row.model)
        chosen = (
            DefaultModel(provider_id=row.provider_id, model=row.model)
            if row.provider_id and row.model
            else None
        )
        return JobView(
            id=job,
            enabled=row.enabled,
            chosen=chosen,
            last_at=row.last_at,
            problem=row.problem,
            grade=GradeView.model_validate(grade) if grade else None,
        )

    def view() -> WritingView:
        return WritingView(
            jobs=[job_view(job) for job in Job], grading=writer.grading(), per_day=PER_DAY
        )

    @routes.get("", operation_id="getWriting")
    def get_writing() -> WritingView:  # pyright: ignore[reportUnusedFunction]
        return view()

    @routes.put("/{job}", operation_id="changeJob")
    def change_job(job: Job, change: JobChange) -> WritingView:  # pyright: ignore[reportUnusedFunction]
        chosen = change.chosen
        if change.enabled:
            if chosen is None:
                raise HTTPException(409, "job-needs-model")
            grade = store.grade(job, chosen.provider_id, chosen.model)
            if not change.anyway and not (grade and grade["good"]):
                raise HTTPException(409, "model-not-proven")
        before = store.job(job)
        store.set_job(
            job,
            change.enabled,
            chosen.provider_id if chosen else None,
            chosen.model if chosen else None,
        )
        now_on = replace(before, enabled=change.enabled).enabled
        if now_on and pipelines.runs.enabled("cards"):
            pipelines.run("cards", again=True)
        return view()

    @routes.post("/{job}/grade", operation_id="gradeModel")
    def grade_model(job: Job, choice: DefaultModel) -> WritingView:  # pyright: ignore[reportUnusedFunction]
        if not writer.start_grading(job, choice.provider_id, choice.model):
            raise HTTPException(409, "already-grading")
        return view()

    @routes.delete("/grading", operation_id="stopGrading")
    def stop_grading() -> WritingView:  # pyright: ignore[reportUnusedFunction]
        writer.stop()
        return view()

    return routes
