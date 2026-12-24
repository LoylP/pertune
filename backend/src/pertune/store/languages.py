"""Which two languages the user reads, and which of them is shown."""

import json
from dataclasses import asdict, dataclass

from pertune.store.database import Database

SETTING = "languages"


@dataclass(frozen=True)
class LanguageRow:
    main: str = "vi"
    # None: only the main one.
    second: str | None = "en"
    # "main", "both" or "second".
    show: str = "both"


class LanguageStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def read(self) -> LanguageRow:
        with self._database.transaction() as db:
            row = db.execute("SELECT value FROM settings WHERE name = ?", (SETTING,)).fetchone()
        return LanguageRow(**json.loads(row["value"])) if row else LanguageRow()

    def save(self, languages: LanguageRow) -> None:
        with self._database.transaction() as db:
            db.execute(
                "INSERT OR REPLACE INTO settings VALUES (?, ?)",
                (SETTING, json.dumps(asdict(languages))),
            )
