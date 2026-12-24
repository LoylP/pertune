"""The fields the user follows: which problems AI solves there. All of it is private.

What the user approves, and only that, goes out: the phrases to the search places, and the
phrases and the pages found with them to the provider whose name they saw.
"""

import sys
from collections.abc import Callable, Mapping
from datetime import date
from threading import Event, Lock
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, ValidationError

from pertune.api.ai import DefaultModel, Problem, to_provider
from pertune.api.models import known_price
from pertune.api.pipelines import DAY, Pipelines, Result, local_day
from pertune.api.words import Newsroom, NewsView
from pertune.cards.answers import Rejected
from pertune.cards.languages import Pair
from pertune.cards.topics import matching_words
from pertune.collect import SEARCHES, Hit
from pertune.fields import PACKS, FieldContent, Solved, slug
from pertune.fields.phrases import MOST, english_name, suggest
from pertune.fields.write import LARGE, SMALL, Reading, write_field
from pertune.labels import Label
from pertune.llm import Approval, Gateway, LlmError, Part, Price, Purpose, Reason, Request
from pertune.store import AiStore, Database, LanguageStore
from pertune.store.fields import FieldRow, FieldStore

WEEK = 7 * DAY
MOST_FIELDS = 20
MOST_PAGES = 25
MOST_LINKS = 5
NEWS_SECONDS = 14 * DAY
SHOWN_NEWS = 6
CALL_SECONDS = 300


def _is_web_link(link: str) -> str:
    if not link.startswith("https://") or len(link.split()) != 1:
        raise ValueError("needs an https link")
    return link


FieldName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
Phrase = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Phrases = Annotated[list[Phrase], Field(min_length=1, max_length=MOST)]
Link = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=2000), AfterValidator(_is_web_link)
]
Links = Annotated[list[Link], Field(max_length=MOST_LINKS)]


class FieldView(BaseModel):
    id: str
    name: dict[str, str]
    # Shipped with Pertune, written by the AI of the user, or made elsewhere and imported.
    made: Literal["pertune", "here", "elsewhere"]
    # None until it is written.
    content: FieldContent | None
    phrases: list[str]
    links: list[str]
    # Who the user agreed may get these phrases.
    approved: DefaultModel | None
    approved_name: str | None
    auto: bool
    waiting: bool
    updated_at: float | None
    problem: str | None


class Work(BaseModel):
    """What is being done for which field."""

    field_id: str
    step: Literal["search", "read", "write"]
    done: int = 0
    total: int = 0


class SavedProblem(BaseModel):
    field_id: str
    field_name: dict[str, str]
    color: str
    problem: Solved
    # False: a later version of the field no longer has it, so this is the copy.
    current: bool


class Fields(BaseModel):
    fields: list[FieldView]
    # Shipped with Pertune and taken off by the user.
    hidden: list[FieldView]
    saved: list[SavedProblem]
    working: Work | None


class Suggestion(BaseModel):
    english: str
    phrases: list[str]
    # Where the phrases go.
    places: list[str]


class SuggestFor(BaseModel):
    name: FieldName
    english: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] = ""


class Approved(BaseModel):
    """The user saw these phrases and who gets them, and pressed send."""

    name: FieldName
    phrases: Phrases
    links: Links = []
    to: DefaultModel


class FieldChange(BaseModel):
    auto: bool


class ProblemMark(BaseModel):
    on: bool


class Imported(BaseModel):
    names: list[dict[str, str]] = []
    problem: str | None = None
    # Which part of the file is wrong, such as "fields 1, problems 2, ready".
    where: str | None = None


class Researcher:
    """Searches, reads and writes one field after the other."""

    def __init__(
        self,
        pipelines: Pipelines,
        store: FieldStore,
        ai: AiStore,
        gateway: Gateway,
        languages: LanguageStore,
    ) -> None:
        self._pipelines = pipelines
        self._store = store
        self._ai = ai
        self._gateway = gateway
        self._languages = languages
        self._working: Work | None = None
        self._lock = Lock()

    def due(self) -> bool:
        return self._ai.enabled() and bool(self._waiting())

    def working(self) -> Work | None:
        with self._lock:
            return self._working

    def work(self, stopping: Event) -> Result | None:
        total = failed = 0
        for row in self._waiting():
            if stopping.is_set():
                return None
            content, problem = None, None
            try:
                content = self._renew(row, stopping)
            except LlmError as error:
                problem = str(error.reason)
            except Rejected as error:
                problem = str(error)
                if problem not in ("search-failed", "nothing-found", "no-problems"):
                    problem = "answer-rejected"
            except Exception as error:
                # What went wrong may contain the name of the field.
                print(f"field: {type(error).__name__}", file=sys.stderr)
                problem = "app-error"
            finally:
                self._report(None)
            if stopping.is_set() and content is None:
                return None  # it is still wanted next time
            data = content.model_dump(mode="json") if content else None
            self._store.finish(row.id, data, problem, self._pipelines.clock())
            total += 1
            failed += problem is not None
        return Result(total, failed, total - failed)

    def _waiting(self) -> list[FieldRow]:
        now = self._pipelines.clock()
        return [
            row
            for row in self._store.fields()
            if row.wanted_at is not None
            or (
                row.auto
                and row.phrases
                and now - (row.updated_at or 0) >= WEEK
                and now - (row.tried_at or 0) >= DAY
            )
        ]

    def _renew(self, row: FieldRow, stopping: Event) -> FieldContent:
        ask, local = self._asker(row)  # before anything is sent anywhere
        self._report(Work(field_id=row.id, step="search"))
        hits = self._pipelines.collector.search(row.phrases)
        if hits is None:
            raise Rejected("search-failed")
        pages = self._read(row, hits)
        if stopping.is_set() or not pages:
            raise Rejected("nothing-found")
        self._report(Work(field_id=row.id, step="write"))

        def report(done: int, total: int) -> bool:
            self._report(Work(field_id=row.id, step="write", done=done, total=total))
            return not stopping.is_set()

        languages = self._languages.read()
        before = _content(row)
        written = write_field(
            ask,
            row.id,
            row.name,
            pages,
            Pair(languages.main, languages.second),
            known=before.problems if before else (),
            room=SMALL if local else LARGE,
            report=report,
        )
        today = local_day(self._pipelines.clock())
        color = before.color if before else _color(row.id)
        return written.model_copy(update={"updated": today, "by": row.model or "", "color": color})

    def _read(self, row: FieldRow, hits: list[Hit]) -> list[Reading]:
        known = {hit.link: hit for hit in hits}
        links = list(dict.fromkeys([*row.links, *known]))[:MOST_PAGES]
        self._report(Work(field_id=row.id, step="read", total=len(links)))
        found: list[Reading] = []
        for page in self._pipelines.collector.pages(links, pictures=False):
            hit = known.get(page.link)
            host = page.link.split("/")[2].removeprefix("www.")
            # Some pages turn programs away. What the search itself said still counts.
            text = max(page.text, hit.text if hit else "", key=len)
            if text:
                title, source = (hit.title, hit.source) if hit else (host, host)
                found.append(Reading(page.link, title, text, source, hit.date if hit else ""))
        return found

    def _asker(self, row: FieldRow) -> tuple[Callable[[str, int], str], bool]:
        provider = self._ai.provider(row.provider_id or "")
        if provider is None or not row.model or not row.phrases:
            raise LlmError(Reason.MODEL_MISSING)
        if provider.base_url != row.base_url:
            raise LlmError(Reason.LABEL_REFUSED)  # not the place the user agreed to
        model = row.model
        price = known_price(self._ai, provider, model)

        def ask(text: str, most: int) -> str:
            return self._gateway.complete(
                Request(
                    purpose=Purpose.FIELDS,
                    provider=to_provider(provider),
                    model=model,
                    # The pages are public, but together they tell what the user is after.
                    parts=[Part(text, Label.TOPIC)],
                    max_output_tokens=most,
                    other_price=Price(*price) if price else None,
                    seconds=CALL_SECONDS,
                    approval=Approval(provider.id, row.base_url or "", model),
                )
            ).text

        return ask, self._ai.runs_here(provider.id, model)

    def _report(self, work: Work | None) -> None:
        with self._lock:
            self._working = work


COLORS = ("study", "guide", "policy", "view", "safety", "tool", "business", "model")


def _color(field_id: str) -> str:
    return COLORS[sum(field_id.encode()) % len(COLORS)]


def _content(row: FieldRow) -> FieldContent | None:
    if row.content is not None:
        return FieldContent.model_validate(row.content)
    return PACKS.get(row.id)


def create_field_routes(  # noqa: C901
    pipelines: Pipelines, researcher: Researcher, database: Database
) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api/fields", responses=problems)
    store, ai = FieldStore(database), AiStore(database)
    newsroom = Newsroom(database, pipelines.pages)

    def view_one(field_id: str, row: FieldRow | None) -> FieldView:
        pack = PACKS.get(field_id)
        content = _content(row) if row else pack
        provider = ai.provider(row.provider_id or "") if row else None
        approved = None
        # An address that changed since then ends the approval.
        if row and provider and row.model and provider.base_url == row.base_url:
            approved = DefaultModel(provider_id=provider.id, model=row.model)
        written_here = row is not None and row.content is not None
        return FieldView(
            id=field_id,
            name=_words(content.name) if content else {"vi": row.name if row else field_id},
            made=(row.made if row and (written_here or not pack) else "pertune"),  # pyright: ignore[reportArgumentType]
            content=content,
            phrases=row.phrases if row else [],
            links=row.links if row else [],
            approved=approved,
            approved_name=provider.name if provider and approved else None,
            auto=row.auto if row else False,
            waiting=row is not None and row.wanted_at is not None,
            updated_at=row.updated_at if row else None,
            problem=row.problem if row else None,
        )

    def view() -> Fields:
        rows = {row.id: row for row in store.fields()}
        hidden = store.hidden()
        shipped = [view_one(i, rows.get(i)) for i in PACKS if i not in hidden]
        own = [view_one(i, row) for i, row in rows.items() if i not in PACKS]
        fields = [*own, *shipped]
        return Fields(
            fields=fields,
            hidden=[view_one(i, None) for i in PACKS if i in hidden],
            saved=saved({field.id: field for field in fields}),
            working=researcher.working(),
        )

    def saved(fields: dict[str, FieldView]) -> list[SavedProblem]:
        result: list[SavedProblem] = []
        for row in store.saved():
            field = fields.get(row.field_id)
            content = field.content if field else None
            now = _problem(content, row.problem_id)
            result.append(
                SavedProblem(
                    field_id=row.field_id,
                    field_name=_words(content.name) if content else row.content["field_name"],
                    color=content.color if content else row.content["color"],
                    problem=now or Solved.model_validate(row.content["problem"]),
                    current=now is not None,
                )
            )
        return result

    def find(field_id: str) -> FieldView:
        field = next((f for f in view().fields if f.id == field_id), None)
        if field is None:
            raise HTTPException(404, "field-missing")
        return field

    def start(field_id: str, asked: Approved) -> Fields:
        provider = ai.provider(asked.to.provider_id)
        if provider is None:
            raise HTTPException(409, "model-missing")
        if not ai.enabled():
            raise HTTPException(409, "ai-off")
        to = (provider.id, provider.base_url, asked.to.model)
        store.approve(field_id, asked.name, asked.phrases, asked.links, to, pipelines.clock())
        pipelines.run("fields", again=True)
        return view()

    @routes.get("", operation_id="listFields")
    def list_fields() -> Fields:  # pyright: ignore[reportUnusedFunction]
        return view()

    @routes.post("/suggest", operation_id="suggestPhrases")
    def suggest_phrases(wish: SuggestFor) -> Suggestion:  # pyright: ignore[reportUnusedFunction]
        """Works on this machine only. Nothing is sent."""
        english = wish.english or english_name(wish.name)
        return Suggestion(
            english=english,
            phrases=suggest(english),
            places=[place.name for place in SEARCHES.values()],
        )

    @routes.post("", operation_id="addField")
    def add_field(asked: Approved) -> Fields:  # pyright: ignore[reportUnusedFunction]
        own = [row for row in store.fields() if row.id not in PACKS]
        if len(own) >= MOST_FIELDS:
            raise HTTPException(409, "too-many-fields")
        wanted = slug(asked.name)
        if wanted in PACKS or any(row.name.casefold() == asked.name.casefold() for row in own):
            raise HTTPException(409, "field-exists")
        # Not the name, so an address or a file name says nothing about the field.
        return start(uuid4().hex[:12], asked)

    @routes.post("/{field_id}/renew", operation_id="renewField")
    def renew_field(  # pyright: ignore[reportUnusedFunction]
        field_id: str, asked: Approved | None = None
    ) -> Fields:
        """Without a new approval, the earlier one is used as it was."""
        field = find(field_id)
        if asked:
            return start(field_id, asked)
        if field.approved is None or not field.phrases:
            raise HTTPException(409, "needs-approval")
        store.ask_again(field_id, pipelines.clock())
        pipelines.run("fields", again=True)
        return view()

    @routes.patch("/{field_id}", operation_id="changeField")
    def change_field(  # pyright: ignore[reportUnusedFunction]
        field_id: str, change: FieldChange
    ) -> Fields:
        if change.auto and find(field_id).approved is None:
            raise HTTPException(409, "needs-approval")
        store.set_auto(field_id, change.auto)
        return view()

    @routes.delete("/{field_id}", operation_id="deleteField")
    def delete_field(field_id: str) -> Fields:  # pyright: ignore[reportUnusedFunction]
        """For one that Pertune ships with: first back to that version, then away."""
        field = find(field_id)
        store.delete(field_id, hide=field.made == "pertune")
        return view()

    @routes.post("/{field_id}/show", operation_id="showField")
    def show_field(field_id: str) -> Fields:  # pyright: ignore[reportUnusedFunction]
        store.show(field_id)
        return view()

    @routes.get("/{field_id}/news", operation_id="listFieldNews")
    def field_news(field_id: str) -> list[NewsView]:  # pyright: ignore[reportUnusedFunction]
        content = find(field_id).content
        if content is None or not content.words:
            return []
        since = pipelines.clock() - NEWS_SECONDS
        rows = [
            row
            for row in pipelines.news.news(None)
            if row.published_at > since
            and matching_words(content.words, f"{row.title} {row.excerpt}")
        ]
        return newsroom.views(rows[:SHOWN_NEWS])

    @routes.post("/{field_id}/problems/{problem_id}", operation_id="saveProblem")
    def save_problem(  # pyright: ignore[reportUnusedFunction]
        field_id: str, problem_id: str, mark: ProblemMark
    ) -> Fields:
        if not mark.on:
            store.drop_problem(field_id, problem_id)
            return view()
        content = find(field_id).content
        problem = _problem(content, problem_id)
        if content is None or problem is None:
            raise HTTPException(404, "field-missing")
        copy = {
            "field_name": dict(content.name),
            "color": content.color,
            "problem": problem.model_dump(mode="json"),
        }
        store.save_problem(field_id, problem_id, copy, pipelines.clock())
        return view()

    @routes.post("/import", operation_id="importFields")
    def import_fields(file: dict[str, Any]) -> Imported:  # pyright: ignore[reportUnusedFunction]
        """The data file of the skill, or one field of it. All of it or nothing."""
        given: Any = file.get("fields", [file])
        if not isinstance(given, list) or not 0 < len(given) <= MOST_FIELDS:  # pyright: ignore[reportUnknownArgumentType]
            return Imported(problem="file-refused", where="fields")
        contents: list[FieldContent] = []
        for number, raw in enumerate(given, 1):  # pyright: ignore[reportUnknownArgumentType, reportUnknownVariableType]
            try:
                contents.append(FieldContent.model_validate(raw))
            except ValidationError as error:
                return Imported(problem="file-refused", where=_where(number, error))
        today = date.fromisoformat(local_day(pipelines.clock())).isoformat()
        for content in contents:
            data = {**content.model_dump(mode="json"), "updated": content.updated or today}
            name = next(iter(content.name.values()))
            store.put_in(content.id, name, data, pipelines.clock())
        return Imported(names=[_words(content.name) for content in contents])

    return routes


def _where(number: int, error: ValidationError) -> str:
    """Only names from the shape itself. What the file says is not repeated."""
    known = {"problems", "ways", "evidence", "tools", "steps", "good", "careful"}
    known |= {"id", "name", "title", "about", "hook", "hook_note", "advice", "when", "note"}
    known |= {"says", "link", "source", "date", "level", "ready", "skill", "verdict", "color"}
    known |= {"words", "updated", "by"}
    place = f"fields {number}"
    for part in error.errors(include_input=False, include_url=False)[0]["loc"]:
        if isinstance(part, int):
            place += f" {part + 1}"
        elif part in known:
            place += f", {part}"
    return place


def _words(name: Mapping[Any, str]) -> dict[str, str]:
    return {str(language): text for language, text in name.items()}


def _problem(content: FieldContent | None, problem_id: str) -> Solved | None:
    return next((p for p in content.problems if p.id == problem_id), None) if content else None
