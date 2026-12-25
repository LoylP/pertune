"""One thing on every line, so that whole lines are of use even when the answer is cut short."""

import re
from dataclasses import dataclass

from pertune.capture import plain

LINK = re.compile(
    r"https?:|\bwww\.|\b[\w-]+\.(?:com|net|org|io|dev|ai|app|co|vn|info|xyz|me|ly|gg|sh|tk|ru|cn)\b",
    re.IGNORECASE,
)
WORD = re.compile(r"[^\W\d_]+(?:[-'’][^\W\d_]+)*")
NUMBER = re.compile(r"\d+")


@dataclass(frozen=True)
class Letter:
    """Everything one call sends: the standing orders of Pertune, and what the user sees."""

    system: str
    text: str
    # Room for the longest answer that makes sense, and how long one usually is. In tokens.
    most: int
    usual: int


class Lines:
    """Puts pieces of text together into lines."""

    def __init__(self) -> None:
        self._rest = ""

    def add(self, piece: str) -> list[str]:
        *whole, self._rest = (self._rest + piece).split("\n")
        return [line for line in whole if line.strip()]

    def end(self) -> list[str]:
        """The last line, once nothing more can come."""
        rest, self._rest = self._rest, ""
        return [rest] if rest.strip() else []


def cells(line: str, count: int) -> list[str] | None:
    """The parts between the bars. None when there are not as many as there should be."""
    found = [cell.strip() for cell in line.strip().strip("|").split("|")]
    return found if len(found) == count and all(found) else None


def has_link(*texts: str) -> bool:
    return any(LINK.search(text) for text in texts)


def new_facts(text: str, source: str, people: tuple[str, ...] = ()) -> bool:
    """Whether the text has a number or a name that the source has not."""
    numbers = set(NUMBER.findall(source))
    if any(number not in numbers for number in NUMBER.findall(text)):
        return True
    there = set(plain(source).split()) | {plain(word) for word in WORD.findall(source)}
    known = {word for name in people for word in WORD.findall(name) if word[0].isupper()}
    # The first word of a line has a capital anyway, so there only a known name counts.
    return any(
        word[0].isupper() and plain(word) not in there and (index > 0 or word in known)
        for index, word in enumerate(WORD.findall(text))
    )


def one_line(text: str) -> str:
    """Text of a stranger, which must not look like more than one line of ours."""
    return " ".join(text.replace("|", "/").split())
