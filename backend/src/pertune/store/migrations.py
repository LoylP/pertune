"""Numbered schema steps. Never edit a released step; add a new one."""

type Migration = tuple[str, ...]

MIGRATIONS: tuple[Migration, ...] = (
    ("CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT",),
)
