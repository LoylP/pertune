"""make update: take over the newest version, or keep the current one when anything fails.

The real data is only copied here. It changes when the user opens the new version, which
makes its own backup first.
"""

import subprocess
from pathlib import Path

from common import Stop, back_up, data_dir, nobody_else, run

REPO = Path(__file__).parents[1]


def git(*arguments: str) -> str:
    done = subprocess.run(
        ["git", *arguments], cwd=REPO, capture_output=True, text=True, check=False
    )
    if done.returncode:
        raise Stop(f"Git báo lỗi: {done.stderr.strip()}")
    return done.stdout.strip()


def make(*targets: str) -> bool:
    return subprocess.run(["make", "--no-print-directory", *targets], cwd=REPO).returncode == 0


def main() -> None:
    with nobody_else(data_dir()):
        if git("branch", "--show-current") != "main":
            raise Stop("Chỉ cập nhật được khi đang ở nhánh main. Chạy: git switch main")
        if git("status", "--porcelain"):
            raise Stop("Thư mục Pertune có file đang sửa dở. Hãy lưu hoặc bỏ thay đổi đó trước.")
        print("Đang xem có bản mới không…", flush=True)
        git("fetch", "--quiet", "origin", "main")
        old, new = git("rev-parse", "HEAD"), git("rev-parse", "origin/main")
        if old == new:
            print("Bạn đang dùng bản mới nhất.")
            return
        if git("merge-base", old, new) != old:
            raise Stop("Bản trên máy có thay đổi riêng, nên không tự cập nhật được.")

        backup = back_up(data_dir())
        if backup:
            print(f"Đã sao lưu dữ liệu: {backup}")
        try:
            git("merge", "--ff-only", "--quiet", new)
            print("Đang cài và mở thử bản mới trên bản sao dữ liệu…", flush=True)
            works = make("trial")
        except BaseException:
            _return_to(old)
            raise
        if not works:
            _return_to(old)
            raise Stop("Bản mới không chạy được, đã quay về bản cũ. Dữ liệu còn nguyên.")
        print("Đã cập nhật. Chạy make app để mở. Có gì mới:")
        print(git("log", "--no-merges", "--format=- %s", f"{old}..{new}"))


def _return_to(commit: str) -> None:
    # The folder was clean before, so there is nothing of the user's to lose.
    git("reset", "--quiet", "--keep", commit)
    if not make("setup", "web/dist/index.html"):
        print("Đã quay về bản cũ, nhưng chưa cài lại xong. Chạy make app để cài tiếp.")


if __name__ == "__main__":
    run(main)
