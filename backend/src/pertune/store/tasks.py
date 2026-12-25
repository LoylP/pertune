"""Tasks, notes and time blocks, and every change to them. All of it is private.

One action of the user is one transaction, which also writes down each row before and after.
"""

import json
import sqlite3
from collections.abc import Callable, Generator, Iterable, Mapping
from contextlib import contextmanager
from dataclasses import dataclass
from threading import local
from typing import Any, Literal

from pertune.store.database import Database

Table = Literal["spaces", "notes", "tasks", "blocks", "fixed_blocks", "decisions", "task_links"]
Value = str | int | float | None

KEEP_CHANGES = 200
HOURS = "work_hours"
OPEN = "('todo', 'doing', 'waiting')"


@dataclass(frozen=True)
class SpaceRow:
    id: int
    name: str


@dataclass(frozen=True)
class NoteRow:
    id: int
    text: str
    at: float


@dataclass(frozen=True)
class TaskRow:
    id: int
    title: str
    raw: str
    status: str
    space_id: int
    project: str
    parent_id: int | None
    day: str | None
    due: str | None
    at: int | None
    part: str | None
    minutes: int | None
    urgent: bool
    person: str
    waiting_for: str
    ask_on: str | None
    note_id: int | None
    note_start: int | None
    note_end: int | None
    link: str
    link_title: str
    created_at: float
    done_at: float | None
    asked_on: str | None


@dataclass(frozen=True)
class BlockRow:
    id: int
    task_id: int
    day: str
    start: int
    minutes: int
    accepted: bool
    # [code, value] pairs.
    reasons: list[tuple[str, str | int | None]]


@dataclass(frozen=True)
class FixedRow:
    id: int
    title: str
    weekday: int
    start: int
    minutes: int
    skipped: list[str]


@dataclass(frozen=True)
class LinkRow:
    id: int
    task_id: int
    link: str
    title: str
    # Where it was found and how old it is, when that is known.
    place: str
    date: str


def _pairs(text: str) -> list[tuple[str, str | int | None]]:
    return [(code, value) for code, value in json.loads(text)]


def _values(row: sqlite3.Row, **read: Callable[[Any], object]) -> dict[str, Any]:
    values = dict(row)
    return values | {name: change(values[name]) for name, change in read.items()}


class Action:
    """One action. Every write goes through here, so that none is missing when it is undone."""

    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db
        self.rows: list[dict[str, Any]] = []
        # What to tell the page, for the undo button.
        self.change: int | None = None

    def row(self, table: Table, id: int) -> dict[str, Any] | None:
        row = self.db.execute(f"SELECT * FROM {table} WHERE id = ?", (id,)).fetchone()  # noqa: S608
        return dict(row) if row else None

    def _keep(self, table: Table, id: int, before: dict[str, Any] | None) -> None:
        after = self.row(table, id)
        if before != after:
            self.rows.append({"table": table, "id": id, "before": before, "after": after})

    def add(self, table: Table, /, **values: Value) -> int:
        columns, marks = ", ".join(values), ", ".join("?" * len(values))
        done = self.db.execute(
            f"INSERT INTO {table} ({columns}) VALUES ({marks})",  # noqa: S608
            tuple(values.values()),
        )
        assert done.lastrowid is not None  # noqa: S101
        self._keep(table, done.lastrowid, None)
        return done.lastrowid

    def set(self, table: Table, id: int, /, **values: Value) -> None:
        if not values or (before := self.row(table, id)) is None:
            return
        changes = ", ".join(f"{name} = ?" for name in values)
        self.db.execute(
            f"UPDATE {table} SET {changes} WHERE id = ?",  # noqa: S608
            (*values.values(), id),
        )
        self._keep(table, id, before)

    def delete(self, table: Table, id: int) -> None:
        before = self.row(table, id)
        self.db.execute(f"DELETE FROM {table} WHERE id = ?", (id,))  # noqa: S608
        self._keep(table, id, before)


class PointedTo(Exception):
    """Something newer points to what an undo would take away."""


class TaskStore:
    def __init__(self, database: Database) -> None:
        self._database = database
        # The connection in use in this thread, so that an action reads what it just wrote.
        self._here = local()

    @contextmanager
    def together(self) -> Generator[sqlite3.Connection]:
        """Everything read or written inside sees one state of the data."""
        if now := getattr(self._here, "db", None):
            yield now
            return
        with self._database.transaction() as db:
            self._here.db = db
            try:
                yield db
            finally:
                self._here.db = None

    @contextmanager
    def action(self, now: float) -> Generator[Action]:
        with self.together() as db:
            action = Action(db)
            yield action
            if not action.rows:
                return
            done = db.execute(
                "INSERT INTO changes (at, rows) VALUES (?, ?)", (now, json.dumps(action.rows))
            )
            action.change = done.lastrowid
            db.execute(
                "DELETE FROM changes WHERE id <= (SELECT max(id) FROM changes) - ?",
                (KEEP_CHANGES,),
            )

    def undo(self, change: int) -> Literal["done", "missing", "changed-since"]:
        try:
            return self._undo(change)
        except PointedTo:
            return "changed-since"

    def _undo(self, change: int) -> Literal["done", "missing", "changed-since"]:
        with self._database.transaction() as db:
            row = db.execute(
                "SELECT rows FROM changes WHERE id = ? AND undone = 0", (change,)
            ).fetchone()
            if row is None:
                return "missing"
            # A row may point to one that comes back later in the list.
            db.execute("PRAGMA defer_foreign_keys = ON")
            action = Action(db)
            steps: list[dict[str, Any]] = json.loads(row["rows"])
            # The last state of each row in this action is what has to be there still.
            last = {(step["table"], step["id"]): step["after"] for step in steps}
            if any(action.row(table, id) != after for (table, id), after in last.items()):
                return "changed-since"
            for step in reversed(steps):
                table, id, before = step["table"], step["id"], step["before"]
                if before is None:
                    action.delete(table, id)
                elif step["after"] is None:
                    action.add(table, **before)
                else:
                    action.set(table, id, **before)
            if db.execute("PRAGMA foreign_key_check").fetchone():
                raise PointedTo
            db.execute("UPDATE changes SET undone = 1 WHERE id = ?", (change,))
            return "done"

    def forget_changes(self, before: float) -> None:
        """Old changes still hold the words of deleted notes."""
        with self._database.transaction() as db:
            db.execute("DELETE FROM changes WHERE at < ?", (before,))

    # Reading

    def _read(self, query: str, values: Iterable[Value] = ()) -> list[sqlite3.Row]:
        with self.together() as db:
            return db.execute(query, tuple(values)).fetchall()

    def spaces(self) -> list[SpaceRow]:
        return [SpaceRow(**row) for row in self._read("SELECT * FROM spaces ORDER BY id")]

    def notes(self) -> list[NoteRow]:
        """Newest first."""
        return [NoteRow(**row) for row in self._read("SELECT * FROM notes ORDER BY at DESC, id")]

    def note(self, id: int) -> NoteRow | None:
        rows = self._read("SELECT * FROM notes WHERE id = ?", (id,))
        return NoteRow(**rows[0]) if rows else None

    def _tasks(self, where: str, values: Iterable[Value] = ()) -> list[TaskRow]:
        rows = self._read(f"SELECT * FROM tasks WHERE {where} ORDER BY id", values)  # noqa: S608
        return [TaskRow(**_values(row, urgent=bool)) for row in rows]

    def tasks(self) -> list[TaskRow]:
        return self._tasks("1")

    def open_tasks(self, since: float) -> list[TaskRow]:
        """With those done since then, and all subtasks of both."""
        return self._tasks(
            f"""coalesce(parent_id, id) IN
                (SELECT id FROM tasks WHERE status IN {OPEN} OR done_at >= ?)""",  # noqa: S608
            (since,),
        )

    def task(self, id: int) -> TaskRow | None:
        found = self._tasks("id = ?", (id,))
        return found[0] if found else None

    def subtasks(self, parent: int) -> list[TaskRow]:
        return self._tasks("parent_id = ?", (parent,))

    def tasks_of_note(self, note: int) -> list[TaskRow]:
        return self._tasks("note_id = ?", (note,))

    def people(self) -> list[str]:
        rows = self._read(
            """SELECT name FROM (SELECT person AS name, id FROM tasks
               UNION ALL SELECT waiting_for, id FROM tasks)
               WHERE name != '' GROUP BY name ORDER BY max(id) DESC LIMIT 100"""
        )
        return [row["name"] for row in rows]

    def blocks(self, first: str, last: str = "9999") -> list[BlockRow]:
        return self._blocks("day BETWEEN ? AND ?", (first, last))

    def blocks_of(self, task: int) -> list[BlockRow]:
        return self._blocks("task_id = ?", (task,))

    def proposed(self) -> list[BlockRow]:
        return self._blocks("accepted = 0")

    def block(self, id: int) -> BlockRow | None:
        found = self._blocks("id = ?", (id,))
        return found[0] if found else None

    def _blocks(self, where: str, values: Iterable[Value] = ()) -> list[BlockRow]:
        rows = self._read(
            f"SELECT * FROM blocks WHERE {where} ORDER BY day, start, id",  # noqa: S608
            values,
        )
        return [BlockRow(**_values(row, accepted=bool, reasons=_pairs)) for row in rows]

    def fixed(self) -> list[FixedRow]:
        rows = self._read("SELECT * FROM fixed_blocks ORDER BY weekday, start, id")
        return [FixedRow(**_values(row, skipped=json.loads)) for row in rows]

    def links(self) -> dict[int, list[LinkRow]]:
        """Pages attached to tasks, by task."""
        found: dict[int, list[LinkRow]] = {}
        for row in self._read("SELECT * FROM task_links ORDER BY id"):
            found.setdefault(row["task_id"], []).append(LinkRow(**row))
        return found

    # Settings and drafts, which are not undone.

    def hours(self) -> Mapping[int, tuple[int, int] | None] | None:
        rows = self._read("SELECT value FROM settings WHERE name = ?", (HOURS,))
        if not rows:
            return None
        saved: list[tuple[int, int] | None] = json.loads(rows[0]["value"])
        return {day: (hours[0], hours[1]) if hours else None for day, hours in enumerate(saved)}

    def save_hours(self, hours: Mapping[int, tuple[int, int] | None]) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO settings VALUES (?, ?)",
                (HOURS, json.dumps([hours.get(day) for day in range(7)])),
            )

    def draft(self, place: str) -> str:
        rows = self._read("SELECT text FROM drafts WHERE place = ?", (place,))
        return rows[0]["text"] if rows else ""

    def save_draft(self, place: str, text: str) -> None:
        with self._database.transaction() as db:
            if text:
                db.execute("INSERT OR REPLACE INTO drafts VALUES (?, ?)", (place, text))
            else:
                db.execute("DELETE FROM drafts WHERE place = ?", (place,))
