"""AI configuration, spending and the call log. Never keys, questions or answers."""

import sqlite3
import time
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from pertune.store.database import Database

# Tokens a month for Claude Code, until the user says otherwise.
CLAUDE_LIMIT = 200_000


@dataclass(frozen=True)
class ProviderRow:
    id: str
    kind: str
    base_url: str
    enabled: bool
    has_key: bool
    free: bool
    catalog: str = "custom"
    name: str = ""
    # Seconds since 1970; None when its models were never asked for.
    loaded_at: float | None = None
    problem: str | None = None


@dataclass(frozen=True)
class ModelRow:
    model: str
    name: str
    price: tuple[int, int] | None
    on_this_machine: bool


@dataclass(frozen=True)
class ReferenceRow:
    source: str
    model: str
    price: tuple[int, int] | None
    writes_text: bool


@dataclass(frozen=True)
class NewCall:
    provider_kind: str
    model: str
    label: str
    purpose: str
    provider_name: str = ""
    local: bool = False


@dataclass(frozen=True)
class UsageRow:
    """One model doing one job in one month."""

    provider_name: str
    model: str
    purpose: str
    calls: int
    failed: int
    blocked: int
    without_tokens: int
    input_tokens: int
    output_tokens: int
    cost: int
    # The model ran on this machine.
    local: bool
    estimated: bool


@dataclass(frozen=True)
class DayRow:
    """Tokens of one day, as YYYY-MM-DD."""

    day: str
    tokens: int
    cost: int


@dataclass(frozen=True)
class CallRow:
    started_at: str
    purpose: str
    provider_name: str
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
                row["catalog"],
                row["name"],
                row["loaded_at"],
                row["problem"],
            )
            for row in rows
        ]

    def provider(self, provider_id: str) -> ProviderRow | None:
        return next((row for row in self.providers() if row.id == provider_id), None)

    def save_provider(self, row: ProviderRow) -> None:
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO providers (id, kind, base_url, enabled, has_key, free, catalog, name)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT (id) DO UPDATE SET base_url = excluded.base_url,
                   enabled = excluded.enabled, has_key = excluded.has_key, free = excluded.free,
                   name = excluded.name""",
                (
                    row.id,
                    row.kind,
                    row.base_url,
                    row.enabled,
                    row.has_key,
                    row.free,
                    row.catalog,
                    row.name,
                ),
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

    def declared_prices(self, provider_id: str) -> dict[str, tuple[int, int]]:
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT model, input, output FROM declared_prices WHERE provider_id = ?",
                (provider_id,),
            ).fetchall()
        return {row[0]: (row[1], row[2]) for row in rows}

    # Models

    def models(self, provider_id: str) -> list[ModelRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT * FROM models WHERE provider_id = ? ORDER BY name COLLATE NOCASE",
                (provider_id,),
            ).fetchall()
        return [
            ModelRow(row["model"], row["name"], _price(row), bool(row["on_this_machine"]))
            for row in rows
        ]

    def runs_here(self, provider_id: str, model: str) -> bool:
        """Also when nothing is known about this model yet."""
        found = next((m for m in self.models(provider_id) if m.model == model), None)
        return found is None or found.on_this_machine

    def save_models(self, asked: ProviderRow, models: Iterable[ModelRow]) -> None:
        with self._database.transaction() as db:
            if not _unchanged(db, asked):
                return
            db.execute("DELETE FROM models WHERE provider_id = ?", (asked.id,))
            db.executemany(
                "INSERT OR REPLACE INTO models VALUES (?, ?, ?, ?, ?, ?)",
                [
                    (asked.id, m.model, m.name, *(m.price or (None, None)), m.on_this_machine)
                    for m in models
                ],
            )
            db.execute(
                "UPDATE providers SET loaded_at = ?, problem = NULL WHERE id = ?",
                (time.time(), asked.id),
            )

    def save_problem(self, asked: ProviderRow, problem: str) -> None:
        with self._database.transaction() as db:
            if _unchanged(db, asked):
                db.execute(
                    "UPDATE providers SET loaded_at = ?, problem = ? WHERE id = ?",
                    (time.time(), problem, asked.id),
                )

    def forget_models(self, provider_id: str) -> None:
        """The provider now has another address or key, so what we knew may be wrong."""
        with self._database.transaction() as db:
            db.execute("DELETE FROM models WHERE provider_id = ?", (provider_id,))
            db.execute(
                "UPDATE providers SET loaded_at = NULL, problem = NULL WHERE id = ?",
                (provider_id,),
            )

    def models_off(self, provider_id: str) -> set[str]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT model FROM models_off WHERE provider_id = ?", (provider_id,))
            return {row[0] for row in rows}

    def set_model_enabled(self, provider_id: str, model: str, enabled: bool) -> None:
        change = (
            "DELETE FROM models_off WHERE provider_id = ? AND model = ?"
            if enabled
            else "INSERT OR IGNORE INTO models_off VALUES (?, ?)"
        )
        with self._database.transaction() as db:
            db.execute(change, (provider_id, model))

    # Public price list

    def reference_prices(self, source: str) -> dict[str, ReferenceRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT * FROM reference_prices WHERE source = ?", (source,)
            ).fetchall()
        return {
            row["model"]: ReferenceRow(source, row["model"], _price(row), bool(row["writes_text"]))
            for row in rows
        }

    def save_reference_prices(self, rows: Iterable[ReferenceRow]) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM reference_prices")
            db.executemany(
                "INSERT INTO reference_prices VALUES (?, ?, ?, ?, ?)",
                [(r.source, r.model, *(r.price or (None, None)), r.writes_text) for r in rows],
            )
            _save(db, "reference_prices_at", str(time.time()))

    def reference_prices_at(self) -> float | None:
        saved = self._setting("reference_prices_at")
        return float(saved) if saved else None

    # Spending and log

    def spent(self) -> int:
        with self._database.transaction() as db:
            return _spent(db, _month(datetime.now()))

    def add_refused(self, call: NewCall, outcome: str) -> None:
        with self._database.transaction() as db:
            _add_call(db, call, outcome, 0, sent=False)

    def reserve(self, call: NewCall, amount: int) -> int | None:
        """One transaction, so two calls at once cannot both use the last of the limit."""
        with self._database.transaction() as db:
            row = db.execute("SELECT value FROM settings WHERE name = 'monthly_limit'").fetchone()
            limit = int(row[0]) if row else 0
            if amount > 0 and _spent(db, _month(datetime.now())) + amount > limit:
                return None
            return _add_call(db, call, "pending", amount, sent=True)

    def reserve_tokens(
        self, call: NewCall, tokens: int, amount: int
    ) -> int | Literal["token-limit", "over-limit"]:
        """For Claude Code. Until it is settled, the call counts as if it used all of them."""
        with self._database.transaction() as db:
            month = _month(datetime.now())
            if _claude_tokens(db, month) + tokens > _claude_limit(db):
                return "token-limit"
            row = db.execute("SELECT value FROM settings WHERE name = 'monthly_limit'").fetchone()
            if amount > 0 and _spent(db, month) + amount > (int(row[0]) if row else 0):
                return "over-limit"
            id = _add_call(db, call, "pending", amount, sent=True)
            db.execute(
                "UPDATE llm_calls SET input_tokens = ?, output_tokens = 0, estimated = 1 "
                "WHERE id = ?",
                (tokens, id),
            )
            return id

    def claude_tokens(self) -> tuple[int, int]:
        """Used this month, and the limit."""
        with self._database.transaction() as db:
            return _claude_tokens(db, _month(datetime.now())), _claude_limit(db)

    def setting(self, name: Literal["claude_on", "claude_model", "claude_pays"]) -> str | None:
        return self._setting(name)

    def save_setting(
        self,
        name: Literal["claude_on", "claude_model", "claude_pays", "claude_limit"],
        value: str,
    ) -> None:
        self._save_setting(name, value)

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

    def months(self) -> list[str]:
        """Months with calls, newest first, always including this one."""
        with self._database.transaction() as db:
            rows = db.execute("SELECT DISTINCT month FROM llm_calls").fetchall()
        return sorted({row[0] for row in rows} | {_month(datetime.now())}, reverse=True)

    def usage(self, month: str) -> list[UsageRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                """SELECT provider_name, model, purpose,
                   SUM(sent) AS calls,
                   SUM(sent AND outcome NOT IN ('ok', 'pending')) AS failed,
                   SUM(NOT sent) AS blocked,
                   SUM(sent AND (input_tokens IS NULL OR output_tokens IS NULL)) AS without_tokens,
                   COALESCE(SUM(input_tokens), 0) AS input_tokens,
                   COALESCE(SUM(output_tokens), 0) AS output_tokens,
                   SUM(cost) AS cost,
                   -- A call refused before it was sent does not know where it would have gone.
                   MAX(local) AS local,
                   MAX(estimated) AS estimated
                   FROM llm_calls WHERE month = ?
                   GROUP BY provider_name, model, purpose
                   ORDER BY cost DESC, calls DESC, model""",
                (month,),
            ).fetchall()
        return [
            # The same order as above.
            UsageRow(*tuple(row)[:-2], local=bool(row["local"]), estimated=bool(row["estimated"]))
            for row in rows
        ]

    def usage_by_day(self, month: str) -> list[DayRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                """SELECT substr(started_at, 1, 10),
                   COALESCE(SUM(input_tokens), 0) + COALESCE(SUM(output_tokens), 0), SUM(cost)
                   FROM llm_calls WHERE month = ? AND sent GROUP BY 1 ORDER BY 1""",
                (month,),
            ).fetchall()
        return [DayRow(*row) for row in rows]

    def recent_calls(self, count: int = 20) -> list[CallRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                "SELECT * FROM llm_calls ORDER BY id DESC LIMIT ?", (count,)
            ).fetchall()
        return [
            CallRow(
                row["started_at"],
                row["purpose"],
                row["provider_name"],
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


def _price(row: sqlite3.Row) -> tuple[int, int] | None:
    return None if row["input"] is None else (row["input"], row["output"])


def _unchanged(db: sqlite3.Connection, asked: ProviderRow) -> bool:
    """False when the user changed or removed the provider while we waited for its answer."""
    row = db.execute("SELECT base_url FROM providers WHERE id = ?", (asked.id,)).fetchone()
    return row is not None and row[0] == asked.base_url


def _month(moment: datetime) -> str:
    return moment.strftime("%Y-%m")


def _spent(db: sqlite3.Connection, month: str) -> int:
    row = db.execute("SELECT COALESCE(SUM(cost), 0) FROM llm_calls WHERE month = ?", (month,))
    return row.fetchone()[0]


def _claude_tokens(db: sqlite3.Connection, month: str) -> int:
    row = db.execute(
        """SELECT COALESCE(SUM(COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0)), 0)
           FROM llm_calls WHERE month = ? AND sent AND provider_kind = 'claude-code'""",
        (month,),
    )
    return row.fetchone()[0]


def _claude_limit(db: sqlite3.Connection) -> int:
    row = db.execute("SELECT value FROM settings WHERE name = 'claude_limit'").fetchone()
    return int(row[0]) if row else CLAUDE_LIMIT


def _add_call(db: sqlite3.Connection, call: NewCall, outcome: str, cost: int, *, sent: bool) -> int:
    now = datetime.now().astimezone()
    cursor = db.execute(
        """INSERT INTO llm_calls (started_at, month, provider_kind, model, label, purpose,
           outcome, cost, estimated, sent, provider_name, local)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            now.isoformat(timespec="seconds"),
            _month(now),
            call.provider_kind,
            call.model,
            call.label,
            call.purpose,
            outcome,
            cost,
            cost > 0,
            sent,
            call.provider_name,
            call.local,
        ),
    )
    assert cursor.lastrowid is not None  # noqa: S101
    return cursor.lastrowid
