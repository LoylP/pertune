"""Command that starts Pertune on this machine and opens it in the browser."""

import os
import socket
import sys
import threading
import webbrowser
from pathlib import Path

import uvicorn

from pertune.api.app import create_app
from pertune.api.guard import LocalOnlyGuard

HOST = "127.0.0.1"
DEFAULT_PORT = 4747
WEB_DIR = Path(__file__).parents[4] / "web" / "dist"


class StartupError(Exception):
    """A problem the user can fix. The message is shown as is."""


def read_port() -> int:
    raw = os.environ.get("PERTUNE_PORT", str(DEFAULT_PORT))
    if not raw.isdecimal() or not 1024 <= int(raw) <= 65535:
        raise StartupError(f"PERTUNE_PORT phải là số từ 1024 đến 65535, đang là: {raw}")
    return int(raw)


def bind(port: int) -> socket.socket:
    busy = StartupError(
        f"Cổng {port} đang có chương trình khác dùng.\n"
        f"- Nếu Pertune đã mở sẵn: vào http://{HOST}:{port}\n"
        f"- Nếu không: chạy với cổng khác, ví dụ PERTUNE_PORT={port + 1} make app"
    )
    # macOS lets us bind 127.0.0.1 even when another program listens on every
    # address, so look for an existing listener first.
    with socket.socket() as probe:
        probe.settimeout(1)
        if probe.connect_ex((HOST, port)) == 0:
            raise busy
    listener = socket.socket()
    listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        listener.bind((HOST, port))
    except OSError as error:
        listener.close()
        raise busy from error
    return listener


class Server(uvicorn.Server):
    """Announce the address, and open the browser, only once it really works."""

    async def startup(self, sockets: list[socket.socket] | None = None) -> None:
        await super().startup(sockets)
        if not self.started:
            return
        url = f"http://{HOST}:{self.config.port}"
        print(f"Pertune đang chạy tại {url}\nBấm Ctrl+C để dừng.", flush=True)
        if not os.environ.get("PERTUNE_NO_BROWSER"):
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()


def run() -> None:
    port = read_port()
    if not (WEB_DIR / "index.html").is_file():
        raise StartupError("Chưa có giao diện. Chạy `make app` ở thư mục gốc của repo.")
    config = uvicorn.Config(
        LocalOnlyGuard(create_app(WEB_DIR), port),
        host=HOST,
        port=port,
        log_level="warning",
        proxy_headers=False,
        server_header=False,
        timeout_graceful_shutdown=2,
    )
    with bind(port) as listener:
        Server(config).run(sockets=[listener])


def main() -> None:
    try:
        run()
    except StartupError as error:
        sys.exit(str(error))
    except KeyboardInterrupt:
        print("\nĐã dừng Pertune.")
