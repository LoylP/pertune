"""Checks what an LLM answered against the text it was given. Knows nothing about the user."""

import json
import re
from collections.abc import Callable

# Sends text, returns the answer. Given by the caller, who labels the text.
type Ask = Callable[[str, int], str]


class Rejected(Exception):
    """The answer does not hold up. Fixed words only."""


def read_json(answer: str) -> object:
    start, end = answer.find("{"), answer.rfind("}")
    try:
        return json.loads(answer[start : end + 1])
    except ValueError:
        raise Rejected("shape") from None


def check(text: str, source: str) -> None:
    if re.search(r"https?:|www\.|\w\.\w+/\w", text):
        raise Rejected("link")
    if not numbers(text) <= numbers(source) | spelled(source):
        raise Rejected("number")


def numbers(text: str) -> set[str]:
    """Without separators: 1,500 is 1.500, 0.40 is 0,4 and 2.0 is 2."""
    found: set[str] = set()
    for number in re.findall(r"\d+(?:[.,]\d+)*", text):
        found.add(re.sub(r"[.,]", "", number))
        short = re.sub(r"[.,]$", "", re.sub(r"([.,]\d*?)0+$", r"\1", number))
        found.add(re.sub(r"[.,]", "", short))
    return found


_NUMBER_WORDS = {
    "one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6", "seven": "7",
    "eight": "8", "nine": "9", "ten": "10", "twice": "2", "double": "2", "half": "50",
    "một": "1", "hai": "2", "ba": "3", "bốn": "4", "năm": "5", "sáu": "6", "bảy": "7",
    "tám": "8", "chín": "9", "mười": "10",
    "january": "1", "february": "2", "march": "3", "april": "4", "may": "5", "june": "6",
    "july": "7", "august": "8", "september": "9", "october": "10", "november": "11",
    "december": "12",
}  # fmt: skip


def spelled(text: str) -> set[str]:
    return {_NUMBER_WORDS[w] for w in re.findall(r"\w+", text.casefold()) if w in _NUMBER_WORDS}
