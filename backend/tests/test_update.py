"""make update and make restore, with a small made-up repository and a real database."""

import importlib.util
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from pertune.store import Database, StoreError, default_data_dir, only_user
from pertune.store.migrations import MIGRATIONS

SCRIPTS = Path(__file__).parents[2] / "scripts"
MAKEFILE = """
setup:
	@echo "setup $$(cat version)" >> "$(LOG)"
web/dist/index.html:
	@true
trial: setup
	@! grep -q broken version
"""


def git(folder: Path, *arguments: str) -> str:
    env = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_SYSTEM": os.devnull}
    who = ["-c", "user.name=Demo", "-c", "user.email=demo@example.invalid"]
    done = subprocess.run(
        ["git", *who, *arguments], cwd=folder, env=env, capture_output=True, text=True, check=True
    )
    return done.stdout.strip()


class Place:
    def __init__(self, folder: Path) -> None:
        self.origin, self.here, self.data = (folder / n for n in ("origin", "here", "data"))
        self.log = folder / "log"
        self.origin.mkdir()
        git(self.origin, "init", "--quiet", "--initial-branch=main")
        shutil.copytree(
            SCRIPTS, self.origin / "scripts", ignore=shutil.ignore_patterns("__pycache__")
        )
        (self.origin / "Makefile").write_text(MAKEFILE)
        (self.origin / ".gitignore").write_text("__pycache__/\n")
        self.publish("one")
        git(folder, "clone", "--quiet", str(self.origin), str(self.here))
        self.save("first")

    def publish(self, version: str) -> None:
        (self.origin / "version").write_text(version)
        git(self.origin, "add", "-A")
        git(self.origin, "commit", "--quiet", "-m", f"feat: {version}")

    def save(self, value: str) -> None:
        with Database(self.data).transaction() as db:
            db.execute("INSERT OR REPLACE INTO settings VALUES ('demo', ?)", (value,))

    def saved(self) -> str:
        with Database(self.data).transaction() as db:
            return db.execute("SELECT value FROM settings WHERE name = 'demo'").fetchone()[0]

    def run(self, script: str, typed: str = "") -> tuple[int, str]:
        done = subprocess.run(
            [sys.executable, str(self.here / "scripts" / f"{script}.py")],
            env={**os.environ, "PERTUNE_DATA_DIR": str(self.data), "LOG": str(self.log)},
            input=typed,
            capture_output=True,
            text=True,
            check=False,
        )
        return done.returncode, done.stdout + done.stderr

    def version(self) -> str:
        return (self.here / "version").read_text()

    def backups(self) -> list[Path]:
        return sorted((self.data / "backups").glob("*.db"))


@pytest.fixture
def place(tmp_path: Path) -> Place:
    return Place(tmp_path)


def test_a_working_version_is_taken_over(place: Place) -> None:
    assert "bản mới nhất" in place.run("update")[1]
    assert place.backups() == []
    place.publish("two")
    code, said = place.run("update")
    assert (code, place.version()) == (0, "two"), said
    assert "- feat: two" in said
    [backup] = place.backups()
    assert backup.stat().st_mode & 0o777 == 0o600


def test_a_broken_version_is_given_back(place: Place) -> None:
    before = git(place.here, "rev-parse", "HEAD")
    place.publish("broken")
    code, said = place.run("update")
    assert code == 1
    assert "quay về bản cũ" in said
    assert git(place.here, "rev-parse", "HEAD") == before
    assert git(place.here, "status", "--porcelain") == ""
    # The old version is installed again.
    assert place.log.read_text().splitlines() == ["setup broken", "setup one"]
    assert place.saved() == "first"


def test_nothing_happens_when_something_is_in_the_way(place: Place) -> None:
    place.publish("two")
    with only_user(place.data):
        assert "đang mở" in place.run("update")[1]
        assert "đang mở" in place.run("restore")[1]
    (place.here / "version").write_text("mine")
    assert "sửa dở" in place.run("update")[1]
    assert place.version() == "mine"
    git(place.here, "checkout", "--quiet", "version")
    git(place.here, "commit", "--quiet", "--allow-empty", "-m", "mine")
    assert "thay đổi riêng" in place.run("update")[1]
    git(place.here, "switch", "--quiet", "-c", "other")
    assert "nhánh main" in place.run("update")[1]
    assert (place.version(), place.backups()) == ("one", [])


def test_a_backup_comes_back_and_so_does_a_mistake(place: Place) -> None:
    assert "Chưa có" in place.run("restore")[1]
    place.publish("two")
    place.run("update")
    place.save("second")
    assert "Không đổi gì" in place.run("restore", "\n")[1]
    assert "Không đổi gì" in place.run("restore", "7\n")[1]
    assert "Không đổi gì" in place.run("restore", "1\nkhong\n")[1]
    assert place.saved() == "second"
    code, said = place.run("restore", "1\nco\n")
    assert code == 0, said
    assert place.saved() == "first"
    assert (place.data / "pertune.db").stat().st_mode & 0o777 == 0o600
    place.run("restore", "1\nco\n")
    assert place.saved() == "second"


def test_a_backup_from_an_older_version_still_opens(place: Place) -> None:
    shutil.rmtree(place.data)
    with Database(place.data, MIGRATIONS[:5]).transaction() as db:
        db.execute("INSERT INTO settings VALUES ('demo', 'ancient')")
    place.save("new")
    place.run("restore", "1\nco\n")
    assert place.saved() == "ancient"


def test_two_programs_do_not_share_the_data(tmp_path: Path) -> None:
    with only_user(tmp_path), pytest.raises(StoreError, match="đang mở"), only_user(tmp_path):
        pass
    with only_user(tmp_path):
        pass


@pytest.mark.parametrize("custom", [None, "~/somewhere"])
def test_scripts_and_app_agree_on_the_place(
    monkeypatch: pytest.MonkeyPatch, custom: str | None
) -> None:
    if custom:
        monkeypatch.setenv("PERTUNE_DATA_DIR", custom)
    else:
        monkeypatch.delenv("PERTUNE_DATA_DIR", raising=False)
    spec = importlib.util.spec_from_file_location("common", SCRIPTS / "common.py")
    assert spec and spec.loader
    common = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(common)
    assert common.data_dir() == default_data_dir()
