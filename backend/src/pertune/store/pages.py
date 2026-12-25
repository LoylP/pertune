"""Pictures of public articles that earlier versions collected. Nothing is added any more."""

import json
import re
from collections.abc import Iterable
from pathlib import Path

from pertune.store.database import Database
from pertune.store.files import private_dir


class PageStore:
    def __init__(self, database: Database) -> None:
        self._database = database
        self._folder = private_dir(database.data_dir / "pictures")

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
