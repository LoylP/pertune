"""When each pipeline ran and how it went. Never what it read."""

from dataclasses import dataclass

from pertune.store.database import Database

KEPT = 50


@dataclass(frozen=True)
class RunRow:
    id: int
    started_at: float
    ended_at: float | None
    # running, ok, partial, failed or interrupted
    outcome: str
    total: int
    failed: int
    added: int


class RunStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def enabled(self, pipeline: str) -> bool:
        with self._database.transaction() as db:
            row = db.execute(
                "SELECT value FROM settings WHERE name = ?", (f"pipeline_{pipeline}",)
            ).fetchone()
        return row is None or row[0] != "0"

    def set_enabled(self, pipeline: str, enabled: bool) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO settings VALUES (?, ?)",
                (f"pipeline_{pipeline}", str(int(enabled))),
            )

    def begin(self, pipeline: str, now: float) -> int:
        with self._database.transaction() as db:
            cursor = db.execute(
                "INSERT INTO runs (pipeline, started_at, outcome) VALUES (?, ?, 'running')",
                (pipeline, now),
            )
            db.execute(
                """DELETE FROM runs WHERE pipeline = ? AND id NOT IN
                   (SELECT id FROM runs WHERE pipeline = ? ORDER BY id DESC LIMIT ?)""",
                (pipeline, pipeline, KEPT),
            )
            assert cursor.lastrowid is not None  # noqa: S101
            return cursor.lastrowid

    def finish(
        self, run_id: int, now: float, outcome: str, total: int = 0, failed: int = 0, added: int = 0
    ) -> None:
        with self._database.transaction() as db:
            db.execute(
                """UPDATE runs SET ended_at = ?, outcome = ?, total = ?, failed = ?, added = ?
                   WHERE id = ?""",
                (now, outcome, total, failed, added, run_id),
            )

    def close_interrupted(self) -> None:
        """Runs that were going on when Pertune stopped."""
        with self._database.transaction() as db:
            db.execute("UPDATE runs SET outcome = 'interrupted' WHERE outcome = 'running'")

    def recent(self, pipeline: str, limit: int = 10) -> list[RunRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT * FROM runs WHERE pipeline = ? ORDER BY id DESC LIMIT ?", (pipeline, limit)
            ).fetchall()
        return [
            RunRow(
                row["id"],
                row["started_at"],
                row["ended_at"],
                row["outcome"],
                row["total"],
                row["failed"],
                row["added"],
            )
            for row in rows
        ]
