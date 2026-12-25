"""The user's tasks, notes and schedule. Private, no network."""

from pertune.tasks.desk import (
    DEFAULT_HOURS,
    Desk,
    Done,
    Edits,
    Refused,
    Status,
    Taken,
    Work,
    needs,
)

__all__ = [
    "DEFAULT_HOURS",
    "Desk",
    "Done",
    "Edits",
    "Refused",
    "Status",
    "Taken",
    "Work",
    "needs",
]
