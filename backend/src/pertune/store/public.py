"""The public copy: a separate file with only what other programs may see.

It is built from nothing, naming every column. Copying the main database and
deleting from it could leave deleted text behind in the file.
"""

import json
import os
import sqlite3
from collections.abc import Iterable
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path
from threading import Lock

from pertune.store.database import Database
from pertune.store.files import private_dir, private_file

SETTING = "share_public"

# pertune.mcp reads these tables without sharing any code. Change both together.
SCHEMA = (
    # `published` is empty when the source gave no date: the time Pertune read the
    # article would tell when the user is at the computer.
    """CREATE TABLE news (
        title TEXT NOT NULL,
        link TEXT NOT NULL,
        excerpt TEXT NOT NULL,
        published TEXT,
        sources TEXT NOT NULL
    ) STRICT""",
    """CREATE TABLE boards (
        id TEXT NOT NULL,
        title TEXT NOT NULL,
        note TEXT NOT NULL,
        source TEXT NOT NULL,
        page TEXT NOT NULL,
        license TEXT NOT NULL,
        published TEXT,
        ranked TEXT NOT NULL
    ) STRICT""",
)


@dataclass(frozen=True)
class PublicBoard:
    """What is always the same about a ranking, from the list Pertune ships with."""

    id: str
    title: str
    note: str
    source: str
    page: str
    license: str


@dataclass(frozen=True)
class Shared:
    news: int
    boards: int


class PublicCopy:
    def __init__(self, database: Database, boards: Iterable[PublicBoard]) -> None:
        self._database = database
        self._boards = list(boards)
        self._folder = database.data_dir / "public"
        self.path = self._folder / "public.db"
        self._lock = Lock()

    def enabled(self) -> bool:
        with self._database.transaction() as db:
            row = db.execute("SELECT value FROM settings WHERE name = ?", (SETTING,)).fetchone()
        return row is not None and row[0] == "1"

    def set_enabled(self, enabled: bool) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO settings VALUES (?, ?)", (SETTING, str(int(enabled)))
            )
        self.refresh()

    def refresh(self) -> None:
        """Bring the file up to date, or remove it when sharing is off."""
        with self._lock:
            if self.enabled():
                self._write()
            else:
                self.path.unlink(missing_ok=True)

    def shared(self) -> Shared:
        if not self.path.is_file():
            return Shared(0, 0)
        with closing(_open(self.path)) as db:
            return Shared(
                db.execute("SELECT count(*) FROM news").fetchone()[0],
                db.execute("SELECT count(*) FROM boards").fetchone()[0],
            )

    def _write(self) -> None:
        with self._database.transaction() as db:
            news = db.execute(
                """SELECT n.title, n.link, n.excerpt,
                     CASE WHEN n.dated THEN
                       strftime('%Y-%m-%dT%H:%M:%SZ', n.published_at, 'unixepoch') END,
                     (SELECT json_group_array(name) FROM
                       (SELECT s.name FROM news_sources ns JOIN sources s ON s.id = ns.source_id
                        WHERE ns.news_id = n.id AND ns.shareable = 1 AND s.own = 0
                        ORDER BY s.name))
                   FROM news n
                   WHERE n.label = 'public' AND EXISTS
                     (SELECT 1 FROM news_sources ns JOIN sources s ON s.id = ns.source_id
                      WHERE ns.news_id = n.id AND ns.shareable = 1 AND s.own = 0)
                   ORDER BY n.dated DESC, n.published_at DESC, n.link"""
            ).fetchall()
            # In the order of publishing, or by address, never in the order of reading.
            undated = sorted((tuple(row) for row in news if row[3] is None), key=lambda r: r[1])
            ranked = {
                row["id"]: (row["published"], row["ranked"])
                for row in db.execute("SELECT id, published, ranked FROM boards")
                if json.loads(row["ranked"])
            }
        private_dir(self._folder)
        fresh = self._folder / "new.db"
        fresh.unlink(missing_ok=True)
        private_file(fresh)
        with closing(sqlite3.connect(fresh)) as copy, copy:
            for statement in SCHEMA:
                copy.execute(statement)
            copy.executemany(
                "INSERT INTO news VALUES (?, ?, ?, ?, ?)",
                [*(tuple(row) for row in news if row[3] is not None), *undated],
            )
            copy.executemany(
                "INSERT INTO boards VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    (b.id, b.title, b.note, b.source, b.page, b.license, *ranked[b.id])
                    for b in self._boards
                    if b.id in ranked
                ],
            )
        # In one step, so a reader sees the whole old file or the whole new one.
        os.replace(fresh, self.path)


def _open(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
