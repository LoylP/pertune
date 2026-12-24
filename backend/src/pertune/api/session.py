"""Only a browser opened by Pertune itself may use the API."""

import secrets
from threading import Lock

from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

HEADER = "X-Pertune-Session"
PUBLIC_API = {("GET", "/api/status"), ("POST", "/api/session")}


class Session:
    """A one-time launch code, exchanged for the token that lasts until Pertune stops."""

    def __init__(self) -> None:
        self.code = secrets.token_urlsafe(32)
        self._token = secrets.token_urlsafe(32)
        self._code_used = False
        self._lock = Lock()

    def exchange(self, code: str) -> str | None:
        with self._lock:
            if self._code_used or not _same(code, self.code):
                return None
            self._code_used = True
            return self._token

    def accepts(self, token: str | None) -> bool:
        return token is not None and _same(token, self._token)


class SessionGuard:
    """Protect everything under /api/ unless it is listed as public."""

    def __init__(self, app: ASGIApp, session: Session) -> None:
        self.app = app
        self.session = session

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        app = self.app if self._is_allowed(scope) else _unauthorized
        await app(scope, receive, send)

    def _is_allowed(self, scope: Scope) -> bool:
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            return True
        if (scope["method"], scope["path"]) in PUBLIC_API:
            return True
        return self.session.accepts(Headers(scope=scope).get(HEADER))


_unauthorized = JSONResponse({"detail": "no valid session"}, status_code=401)


def _same(given: str, expected: str) -> bool:
    return secrets.compare_digest(given.encode(), expected.encode())
