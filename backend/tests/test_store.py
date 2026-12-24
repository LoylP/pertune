import sqlite3
from pathlib import Path

import pytest

from pertune.store import Database, StoreError, default_data_dir
from pertune.store.migrations import MIGRATIONS

V1 = (("CREATE TABLE notes (body TEXT NOT NULL) STRICT",),)
V2 = (*V1, ("ALTER TABLE notes ADD COLUMN title TEXT",))
BROKEN = (*V1, ("ALTER TABLE notes ADD COLUMN title TEXT", "INSERT INTO missing VALUES (1)"))


def mode(path: Path) -> int:
    return path.stat().st_mode & 0o777


def with_note(folder: Path) -> Database:
    database = Database(folder, V1)
    with database.transaction() as connection:
        connection.execute("INSERT INTO notes VALUES ('keep me')")
    return database


def notes(path: Path) -> list[tuple[object, ...]]:
    connection = sqlite3.connect(path)
    try:
        return connection.execute("SELECT * FROM notes").fetchall()
    finally:
        connection.close()


def test_new_data_is_readable_by_its_owner_only(tmp_path: Path) -> None:
    database = Database(tmp_path / "deep" / "data")
    assert mode(database.data_dir) == 0o700
    assert mode(database.path) == 0o600


def test_loosened_permissions_are_tightened(tmp_path: Path) -> None:
    folder = tmp_path / "data"
    with_note(folder)
    Database(folder, V2)
    backup = next((folder / "backups").iterdir())
    for path in (folder, folder / "pertune.db", folder / "backups", backup):
        path.chmod(0o755)

    Database(folder, V2)

    assert mode(folder) == mode(folder / "backups") == 0o700
    assert mode(folder / "pertune.db") == mode(backup) == 0o600


def test_upgrade_keeps_data_and_leaves_a_backup(tmp_path: Path) -> None:
    path = with_note(tmp_path).path
    Database(tmp_path, V2)
    assert notes(path) == [("keep me", None)]
    backups = list((tmp_path / "backups").iterdir())
    assert len(backups) == 1
    assert notes(backups[0]) == [("keep me",)]
    assert mode(backups[0]) == 0o600


def test_opening_again_changes_nothing(tmp_path: Path) -> None:
    with_note(tmp_path)
    assert notes(Database(tmp_path, V1).path) == [("keep me",)]
    assert not (tmp_path / "backups").exists()


def test_failed_upgrade_leaves_the_old_data_untouched(tmp_path: Path) -> None:
    path = with_note(tmp_path).path
    with pytest.raises(StoreError, match="Bản sao lưu: .*pertune-v1-"):
        Database(tmp_path, BROKEN)
    assert notes(path) == [("keep me",)]
    assert notes(Database(tmp_path, V1).path) == [("keep me",)]


def test_data_from_a_newer_version_is_not_touched(tmp_path: Path) -> None:
    with_note(tmp_path)
    path = Database(tmp_path, V2).path
    before = path.read_bytes()
    with pytest.raises(StoreError, match="mới hơn"):
        Database(tmp_path, V1)
    assert path.read_bytes() == before


def test_transaction_is_undone_on_error(tmp_path: Path) -> None:
    database = with_note(tmp_path)
    with pytest.raises(RuntimeError), database.transaction() as connection:
        connection.execute("DELETE FROM notes")
        raise RuntimeError
    assert notes(database.path) == [("keep me",)]


def test_real_migrations_apply(tmp_path: Path) -> None:
    with Database(tmp_path).transaction() as connection:
        assert connection.execute("PRAGMA user_version").fetchone()[0] == len(MIGRATIONS)


def test_data_lives_outside_the_repo(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("PERTUNE_DATA_DIR", raising=False)
    repo = Path(__file__).parents[2]
    assert not default_data_dir().is_relative_to(repo)
    assert default_data_dir().name == "pertune"
