"""What an LLM wrote about public news, and which jobs may use one. Says nothing about cards."""

import json
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any

from pertune.store.database import Database


@dataclass(frozen=True)
class WrittenRow:
    title: str
    point: str
    model: str
    more: dict[str, Any] = field(default_factory=dict[str, Any])


@dataclass(frozen=True)
class JobRow:
    job: str
    enabled: bool = False
    provider_id: str | None = None
    model: str | None = None
    last_at: float | None = None
    problem: str | None = None


class WritingStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def job(self, job: str) -> JobRow:
        with self._database.transaction() as db:
            row = db.execute("SELECT * FROM ai_jobs WHERE job = ?", (job,)).fetchone()
        if row is None:
            return JobRow(job)
        return JobRow(
            job,
            bool(row["enabled"]),
            row["provider_id"],
            row["model"],
            row["last_at"],
            row["problem"],
        )

    def set_job(self, job: str, enabled: bool, provider_id: str | None, model: str | None) -> None:
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO ai_jobs (job, enabled, provider_id, model) VALUES (?, ?, ?, ?)
                   ON CONFLICT (job) DO UPDATE SET enabled = excluded.enabled, problem = NULL,
                     last_at = NULL,
                     provider_id = excluded.provider_id, model = excluded.model""",
                (job, enabled, provider_id, model),
            )

    def finish_job(self, job: str, at: float, problem: str | None) -> None:
        with self._database.transaction() as db:
            db.execute(
                "UPDATE ai_jobs SET last_at = ?, problem = ? WHERE job = ?", (at, problem, job)
            )

    def save_written(
        self, key: str, card: tuple[str, str, dict[str, Any]] | None, model: str, at: float
    ) -> None:
        """Without a card: remember that this article was tried, so it is not paid for again."""
        title, point, more = card or (None, None, {})
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO written VALUES (?, ?, ?, ?, ?, ?)",
                (key, title, point, model, at, json.dumps(more)),
            )

    def tried(self, keys: Iterable[str]) -> set[str]:
        return set(self._rows(keys))

    def written(self, keys: Iterable[str]) -> dict[str, WrittenRow]:
        return {
            key: WrittenRow(row["title"], row["point"], row["model"], json.loads(row["content"]))
            for key, row in self._rows(keys).items()
            if row["title"] is not None
        }

    def _rows(self, keys: Iterable[str]) -> dict[str, Any]:
        wanted = json.dumps(list(keys))
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT * FROM written WHERE key IN (SELECT value FROM json_each(?))", (wanted,)
            ).fetchall()
        return {row["key"]: row for row in rows}

    def tried_since(self, moment: float) -> int:
        with self._database.transaction() as db:
            return db.execute("SELECT count(*) FROM written WHERE at >= ?", (moment,)).fetchone()[0]

    def replace_stories(self, stories: Iterable[Any], model: str, at: float) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM stories")
            db.executemany(
                "INSERT INTO stories (at, model, content) VALUES (?, ?, ?)",
                [(at, model, json.dumps(story)) for story in stories],
            )

    def stories(self) -> list[tuple[float, str, Any]]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT * FROM stories ORDER BY id").fetchall()
        return [(row["at"], row["model"], json.loads(row["content"])) for row in rows]

    def delete_older(self, than: float) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM written WHERE at < ?", (than,))

    def save_grade(self, job: str, provider_id: str, model: str, grade: Any) -> None:
        with self._database.transaction() as db:
            if db.execute("SELECT 1 FROM providers WHERE id = ?", (provider_id,)).fetchone():
                db.execute(
                    "INSERT OR REPLACE INTO grades VALUES (?, ?, ?, ?)",
                    (job, provider_id, model, json.dumps(grade)),
                )

    def grade(self, job: str, provider_id: str | None, model: str | None) -> Any | None:
        with self._database.transaction() as db:
            row = db.execute(
                "SELECT content FROM grades WHERE job = ? AND provider_id = ? AND model = ?",
                (job, provider_id, model),
            ).fetchone()
        return json.loads(row["content"]) if row else None
