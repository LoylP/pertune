"""Pretend news sites and rankings on this machine, made from fixtures/."""

import gzip
import re
import threading
import time
from collections.abc import Callable
from email.utils import formatdate
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

FIXTURES = Path(__file__).parents[2] / "fixtures"
FORMATS: dict[str, Callable[[float], str]] = {
    "hours": formatdate,
    "iso": lambda t: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(t)),
    "unix": lambda t: str(int(t)),
}


def fixture(name: str) -> bytes:
    """A fixture with its times filled in relative to now."""

    def fill(mark: re.Match[str]) -> str:
        if mark[1] == "day":
            return time.strftime("%Y-%m-%d", time.gmtime(time.time() - 86400 * int(mark[2])))
        return FORMATS[mark[1]](time.time() - 3600 * int(mark[2]))

    if name.endswith(".png"):
        return (FIXTURES / name).read_bytes()
    text = (FIXTURES / name).read_text(encoding="utf-8")
    return re.sub(r"\{\{(\w+):(-?\d+)\}\}", fill, text).encode()


class FakeSite(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self) -> None:
        super().__init__(("127.0.0.1", 0), _Handler)
        self.requests: list[tuple[str, dict[str, str]]] = []
        self.closing = threading.Event()
        threading.Thread(target=self.serve_forever, daemon=True).start()

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_port}"

    def paths(self) -> list[str]:
        return [path for path, _ in self.requests]


class _Handler(BaseHTTPRequestHandler):
    server: FakeSite  # pyright: ignore[reportIncompatibleVariableOverride]

    def log_message(self, format: str, *args: object) -> None:
        pass

    def do_GET(self) -> None:
        self.server.requests.append((self.path, {k.lower(): v for k, v in self.headers.items()}))
        path = self.path.split("?")[0]
        match path:
            case "/hang":
                self.server.closing.wait(30)
            case "/crash":
                self._send(500, b"secret details")
            case "/closed":
                self._send(403, b"")
            case "/moved":
                self._send(301, b"", Location="/site/rss.xml")
            case "/inside":
                self._send(302, b"", Location="http://127.0.0.1:9/private")
            case "/inside-https":
                self._send(302, b"", Location="https://localhost:9/private")
            case "/unencrypted":
                self._send(302, b"", Location="http://news.invalid/")
            case "/loop":
                self._send(302, b"", Location="/loop")
            case "/huge":
                self._send(200, b"x" * 9_000_000)
            case "/bomb":
                packed = gzip.compress(b"x" * 9_000_000)
                self._send(200, packed, **{"Content-Encoding": "gzip"})
            case "/not-a-picture":
                self._send(200, b'<meta property="og:image" content="/site/article.html"><p>x</p>')
            case "/packed":
                self._send(200, gzip.compress(fixture("rss.xml")), **{"Content-Encoding": "gzip"})
            case "/tagged":
                same = self.headers.get("If-None-Match") == '"v1"'
                self._send(304 if same else 200, b"" if same else fixture("rss.xml"), ETag='"v1"')
            case "/empty":
                self._send(200, b'<rss version="2.0"><channel><title>Empty</title></channel></rss>')
            case _:
                name = path.removeprefix("/site/")
                if path.startswith("/site/") and (FIXTURES / name).is_file():
                    self._send(200, fixture(name))
                else:
                    self._send(404, b"not here")

    def _send(self, status: int, body: bytes, **headers: str) -> None:
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        for name, value in headers.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)
