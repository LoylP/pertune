"""A pretend AI provider on this machine: OpenAI-style and Ollama-style answers."""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from pertune.cards.write.grade import CARD_CASES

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

OPENAI_MODELS = [{"id": "demo-model"}, {"id": "demo-embed"}, {"id": "demo-new"}]
PRICES = {
    "openai": {
        # Must never become the address a key is sent to.
        "api": "https://evil.example",
        "models": {
            "demo-model": {
                "modalities": {"output": ["text"]},
                "cost": {"input": 1, "output": 2, "tiers": [{"input": 3, "output": 4}]},
            },
            "demo-embed": {"modalities": {"output": ["text"]}, "cost": {"input": 1, "output": 0}},
        },
    }
}
# These answer anyone who asks for the model list.
LIST_IS_PUBLIC = {"openrouter", "nvidia", "custom"}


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
        path, _, query = path.partition("?")
        if area == "prices":
            assert not key
            return self._json(200, PRICES)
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
        if key != GOOD_KEY and area not in LIST_IS_PUBLIC:
            return self._json(401, {"error": f"wrong key: {key}"})
        if path == "models":
            models = {"openrouter": OPENROUTER_MODELS, "openai": OPENAI_MODELS}.get(
                area, [{"id": "demo-model"}]
            )
            if area == "anthropic" and query != "limit=1000":
                models = []  # the real one sends only the first page
            return self._json(200, models if area == "together" else {"data": models})
        if path == "key":
            return self._json(200, {"data": {"limit": None}})
        if area == "openai" and "max_completion_tokens" not in body:
            return self._json(400, {"error": "Unsupported parameter: 'max_tokens'"})
        return self._json(
            200, completion(f"{ANSWER} {key}", cost=0.00002 if area == "openrouter" else None)
        )

    def _ollama(self, path: str, body: Any) -> Any:
        if path == "api/tags":
            return {"models": [{"name": "local:4b"}, {"name": "far:big"}, {"name": "gone:cloud"}]}
        if path == "api/show":
            remote = {"remote_host": "https://ollama.com"} if body["model"] == "far:big" else {}
            return {"model_info": {"size": 1}, **remote}
        return completion(answer(body["messages"][-1]["content"]))

    def _json(self, status: int, data: Any) -> None:
        raw = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


def answer(prompt: str) -> str:
    """Writes cards well enough to pass, finds no stories, and talks about the sky otherwise."""
    if "<trang>" in prompt:
        return field_answer(prompt)
    if "<tin>" in prompt:
        return '{"stories": []}'
    if "<tai_lieu>" not in prompt:
        return ANSWER
    case = next((c for c in CARD_CASES if c["title"] in prompt), None)
    known = ", ".join(some[0] for some in case["must"]) if case else "một tin công khai"
    return json.dumps(
        {
            "title": f"Bản tiếng Việt: {known}",
            "line": f"Bài này nói về {known}, đáng để đọc.",
            "short": "Đáng để đọc",
            "hook": "Miễn phí",
            "hook_note": "Ai cũng tải được",
            "value": "Bạn có thể thử ngay trên máy của mình.",
            "points": ["Model **chạy trên máy**.", "Đọc **bài gốc** để biết thêm.", "Có 777 lỗi."],
            "facts": [{"name": "Ai làm", "value": "Demo Lab"}],
            "keywords": ["Sao Mai"],
            "kind": "model",
            "other": {
                "title": "The same news in English",
                "line": "What the article says, in one line.",
                "value": "You can try it on your own computer.",
                "points": ["A model that **runs at home**.", "Read the **article** for more."],
            },
        }
    )


def both(vietnamese: str, english: str) -> dict[str, str]:
    return {"vi": vietnamese, "en": english}


def field_answer(prompt: str) -> str:
    """First the list of problems, then one problem at a time. Both from the first page."""
    if '"verdict"' in prompt:
        return json.dumps(
            {
                "name": both("Ngành thử", "Demo trade"),
                "verdict": both(
                    "AI đọc giấy tờ giỏi, còn quyết định thì vẫn là việc của bạn.",
                    "AI reads paperwork well, the decisions stay with you.",
                ),
                "words": ["demo trade", "paperwork"],
                "problems": [
                    {
                        "title": both("Đọc giấy tờ", "Read the paperwork"),
                        "about": both("Tìm đúng dòng cần xem.", "Find the line that matters."),
                        "pages": [1],
                        "known": None,
                    }
                ],
            }
        )
    return json.dumps(
        {
            "ready": "now",
            "hook": both("Đọc hộ bạn", "Reads for you"),
            "hook_note": both("Bạn chỉ kiểm lại", "You only check"),
            "advice": both("Thử với một tập giấy tờ cũ trước.", "Try it on old paperwork first."),
            "good": [both("Tìm điều khoản trong tập dài.", "Finds clauses in long documents.")],
            "careful": [both("Hay bỏ sót bảng.", "Often misses tables.")],
            "ways": [
                {
                    "title": both("Hỏi trên tài liệu của bạn", "Ask your own documents"),
                    "when": both("Khi tập giấy dài", "When the paperwork is long"),
                    "steps": [
                        both("Gom giấy tờ vào một chỗ.", "Put the paperwork in one place."),
                        both("Đặt câu hỏi kèm số trang.", "Ask, and ask for page numbers."),
                        both("Mở trang đó để kiểm.", "Open that page and check."),
                    ],
                    "tools": [
                        {"name": "Tool Nobody Mentioned", "note": both("Bịa", "Made up")},
                    ],
                    "skill": "document",
                    "evidence": [
                        {
                            "page": 1,
                            "level": "project",
                            "says": both("Một nhóm đã thử với giấy tờ thật.", "One team tried it."),
                        }
                    ],
                }
            ],
        }
    )


def completion(text: str, cost: float | None = None) -> dict[str, Any]:
    usage: dict[str, Any] = {"prompt_tokens": 20, "completion_tokens": 10, "total_tokens": 30}
    if cost is not None:
        usage["cost"] = cost
    return {"choices": [{"message": {"content": text}, "finish_reason": "stop"}], "usage": usage}
