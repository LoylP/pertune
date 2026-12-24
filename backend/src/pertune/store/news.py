"""Sources, news and rankings. Which sources the user added themselves is private."""

import json
import sqlite3
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from typing import Any

from pertune.store.database import Database


@dataclass(frozen=True)
class SourceRow:
    id: str
    name: str
    url: str
    kind: str
    own: bool
    enabled: bool
    words: list[str]
    etag: str | None = None
    modified: str | None = None
    checked_at: float | None = None
    problem: str | None = None


@dataclass(frozen=True)
class NewNews:
    same: str
    link: str
    title: str
    excerpt: str
    published_at: float
    dated: bool
    label: str
    body: str = ""


@dataclass(frozen=True)
class NewsRow:
    link: str
    title: str
    excerpt: str
    published_at: float
    dated: bool
    sources: list[str]


@dataclass(frozen=True)
class ArticleRow:
    key: str
    link: str
    title: str
    excerpt: str
    body: str
    published_at: float
    dated: bool
    source_ids: tuple[str, ...]
    sources: tuple[str, ...]


@dataclass(frozen=True)
class BoardRow:
    id: str
    published: str | None
    fetched_at: float | None
    problem: str | None
    # As given to save_board: rank, model, organization, score.
    ranked: list[tuple[int, str, str, float]] = field(
        default_factory=list[tuple[int, str, str, float]]
    )


class NewsStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    # Sources

    def sync_presets(self, presets: Iterable[SourceRow]) -> None:
        """Take over new names and addresses, but keep what the user switched or typed."""
        with self._database.transaction() as db:
            kept: list[str] = []
            for preset in presets:
                kept.append(preset.id)
                db.execute(
                    """INSERT INTO sources (id, name, url, kind, own, enabled, words)
                       VALUES (?, ?, ?, ?, 0, ?, ?)
                       ON CONFLICT (id) DO UPDATE SET
                         etag = CASE WHEN url = excluded.url THEN etag END,
                         modified = CASE WHEN url = excluded.url THEN modified END,
                         name = excluded.name, url = excluded.url, kind = excluded.kind""",
                    (
                        preset.id,
                        preset.name,
                        preset.url,
                        preset.kind,
                        preset.enabled,
                        json.dumps(preset.words),
                    ),
                )
            marks = ",".join("?" * len(kept))
            db.execute(f"DELETE FROM sources WHERE own = 0 AND id NOT IN ({marks})", kept)  # noqa: S608
            _drop_orphans(db)

    def sources(self) -> list[SourceRow]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT * FROM sources ORDER BY own DESC, rowid").fetchall()
        return [_source(row) for row in rows]

    def source(self, source_id: str) -> SourceRow | None:
        with self._database.transaction() as db:
            row = db.execute("SELECT * FROM sources WHERE id = ?", (source_id,)).fetchone()
        return _source(row) if row else None

    def add_source(self, source_id: str, name: str, url: str, words: list[str]) -> bool:
        """False when this address is already a source."""
        with self._database.transaction() as db:
            if db.execute("SELECT 1 FROM sources WHERE url = ?", (url,)).fetchone():
                return False
            db.execute(
                """INSERT INTO sources (id, name, url, kind, own, enabled, words)
                   VALUES (?, ?, ?, 'feed', 1, 1, ?)""",
                (source_id, name, url, json.dumps(words)),
            )
        return True

    def lacks_shareable(self) -> bool:
        """There is news, but none of it may be shared."""
        with self._database.transaction() as db:
            row = db.execute("SELECT count(*), max(shareable) FROM news_sources").fetchone()
        return row[0] > 0 and not row[1]

    def change_source(self, source_id: str, enabled: bool, words: list[str]) -> None:
        text = json.dumps(words)
        with self._database.transaction() as db:
            # Other words may let through what was skipped before, so read it all again.
            db.execute(
                """UPDATE sources SET enabled = ?,
                     etag = CASE WHEN words = ? THEN etag END,
                     modified = CASE WHEN words = ? THEN modified END,
                     words = ? WHERE id = ?""",
                (enabled, text, text, text, source_id),
            )

    def delete_own_source(self, source_id: str) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM sources WHERE id = ? AND own = 1", (source_id,))
            _drop_orphans(db)

    # News

    def save_result(
        self,
        source: SourceRow,
        items: Sequence[NewNews],
        *,
        now: float,
        problem: str | None,
        etag: str | None,
        modified: str | None,
        shareable: bool = False,
    ) -> int:
        """Store what one source gave. Returns how many articles were not known before.

        `shareable` means that neither the source nor its words are the user's own.
        """
        added = 0
        with self._database.transaction() as db:
            current = db.execute("SELECT words FROM sources WHERE id = ?", (source.id,)).fetchone()
            if current is None:
                return 0  # deleted while it was being read
            if problem is not None:
                db.execute(
                    "UPDATE sources SET problem = ?, checked_at = ? WHERE id = ?",
                    (problem, now, source.id),
                )
                return 0
            if json.loads(current["words"]) != source.words:
                etag = modified = None  # changed while it was being read
            db.execute(
                """UPDATE sources SET problem = NULL, checked_at = ?, etag = ?, modified = ?
                   WHERE id = ?""",
                (now, etag, modified, source.id),
            )
            for item in items:
                known = db.execute("SELECT id FROM news WHERE same = ?", (item.same,)).fetchone()
                added += known is None
                db.execute(
                    # Once a source of Pertune has the article, use its text, so nothing from
                    # the user's own source is left in what may be shared.
                    """INSERT INTO news
                         (same, link, title, excerpt, published_at, dated, label, body)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (same) DO UPDATE SET
                         link = excluded.link, title = excluded.title,
                         excerpt = excluded.excerpt, published_at = excluded.published_at,
                         dated = excluded.dated, label = excluded.label,
                         body = excluded.body
                       WHERE ? AND NOT EXISTS (SELECT 1 FROM news_sources
                                               WHERE news_id = news.id AND shareable = 1)""",
                    (
                        item.same,
                        item.link,
                        item.title,
                        item.excerpt,
                        item.published_at,
                        item.dated,
                        item.label,
                        item.body,
                        shareable,
                    ),
                )
                if shareable and item.body:
                    # Articles from before longer texts were kept, or from a source without one.
                    db.execute(
                        "UPDATE news SET body = ? WHERE same = ? AND body = ''",
                        (item.body, item.same),
                    )
                db.execute(
                    """INSERT INTO news_sources (news_id, source_id, shareable)
                       SELECT id, ?, ? FROM news WHERE same = ? ON CONFLICT DO UPDATE
                       SET shareable = max(shareable, excluded.shareable)""",
                    (source.id, shareable, item.same),
                )
        return added

    def delete_older(self, than: float) -> None:
        with self._database.transaction() as db:
            db.execute("DELETE FROM news WHERE published_at < ?", (than,))

    def articles(self, since: float, *, public_only: bool) -> list[ArticleRow]:
        """`public_only` leaves out everything that says something about the user."""
        shared = "AND ns.shareable = 1 AND s.own = 0" if public_only else ""
        label = "AND n.label = 'public'" if public_only else ""
        with self._database.transaction() as db:
            rows = db.execute(
                f"""SELECT n.same, n.link, n.title, n.excerpt, n.published_at, n.dated,
                      iif(length(ifnull(p.text, '')) > length(n.body), p.text, n.body) AS body,
                      json_group_array(s.id) AS ids, json_group_array(s.name) AS names
                    FROM news n JOIN news_sources ns ON ns.news_id = n.id
                    JOIN sources s ON s.id = ns.source_id
                    LEFT JOIN pages p ON p.key = n.same
                    WHERE n.published_at >= ? {shared} {label}
                    GROUP BY n.id ORDER BY n.same""",  # noqa: S608
                (since,),
            ).fetchall()
        return [
            ArticleRow(
                row["same"],
                row["link"],
                row["title"],
                row["excerpt"],
                row["body"],
                row["published_at"],
                bool(row["dated"]),
                tuple(sorted(json.loads(row["ids"]))),
                tuple(sorted(json.loads(row["names"]))),
            )
            for row in rows
        ]

    def news(self, source_id: str | None, search: str, skip: int, limit: int) -> list[NewsRow]:
        """Newest first. Every searched word must appear somewhere."""
        conditions = ["1"]
        values: list[Any] = []
        if source_id:
            conditions.append("n.id IN (SELECT news_id FROM news_sources WHERE source_id = ?)")
            values.append(source_id)
        for word in search.split():
            conditions.append("instr(fold(n.title || ' ' || n.excerpt), ?)")
            values.append(word.casefold())
        with self._database.transaction() as db:
            # SQLite itself only knows upper and lower case for English letters.
            db.create_function("fold", 1, str.casefold, deterministic=True)
            rows = db.execute(
                f"""SELECT n.*, (SELECT json_group_array(s.name) FROM news_sources ns
                         JOIN sources s ON s.id = ns.source_id WHERE ns.news_id = n.id) AS names
                    FROM news n WHERE {" AND ".join(conditions)}
                    ORDER BY n.published_at DESC, n.id DESC LIMIT ? OFFSET ?""",  # noqa: S608
                (*values, limit, skip),
            ).fetchall()
        return [
            NewsRow(
                row["link"],
                row["title"],
                row["excerpt"],
                row["published_at"],
                bool(row["dated"]),
                json.loads(row["names"]),
            )
            for row in rows
        ]

    # Rankings

    def boards(self) -> dict[str, BoardRow]:
        with self._database.transaction() as db:
            rows = db.execute("SELECT * FROM boards").fetchall()
        return {
            row["id"]: BoardRow(
                row["id"],
                row["published"],
                row["fetched_at"],
                row["problem"],
                [tuple(entry) for entry in json.loads(row["ranked"])],
            )
            for row in rows
        }

    def save_board(
        self,
        board_id: str,
        published: str | None,
        ranked: Sequence[tuple[int, str, str, float]],
        now: float,
    ) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO boards VALUES (?, ?, ?, NULL, ?)",
                (board_id, published, now, json.dumps(ranked)),
            )

    def save_board_problem(self, board_id: str, problem: str) -> None:
        """Remember what went wrong and keep the ranking that is there."""
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO boards VALUES (?, NULL, NULL, ?, '[]')
                   ON CONFLICT (id) DO UPDATE SET problem = excluded.problem""",
                (board_id, problem),
            )


def _source(row: sqlite3.Row) -> SourceRow:
    return SourceRow(
        row["id"],
        row["name"],
        row["url"],
        row["kind"],
        bool(row["own"]),
        bool(row["enabled"]),
        json.loads(row["words"]),
        row["etag"],
        row["modified"],
        row["checked_at"],
        row["problem"],
    )


def _drop_orphans(db: sqlite3.Connection) -> None:
    db.execute("DELETE FROM news WHERE id NOT IN (SELECT news_id FROM news_sources)")
