"""Where private data lives, readable by its owner only."""

import fcntl
import os
import sys
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from pertune.store.errors import StoreError


def default_data_dir() -> Path:
    if custom := os.environ.get("PERTUNE_DATA_DIR"):
        return Path(custom).expanduser().absolute()
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "pertune"
    return Path.home() / ".local" / "share" / "pertune"


def private_dir(path: Path) -> Path:
    try:
        path.mkdir(mode=0o700, parents=True, exist_ok=True)
        path.chmod(0o700)
    except OSError as error:
        raise StoreError(f"Không dùng được thư mục dữ liệu: {path}") from error
    return path


def private_file(path: Path) -> Path:
    """Create the file if needed. It is never readable by others, not even briefly."""
    try:
        os.close(os.open(path, os.O_CREAT | os.O_RDWR, 0o600))
        path.chmod(0o600)
    except OSError as error:
        raise StoreError(f"Không dùng được file dữ liệu: {path}") from error
    return path


@contextmanager
def only_user(data_dir: Path) -> Generator[None]:
    """One program at a time works with this data. `make update` and `make restore` ask too."""
    lock = private_file(private_dir(data_dir) / "pertune.lock")
    with lock.open("w") as file:
        try:
            fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise StoreError(
                "Pertune đang mở với dữ liệu này ở một cửa sổ khác. Hãy tắt nó trước."
            ) from None
        yield
