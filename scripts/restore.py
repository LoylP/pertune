"""make restore: bring back a backup. What is there now is backed up first."""

import os
import re
from datetime import datetime
from pathlib import Path

from common import Stop, back_up, copy_database, data_dir, nobody_else, run

SHOWN = 10


def backups(folder: Path) -> list[Path]:
    found = [
        path
        for path in (folder / "backups").glob("pertune-v*.db")
        if re.fullmatch(r"pertune-v\d+-\d{8}-\d{6}-\d+\.db", path.name)
    ]
    return sorted(found, key=lambda path: path.name.split("-", 2)[2], reverse=True)


def _when(path: Path) -> str:
    moment = datetime.strptime("-".join(path.stem.split("-")[2:4]), "%Y%m%d-%H%M%S")
    return moment.strftime("%H:%M ngày %d/%m/%Y")


def main() -> None:
    folder = data_dir()
    with nobody_else(folder):
        found = backups(folder)[:SHOWN]
        if not found:
            raise Stop("Chưa có bản sao lưu nào.")
        print("Các bản sao lưu, mới nhất trước:")
        for number, path in enumerate(found, 1):
            print(f"  {number}. {_when(path)}")
        answer = input("Lấy lại bản số mấy? Bấm Enter để thôi: ").strip()
        if not answer:
            print("Không đổi gì.")
            return
        if not answer.isdecimal() or not 1 <= int(answer) <= len(found):
            raise Stop("Không có bản số đó. Không đổi gì.")
        chosen = found[int(answer) - 1]
        print("Mọi thay đổi trong Pertune sau thời điểm đó sẽ không còn trong app.")
        if input(f"Gõ CO để lấy lại bản {_when(chosen)}: ").strip().upper() not in ("CO", "CÓ"):
            print("Không đổi gì.")
            return
        now = back_up(folder)
        fresh = folder / "restoring.db"
        fresh.unlink(missing_ok=True)
        copy_database(chosen, fresh)
        os.replace(fresh, folder / "pertune.db")
        print("Đã lấy lại. API key nằm trong kho khoá của máy nên không đổi theo.")
        if now:
            print("Bản vừa thay cũng đã được sao lưu. Đổi ý thì chạy lại make restore.")


if __name__ == "__main__":
    run(main)
