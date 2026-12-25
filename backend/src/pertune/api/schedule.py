"""The screens of the day and the week, and when things happen."""

from typing import Annotated, Any

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

from pertune.api.ai import Problem
from pertune.api.tasks import Day, DoneView, Minutes, Moment, TaskView, Title, done_view, task_views
from pertune.plan.slots import Code
from pertune.store.tasks import TaskRow
from pertune.tasks import Desk

LONGEST_VIEW = 42
Weekday = Annotated[int, Field(ge=0, le=6)]


class SpaceView(BaseModel):
    id: int
    name: str


class ReasonView(BaseModel):
    code: Code
    value: str | int | None


class BlockView(BaseModel):
    id: int
    task_id: int
    day: str
    start: int
    minutes: int
    # False: only proposed, until the user takes it.
    accepted: bool
    reasons: list[ReasonView]


class MeetingView(BaseModel):
    """A fixed block on one day."""

    fixed_id: int
    title: str
    day: str
    start: int
    minutes: int


class HoursView(BaseModel):
    """Monday is the first of the seven. None: a day off."""

    days: Annotated[list[tuple[Moment, Annotated[int, Field(ge=1, le=1440)]] | None], Field(
        min_length=7, max_length=7
    )]  # fmt: skip


class OverloadView(BaseModel):
    minutes: int
    task_id: int | None
    day: str | None


class WorkView(BaseModel):
    today: str
    # The user's clock, in minutes after midnight.
    minute: int
    spaces: list[SpaceView]
    tasks: list[TaskView]
    blocks: list[BlockView]
    meetings: list[MeetingView]
    hours: HoursView
    free: int
    overload: OverloadView | None
    leftovers: list[int]


class Proposals(BaseModel):
    tasks: Annotated[list[int], Field(max_length=500)]


class Blocks(BaseModel):
    # None: all proposed ones.
    blocks: Annotated[list[int], Field(max_length=500)] | None = None


class Place(BaseModel):
    task_id: int
    # Without it, the task gets a new block.
    block_id: int | None = None
    day: Day
    start: Moment


class NewFixed(BaseModel):
    title: Title
    weekdays: Annotated[list[Weekday], Field(min_length=1, max_length=7)]
    start: Moment
    minutes: Minutes


class FixedChange(BaseModel):
    title: Title
    weekday: Weekday
    start: Moment
    minutes: Minutes


class Skip(BaseModel):
    day: Day
    skip: bool


class FixedView(BaseModel):
    id: int
    title: str
    weekday: int
    start: int
    minutes: int
    skipped: list[str]


class SpaceChange(BaseModel):
    name: Title


def create_schedule_routes(desk: Desk) -> APIRouter:  # noqa: C901
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api", responses=problems)

    def hours_view() -> HoursView:
        hours = desk.hours()
        return HoursView(days=[hours.get(day) for day in range(7)])

    @routes.get("/work", operation_id="getWork")
    def work(  # pyright: ignore[reportUnusedFunction]
        first: Day | None = None, days: Annotated[int, Query(ge=1, le=LONGEST_VIEW)] = 1
    ) -> WorkView:
        """Open tasks, and what happens on these days."""
        found = desk.work(first or desk.today, days)
        below: dict[int, list[TaskRow]] = {}
        for task in found.tasks:
            if task.parent_id is not None:
                below.setdefault(task.parent_id, []).append(task)
        late = found.overload
        return WorkView(
            today=found.today,
            minute=found.minute,
            spaces=[SpaceView(**vars(space)) for space in found.spaces],
            tasks=task_views(
                [t for t in found.tasks if t.parent_id is None], below, desk.store.links()
            ),
            blocks=[
                BlockView.model_validate(
                    vars(block)
                    | {"reasons": [{"code": code, "value": v} for code, v in block.reasons]}
                )
                for block in found.blocks
            ],
            meetings=[
                MeetingView(
                    fixed_id=meeting.fixed.id,
                    title=meeting.fixed.title,
                    day=meeting.day,
                    start=meeting.fixed.start,
                    minutes=meeting.fixed.minutes,
                )
                for meeting in found.meetings
            ],
            hours=hours_view(),
            free=found.free,
            overload=OverloadView(minutes=late.minutes, task_id=late.job, day=late.day)
            if late
            else None,
            leftovers=found.leftovers,
        )

    @routes.post("/blocks/propose", operation_id="proposeTimes")
    def propose(body: Proposals) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.propose(body.tasks))

    @routes.post("/blocks/accept", operation_id="acceptTimes")
    def accept(body: Blocks) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.accept(body.blocks))

    @routes.post("/blocks/drop", operation_id="dropTimes")
    def drop(body: Blocks) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.drop(body.blocks))

    @routes.post("/blocks/place", operation_id="placeTask")
    def place(body: Place) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.place(body.task_id, body.day, body.start, body.block_id))

    @routes.put("/hours", operation_id="saveHours")
    def save_hours(new: HoursView) -> HoursView:  # pyright: ignore[reportUnusedFunction]
        desk.store.save_hours(
            {day: hours if hours and hours[0] < hours[1] else None
             for day, hours in enumerate(new.days)}
        )  # fmt: skip
        return hours_view()

    @routes.get("/hours", operation_id="getHours")
    def get_hours() -> HoursView:  # pyright: ignore[reportUnusedFunction]
        return hours_view()

    @routes.get("/fixed", operation_id="listFixed")
    def fixed() -> list[FixedView]:  # pyright: ignore[reportUnusedFunction]
        return [FixedView(**vars(row)) for row in desk.store.fixed()]

    @routes.post("/fixed", operation_id="addFixed")
    def add_fixed(new: NewFixed) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.save_fixed(None, new.title, new.weekdays, new.start, new.minutes))

    @routes.put("/fixed/{fixed_id}", operation_id="changeFixed")
    def change_fixed(  # pyright: ignore[reportUnusedFunction]
        fixed_id: int, new: FixedChange
    ) -> DoneView:
        return done_view(
            desk.save_fixed(fixed_id, new.title, [new.weekday], new.start, new.minutes)
        )

    @routes.post("/fixed/{fixed_id}/skip", operation_id="skipFixed")
    def skip_fixed(fixed_id: int, body: Skip) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.skip_fixed(fixed_id, body.day, body.skip))

    @routes.delete("/fixed/{fixed_id}", operation_id="deleteFixed")
    def delete_fixed(fixed_id: int) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.delete_fixed(fixed_id))

    @routes.get("/spaces", operation_id="listSpaces")
    def spaces() -> list[SpaceView]:  # pyright: ignore[reportUnusedFunction]
        return [SpaceView(**vars(space)) for space in desk.store.spaces()]

    @routes.post("/spaces", operation_id="addSpace")
    def add_space(new: SpaceChange) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.save_space(None, new.name))

    @routes.put("/spaces/{space_id}", operation_id="renameSpace")
    def rename_space(  # pyright: ignore[reportUnusedFunction]
        space_id: int, new: SpaceChange
    ) -> DoneView:
        return done_view(desk.save_space(space_id, new.name))

    @routes.delete("/spaces/{space_id}", operation_id="deleteSpace")
    def delete_space(space_id: int) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.delete_space(space_id))

    return routes
