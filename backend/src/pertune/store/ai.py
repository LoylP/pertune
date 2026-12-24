"""AI configuration, spending and the call log. Never keys, questions or answers."""

import sqlite3
from dataclasses import dataclass
from datetime import datetime

from pertune.store.database import Database


@dataclass(frozen=True)
class ProviderRow:
    id: str
    kind: str
    base_url: str
    enabled: bool
    has_key: bool
    free: bool


@dataclass(frozen=True)
class CallRow:
    started_at: str
    provider_kind: str
    model: str
    label: str
    outcome: str
    cost: int
    estimated: bool
    input_tokens: int | None
    output_tokens: int | None


class AiStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    # Switch, limit and default model

    def enabled(self) -> bool:
        return self._setting("ai_enabled") != "0"

    def set_enabled(self, enabled: bool) -> None:
        self._save_setting("ai_enabled", str(int(enabled)))

    def monthly_limit(self) -> int:
        return int(self._setting("monthly_limit") or 0)

    def set_monthly_limit(self, amount: int) -> None:
        self._save_setting("monthly_limit", str(amount))

    def default_model(self) -> tuple[str, str] | None:
        with self._database.transaction() as db:
            row = db.execute(
                """SELECT p.id, m.value FROM settings s
                   JOIN providers p ON p.id = s.value
                   JOIN settings m ON m.name = 'default_model'
                   WHERE s.name = 'default_provider'"""
            ).fetchone()
        return (row[0], row[1]) if row else None

    def set_default_model(self, provider_id: str, model: str) -> None:
        with self._database.transaction() as db:
            _save(db, "default_provider", provider_id)
            _save(db, "default_model", model)

    # Providers

    def providers(self) -> list[ProviderRow]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT * FROM providers ORDER BY rowid").fetchall()
        return [
            ProviderRow(
                row["id"],
                row["kind"],
                row["base_url"],
                bool(row["enabled"]),
                bool(row["has_key"]),
                bool(row["free"]),
            )
            for row in rows
        ]

    def provider(self, provider_id: str) -> ProviderRow | None:
        return next((row for row in self.providers() if row.id == provider_id), None)

    def save_provider(self, row: ProviderRow) -> None:
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO providers (id, kind, base_url, enabled, has_key, free)
                   VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT (id) DO UPDATE SET base_url = excluded.base_url,
                   enabled = excluded.enabled, has_key = excluded.has_key, free = excluded.free""",
                (row.id, row.kind, row.base_url, row.enabled, row.has_key, row.free),
            )

    def delete_provider(self, provider_id: str) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM providers WHERE id = ?", (provider_id,))

    def declared_price(self, provider_id: str, model: str) -> tuple[int, int] | None:
        with self._database.transaction() as db:
            row = db.execute(
                "SELECT input, output FROM declared_prices WHERE provider_id = ? AND model = ?",
                (provider_id, model),
            ).fetchone()
        return (row[0], row[1]) if row else None

    def set_declared_price(self, provider_id: str, model: str, price: tuple[int, int]) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO declared_prices VALUES (?, ?, ?, ?)",
                (provider_id, model, *price),
            )

    # Spending and log

    def spent(self) -> int:
        with self._database.transaction() as db:
            return _spent(db, _month(datetime.now()))

    def add_refused(self, kind: str, model: str, label: str, outcome: str) -> None:
        with self._database.transaction() as db:
            _add_call(db, kind, model, label, outcome, 0)

    def reserve(self, kind: str, model: str, label: str, amount: int) -> int | None:
        """One transaction, so two calls at once cannot both use the last of the limit."""
        with self._database.transaction() as db:
            row = db.execute("SELECT value FROM settings WHERE name = 'monthly_limit'").fetchone()
            limit = int(row[0]) if row else 0
            if amount > 0 and _spent(db, _month(datetime.now())) + amount > limit:
                return None
            return _add_call(db, kind, model, label, "pending", amount)

    def settle(
        self,
        call_id: int,
        outcome: str,
        cost: int,
        estimated: bool,
        tokens: tuple[int | None, int | None],
    ) -> None:
        with self._database.transaction() as db:
            db.execute(
                """UPDATE llm_calls SET outcome = ?, cost = ?, estimated = ?,
                   input_tokens = ?, output_tokens = ? WHERE id = ?""",
                (outcome, cost, estimated, *tokens, call_id),
            )

    def recent_calls(self, count: int = 20) -> list[CallRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT * FROM llm_calls ORDER BY id DESC LIMIT ?", (count,)
            ).fetchall()
        return [
            CallRow(
                row["started_at"],
                row["provider_kind"],
                row["model"],
                row["label"],
                row["outcome"],
                row["cost"],
                bool(row["estimated"]),
                row["input_tokens"],
                row["output_tokens"],
            )
            for row in rows
        ]

    def _setting(self, name: str) -> str | None:
        with self._database.transaction() as db:
            row = db.execute("SELECT value FROM settings WHERE name = ?", (name,)).fetchone()
        return row[0] if row else None

    def _save_setting(self, name: str, value: str) -> None:
        with self._database.transaction() as db:
            _save(db, name, value)


def _save(db: sqlite3.Connection, name: str, value: str) -> None:
    db.execute("INSERT OR REPLACE INTO settings VALUES (?, ?)", (name, value))


def _month(moment: datetime) -> str:
    return moment.strftime("%Y-%m")


def _spent(db: sqlite3.Connection, month: str) -> int:
    row = db.execute("SELECT COALESCE(SUM(cost), 0) FROM llm_calls WHERE month = ?", (month,))
    return row.fetchone()[0]


def _add_call(
    db: sqlite3.Connection, kind: str, model: str, label: str, outcome: str, cost: int
) -> int:
    now = datetime.now().astimezone()
    cursor = db.execute(
        """INSERT INTO llm_calls (started_at, month, provider_kind, model, label, outcome, cost,
           estimated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            now.isoformat(timespec="seconds"),
            _month(now),
            kind,
            model,
            label,
            outcome,
            cost,
            cost > 0,
        ),
    )
    assert cursor.lastrowid is not None  # noqa: S101
    return cursor.lastrowid
