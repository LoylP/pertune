"""Notes, sentences, and text without its accents."""

import re
import unicodedata
from dataclasses import dataclass

NOTE_LENGTH = 140
# "v.v." and one-letter shortenings do not end a sentence.
END = re.compile(r"(?<!\bv\.v)(?<!\b[^\W\d_])[.!?…]+(?=\s)|\n+")
# The number in front of a line of a list.
NUMBERED = re.compile(r"\s*\d{1,2}\.\s*")
BULLET = re.compile(r"(?:[-*•–+]|\d{1,2}[.)])\s+")


@dataclass(frozen=True)
class Sentence:
    """Where it is in the note, so that a task can point back to it."""

    start: int
    end: int
    text: str


def plain(text: str) -> str:
    """Lower case and without accents, for searching."""
    letters = unicodedata.normalize("NFD", text.lower())
    kept = "".join(letter for letter in letters if not unicodedata.combining(letter))
    return kept.replace("đ", "d")


def is_note(text: str) -> bool:
    text = text.strip()
    return len(text) > NOTE_LENGTH or "\n" in text


def sentences(text: str) -> list[Sentence]:
    found: list[Sentence] = []
    start = 0
    for stop in [*(match.end() for match in END.finditer(text)), len(text)]:
        piece = text[start:stop]
        if NUMBERED.fullmatch(piece) and "\n" not in piece.lstrip():
            continue
        bullet = BULLET.match(piece.lstrip())
        left = start + len(piece) - len(piece.lstrip()) + (bullet.end() if bullet else 0)
        right = start + len(piece.rstrip())
        if any(letter.isalnum() for letter in text[left:right]):
            found.append(Sentence(left, right, text[left:right]))
        start = stop
    return found
