"""Pretends to be the claude program: the same arguments and the same lines, but no Internet.

Its first argument is a file. The word in it says how to behave, so that a running app can be told
to change. A file next to it gets everything it was started with, and another may hold the answer.
"""

import json
import os
import re
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any


def say(event: dict[str, Any]) -> None:
    print(json.dumps(event), flush=True)


def piece(text: str) -> None:
    delta = {"type": "text_delta", "text": text}
    say({"type": "stream_event", "event": {"type": "content_block_delta", "delta": delta}})


def finish(**more: Any) -> None:
    say(
        {
            "type": "result", "is_error": False, "total_cost_usd": 0.0123,
            "usage": {
                "input_tokens": 100, "cache_creation_input_tokens": 700,
                "cache_read_input_tokens": 0, "output_tokens": 200,
            },
        }
        | more
    )  # fmt: skip


def split(text: str) -> list[str]:
    """Tells what a sentence is about by its first words, which is enough for made-up notes."""
    lines: list[str] = []
    for number, sentence in re.findall(r"^(\d+)\. (.+)$", text, re.MULTILINE):
        small = sentence.lower()
        words = sentence.rstrip(".!?")
        if "?" in sentence or "chưa biết" in small:
            lines.append(f"{number} | còn hỏi | {words}")
        elif "chốt" in small:
            lines.append(f"{number} | đã chốt | {words}")
        elif "lệch" in small or "hỏng" in small:
            lines.append(f"{number} | vấn đề | {words}")
        elif "chào" not in small:
            lines.append(f"{number} | việc | {words}")
    return lines


def news(text: str) -> list[str]:
    lines: list[str] = []
    pages = re.findall(r"^([TC]\d+)\. (.+)$", text, re.MULTILINE)
    for code, title in re.findall(r"^(V\d+)\. (.+)$", text, re.MULTILINE):
        words = {word for word in title.lower().split() if len(word) > 3}
        for page, about in pages:
            if len(words & set(about.lower().split())) >= 1:
                lines.append(f"{code} | {page} | Dùng được cho đúng việc này. | Đọc và thử 15 phút")
                break
    if found := re.search(r"Viết lại tiêu đề:\n(.+)", text):
        lines += [f"{code} | Tiêu đề tiếng Việt của {code}" for code in found[1].split(", ")]
    return lines


def solve(text: str) -> list[str]:
    if len(text) < 40:
        return [
            "hỏi | Lệch ở một mã hàng hay nhiều mã?",
            "hỏi | Phần mềm có xem lại được lịch sử sửa không?",
        ]
    return [
        "hướng | Dò lại phiếu nhập tay | Lỗi gõ thường nằm ở vài phiếu. | Lọc phiếu nhập tay "
        "tuần trước | Đừng sửa số khi chưa tìm ra phiếu sai.",
        "hướng | Đếm lại riêng mã bị lệch | Không cần chờ kiểm cả kệ. | Lấy danh sách mã lệch | "
        "Tạm dừng xuất nhập trong lúc đếm.",
        "hướng | Chặn lỗi từ lần sau | Thêm người đọc lại phiếu. | Viết ba dòng quy định | "
        "Không sửa được số đang lệch.",
        "tìm | Minh inventory discrepancy",
    ]


def main() -> None:
    modes = Path(sys.argv[1])
    arguments = sys.argv[2:]
    mode = modes.read_text().strip() if modes.exists() else ""
    if arguments == ["--version"]:
        print("9.9.9 (Claude Code)")
        return
    if arguments == ["auth", "status"]:
        signed_in = mode != "signed-out"
        print(json.dumps({"loggedIn": signed_in, "authMethod": "claude.ai"}, indent=2))
        sys.exit(not signed_in)

    text = sys.stdin.read()
    child = None
    if mode == "stubborn":
        # Ignores being asked, and has a child of its own.
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    seen = {
        "arguments": arguments, "text": text, "env": sorted(os.environ), "folder": os.listdir(),
        "pid": os.getpid(), "child": child.pid if child else None,
        "key": os.environ.get("ANTHROPIC_API_KEY"),
    }  # fmt: skip
    with modes.with_suffix(".seen").open("a") as file:
        file.write(json.dumps(seen) + "\n")

    tools = ["Bash"] if mode == "tools" else []
    say({"type": "system", "subtype": "init", "tools": tools})
    if mode == "odd":
        print("Something else entirely")
        return
    if mode == "plan-limit":
        finish(is_error=True, api_error_status=429, result="You've hit your limit")
        return
    if mode == "signed-out":
        finish(is_error=True, api_error_status=None, result="Not logged in. Please run /login")
        return
    if mode == "error":
        finish(is_error=True, api_error_status=500, result="overloaded")
        return
    system = arguments[arguments.index("--system-prompt") + 1]
    job = split if "tách ghi chú" in system else news if "bản tin" in system else solve
    lines = modes.with_suffix(".answer")
    answer = lines.read_text().splitlines() if lines.exists() else job(text)
    for number, line in enumerate(answer):
        if mode in ("slow", "stubborn") and number == 2:
            time.sleep(60)
        if mode == "steady":
            time.sleep(0.6)
        # In pieces that do not end where a line ends.
        piece(line[:7])
        piece(line[7:] + "\n")
    finish()


if __name__ == "__main__":
    main()
