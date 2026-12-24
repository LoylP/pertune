"""Start the real command in its own process, the way a user does."""

import os
import signal
import socket
import subprocess
import sys
import time
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

import httpx
import pytest

from pertune.api import main

START = (
    "import sys; from pathlib import Path; from pertune.api import main;"
    "main.WEB_DIR = Path(sys.argv[1]); main.main()"
)


@pytest.fixture
def web_dir(tmp_path: Path) -> Path:
    (tmp_path / "index.html").write_text("<title>Pertune</title>")
    return tmp_path


@pytest.fixture
def port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


@contextmanager
def pertune(web_dir: Path, port: int) -> Generator[subprocess.Popen[str]]:
    process = subprocess.Popen(
        [sys.executable, "-c", START, str(web_dir)],
        env={
            **os.environ,
            "PERTUNE_PORT": str(port),
            "PERTUNE_NO_BROWSER": "1",
            "PERTUNE_NO_AUTORUN": "1",
            "PERTUNE_DATA_DIR": str(web_dir / "data"),
        },
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    try:
        yield process
    finally:
        process.kill()
        process.communicate()


def wait_until_ready(port: int) -> None:
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        try:
            httpx.get(f"http://127.0.0.1:{port}/api/status", trust_env=False)
            return
        except httpx.TransportError:
            time.sleep(0.05)
    pytest.fail("Pertune did not start")


def test_serves_the_page_then_stops_and_frees_the_port(web_dir: Path, port: int) -> None:
    with pertune(web_dir, port) as process:
        wait_until_ready(port)
        page = httpx.get(f"http://127.0.0.1:{port}/", trust_env=False)
        assert "<title>Pertune</title>" in page.text

        process.send_signal(signal.SIGINT)
        output, errors = process.communicate(timeout=10)

    assert process.returncode == 0
    assert f"http://127.0.0.1:{port}/#code=" in output
    assert (web_dir / "data" / "pertune.db").is_file()
    assert "Đã dừng Pertune." in output
    assert errors == ""
    main.bind(port).close()


@pytest.mark.parametrize("address", ["127.0.0.1", "0.0.0.0"])  # noqa: S104
def test_busy_port_is_explained(web_dir: Path, port: int, address: str) -> None:
    with socket.socket() as other:
        other.bind((address, port))
        other.listen()
        with pertune(web_dir, port) as process:
            _, errors = process.communicate(timeout=15)

    assert process.returncode != 0
    assert f"Cổng {port} đang có chương trình khác dùng" in errors
    assert "PERTUNE_PORT=" in errors
    assert "Traceback" not in errors


def test_two_apps_do_not_share_the_data(web_dir: Path, port: int) -> None:
    with pertune(web_dir, port):
        wait_until_ready(port)
        with main.bind(0) as free:
            other = free.getsockname()[1]
        with pertune(web_dir, other) as second:
            _, errors = second.communicate(timeout=15)
    assert second.returncode != 0
    assert "Pertune đang mở với dữ liệu này" in errors
    assert "Traceback" not in errors


def test_listens_on_loopback_only(port: int) -> None:
    with main.bind(port) as listener:
        assert listener.getsockname() == ("127.0.0.1", port)


@pytest.mark.parametrize("value", ["abc", "80", "70000", ""])
def test_invalid_port_is_explained(monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    monkeypatch.setenv("PERTUNE_PORT", value)
    with pytest.raises(main.StartupError, match="PERTUNE_PORT"):
        main.read_port()


def test_missing_interface_is_explained(tmp_path: Path, port: int) -> None:
    with pertune(tmp_path, port) as process:
        _, errors = process.communicate(timeout=15)
    assert process.returncode != 0
    assert "make app" in errors
    assert "Traceback" not in errors


def test_unreadable_data_is_explained(web_dir: Path, port: int) -> None:
    (web_dir / "data").mkdir()
    (web_dir / "data" / "pertune.db").write_bytes(b"not a database" * 100)
    with pertune(web_dir, port) as process:
        _, errors = process.communicate(timeout=15)
    assert process.returncode != 0
    assert "Không đọc được dữ liệu" in errors
    assert "Traceback" not in errors
