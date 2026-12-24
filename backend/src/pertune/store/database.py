"""The main database: opening, upgrading, and short transactions."""

import sqlite3
from collections.abc import Generator, Sequence
from contextlib import closing, contextmanager
from datetime import datetime
from pathlib import Path

from pertune.store.errors import StoreError
from pertune.store.files import private_dir, private_file
from pertune.store.migrations import MIGRATIONS, Migration


class Database:
    def __init__(self, data_dir: Path, migrations: Sequence[Migration] = MIGRATIONS) -> None:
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
        folder = private_dir(self.data_dir / "backups")
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        target = private_file(folder / f"pertune-v{version}-{stamp}.db")
        with closing(self._connect()) as source, closing(sqlite3.connect(target)) as copy:
            source.backup(copy)
        return target

    def _tighten_backups(self) -> None:
        folder = self.data_dir / "backups"
        if folder.is_dir():
            private_dir(folder)
            for backup in folder.glob("pertune-v*.db"):
                private_file(backup)
