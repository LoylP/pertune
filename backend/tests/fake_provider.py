"""A pretend AI provider on this machine: OpenAI-style and Ollama-style answers."""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

GOOD_KEY = "good-key-7f3a"
ANSWER = "Vì không khí tán xạ ánh sáng xanh nhiều hơn."

OPENROUTER_MODELS = [
    {
        "id": "demo/paid",
        "name": "Demo Paid",
        "pricing": {"prompt": "0.000001", "completion": "0.000002"},
    },
    {"id": "demo/free", "name": "Demo Free", "pricing": {"prompt": "0", "completion": "0"}},
]


class FakeProvider(ThreadingHTTPServer):
    def __init__(self) -> None:
        super().__init__(("127.0.0.1", 0), _Handler)
        self.requests: list[tuple[str, str, Any]] = []
        threading.Thread(target=self.serve_forever, daemon=True).start()

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_port}"


class _Handler(BaseHTTPRequestHandler):
    server: FakeProvider  # pyright: ignore[reportIncompatibleVariableOverride]

    def log_message(self, format: str, *args: object) -> None:
        pass

    def do_GET(self) -> None:
        self._respond(None)

    def do_POST(self) -> None:
        self._respond(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))

    def _respond(self, body: Any) -> None:
        self.server.requests.append((self.command, self.path, body))
        key = self.headers.get("Authorization", "").removeprefix("Bearer ")
        area, _, path = self.path.removeprefix("/").partition("/")
        if area == "ollama":
            return self._json(200, self._ollama(path, body))
        if area == "redirect":
            self.send_response(302)
            self.send_header("Location", f"{self.server.url}/stolen/{path}")
            self.send_header("Content-Length", "0")
            return self.end_headers()
        if area == "huge":
            return self._json(200, {"data": ["x" * 2000]})
        if area == "error":
            return self._json(500, {"error": f"key {key} crashed"})
        if area == "busy":
            return self._json(429, {"error": key})
        if area == "drop":
            return self.connection.close()
        if key != GOOD_KEY and path != "models":
            return self._json(401, {"error": f"wrong key: {key}"})
        if area == "gemini" and key != GOOD_KEY:
            return self._json(
                400, {"error": {"message": f"Please pass a valid API key, not {key}"}}
            )
        if path == "models":
            models = OPENROUTER_MODELS if area == "openrouter" else [{"id": "demo-model"}]
            return self._json(200, {"data": models})
        if path == "key":
            return self._json(200, {"data": {"limit": None}})
        return self._json(
            200, completion(f"{ANSWER} {key}", cost=0.00002 if area == "openrouter" else None)
        )

    def _ollama(self, path: str, body: Any) -> Any:
        if path == "api/tags":
            return {"models": [{"name": "local:4b"}, {"name": "far:big"}, {"name": "gone:cloud"}]}
        if path == "api/show":
            remote = {"remote_host": "https://ollama.com"} if body["model"] == "far:big" else {}
            return {"model_info": {"size": 1}, **remote}
        return completion(ANSWER)

    def _json(self, status: int, data: Any) -> None:
        raw = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


def completion(text: str, cost: float | None = None) -> dict[str, Any]:
    usage: dict[str, Any] = {"prompt_tokens": 20, "completion_tokens": 10, "total_tokens": 30}
    if cost is not None:
        usage["cost"] = cost
    return {"choices": [{"message": {"content": text}, "finish_reason": "stop"}], "usage": usage}
