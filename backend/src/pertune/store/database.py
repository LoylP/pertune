"""The main database: opening, upgrading, and short transactions."""

import re
import sqlite3
from collections.abc import Generator, Sequence
from contextlib import closing, contextmanager
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

from pertune.store.errors import StoreError
from pertune.store.files import private_dir, private_file
from pertune.store.migrations import MIGRATIONS, Migration

KEEP_DAYS = 14
BACKUP = re.compile(r"pertune-(day|v\d+)-[\d-]+\.db")


@dataclass(frozen=True)
class Backup:
    name: str
    at: float
    size: int
    # One of the daily ones, which go by themselves. The others stay until the user deletes them.
    daily: bool


class Database:
    def __init__(self, data_dir: Path, migrations: Sequence[Migration] = MIGRATIONS) -> None:
        self._migrations = migrations
        self.data_dir = private_dir(data_dir)
        self.path = private_file(data_dir / "pertune.db")
        self._tighten_backups()
        try:
            self._upgrade(migrations)
        except sqlite3.DatabaseError as error:
            raise StoreError(f"Không đọc được dữ liệu tại {self.path}: {error}") from error

    @contextmanager
    def transaction(self) -> Generator[sqlite3.Connection]:
        """Everything inside happens, or nothing does."""
        with closing(self._connect()) as connection:
            connection.execute("BEGIN IMMEDIATE")
            try:
                yield connection
            except BaseException:
                connection.rollback()
                raise
            connection.commit()

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.path, timeout=5, isolation_level=None)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    def _upgrade(self, migrations: Sequence[Migration]) -> None:
        with closing(self._connect()) as connection:
            current: int = connection.execute("PRAGMA user_version").fetchone()[0]
        if current > len(migrations):
            raise StoreError(
                f"Dữ liệu tại {self.path} do bản Pertune mới hơn tạo ra. "
                "Hãy cập nhật Pertune rồi mở lại. Dữ liệu chưa bị thay đổi."
            )
        if current == len(migrations):
            return

        backup = self._back_up(current) if current else None
        try:
            with self.transaction() as connection:
                for statements in migrations[current:]:
                    for statement in statements:
                        connection.execute(statement)
                connection.execute(f"PRAGMA user_version = {len(migrations)}")
        except sqlite3.Error as error:
            where = f" Bản sao lưu: {backup}" if backup else ""
            raise StoreError(
                f"Không nâng cấp được dữ liệu ({error}). Dữ liệu cũ còn nguyên.{where}"
            ) from error

    def _back_up(self, version: int) -> Path:
        folder = self.data_dir / "backups"
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        return self._copy_to(folder / f"pertune-v{version}-{stamp}.db")

    def _copy_to(self, target: Path) -> Path:
        private_dir(target.parent)
        private_file(target)
        with closing(self._connect()) as source, closing(sqlite3.connect(target)) as copy:
            source.backup(copy)
        return target

    def back_up_today(self) -> Path | None:
        """One copy for every day on which Pertune was opened. None: today has one already."""
        day = datetime.now()
        target = self.data_dir / "backups" / f"pertune-day-{day:%Y%m%d}.db"
        if target.exists():
            return None
        # A copy that broke off halfway must not look like a finished one.
        half = target.with_suffix(".half")
        half.unlink(missing_ok=True)
        try:
            self._copy_to(half)
            half.replace(target)
        except sqlite3.Error as error:
            half.unlink(missing_ok=True)
            raise OSError(str(error)) from error
        for old in sorted((self.data_dir / "backups").glob("pertune-day-*.db"))[:-KEEP_DAYS]:
            old.unlink()
        return target

    def backups(self) -> list[Backup]:
        """Newest first."""
        found: list[Backup] = []
        for path in (self.data_dir / "backups").glob("pertune-*.db"):
            if match := BACKUP.fullmatch(path.name):
                size, changed = path.stat().st_size, path.stat().st_mtime
                found.append(Backup(path.name, changed, size, daily=match[1] == "day"))
        return sorted(found, key=lambda backup: backup.at, reverse=True)

    def _backup(self, name: str) -> Path | None:
        """Only names from the list, never a path."""
        known = {backup.name for backup in self.backups()}
        return self.data_dir / "backups" / name if name in known else None

    def delete_backup(self, name: str) -> bool:
        path = self._backup(name)
        if path:
            path.unlink()
        return path is not None

    def restore(self, name: str) -> bool:
        """Put a backup in place of what is there, which is backed up first."""
        path = self._backup(name)
        if path is None:
            return False
        with TemporaryDirectory(dir=self.data_dir) as folder:
            # Bringing an old version up to date happens on a copy, so the backup stays as it is.
            fresh = Path(folder)
            copyfile(path, fresh / "pertune.db")
            upgraded = Database(fresh, self._migrations)
            self._back_up(len(self._migrations))
            with closing(upgraded._connect()) as source, closing(self._connect()) as target:
                source.backup(target)
        return True

    def _tighten_backups(self) -> None:
        folder = self.data_dir / "backups"
        if folder.is_dir():
            private_dir(folder)
            for backup in folder.glob("pertune-*.db"):
                private_file(backup)
