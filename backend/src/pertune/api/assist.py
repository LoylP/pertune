"""What the user asks Claude Code for, and what they do with the answers."""

from collections.abc import Sequence
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints

from pertune.api.ai import Problem
from pertune.api.assistant import ADVICE, CLAUDE, DAY, ITEMS, Assistant, Prepared, Wish, print_of
from pertune.api.pipelines import Pipelines
from pertune.api.research import PLACES, look_for
from pertune.api.schedule import ReasonView
from pertune.api.tasks import Corrected, DoneView, Part, done_view
from pertune.capture import sentences
from pertune.llm import has_key, seal
from pertune.store.assist import AiRunRow
from pertune.tasks import Edits, Item, Refused

# Suggestions from older news are no longer shown.
FRESH_SECONDS = 7 * DAY
# What the user can take or leave.
TAKEABLE = (*ITEMS, "way", "match")

Job = Literal["split", "news", "solve"]
Pays = Literal["plan", "key"]
RunState = Literal["running", "done", "stopped", "failed", "interrupted"]
Decision = Literal["new", "taken", "dropped"]


class ModelName(BaseModel):
    id: str
    name: str


class ClaudeState(BaseModel):
    on: bool
    # The switch for every AI.
    ai_on: bool
    # Why it cannot be used, as one of the fixed words. None: it can, or it is off.
    problem: str | None
    version: str
    # "api": charged by use, not by a plan.
    account: Literal["plan", "api"]
    model: str
    models: list[ModelName]
    pays: Pays
    # Pertune was started with ANTHROPIC_API_KEY. Pertune never keeps it.
    key_found: bool
    used: int
    limit: int


class ClaudeSettings(BaseModel):
    on: bool | None = None
    model: str | None = None
    pays: Pays | None = None
    limit: Annotated[int, Field(ge=0, le=100_000_000)] | None = None


class RowView(BaseModel):
    name: str
    text: str


class Preview(BaseModel):
    """What one press would send."""

    # Goes back with the press, so that nothing else can be sent.
    seal: str
    text: str
    rows: list[RowView]
    # About as many tokens as it will take.
    tokens: int
    left: int
    limit: int
    # Sentences that are left out because they are done.
    first: int
    count: int


class Send(BaseModel):
    wish: Wish
    seal: Annotated[str, StringConstraints(max_length=100)]


class StepView(BaseModel):
    name: str
    # So far, when it is still going on.
    seconds: float
    running: bool


class AiRunView(BaseModel):
    id: int
    job: Job
    # The note or the task.
    subject: int
    state: RunState
    problem: str | None
    started_at: float
    seconds: float
    steps: list[StepView]
    tokens: int | None
    estimated: bool
    model: str
    # Lines of the answer that broke a rule.
    refused: int


class SlotView(BaseModel):
    day: str
    start: int
    minutes: int
    reasons: list[ReasonView]


class ItemView(BaseModel):
    """One thing Claude found in a sentence of a note."""

    id: int
    start: int
    group: Literal["todo", "problem", "decided", "question", "watch"]
    text: str
    state: Decision
    task: int | None
    # From here on read by the rules from the sentence itself.
    day: str | None
    due: str | None
    at: int | None
    part: Part | None
    minutes: int | None
    urgent: bool
    guessed: bool
    # Where it would go.
    slot: SlotView | None


class NoteHelp(BaseModel):
    run: AiRunView | None
    ask: str
    # Of `count` sentences, these are done when a stopped run goes on.
    first: int
    count: int
    items: list[ItemView]
    # Sentences that Claude made nothing of.
    unsorted: list[int]


class MatchView(BaseModel):
    id: int
    task: int
    title: str
    source: str
    # Empty for a ready-made way, whose place inside the app is `ref`.
    link: str
    ref: str
    way: bool
    why: str
    step: str
    state: Decision


class NewsHelp(BaseModel):
    run: AiRunView | None
    # Read today, all of it.
    read: bool
    # By link.
    titles: dict[str, str]
    matches: list[MatchView]
    # Open tasks that were not sent today, and how many of the others got nothing.
    waiting: list[int]
    none: int


class WayView(BaseModel):
    id: int
    title: str
    why: str
    step: str
    careful: str
    state: Decision


class QueryView(BaseModel):
    text: str
    removed: list[str]
    places: list[str]


class TaskHelp(BaseModel):
    run: AiRunView | None
    # What the user told Claude besides the task.
    more: str
    ways: list[WayView]
    questions: list[str]
    query: QueryView | None
    # There are words of the user besides the title.
    raw: bool
    # What the user left in last time.
    with_raw: bool
    with_subtasks: bool


class Sent(AiRunView):
    """A run of the past, with everything that is kept of it."""

    title: str
    sent: str
    found: int
    taken: int


class Take(BaseModel):
    ids: Annotated[list[int], Field(min_length=1, max_length=200)]
    # Only for one of them.
    corrected: Corrected = Corrected()


class Search(BaseModel):
    words: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]


class FoundPage(BaseModel):
    link: str
    title: str
    place: str
    date: str


class Pages(BaseModel):
    # Nobody could be asked.
    failed: bool
    pages: list[FoundPage]


def create_assist_routes(assistant: Assistant, pipelines: Pipelines) -> APIRouter:  # noqa: C901
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api/assist", responses=problems)
    store, ai, desk = assistant.store, assistant.ai, assistant.desk

    def claude(*, again: bool = False) -> ClaudeState:
        used, limit = ai.claude_tokens()
        # Nothing of Claude Code is started before the user switches it on.
        ready = assistant.ready(again=again) if assistant.on else None
        return ClaudeState(
            on=assistant.on,
            ai_on=ai.enabled(),
            problem=ready.problem if ready else None,
            version=ready.version if ready else "",
            account=ready.account if ready else "plan",
            model=assistant.model,
            models=[ModelName(id=id, name=name) for id, name in CLAUDE.models],
            pays=assistant.pays,
            key_found=has_key(),
            used=used,
            limit=limit,
        )

    def run_values(row: AiRunRow) -> dict[str, Any]:
        now = assistant.clock()
        return vars(row) | {
            "seconds": round(max(0, (row.ended_at or now) - row.started_at), 1),
            "steps": [
                StepView(
                    name=step.name,
                    seconds=round(max(0, (step.ended_at or now) - step.started_at), 1),
                    running=step.ended_at is None,
                )
                for step in store.steps(row.id)
            ],
        }

    def run_view(rows: Sequence[AiRunRow]) -> AiRunView | None:
        return AiRunView.model_validate(run_values(rows[0])) if rows else None

    def preview_of(ready: Prepared) -> Preview:
        used, limit = ai.claude_tokens()
        return Preview(
            seal=seal(ready.request),
            text=ready.letter.text,
            rows=[RowView(name=name, text=text) for name, text in ready.rows],
            tokens=-(-ready.usual_tokens // 50) * 50,
            left=max(0, limit - used),
            limit=limit,
            first=ready.first,
            count=ready.count,
        )

    @routes.get("/claude", operation_id="getClaudeCode")
    def get_claude(again: bool = False) -> ClaudeState:  # pyright: ignore[reportUnusedFunction]
        return claude(again=again)

    @routes.patch("/claude", operation_id="changeClaudeCode")
    def change_claude(  # pyright: ignore[reportUnusedFunction]
        change: ClaudeSettings,
    ) -> ClaudeState:
        if change.model is not None:
            if change.model not in dict(CLAUDE.models):
                raise HTTPException(404, "model-missing")
            ai.save_setting("claude_model", change.model)
        if change.pays is not None:
            ai.save_setting("claude_pays", change.pays)
        if change.limit is not None:
            ai.save_setting("claude_limit", str(change.limit))
        if change.on is not None:
            ai.save_setting("claude_on", str(int(change.on)))
        return claude(again=bool(change.on))

    @routes.post("/preview", operation_id="previewWish")
    def preview(wish: Wish) -> Preview:  # pyright: ignore[reportUnusedFunction]
        """Sends nothing."""
        return preview_of(assistant.prepare(wish))

    @routes.post("/runs", operation_id="sendWish")
    def send(body: Send) -> AiRunView:  # pyright: ignore[reportUnusedFunction]
        """The user saw what the preview showed, and pressed send."""
        row = store.run(assistant.start(body.wish, body.seal))
        assert row  # noqa: S101
        return AiRunView.model_validate(run_values(row))

    @routes.get("/runs", operation_id="listRuns")
    def runs() -> list[Sent]:  # pyright: ignore[reportUnusedFunction]
        result: list[Sent] = []
        for row in store.runs():
            found = store.suggestions(TAKEABLE, run=row.id)
            title = ""
            if row.job == "split" and (note := desk.store.note(row.subject)):
                title = note.text.strip()[:80]
            if row.job == "solve" and (task := desk.store.task(row.subject)):
                title = task.title
            result.append(
                Sent.model_validate(
                    run_values(row)
                    | {
                        "title": title,
                        "found": len(found),
                        "taken": sum(one.state == "taken" for one in found),
                    }
                )
            )
        return result

    @routes.post("/runs/{run_id}/stop", operation_id="stopRun")
    def stop(run_id: int) -> AiRunView:  # pyright: ignore[reportUnusedFunction]
        """Answers once Claude Code has really ended."""
        assistant.runner.stop(run_id)
        row = store.run(run_id)
        if row is None:
            raise HTTPException(404, "run-missing")
        return AiRunView.model_validate(run_values(row))

    @routes.delete("/runs/{run_id}", status_code=204, operation_id="deleteRun")
    def delete(run_id: int) -> None:  # pyright: ignore[reportUnusedFunction]
        assistant.runner.stop(run_id)
        store.delete(run_id)

    @routes.delete("/runs", status_code=204, operation_id="deleteRuns")
    def delete_all() -> None:  # pyright: ignore[reportUnusedFunction]
        store.delete(None)

    @routes.get("/notes/{note_id}", operation_id="getNoteHelp")
    def note_help(note_id: int) -> NoteHelp:  # pyright: ignore[reportUnusedFunction]
        note = desk.store.note(note_id)
        if note is None:
            raise HTTPException(404, "note-missing")
        runs = store.runs("split", note_id)
        last = runs[0] if runs else None
        found, slots = assistant.items(note_id, note.text)
        starts = [one.start for one in sentences(note.text)]
        first = assistant.done_sentences(note_id, last.input) if last else 0
        done = len(starts) if last and last.state == "done" else first
        used = {one.row.place for one in found}
        items = [
            ItemView(
                id=one.row.id,
                start=one.row.place,
                group=one.row.kind,  # pyright: ignore[reportArgumentType]
                text=one.row.body["text"],
                state=one.row.state,
                task=one.row.task_id,
                day=one.told.day,
                due=one.told.due,
                at=one.told.at if one.first else None,
                part=one.told.part,
                minutes=one.told.minutes if one.first else None,
                urgent=one.told.urgent,
                guessed=bool(one.told.guessed),
                slot=SlotView(
                    day=slot.day,
                    start=slot.start,
                    minutes=slot.minutes,
                    reasons=[ReasonView(code=r.code, value=r.value) for r in slot.reasons],
                )
                if (slot := slots.get(one.row.id))
                else None,
            )
            for one in found
        ]
        return NoteHelp(
            run=run_view(runs),
            ask=last.wish["ask"] if last else "",
            first=first,
            count=len(starts),
            items=items,
            unsorted=[start for start in starts[:done] if start not in used],
        )

    @routes.get("/news", operation_id="getNewsHelp")
    def news_help() -> NewsHelp:  # pyright: ignore[reportUnusedFunction]
        titles, now = assistant.titles(), assistant.clock()
        fresh = {run.id for run in store.runs("news") if run.started_at > now - FRESH_SECONDS}
        tasks = {task.id for task in assistant.open_tasks()}
        found = [
            one
            for one in store.suggestions(("match",))
            if one.run_id in fresh and one.subject in tasks
        ]
        today = assistant.asked_today()
        asked = {id for run in today for id in run.wish["tasks"]} & tasks
        return NewsHelp(
            run=run_view(store.runs("news")),
            read=bool(today),
            titles=titles,
            matches=[
                MatchView.model_validate(
                    {
                        **one.body,
                        "id": one.id,
                        "task": one.subject,
                        "state": one.state,
                        "title": titles.get(one.body["ref"], one.body["title"]),
                    }
                )
                for one in found
                if one.state != "dropped"
            ],
            waiting=sorted(tasks - asked),
            none=len(asked - {one.subject for one in found}),
        )

    @routes.get("/tasks/{task_id}", operation_id="getTaskHelp")
    def task_help(task_id: int) -> TaskHelp:  # pyright: ignore[reportUnusedFunction]
        task = desk.store.task(task_id)
        if task is None:
            raise HTTPException(404, "task-missing")
        runs = store.runs("solve", task_id)
        found = store.suggestions(ADVICE, task_id)
        # Only the last word on questions and words to search with.
        newest = max((one.run_id for one in found), default=0)
        query = next((o for o in found if o.kind == "query" and o.run_id == newest), None)
        return TaskHelp(
            run=run_view(runs),
            more=runs[0].wish["more"] if runs else "",
            ways=[
                WayView(id=one.id, state=one.state, **one.body)
                for one in found
                if one.kind == "way" and one.state != "dropped"
            ],
            questions=[o.body["text"] for o in found if o.kind == "ask" and o.run_id == newest],
            query=QueryView(**query.body, places=PLACES) if query else None,
            raw=assistant.has_raw(task),
            with_raw=runs[0].wish["raw"] if runs else True,
            with_subtasks=runs[0].wish["subtasks"] if runs else True,
        )

    @routes.post("/suggestions/take", operation_id="takeSuggestions")
    def take(body: Take) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        """Only now does a suggestion change anything."""
        rows = [one for one in store.suggestions(TAKEABLE) if one.id in body.ids]
        if len(rows) != len(set(body.ids)):
            raise HTTPException(404, "suggestion-missing")
        if rows[0].kind in ("way", "match"):
            [row, *others] = rows
            if others:
                raise Refused("one-at-a-time")
            said = row.body
            title = f"{said['title']}, {said['source']}" if said.get("source") else said["title"]
            from_page = row.kind == "match"
            return done_view(
                desk.take_step(
                    row.id,
                    row.subject,
                    said["step"],
                    link=said["link"] if from_page else "",
                    link_title=title if from_page else "",
                )
            )
        corrected = body.corrected
        given = frozenset(corrected.model_fields_set)
        edits = Edits(given=given, **corrected.model_dump()) if len(rows) == 1 and given else None
        notes = {id: desk.store.note(id) for id in {row.subject for row in rows}}
        first = {
            one.row.id: one.first
            for id, note in notes.items()
            for one in assistant.items(id, note.text if note else "")[0]
        }
        return done_view(
            desk.take_items(
                [
                    Item(
                        suggestion=row.id,
                        note=row.subject,
                        start=row.place,
                        title=(edits and edits.title) or row.body["text"]
                        if row.kind == "todo"
                        else "",
                        first=first.get(row.id, False),
                        edits=edits,
                    )
                    for row in rows
                ]
            )
        )

    @routes.post("/suggestions/{suggestion_id}/drop", operation_id="dropSuggestion")
    def drop(suggestion_id: int) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        found = store.suggestions(TAKEABLE, id=suggestion_id)
        if not found:
            raise HTTPException(404, "suggestion-missing")
        [row] = found
        if row.kind == "match":
            return done_view(desk.drop_suggestion(row.id, row.subject, row.body["ref"]))
        return done_view(desk.drop_suggestion(row.id))

    @routes.post("/search", operation_id="searchPages")
    def search(body: Search) -> Pages:  # pyright: ignore[reportUnusedFunction]
        """The user saw these words and where they go, and pressed search. Uses no AI."""
        store.note_send(assistant.clock(), "search", ", ".join(PLACES), print_of(body.words))
        found = look_for(pipelines.collector, body.words)
        return Pages(
            failed=found is None,
            pages=[
                FoundPage(link=hit.link, title=hit.title, place=hit.source, date=hit.date)
                for hit in found or []
            ],
        )

    return routes
