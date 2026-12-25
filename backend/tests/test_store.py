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


# Copies of the data


def test_one_backup_for_each_day(tmp_path: Path) -> None:
    database = with_note(tmp_path)
    made = database.back_up_today()
    assert made is not None
    assert (notes(made), mode(made)) == ([("keep me",)], 0o600)
    assert database.back_up_today() is None
    assert [backup.daily for backup in database.backups()] == [True]


def test_only_fourteen_days_are_kept_and_no_other_backup_goes(tmp_path: Path) -> None:
    with_note(tmp_path)
    database = Database(tmp_path, V2)
    folder = tmp_path / "backups"
    for day in range(10, 30):
        (folder / f"pertune-day-202001{day}.db").write_bytes(b"")
    database.back_up_today()
    daily = sorted(folder.glob("pertune-day-*.db"))
    assert (len(daily), daily[0].name) == (14, "pertune-day-20200117.db")
    assert len(list(folder.glob("pertune-v1-*.db"))) == 1


def test_a_full_disk_leaves_no_half_backup(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    database = with_note(tmp_path)

    def fail(self: Database, target: Path) -> Path:
        target.write_bytes(b"half")
        raise sqlite3.OperationalError("database or disk is full")

    monkeypatch.setattr(Database, "_copy_to", fail)
    (tmp_path / "backups").mkdir()
    with pytest.raises(OSError, match="full"):
        database.back_up_today()
    assert list((tmp_path / "backups").iterdir()) == []


def test_going_back_to_an_older_version_and_forth(tmp_path: Path) -> None:
    with_note(tmp_path)
    database = Database(tmp_path, V2)
    with database.transaction() as connection:
        connection.execute("UPDATE notes SET body = 'newer', title = 'x'")
    [old] = database.backups()
    assert database.restore(old.name)
    assert notes(database.path) == [("keep me", None)]
    newest = next(b for b in database.backups() if b.name != old.name)
    assert database.restore(newest.name)
    assert notes(database.path) == [("newer", "x")]
    assert not database.restore("../pertune.db")
    assert not database.delete_backup("../pertune.db")
    assert database.delete_backup(old.name)


def test_the_news_reader_keeps_every_row(tmp_path: Path) -> None:
    """Every table of the version before, with rows in it, is the same after the update."""
    query = "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    with Database(tmp_path, MIGRATIONS[:9]).transaction() as db:
        names: list[str] = [row["name"] for row in db.execute(query)]
    fill(tmp_path / "pertune.db", names)
    before = {name: rows_of(tmp_path / "pertune.db", name) for name in names}
    assert all(before.values())
    Database(tmp_path)
    assert {name: rows_of(tmp_path / "pertune.db", name) for name in names} == before


def rows_of(path: Path, table: str) -> list[tuple[object, ...]]:
    connection = sqlite3.connect(path)
    try:
        rows = connection.execute(f"SELECT * FROM {table}").fetchall()  # noqa: S608
        return sorted(rows, key=repr)
    finally:
        connection.close()


def fill(path: Path, tables: list[str]) -> None:
    """Two made-up rows in each table. References are not checked on this connection."""
    connection = sqlite3.connect(path)
    connection.execute("PRAGMA ignore_check_constraints = ON")
    values = {"INTEGER": (1, 2), "REAL": (1.5, 2.5), "TEXT": ("một", "hai")}
    for table in tables:
        columns = connection.execute(f"PRAGMA table_info({table})").fetchall()
        for n in range(2):
            row = [values[kind][n] for _, _, kind, *_ in columns]
            marks = ", ".join("?" * len(row))
            connection.execute(f"INSERT OR REPLACE INTO {table} VALUES ({marks})", row)  # noqa: S608
    connection.commit()
    connection.close()
