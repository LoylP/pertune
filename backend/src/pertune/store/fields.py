"""The fields the user follows and the problems they kept. All private."""

import json
import sqlite3
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from pertune.store.database import Database


@dataclass(frozen=True)
class FieldRow:
    id: str
    name: str
    # None until an AI has written it.
    content: Any | None
    # "here" by the AI of the user, or "elsewhere" and imported.
    made: str
    phrases: list[str]
    links: list[str]
    # Who the user agreed may get these phrases and the pages found with them.
    provider_id: str | None
    base_url: str | None
    model: str | None
    auto: bool
    wanted_at: float | None
    tried_at: float | None
    updated_at: float | None
    problem: str | None


@dataclass(frozen=True)
class SavedRow:
    field_id: str
    problem_id: str
    saved_at: float
    content: Any


class FieldStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def fields(self) -> list[FieldRow]:
        with self._database.transaction() as db:
            return [_field(row) for row in db.execute("SELECT * FROM fields ORDER BY rowid")]

    def field(self, field_id: str) -> FieldRow | None:
        return next((row for row in self.fields() if row.id == field_id), None)

    def approve(
        self,
        field_id: str,
        name: str,
        phrases: Sequence[str],
        links: Sequence[str],
        to: tuple[str, str, str],
        at: float,
    ) -> None:
        """The user pressed send: remember exactly what they agreed to, and that they want it."""
        with self._database.transaction() as db:
            db.execute("DELETE FROM hidden_fields WHERE id = ?", (field_id,))
            db.execute(
                """INSERT INTO fields (id, name, made, phrases, links, provider_id, base_url,
                     model, wanted_at) VALUES (?, ?, 'here', ?, ?, ?, ?, ?, ?)
                   ON CONFLICT (id) DO UPDATE SET phrases = excluded.phrases,
                     links = excluded.links, provider_id = excluded.provider_id,
                     base_url = excluded.base_url, model = excluded.model,
                     wanted_at = excluded.wanted_at, problem = NULL""",
                (field_id, name, json.dumps(phrases), json.dumps(links), *to, at),
            )

    def ask_again(self, field_id: str, at: float) -> None:
        with self._database.transaction() as db:
            db.execute(
                "UPDATE fields SET wanted_at = ?, problem = NULL WHERE id = ?", (at, field_id)
            )

    def set_auto(self, field_id: str, auto: bool) -> None:
        with self._database.transaction() as db:
            db.execute("UPDATE fields SET auto = ? WHERE id = ?", (auto, field_id))

    def finish(self, field_id: str, content: Any | None, problem: str | None, at: float) -> None:
        """Without content the earlier version stays. A field deleted meanwhile stays deleted."""
        with self._database.transaction() as db:
            db.execute(
                "UPDATE fields SET wanted_at = NULL, tried_at = ?, problem = ? WHERE id = ?",
                (at, problem, field_id),
            )
            if content is not None:
                db.execute(
                    "UPDATE fields SET content = ?, updated_at = ?, made = 'here' WHERE id = ?",
                    (json.dumps(content), at, field_id),
                )

    def put_in(self, field_id: str, name: str, content: Any, at: float) -> None:
        """A field from a file. The approval of an earlier one is not touched."""
        with self._database.transaction() as db:
            db.execute("DELETE FROM hidden_fields WHERE id = ?", (field_id,))
            db.execute(
                """INSERT INTO fields (id, name, content, made, updated_at)
                   VALUES (?, ?, ?, 'elsewhere', ?) ON CONFLICT (id) DO UPDATE SET
                     name = excluded.name, content = excluded.content, made = excluded.made,
                     updated_at = excluded.updated_at, problem = NULL""",
                (field_id, name, json.dumps(content), at),
            )

    def delete(self, field_id: str, *, hide: bool) -> None:
        """`hide` for one that Pertune ships with, which would come back otherwise."""
        with self._database.transaction() as db:
            db.execute("PRAGMA secure_delete = ON")
            db.execute("DELETE FROM fields WHERE id = ?", (field_id,))
            if hide:
                db.execute("INSERT OR IGNORE INTO hidden_fields VALUES (?)", (field_id,))

    def hidden(self) -> set[str]:
        with self._database.transaction() as db:
            return {row["id"] for row in db.execute("SELECT id FROM hidden_fields")}

    def show(self, field_id: str) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM hidden_fields WHERE id = ?", (field_id,))

    def saved(self) -> list[SavedRow]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT * FROM saved_problems ORDER BY saved_at DESC").fetchall()
        return [
            SavedRow(r["field_id"], r["problem_id"], r["saved_at"], json.loads(r["content"]))
            for r in rows
        ]

    def save_problem(self, field_id: str, problem_id: str, content: Any, at: float) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO saved_problems VALUES (?, ?, ?, ?)",
                (field_id, problem_id, at, json.dumps(content)),
            )

    def drop_problem(self, field_id: str, problem_id: str) -> None:
        with self._database.transaction() as db:
            db.execute(
                "DELETE FROM saved_problems WHERE field_id = ? AND problem_id = ?",
                (field_id, problem_id),
            )


def _field(row: sqlite3.Row) -> FieldRow:
    return FieldRow(
        row["id"],
        row["name"],
        json.loads(row["content"]) if row["content"] else None,
        row["made"],
        json.loads(row["phrases"]),
        json.loads(row["links"]),
        row["provider_id"],
        row["base_url"],
        row["model"],
        bool(row["auto"]),
        row["wanted_at"],
        row["tried_at"],
        row["updated_at"],
        row["problem"],
    )
