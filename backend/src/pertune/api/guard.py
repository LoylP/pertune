"""Outermost ASGI layer: only this machine's own pages may talk to the app."""

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import PlainTextResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
        "font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; "
        "frame-ancestors 'none'"
    ),
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    # Always revalidate, so an updated app never shows an old page.
    "Cache-Control": "no-cache",
}


class LocalOnlyGuard:
    """Reject foreign Host/Origin and add security headers to every response.

    It wraps the whole application instead of being added as middleware, so
    responses to unhandled errors get the headers too.
    """

    def __init__(self, app: ASGIApp, port: int) -> None:
        self.app = app
        self.hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
        self.origins = {f"http://{host}" for host in self.hosts}

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "lifespan":
            await self.app(scope, receive, send)
            return
        if scope["type"] != "http":  # no WebSocket endpoints exist
            await send({"type": "websocket.close", "code": 1008})
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message).update(SECURITY_HEADERS)
            await send(message)

        app = self.app if self._is_local(Headers(scope=scope)) else self._reject
        await app(scope, receive, send_with_headers)

    def _is_local(self, headers: Headers) -> bool:
        hosts = headers.getlist("host")
        origins = headers.getlist("origin")
        return (
            len(hosts) == 1 and hosts[0] in self.hosts and all(o in self.origins for o in origins)
        )

    async def _reject(self, scope: Scope, receive: Receive, send: Send) -> None:
        await PlainTextResponse("Forbidden", status_code=403)(scope, receive, send)
