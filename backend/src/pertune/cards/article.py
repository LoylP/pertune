"""Articles as the cards see them, and the needs they serve. Knows nothing about the user."""

import re
from dataclasses import dataclass
from enum import StrEnum


class Need(StrEnum):
    """User Needs Model 2.0 by smartocto and Dmitry Shishkin, CC BY-SA 4.0."""

    UPDATE = "update"
    ENGAGE = "engage"
    EDUCATE = "educate"
    PERSPECTIVE = "perspective"
    INSPIRE = "inspire"
    DIVERT = "divert"
    HELP = "help"
    CONNECT = "connect"


@dataclass(frozen=True)
class Article:
    key: str
    link: str
    title: str
    excerpt: str
    body: str
    published_at: float
    dated: bool
    source_ids: tuple[str, ...]
    sources: tuple[str, ...]
    need: Need


# The first match wins, so the clearest signs come first.
_SIGNS: tuple[tuple[Need, str], ...] = (
    (
        Need.HELP,
        r"^how (?:to|i|we)\b|\bguide\b|\btutorial\b|\bstep.by.step\b|\bcheat ?sheet\b|\btips\b"
        r"|\bgetting started\b|\bhands.on\b|^build(?:ing)? (?:a|an|your)\b|\brecipes?\b"
        r"|^cách \w|hướng dẫn|từng bước|\bmẹo\b",
    ),
    (
        Need.CONNECT,
        r"\bcommunity\b|\bmeetup\b|\bhackathon\b|\bconference\b|\bjoin us\b|\bcall for\b"
        r"|\bwe'?re hiring\b|\bfellowship\b|cộng đồng|hội thảo|gặp mặt",
    ),
    (
        Need.DIVERT,
        r"\bfunny\b|\bweird\w*\b|\bbizarre\b|\bparody\b|\bcomics?\b|\bjust for fun\b"
        r"|\bpelicans?\b|hài hước|kỳ lạ|giải trí",
    ),
    (
        Need.EDUCATE,
        r"\bexplain(?:ed|er|s)?\b|\bunderstanding\b|\bintroduction to\b|\bwhat (?:is|are)\b"
        r"|\bdeep dive\b|\bfrom scratch\b|\binside (?:the|how)\b|^how \w+ (?:works?|picks?)\b"
        r"|\bsurvey of\b|giải thích|là gì|tìm hiểu",
    ),
    (
        Need.PERSPECTIVE,
        r"^why\b|\bopinion\b|\bthe case (?:for|against)\b|\blessons? (?:from|learned)\b"
        r"|\bwhat .{3,40} means?\b|\brethink\w*\b|\bfuture of\b|\bworth \w+ing\b"
        r"|\bshould(?:n't)? \w+"
        r"|^vì sao|góc nhìn|quan điểm|bài học",
    ),
    (
        Need.INSPIRE,
        r"\bhow .{3,60} (?:built|reinvented|saved|transformed)\b|\bstory of\b|\bmeet the\b"
        r"|câu chuyện của|truyền cảm hứng",
    ),
    (Need.ENGAGE, r"\bask hn\b|\bshow hn\b|\bdebate\b|\bbacklash\b|\bviral\b|tranh cãi|xôn xao"),
    (
        Need.UPDATE,
        r"\bannounc\w+\b|\blaunch\w*\b|\breleas\w+\b|\bintroducing\b|\bnow available\b"
        r"|\bacquir\w+\b|\braises?\b|\bv?\d+\.\d+(?:\.\d+)?\w*$|ra mắt|phát hành|công bố",
    ),
)
_COMPILED = [(need, re.compile(pattern, re.IGNORECASE)) for need, pattern in _SIGNS]


def guess_need(title: str, usual: Need = Need.UPDATE) -> Need:
    """Read the title first, then trust what the source usually offers."""
    return next((need for need, sign in _COMPILED if sign.search(title)), usual)
