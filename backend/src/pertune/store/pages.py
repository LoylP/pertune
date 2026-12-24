"""What the pages of public articles add: longer text and a picture. The same for every user."""

import json
import re
import secrets
from collections.abc import Iterable
from pathlib import Path

from pertune.store.database import Database
from pertune.store.files import private_dir, private_file

MOST_TRIES = 3


class PageStore:
    def __init__(self, database: Database) -> None:
        self._database = database
        self._folder = private_dir(database.data_dir / "pictures")

    def finished(self, keys: Iterable[str]) -> set[str]:
        """Read already, or out of reach too often to ask again."""
        with self._database.transaction() as db:
            rows = db.execute(
                """SELECT key FROM pages WHERE (done OR tries >= ?)
                   AND key IN (SELECT value FROM json_each(?))""",
                (MOST_TRIES, json.dumps(list(keys))),
            ).fetchall()
        return {row["key"] for row in rows}

    def save(self, key: str, text: str, picture: tuple[bytes, str] | None, *, done: bool) -> None:
        name = None
        if picture:
            data, kind = picture
            name = f"{secrets.token_hex(16)}.{kind}"
            private_file(self._folder / name).write_bytes(data)
        with self._database.transaction() as db:
            db.execute(
                """INSERT INTO pages VALUES (?, ?, ?, ?, 1) ON CONFLICT (key) DO UPDATE SET
                     text = excluded.text, picture = excluded.picture, done = excluded.done,
                     tries = tries + 1""",
                (key, text, name, done),
            )

    def pictures(self, keys: Iterable[str]) -> dict[str, str]:
        with self._database.transaction() as db:
            rows = db.execute(
                """SELECT key, picture FROM pages WHERE picture IS NOT NULL
                   AND key IN (SELECT value FROM json_each(?))""",
                (json.dumps(list(keys)),),
            ).fetchall()
        return {row["key"]: row["picture"] for row in rows}

    def picture_file(self, name: str) -> Path | None:
        if not re.fullmatch(r"[0-9a-f]{32}\.(jpg|png|gif|webp)", name):
            return None
        path = self._folder / name
        return path if path.is_file() else None

    def prune(self) -> None:
        """Forget the pages of news that is gone, and pictures nothing points to."""
        with self._database.transaction() as db:
            db.execute("DELETE FROM pages WHERE key NOT IN (SELECT same FROM news)")
            rows = db.execute("SELECT picture FROM pages WHERE picture IS NOT NULL").fetchall()
        used = {row["picture"] for row in rows}
        for path in self._folder.iterdir():
            if path.name not in used:
                path.unlink(missing_ok=True)
