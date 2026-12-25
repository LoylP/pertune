"""Ways to go about a task: the letter, what the answer may say, and words to search with."""

import re
import unicodedata
from collections.abc import Collection, Sequence
from dataclasses import dataclass

from pertune.assist.lines import Letter, cells, has_link
from pertune.capture import plain

MOST_WAYS, MOST_QUESTIONS = 3, 2
LONGEST = 500
SYSTEM = """Bạn gợi ý hướng giải quyết cho một việc của người dùng. \
Viết bằng {language}, câu ngắn, từ thường dùng.

Nếu đủ thông tin, viết tối đa 3 hướng khác hẳn nhau, hướng nên thử trước đứng đầu.
Mỗi hướng một dòng:
hướng | tên hướng | vì sao hợp với việc này | bước đầu tiên | điều cần cẩn thận

- Tên hướng: dưới 10 từ, bắt đầu bằng động từ.
- Vì sao hợp: một đến hai câu, bám vào chi tiết người dùng đã ghi.
- Bước đầu tiên: một hành động cụ thể, bắt đầu bằng động từ, làm được ngay trong 30 phút.
- Điều cần cẩn thận: một câu về rủi ro hoặc khi nào hướng này không hợp.

Sau các hướng, viết một dòng để tìm tài liệu:
tìm | một cụm 2 đến 3 từ tiếng Anh, không dấu phẩy, không có tên riêng

Nếu việc ghi quá ngắn để gợi ý cho trúng, đừng đoán. Khi đó chỉ viết tối đa 2 dòng:
hỏi | một câu hỏi mà câu trả lời sẽ đổi hẳn gợi ý

Quy tắc:
- Không viết địa chỉ web, không nêu tên bài viết hoặc nghiên cứu, không nói "theo nghiên cứu".
- Không bịa con số.
- Không viết gì khác ngoài các dòng trên."""


@dataclass(frozen=True)
class Way:
    title: str
    why: str
    step: str
    careful: str


@dataclass(frozen=True)
class Question:
    text: str


@dataclass(frozen=True)
class Query:
    text: str


def letter(rows: Sequence[tuple[str, str]], language: str) -> Letter:
    """`rows` are what the user sees and may leave out: a name, and what it says."""
    text = "\n".join(f"{name}: {' '.join(said.split())}" for name, said in rows)
    return Letter(SYSTEM.replace("{language}", language), text, most=2500, usual=550)


class Answers:
    """Reads the lines one by one, and stops at as many as there may be."""

    def __init__(self) -> None:
        self._count: dict[type, int] = {}

    def read_line(self, line: str) -> Way | Question | Query | None:
        word = line.strip().strip("|").split("|")[0].strip().casefold()
        found = cells(line, 5 if word == "hướng" else 2)
        if found is None or has_link(line) or any(len(cell) > LONGEST for cell in found):
            return None
        if word == "hướng":
            return self._up_to(MOST_WAYS, Way(*found[1:]))
        if word == "hỏi":
            return self._up_to(MOST_QUESTIONS, Question(found[1]))
        return self._up_to(1, Query(found[1].split(",")[0].strip())) if word == "tìm" else None

    def _up_to[T](self, most: int, one: T) -> T | None:
        count = self._count[type(one)] = self._count.get(type(one), 0) + 1
        return one if count <= most else None


TITLES = re.compile(r"^(?:anh|chị|cô|chú|bác|em|bạn|thầy|sếp)\s+", re.IGNORECASE)
# "Học" without its accent is in "ad hoc", so short names are compared as they are.
SHORT = 3


def without_names(query: str, names: Collection[str]) -> tuple[str, list[str]]:
    """The query without people, spaces and projects that Pertune knows, and what was taken out."""
    query = unicodedata.normalize("NFC", query)
    known = {unicodedata.normalize("NFC", name).strip() for name in names}
    known |= {TITLES.sub("", name) for name in known}
    removed: list[str] = []
    for name in sorted(known - {""}, key=len, reverse=True):
        same = str.casefold if len(plain(name)) <= SHORT else plain
        wanted = re.compile(rf"(?<!\w){re.escape(same(name))}(?!\w)")
        while found := wanted.search(same(query)):
            removed.append(name)
            query = f"{query[: found.start()]} {query[found.end() :]}"
    return " ".join(query.split()), list(dict.fromkeys(removed))
