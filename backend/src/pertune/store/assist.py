"""What was sent to an AI, what came back, and what the user made of it. All of it is private."""

import json
from collections.abc import Collection
from dataclasses import dataclass
from typing import Any, Literal

from pertune.store.database import Database

State = Literal["running", "done", "stopped", "failed", "interrupted"]
Decision = Literal["new", "taken", "dropped"]


@dataclass(frozen=True)
class AiRunRow:
    id: int
    job: str
    subject: int
    started_at: float
    ended_at: float | None
    state: str
    problem: str | None
    wish: dict[str, Any]
    sent: str
    input: str
    model: str
    tokens: int | None
    estimated: bool
    # Lines of the answer that broke a rule and were thrown away.
    refused: int


@dataclass(frozen=True)
class StepRow:
    name: str
    started_at: float
    ended_at: float | None


@dataclass(frozen=True)
class SuggestionRow:
    id: int
    run_id: int
    kind: str
    subject: int
    place: int
    body: dict[str, Any]
    state: Decision
    # The task it became, or was added to.
    task_id: int | None


class AssistStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    # Runs

    def begin(
        self, job: str, subject: int, now: float, wish: Any, sent: str, input: str, model: str
    ) -> int:
        with self._database.transaction() as db:
            cursor = db.execute(
                """INSERT INTO ai_runs (job, subject, started_at, state, wish, sent, input, model)
                   VALUES (?, ?, ?, 'running', ?, ?, ?, ?)""",
                (job, subject, now, json.dumps(wish), sent, input, model),
            )
            assert cursor.lastrowid is not None  # noqa: S101
            return cursor.lastrowid

    def begin_step(self, run: int, name: str, now: float) -> None:
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO run_steps (run_id, place, name, started_at)
                   SELECT ?, (SELECT count(*) FROM run_steps WHERE run_id = ?), ?, ?
                   WHERE EXISTS (SELECT 1 FROM ai_runs WHERE id = ?)""",
                (run, run, name, now, run),
            )

    def end_step(self, run: int, now: float) -> None:
        with self._database.transaction() as db:
            db.execute(
                "UPDATE run_steps SET ended_at = ? WHERE run_id = ? AND ended_at IS NULL",
                (now, run),
            )

    def end(self, run: int, now: float, state: State, problem: str | None) -> None:
        with self._database.transaction() as db:
            db.execute(
                "UPDATE ai_runs SET ended_at = ?, state = ?, problem = ? WHERE id = ?",
                (now, state, problem, run),
            )

    def count(self, run: int, tokens: int, estimated: bool) -> None:
        with self._database.transaction() as db:
            db.execute(
                "UPDATE ai_runs SET tokens = ?, estimated = ? WHERE id = ?",
                (tokens, estimated, run),
            )

    def refuse(self, run: int) -> None:
        with self._database.transaction() as db:
            db.execute("UPDATE ai_runs SET refused = refused + 1 WHERE id = ?", (run,))

    def interrupt(self) -> None:
        """Pertune just started, so nothing can still be running."""
        with self._database.transaction() as db:
            db.execute("""UPDATE run_steps SET ended_at = started_at WHERE ended_at IS NULL""")
            db.execute(
                """UPDATE ai_runs SET state = 'interrupted', ended_at = started_at
                   WHERE state = 'running'"""
            )

    def run(self, id: int) -> AiRunRow | None:
        return next(iter(self._runs("id = ?", (id,))), None)

    def runs(self, job: str | None = None, subject: int | None = None) -> list[AiRunRow]:
        """Newest first."""
        return self._runs(
            "(? IS NULL OR job = ?) AND (? IS NULL OR subject = ?)", (job, job, subject, subject)
        )

    def _runs(self, where: str, values: tuple[Any, ...]) -> list[AiRunRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                f"SELECT * FROM ai_runs WHERE {where} ORDER BY id DESC",  # noqa: S608
                values,
            ).fetchall()
        return [_run(dict(row)) for row in rows]

    def steps(self, run: int) -> list[StepRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                """SELECT name, started_at, ended_at FROM run_steps
                   WHERE run_id = ? ORDER BY place""",
                (run,),
            ).fetchall()
        return [StepRow(**row) for row in rows]

    def delete(self, run: int | None) -> None:
        """One, or all. Tasks made from them stay, and so does what the user said fits not."""
        with self._database.transaction() as db:
            db.execute("PRAGMA secure_delete = ON")
            if run is None:
                db.execute("DELETE FROM ai_runs WHERE state != 'running'")
            else:
                db.execute("DELETE FROM ai_runs WHERE id = ?", (run,))
            _tidy(db)

    def forget(self, before: float) -> None:
        """Old runs, and those about a note or a task that is gone."""
        with self._database.transaction() as db:
            db.execute("PRAGMA secure_delete = ON")
            db.execute(
                """DELETE FROM ai_runs WHERE started_at < ?
                   OR (job = 'split' AND subject NOT IN (SELECT id FROM notes))
                   OR (job = 'solve' AND subject NOT IN (SELECT id FROM tasks))""",
                (before,),
            )
            _tidy(db)

    # Suggestions

    def suggest(self, run: int, kind: str, subject: int, place: int, body: Any) -> None:
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO suggestions (run_id, kind, subject, place, body)
                   SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM ai_runs WHERE id = ?)""",
                (run, kind, subject, place, json.dumps(body), run),
            )

    def suggestions(
        self,
        kinds: Collection[str],
        subject: int | None = None,
        run: int | None = None,
        id: int | None = None,
    ) -> list[SuggestionRow]:
        marks = ", ".join("?" * len(kinds))
        with self._database.transaction() as db:
            rows = db.execute(
                f"""SELECT s.*, coalesce(d.state, 'new') AS state, d.task_id
                    FROM suggestions s LEFT JOIN decisions d ON d.id = s.id
                    WHERE kind IN ({marks}) AND (? IS NULL OR subject = ?)
                    AND (? IS NULL OR run_id = ?) AND (? IS NULL OR s.id = ?)
                    ORDER BY place, s.id""",  # noqa: S608
                (*kinds, subject, subject, run, run, id, id),
            ).fetchall()
        return [SuggestionRow(**{**dict(row), "body": json.loads(row["body"])}) for row in rows]

    def drop_open(self, kinds: Collection[str], subject: int) -> None:
        """Those the user has not decided about, because a new answer replaces them."""
        marks = ", ".join("?" * len(kinds))
        with self._database.transaction() as db:
            db.execute(
                f"""DELETE FROM suggestions WHERE kind IN ({marks}) AND subject = ?
                    AND id NOT IN (SELECT id FROM decisions)""",  # noqa: S608
                (*kinds, subject),
            )

    def unfit(self) -> set[tuple[int, str]]:
        """Tasks and what the user said does not help with them."""
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT task_id, about FROM decisions WHERE state = 'dropped' AND about != ''"
            ).fetchall()
        return {(row["task_id"], row["about"]) for row in rows}

    # What left this machine

    def note_send(self, now: float, job: str, destination: str, seal: str) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT INTO sends (at, job, destination, seal) VALUES (?, ?, ?, ?)",
                (now, job, destination, seal),
            )


def _run(values: dict[str, Any]) -> AiRunRow:
    values["wish"], values["estimated"] = json.loads(values["wish"]), bool(values["estimated"])
    return AiRunRow(**values)


def _tidy(db: Any) -> None:
    db.execute(
        """DELETE FROM decisions WHERE id NOT IN (SELECT id FROM suggestions)
           AND NOT (state = 'dropped' AND about != '')"""
    )
