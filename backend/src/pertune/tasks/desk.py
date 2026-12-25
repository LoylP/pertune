"""Everything the user can do with tasks, notes and time. Each method is one action to undo."""

import json
from collections.abc import Callable, Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta
from typing import Any, Literal

from pertune.capture import Read, plain, read, sentences
from pertune.plan import (
    USUAL_MINUTES,
    Busy,
    Hours,
    Job,
    Overload,
    Reason,
    Slot,
    free,
    overload,
    propose,
)
from pertune.store.tasks import Action, BlockRow, FixedRow, NoteRow, SpaceRow, TaskRow, TaskStore

Status = Literal["todo", "doing", "waiting", "done", "dropped"]

DEFAULT_HOURS: Hours = {day: (8 * 60, 17 * 60) if day < 5 else None for day in range(7)}
# How far ahead meetings are looked at when a task needs a time.
AHEAD = timedelta(days=60)
UNDO_FOR = 24 * 3600


class Refused(Exception):
    """The action cannot be done. `reason` is explained in web/src/work/text.ts."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


class Taken(Exception):
    """Something that does not move is there already."""

    def __init__(self, title: str, start: int) -> None:
        super().__init__("taken")
        self.title, self.start = title, start


@dataclass(frozen=True)
class Edits:
    """What the user corrected of what Pertune understood. Only fields in `given` count."""

    given: Collection[str] = ()
    title: str = ""
    day: str | None = None
    due: str | None = None
    minutes: int | None = None
    urgent: bool = False
    person: str = ""


@dataclass(frozen=True)
class Item:
    """Something an AI found in one sentence of a note."""

    suggestion: int
    note: int
    start: int
    # Empty: it is worth keeping, but it is no task.
    title: str = ""
    # A sentence may give several tasks. Its hour and its length belong to the first.
    first: bool = True
    edits: Edits | None = None


@dataclass(frozen=True)
class Done:
    # What to undo. None: nothing changed.
    change: int | None
    task: int | None = None
    note: int | None = None
    # Proposed times, and minutes for which there was no room by task.
    blocks: tuple[int, ...] = ()
    missing: Mapping[int, int] | None = None


@dataclass(frozen=True)
class Meeting:
    """A fixed block on one day."""

    fixed: FixedRow
    day: str


@dataclass(frozen=True)
class Work:
    today: str
    minute: int
    spaces: list[SpaceRow]
    tasks: list[TaskRow]
    blocks: list[BlockRow]
    meetings: list[Meeting]
    hours: Hours
    free: int
    overload: Overload | None
    # Tasks from earlier days that are not done, and that Pertune has not asked about today.
    leftovers: list[int]


def needs(task: TaskRow, subtasks: Iterable[TaskRow]) -> int | None:
    """A task with subtasks takes as long as they do. None: nobody said."""
    counted = [sub for sub in subtasks if sub.status != "dropped"]
    if not counted:
        return task.minutes
    return sum(sub.minutes or USUAL_MINUTES for sub in counted)


def _reasons(reasons: Iterable[Reason]) -> str:
    return json.dumps([(reason.code, reason.value) for reason in reasons])


class Desk:
    def __init__(self, store: TaskStore, clock: Callable[[], float]) -> None:
        self.store = store
        self._clock = clock

    @property
    def now(self) -> datetime:
        return datetime.fromtimestamp(self._clock())

    @property
    def today(self) -> str:
        return self.now.date().isoformat()

    def hours(self) -> Hours:
        return self.store.hours() or DEFAULT_HOURS

    # Looking

    def meetings(self, first: date, days: int) -> list[Meeting]:
        fixed = self.store.fixed()
        found: list[Meeting] = []
        for ahead in range(days):
            day = first + timedelta(days=ahead)
            text = day.isoformat()
            found += [
                Meeting(row, text)
                for row in fixed
                if row.weekday == day.weekday() and text not in row.skipped
            ]
        return found

    def _busy(self, *, proposed: bool = True, without: Collection[int] = ()) -> list[Busy]:
        """What is taken from today on. `without` are tasks that do not count."""
        open_tasks = {task.id for task in self._open()} - set(without)
        blocks = [
            Busy(block.day, block.start, block.minutes)
            for block in self.store.blocks(self.today)
            if block.task_id in open_tasks and (proposed or block.accepted)
        ]
        return blocks + [
            Busy(meeting.day, meeting.fixed.start, meeting.fixed.minutes, work=False)
            for meeting in self.meetings(self.now.date(), AHEAD.days)
        ]

    def _open(self) -> list[TaskRow]:
        return [t for t in self.store.tasks() if t.status in ("todo", "doing", "waiting")]

    def _job(self, task: TaskRow, **changes: Any) -> Job:
        job = Job(
            id=task.id,
            minutes=needs(task, self.store.subtasks(task.id)),
            day=task.day,
            due=task.due,
            at=task.at,
            part=task.part,
            urgent=task.urgent,
        )
        return replace(job, **changes)

    def work(self, first: str, days: int) -> Work:
        with self.store.together():
            return self._work(first, days)

    def _work(self, first: str, days: int) -> Work:
        now, today = self.now, self.today
        midnight = datetime.combine(now.date(), datetime.min.time()).timestamp()
        tasks = self.store.open_tasks(midnight)
        start = date.fromisoformat(first)
        last = (start + timedelta(days=days - 1)).isoformat()
        blocks = self.store.blocks(min(first, today), max(last, today))
        known = {task.id for task in tasks}
        # The week also shows what was done on its earlier days.
        for id in {block.task_id for block in blocks} - known:
            if (task := self.store.task(id)) and task.status != "dropped":
                tasks.append(task)
        todo = [t for t in tasks if t.status in ("todo", "doing") and t.parent_id is None]
        timed = {b.task_id: b for b in reversed(self.store.blocks(today))}
        loose = [self._job(t) for t in todo if t.day == today and t.id not in timed]
        placed = [
            self._job(t)
            for t in todo
            if t.id in timed and timed[t.id].day == today and timed[t.id].start > self._minute()
        ]
        hours, busy = self.hours(), self._busy()
        return Work(
            today=today,
            minute=self._minute(),
            spaces=self.store.spaces(),
            tasks=tasks,
            blocks=[block for block in blocks if first <= block.day <= last or block.day == today],
            meetings=self.meetings(start, days)
            + ([] if first <= today <= last else self.meetings(now.date(), 1)),
            hours=hours,
            free=free(busy, hours, now),
            overload=overload(loose, placed, busy, hours, now),
            leftovers=[task.id for task in todo if self._is_left_over(task, today)],
        )

    def _minute(self) -> int:
        return self.now.hour * 60 + self.now.minute

    def _is_left_over(self, task: TaskRow, today: str) -> bool:
        if (task.asked_on or "") >= today:
            return False
        blocks = [block.day for block in self.store.blocks_of(task.id) if block.accepted]
        planned = max([*blocks, task.day or ""])
        return "" < planned < today

    def search(
        self, words: str = "", space: int | None = None, status: str | None = None
    ) -> list[TaskRow]:
        """Newest first for what is finished, otherwise as they are due."""
        wanted = plain(words).split()
        found = [
            task
            for task in self.store.tasks()
            if task.parent_id is None
            and (space is None or task.space_id == space)
            and (status is None or task.status == status)
            and self._has(task, wanted)
        ]
        return sorted(
            found,
            key=lambda t: (
                t.status in ("done", "dropped"),
                -(t.done_at or 0),
                min(t.due or "9999", t.day or "9999"),
                t.id,
            ),
        )

    def _has(self, task: TaskRow, wanted: list[str]) -> bool:
        if not wanted:
            return True
        texts = [task.title, task.person, task.project, task.waiting_for]
        texts += [sub.title for sub in self.store.subtasks(task.id)]
        there = plain(" ".join(texts))
        return all(word in there for word in wanted)

    # Writing things down

    def read(self, text: str) -> Read:
        return read(text, self.now)

    def capture(self, text: str, edits: Edits | None = None, space: int | None = None) -> Done:
        """A task from one sentence, with a proposed time. Reads the text again by itself."""
        with self.store.action(self._clock()) as action:
            task = self._from_text(action, text, edits or Edits(), space=space)
            blocks, missing = self._propose(action, [task])
        return Done(action.change, task=task, blocks=blocks, missing=missing)

    def _from_text(
        self, action: Action, text: str, edits: Edits, *, space: int | None = None, **more: Any
    ) -> int:
        found = self.read(text)
        given = {name: getattr(edits, name) for name in edits.given}
        if given.get("day", found.day) != found.day:
            # The hour belonged to another day, but it is still the hour the user wrote.
            given["part"] = None
        title = str(given.pop("title", "")).strip() or found.title
        return action.add(
            "tasks",
            **{
                "title": title,
                "raw": text,
                "space_id": self._space(space),
                "day": found.day,
                "due": found.due,
                "at": found.at,
                "part": found.part,
                "minutes": found.minutes,
                "urgent": int(found.urgent),
                "person": found.person or "",
                "created_at": self._clock(),
                **{key: int(v) if key == "urgent" else v for key, v in given.items()},
                **more,
            },
        )

    # What an AI suggested, once the user takes it. The words are the user's from then on.

    def take_items(self, items: Sequence[Item]) -> Done:
        """Parts of a note, in one action. Dates and lengths come from the sentence itself."""
        made: list[int] = []
        with self.store.action(self._clock()) as action:
            for item in items:
                if action.row("decisions", item.suggestion):
                    raise Refused("already-decided")
                task = None
                if item.title:
                    found = next(
                        (s for s in sentences(self._note(item.note).text) if s.start == item.start),
                        None,
                    )
                    if found is None:
                        raise Refused("sentence-missing")
                    given = item.edits.given if item.edits else ()
                    edits = replace(
                        item.edits or Edits(), given=frozenset({"title", *given}), title=item.title
                    )
                    more = {} if item.first else {"at": None, "minutes": None}
                    if "minutes" in given:
                        more.pop("minutes", None)
                    task = self._from_text(
                        action, found.text, edits,
                        note_id=item.note, note_start=item.start, note_end=found.end, **more,
                    )  # fmt: skip
                    made.append(task)
                action.add("decisions", id=item.suggestion, state="taken", task_id=task)
            blocks, missing = self._propose(action, made)
        return Done(action.change, task=made[0] if made else None, blocks=blocks, missing=missing)

    def take_step(
        self, suggestion: int, task: int, step: str, link: str = "", link_title: str = ""
    ) -> Done:
        """A first step becomes a subtask, which says where it came from."""
        above = self._task(task)
        with self.store.action(self._clock()) as action:
            if action.row("decisions", suggestion):
                raise Refused("already-decided")
            made = action.add(
                "tasks", title=step, parent_id=above.parent_id or task, space_id=above.space_id,
                created_at=self._clock(), link=link, link_title=link_title,
            )  # fmt: skip
            action.add("decisions", id=suggestion, state="taken", task_id=task)
        return Done(action.change, task=made)

    def drop_suggestion(self, suggestion: int, task: int | None = None, about: str = "") -> Done:
        with self.store.action(self._clock()) as action:
            if action.row("decisions", suggestion):
                raise Refused("already-decided")
            action.add("decisions", id=suggestion, state="dropped", task_id=task, about=about)
        return Done(action.change)

    def would_fit(self, wishes: Mapping[int, tuple[Read, bool]]) -> Mapping[int, Slot]:
        """Where these would go if the user took them all. Nothing is saved."""
        jobs = [
            Job(
                id=id, day=found.day, due=found.due, urgent=found.urgent, part=found.part,
                minutes=found.minutes if first else None, at=found.at if first else None,
            )
            for id, (found, first) in wishes.items()
        ]  # fmt: skip
        slots, _ = propose(jobs, self._busy(), self.hours(), self.now)
        return {slot.job: slot for slot in reversed(slots)}

    def attach(self, task: int, link: str, title: str, place: str = "", date: str = "") -> Done:
        self._task(task)
        if any(one.link == link for one in self.store.links().get(task, [])):
            raise Refused("already-attached")
        with self.store.action(self._clock()) as action:
            action.add("task_links", task_id=task, link=link, title=title, place=place, date=date)
        return Done(action.change, task=task)

    def detach(self, link: int) -> Done:
        with self.store.action(self._clock()) as action:
            action.delete("task_links", link)
        return Done(action.change)

    def _space(self, wanted: int | None) -> int:
        spaces = [space.id for space in self.store.spaces()]
        return wanted if wanted in spaces else spaces[0]

    def keep(self, text: str) -> Done:
        """Exactly what was typed."""
        with self.store.action(self._clock()) as action:
            note = action.add("notes", text=text, at=self._clock())
        return Done(action.change, note=note)

    def delete_note(self, id: int) -> Done:
        self._note(id)
        with self.store.action(self._clock()) as action:
            for task in self.store.tasks_of_note(id):
                action.set("tasks", task.id, note_id=None, note_start=None, note_end=None)
            action.delete("notes", id)
        return Done(action.change)

    def from_sentence(self, note: int, start: int) -> Done:
        """The sentence that starts there becomes a task. The note stays as it is."""
        text = self._note(note).text
        found = next((one for one in sentences(text) if one.start == start), None)
        if found is None:
            raise Refused("sentence-missing")
        if any(task.note_start == start for task in self.store.tasks_of_note(note)):
            raise Refused("already-a-task")
        with self.store.action(self._clock()) as action:
            task = self._from_text(
                action, found.text, Edits(), note_id=note, note_start=start, note_end=found.end
            )
            blocks, missing = self._propose(action, [task])
        return Done(action.change, task=task, blocks=blocks, missing=missing)

    def add(self, title: str, *, parent: int | None = None, **values: Any) -> Done:
        """A subtask, or a task from a link. Nothing is read from the title."""
        space = values.pop("space_id", None)
        if parent is not None:
            above = self._task(parent)
            if above.parent_id is not None:
                raise Refused("one-level-only")
            space = above.space_id
        with self.store.action(self._clock()) as action:
            task = action.add(
                "tasks",
                title=title,
                parent_id=parent,
                space_id=self._space(space),
                created_at=self._clock(),
                **values,
            )
        return Done(action.change, task=task)

    # Changing tasks

    def _task(self, id: int) -> TaskRow:
        if (task := self.store.task(id)) is None:
            raise Refused("task-missing")
        return task

    def _note(self, id: int) -> NoteRow:
        if (note := self.store.note(id)) is None:
            raise Refused("note-missing")
        return note

    def change(self, id: int, values: Mapping[str, Any]) -> Done:
        task = self._task(id)
        if "space_id" in values and values["space_id"] not in {s.id for s in self.store.spaces()}:
            raise Refused("space-missing")
        with self.store.action(self._clock()) as action:
            action.set("tasks", id, **values)
            if "space_id" in values:
                for sub in self.store.subtasks(id):
                    action.set("tasks", sub.id, space_id=values["space_id"])
            if {"day", "due", "minutes", "urgent"} & values.keys():
                # A proposal for the old wish is of no use. What was accepted stays.
                above = task.parent_id or id
                if above in {block.task_id for block in self.store.proposed()}:
                    self._propose(action, [above])
        return Done(action.change, task=id)

    def set_status(
        self, id: int, status: Status, waiting_for: str = "", ask_on: str | None = None
    ) -> Done:
        self._task(id)
        if status == "waiting" and not (waiting_for and ask_on):
            raise Refused("waiting-for-whom")
        with self.store.action(self._clock()) as action:
            action.set(
                "tasks",
                id,
                status=status,
                waiting_for=waiting_for if status == "waiting" else "",
                ask_on=ask_on if status == "waiting" else None,
                done_at=self._clock() if status in ("done", "dropped") else None,
            )
            if status in ("done", "dropped", "waiting"):
                self._drop_proposals(action, [id])
            if status in ("dropped", "waiting"):
                self._free_later(action, id)
        return Done(action.change, task=id)

    def _free_later(self, action: Action, task: int) -> None:
        """Give back the time that is still ahead."""
        now = (self.today, self._minute())
        for block in self.store.blocks_of(task):
            if (block.day, block.start) >= now:
                action.delete("blocks", block.id)

    def _drop_proposals(self, action: Action, tasks: Collection[int]) -> None:
        for block in self.store.proposed():
            if block.task_id in tasks:
                action.delete("blocks", block.id)

    # Time

    def _propose(
        self, action: Action, ids: Collection[int]
    ) -> tuple[tuple[int, ...], Mapping[int, int]]:
        """Only for open tasks that have no accepted time ahead."""
        self._drop_proposals(action, ids)
        placed = {block.task_id for block in self._ahead()}
        jobs = [
            self._job(task)
            for task in map(self._task, ids)
            if task.id not in placed and task.parent_id is None and task.status in ("todo", "doing")
        ]
        slots, missing = propose(jobs, self._busy(), self.hours(), self.now)
        return tuple(self._save(action, slot, accepted=False) for slot in slots), missing

    def _ahead(self) -> list[BlockRow]:
        now = (self.today, self._minute())
        return [b for b in self.store.blocks(self.today) if b.accepted and (b.day, b.start) >= now]

    def _save(self, action: Action, slot: Slot, *, accepted: bool) -> int:
        return action.add(
            "blocks",
            task_id=slot.job,
            day=slot.day,
            start=slot.start,
            minutes=slot.minutes,
            accepted=int(accepted),
            reasons=_reasons(slot.reasons),
        )

    def propose(self, ids: Collection[int]) -> Done:
        with self.store.action(self._clock()) as action:
            blocks, missing = self._propose(action, ids)
        return Done(action.change, blocks=blocks, missing=missing)

    def accept(self, blocks: Collection[int] | None = None) -> Done:
        """These proposed times, or all of them."""
        with self.store.action(self._clock()) as action:
            for block in self._proposed(blocks):
                action.set("blocks", block.id, accepted=1)
        return Done(action.change)

    def drop(self, blocks: Collection[int] | None = None) -> Done:
        """Take these times away, or all proposed ones. The tasks stay."""
        with self.store.action(self._clock()) as action:
            for id in blocks if blocks is not None else [b.id for b in self.store.proposed()]:
                action.delete("blocks", id)
        return Done(action.change)

    def _proposed(self, ids: Collection[int] | None) -> list[BlockRow]:
        return [b for b in self.store.proposed() if ids is None or b.id in ids]

    def place(self, task: int, day: str, start: int, block: int | None = None) -> Done:
        """Where the user wants it. Only proposed times of other tasks make room."""
        row = self._task(task)
        old = self.store.block(block) if block is not None else None
        if block is not None and (old is None or old.task_id != task):
            raise Refused("block-missing")
        minutes = old.minutes if old else (self._job(row).needs)
        if (day, start) < (self.today, self._minute()):
            raise Refused("already-past")
        if start < 0 or start + minutes > 24 * 60:
            raise Refused("past-midnight")
        with self.store.action(self._clock()) as action:
            others = [
                (other, self._task(other.task_id))
                for other in self.store.blocks(day, day)
                if other.id != block
                and other.start < start + minutes
                and start < other.start + other.minutes
            ]
            for other, owner in others:
                if other.accepted and owner.status not in ("done", "dropped"):
                    raise Taken(owner.title, other.start)
            for meeting in self.meetings(date.fromisoformat(day), 1):
                fixed = meeting.fixed
                if fixed.start < start + minutes and start < fixed.start + fixed.minutes:
                    raise Taken(fixed.title, fixed.start)
            values = {
                "day": day, "start": start, "minutes": minutes, "accepted": 1,
                "reasons": _reasons([Reason("chosen")]),
            }  # fmt: skip
            if old:
                action.set("blocks", old.id, **values)
                chosen = old.id
            else:
                self._drop_proposals(action, [task])
                chosen = action.add("blocks", task_id=task, **values)
            again = {owner.id for other, owner in others if not other.accepted} - {task}
            _, missing = self._propose(action, again)
        return Done(action.change, task=task, blocks=(chosen,), missing=missing)

    def postpone(self, task: int, day: str) -> Done:
        """To the first gap from that day on. The user said so, so it counts as accepted."""
        if day < self.today:
            raise Refused("already-past")
        row = self._task(task)
        with self.store.action(self._clock()) as action:
            self._drop_proposals(action, [task])
            self._free_later(action, task)
            # An hour was meant for the day it was on.
            action.set(
                "tasks", task, day=day, at=None, asked_on=self.today,
            )  # fmt: skip
            # Later than it was due, because the user decided so.
            due = None if row.due and row.due < day else row.due
            job = self._job(self._task(task), due=due)
            slots, missing = propose([job], self._busy(), self.hours(), self.now)
            blocks = tuple(
                self._save(
                    action,
                    replace(slot, reasons=(Reason("chosen-day", day), *slot.reasons)),
                    accepted=True,
                )
                for slot in slots
            )
        return Done(action.change, task=task, blocks=blocks, missing=missing)

    def later(self, task: int) -> Done:
        """Leave it where it is, and do not ask again today."""
        self._task(task)
        with self.store.action(self._clock()) as action:
            action.set("tasks", task, asked_on=self.today)
        return Done(action.change, task=task)

    # The week as it always is

    def save_fixed(
        self, id: int | None, title: str, weekdays: Collection[int], start: int, minutes: int
    ) -> Done:
        if start + minutes > 24 * 60:
            raise Refused("past-midnight")
        with self.store.action(self._clock()) as action:
            if id is not None:
                self._fixed(id)
                [weekday] = weekdays
                action.set(
                    "fixed_blocks", id, title=title, weekday=weekday, start=start, minutes=minutes
                )
            else:
                for weekday in sorted(set(weekdays)):
                    action.add(
                        "fixed_blocks", title=title, weekday=weekday, start=start, minutes=minutes
                    )
        return Done(action.change)

    def _fixed(self, id: int) -> FixedRow:
        if (row := next((r for r in self.store.fixed() if r.id == id), None)) is None:
            raise Refused("fixed-missing")
        return row

    def skip_fixed(self, id: int, day: str, skip: bool) -> Done:
        """Only on that one day."""
        row = self._fixed(id)
        # Days that are long gone are of no use.
        kept = {d for d in row.skipped if d >= self.today} - {day}
        with self.store.action(self._clock()) as action:
            action.set(
                "fixed_blocks", id, skipped=json.dumps(sorted(kept | {day} if skip else kept))
            )
        return Done(action.change)

    def delete_fixed(self, id: int) -> Done:
        self._fixed(id)
        with self.store.action(self._clock()) as action:
            action.delete("fixed_blocks", id)
        return Done(action.change)

    # Spaces

    def save_space(self, id: int | None, name: str) -> Done:
        spaces = self.store.spaces()
        if any(plain(space.name) == plain(name) and space.id != id for space in spaces):
            raise Refused("space-exists")
        with self.store.action(self._clock()) as action:
            if id is None:
                action.add("spaces", name=name)
            else:
                action.set("spaces", id, name=name)
        return Done(action.change)

    def delete_space(self, id: int) -> Done:
        if len(self.store.spaces()) == 1:
            raise Refused("last-space")
        if any(task.space_id == id for task in self.store.tasks()):
            raise Refused("space-in-use")
        with self.store.action(self._clock()) as action:
            action.delete("spaces", id)
        return Done(action.change)

    # Undoing

    def undo(self, change: int) -> None:
        done = self.store.undo(change)
        if done != "done":
            raise Refused(done)

    def start_day(self) -> None:
        self.store.forget_changes(self._clock() - UNDO_FOR)
