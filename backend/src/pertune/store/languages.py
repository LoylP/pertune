"""The language of the buttons, and of what is written about a field."""

import json

from pertune.store.database import Database

SETTING = "languages"
KNOWN = ("vi", "en")


class LanguageStore:
    def __init__(self, database: Database) -> None:
        self._database = database

    def read(self) -> str:
        """Earlier versions kept two of eight languages. The main one counts, when it still can."""
        with self._database.transaction() as db:
            row = db.execute("SELECT value FROM settings WHERE name = ?", (SETTING,)).fetchone()
        language = json.loads(row["value"])["main"] if row else "vi"
        return language if language in KNOWN else "vi"

    def save(self, language: str) -> None:
        """In the shape of earlier versions, so going back to one of them works."""
        value = json.dumps({"main": language, "second": None, "show": "main"})
        with self._database.transaction() as db:
            db.execute("INSERT OR REPLACE INTO settings VALUES (?, ?)", (SETTING, value))
