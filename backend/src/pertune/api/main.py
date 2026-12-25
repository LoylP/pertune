"""Command that starts Pertune on this machine and opens it in the browser."""

import os
import socket
import sys
import threading
import webbrowser
from contextlib import suppress
from pathlib import Path

import uvicorn

from pertune.api.app import create_app, protect
from pertune.api.pipelines import Pipelines
from pertune.api.session import Session
from pertune.collect import Collector
from pertune.llm import ClaudeCode, KeyStore, system_backend
from pertune.store import Database, StoreError, default_data_dir, only_user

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

    def __init__(self, config: uvicorn.Config, code: str) -> None:
        super().__init__(config)
        self.code = code

    async def startup(self, sockets: list[socket.socket] | None = None) -> None:
        await super().startup(sockets)
        if not self.started:
            return
        url = f"http://{HOST}:{self.config.port}"
        # Browsers never send the part after "#" to a server, so the code stays out of requests.
        launch_url = f"{url}/#code={self.code}"
        print(
            f"Pertune đang chạy tại {url}\n"
            f"Nếu trình duyệt không tự mở, dùng link này, chỉ dùng được một lần:\n{launch_url}\n"
            "Bấm Ctrl+C để dừng.",
            flush=True,
        )
        if not os.environ.get("PERTUNE_NO_BROWSER"):
            threading.Thread(target=webbrowser.open, args=(launch_url,), daemon=True).start()


def run() -> None:
    port = read_port()
    if not (WEB_DIR / "index.html").is_file():
        raise StartupError("Chưa có giao diện. Chạy `make app` ở thư mục gốc của repo.")
    # Holding the port first means a second Pertune never touches the database.
    with bind(port) as listener, only_user(default_data_dir()):
        database = Database(default_data_dir())
        try:
            database.back_up_today()
        except (OSError, StoreError):
            # Settings say so too. Not a reason to keep the user from their tasks.
            print("Hôm nay chưa sao lưu được dữ liệu. Kiểm tra dung lượng ổ đĩa.", flush=True)
        session = Session()
        pipelines = Pipelines(database, Collector())
        keys = KeyStore(system_backend())
        app = create_app(database, keys, session, WEB_DIR, pipelines, ClaudeCode())
        config = uvicorn.Config(
            protect(app, session, port),
            host=HOST,
            port=port,
            log_level="warning",
            proxy_headers=False,
            server_header=False,
            timeout_graceful_shutdown=2,
        )
        if not os.environ.get("PERTUNE_NO_AUTORUN"):
            pipelines.start()
        try:
            Server(config, session.code).run(sockets=[listener])
        finally:
            # Claude Code first: it must not outlive Pertune.
            app.state.close()
            pipelines.stop()


def main() -> None:
    try:
        # Depending on timing, Ctrl+C ends the server with or without KeyboardInterrupt.
        with suppress(KeyboardInterrupt):
            run()
    except (StartupError, StoreError) as error:
        sys.exit(str(error))
    print("\nĐã dừng Pertune.")
