"""Shared by the maintenance scripts. Standard library only: they run outside the project."""

import fcntl
import os
import sqlite3
import sys
from collections.abc import Generator
from contextlib import closing, contextmanager
from datetime import datetime
from pathlib import Path


class Stop(Exception):
    """A problem the user can act on. The message is shown as is."""


# The same places as pertune.store.files, which a test compares.
def data_dir() -> Path:
    if custom := os.environ.get("PERTUNE_DATA_DIR"):
        return Path(custom).expanduser().absolute()
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "pertune"
    return Path.home() / ".local" / "share" / "pertune"


@contextmanager
def nobody_else(folder: Path) -> Generator[None]:
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    with open(folder / "pertune.lock", "w", opener=_private) as file:
        try:
            fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise Stop("Pertune đang mở. Bấm Ctrl+C ở Terminal chạy nó, rồi thử lại.") from None
        yield


def _private(path: str, flags: int) -> int:
    return os.open(path, flags, 0o600)


def copy_database(source: Path, target: Path) -> None:
    """A whole copy, readable by its owner only, even if the source is in use."""
    os.close(os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
    with (
        closing(sqlite3.connect(f"{source.as_uri()}?mode=ro", uri=True)) as old,
        closing(sqlite3.connect(target)) as new,
    ):
        old.backup(new)


def version_of(database: Path) -> int:
    with closing(sqlite3.connect(f"{database.as_uri()}?mode=ro", uri=True)) as db:
        return db.execute("PRAGMA user_version").fetchone()[0]


def back_up(folder: Path) -> Path | None:
    """None when there is no data yet."""
    database = folder / "pertune.db"
    if not database.is_file():
        return None
    backups = folder / "backups"
    backups.mkdir(mode=0o700, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    target = backups / f"pertune-v{version_of(database)}-{stamp}.db"
    copy_database(database, target)
    return target


def run(main: object) -> None:
    try:
        main()  # type: ignore[operator]
    except Stop as problem:
        sys.exit(str(problem))
    except KeyboardInterrupt:
        sys.exit("\nĐã dừng.")
