"""Where private data lives, readable by its owner only."""

import os
import sys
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
