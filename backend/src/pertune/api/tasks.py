"""Tasks, writing something down, and undoing."""

from datetime import date
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from pertune.api.ai import Problem
from pertune.capture import is_note, sentences
from pertune.handoff import write_brief
from pertune.store.tasks import LinkRow, TaskRow
from pertune.tasks import Desk, Done, Edits, Status, needs


def _is_day(text: str) -> str:
    """Raises ValueError for the 31st of February."""
    return date.fromisoformat(text).isoformat()


Day = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$"), AfterValidator(_is_day)]
Text = Annotated[str, StringConstraints(min_length=1, max_length=100_000, pattern=r"\S")]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Link = Annotated[str, StringConstraints(max_length=2000, pattern=r"^https?://\S+$")]
Lines = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]
Minutes = Annotated[int, Field(ge=5, le=40 * 60)]
Moment = Annotated[int, Field(ge=0, lt=24 * 60)]
Part = Literal["morning", "noon", "afternoon", "evening"]


class DoneView(BaseModel):
    # For undoing it. None: nothing changed.
    change: int | None
    task: int | None
    note: int | None
    blocks: list[int]
    # Minutes that found no room.
    missing: int


class LinkView(BaseModel):
    id: int
    link: str
    title: str
    # Where it was found, and YYYY-MM or nothing.
    place: str
    date: str


class NewLink(BaseModel):
    link: Link
    title: Short = ""
    place: Annotated[str, StringConstraints(max_length=120)] = ""
    date: Annotated[str, StringConstraints(pattern=r"^(\d{4}-\d{2})?$")] = ""


class TaskView(BaseModel):
    id: int
    title: str
    raw: str
    status: Status
    space_id: int
    project: str
    parent_id: int | None
    day: str | None
    due: str | None
    at: int | None
    part: Part | None
    # With subtasks, the sum of theirs. None: nobody said, which counts as 30.
    minutes: int | None
    urgent: bool
    person: str
    waiting_for: str
    ask_on: str | None
    note_id: int | None
    note_start: int | None
    link: str
    link_title: str
    # Pages the user attached to it.
    links: list[LinkView] = []
    done_at: float | None
    subtasks: list["TaskView"]


class Typed(BaseModel):
    text: Annotated[str, StringConstraints(max_length=100_000)]


class Understood(BaseModel):
    """What the rules made of it. Nothing is saved."""

    # Too long for one task: it will be a note.
    note: bool
    sentences: int
    title: str
    day: str | None
    due: str | None
    at: int | None
    part: Part | None
    minutes: int | None
    urgent: bool
    person: str | None
    guessed: list[Literal["day", "at"]]


class Corrected(BaseModel):
    """Only what the user changed by hand. The rest is read from the text again."""

    title: Short = ""
    day: Day | None = None
    due: Day | None = None
    minutes: Minutes | None = None
    urgent: bool = False
    person: Short = ""


class NewIdea(BaseModel):
    text: Text
    corrected: Corrected = Corrected()
    space_id: int | None = None
    # The user said it is one task, however long.
    as_task: bool = False


class NewTask(BaseModel):
    title: Title
    parent_id: int | None = None
    minutes: Minutes | None = None
    day: Day | None = None
    link: Link | None = None
    link_title: Short = ""


class TaskChange(BaseModel):
    title: Title = ""
    space_id: int = 0
    project: Short = ""
    day: Day | None = None
    due: Day | None = None
    minutes: Minutes | None = None
    urgent: bool = False
    person: Short = ""


class StatusChange(BaseModel):
    status: Status
    waiting_for: Short = ""
    ask_on: Day | None = None


class ToDay(BaseModel):
    day: Day


class Draft(BaseModel):
    text: Annotated[str, StringConstraints(max_length=100_000)]


class BriefWish(BaseModel):
    """What the user wrote for the one who will do it. A title from the web never gets in."""

    why: Lines = ""
    want: Lines
    repo: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    done: Lines


class Brief(BaseModel):
    text: str


def done_view(done: Done) -> DoneView:
    return DoneView(
        change=done.change,
        task=done.task,
        note=done.note,
        blocks=list(done.blocks),
        missing=sum((done.missing or {}).values()),
    )


def task_views(
    rows: list[TaskRow],
    subtasks: dict[int, list[TaskRow]],
    links: dict[int, list[LinkRow]] | None = None,
) -> list[TaskView]:
    """`subtasks` and `links` by the task they belong to."""

    def view(row: TaskRow) -> TaskView:
        below = subtasks.get(row.id, [])
        return TaskView.model_validate(
            {
                **vars(row),
                "minutes": needs(row, below),
                "links": [vars(link) for link in (links or {}).get(row.id, [])],
                "subtasks": [view(sub) for sub in below if sub.status != "dropped"],
            }
        )

    return [view(row) for row in rows]


def create_task_routes(desk: Desk) -> APIRouter:  # noqa: C901
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api", responses=problems)

    @routes.post("/capture/read", operation_id="readIdea")
    def read(body: Typed) -> Understood:  # pyright: ignore[reportUnusedFunction]
        found = desk.read(body.text)
        return Understood.model_validate(
            {**vars(found), "note": is_note(body.text), "sentences": len(sentences(body.text))}
        )

    @routes.post("/capture", operation_id="saveIdea")
    def capture(body: NewIdea) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        """A short idea becomes a task with a proposed time. Anything longer is kept as a note."""
        if is_note(body.text) and not body.as_task:
            return done_view(desk.keep(body.text))
        corrected = body.corrected
        edits = Edits(given=frozenset(corrected.model_fields_set), **corrected.model_dump())
        return done_view(desk.capture(body.text, edits, body.space_id))

    @routes.get("/draft", operation_id="getDraft")
    def get_draft() -> Draft:  # pyright: ignore[reportUnusedFunction]
        return Draft(text=desk.store.draft("capture"))

    @routes.put("/draft", operation_id="saveDraft")
    def save_draft(draft: Draft) -> Draft:  # pyright: ignore[reportUnusedFunction]
        desk.store.save_draft("capture", draft.text)
        return draft

    @routes.get("/people", operation_id="listPeople")
    def people() -> list[str]:  # pyright: ignore[reportUnusedFunction]
        return desk.store.people()

    @routes.get("/tasks", operation_id="findTasks")
    def find(  # pyright: ignore[reportUnusedFunction]
        search: Annotated[str, Query(max_length=200)] = "",
        space: int | None = None,
        status: Status | None = None,
    ) -> list[TaskView]:
        with desk.store.together():
            found = desk.search(search, space, status)[:500]
            below = {row.id: desk.store.subtasks(row.id) for row in found}
            return task_views(found, below, desk.store.links())

    @routes.post("/tasks", operation_id="addTask")
    def add(new: NewTask) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        """A subtask, or a task that comes from a page."""
        values = new.model_dump(exclude={"title", "parent_id"})
        values["link"] = values["link"] or ""
        return done_view(desk.add(new.title, parent=new.parent_id, **values))

    @routes.get("/tasks/{task_id}", operation_id="getTask")
    def get(task_id: int) -> TaskView:  # pyright: ignore[reportUnusedFunction]
        row = desk.store.task(task_id)
        if row is None:
            raise HTTPException(404, "task-missing")
        below = {row.id: desk.store.subtasks(row.id)}
        return task_views([row], below, desk.store.links())[0]

    @routes.patch("/tasks/{task_id}", operation_id="changeTask")
    def change(  # pyright: ignore[reportUnusedFunction]
        task_id: int, change: TaskChange
    ) -> DoneView:
        values = change.model_dump(include=change.model_fields_set)
        if "urgent" in values:
            values["urgent"] = int(values["urgent"])
        return done_view(desk.change(task_id, values))

    @routes.put("/tasks/{task_id}/status", operation_id="setTaskStatus")
    def set_status(  # pyright: ignore[reportUnusedFunction]
        task_id: int, change: StatusChange
    ) -> DoneView:
        return done_view(desk.set_status(task_id, change.status, change.waiting_for, change.ask_on))

    @routes.post("/tasks/{task_id}/postpone", operation_id="postponeTask")
    def postpone(task_id: int, to: ToDay) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.postpone(task_id, to.day))

    @routes.post("/tasks/{task_id}/links", operation_id="attachLink")
    def attach(task_id: int, new: NewLink) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        """Only kept. Pertune does not open it."""
        return done_view(desk.attach(task_id, new.link, new.title or new.link, new.place, new.date))

    @routes.delete("/links/{link_id}", operation_id="detachLink")
    def detach(link_id: int) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.detach(link_id))

    @routes.post("/tasks/{task_id}/later", operation_id="askTaskLater")
    def later(task_id: int) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.later(task_id))

    @routes.post("/tasks/{task_id}/brief", operation_id="writeBrief")
    def brief(task_id: int, wish: BriefWish) -> Brief:  # pyright: ignore[reportUnusedFunction]
        """Only the link comes from the task."""
        row = desk.store.task(task_id)
        if row is None:
            raise HTTPException(404, "task-missing")
        if not wish.want or not wish.done:
            raise HTTPException(409, "brief-incomplete")
        return Brief(text=write_brief(link=row.link, **wish.model_dump()))

    @routes.post("/changes/{change_id}/undo", status_code=204, operation_id="undoChange")
    def undo(change_id: int) -> None:  # pyright: ignore[reportUnusedFunction]
        desk.undo(change_id)

    return routes
