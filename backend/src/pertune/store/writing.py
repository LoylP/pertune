"""What an AI wrote about public news in earlier versions. Nothing is added any more."""

import json
from collections.abc import Iterable
from dataclasses import dataclass

from pertune.store.database import Database


@dataclass(frozen=True)
class WrittenRow:
    title: str
    point: str
    model: str


class WritingStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def written(self, keys: Iterable[str]) -> dict[str, WrittenRow]:
        with self._database.transaction() as db:
            rows = db.execute(
                """SELECT * FROM written WHERE title IS NOT NULL
                   AND key IN (SELECT value FROM json_each(?))""",
                (json.dumps(list(keys)),),
            ).fetchall()
        return {row["key"]: WrittenRow(row["title"], row["point"], row["model"]) for row in rows}
