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


class Kind(StrEnum):
    """What an article is about, as shown on its box."""

    MODEL = "model"
    TOOL = "tool"
    GUIDE = "guide"
    STUDY = "study"
    BUSINESS = "business"
    SAFETY = "safety"
    POLICY = "policy"
    VIEW = "view"


_KINDS: tuple[tuple[Kind, str], ...] = (
    (
        Kind.POLICY,
        r"\blaws?\b|\bregulat\w+\b|\bcongress\b|\bsenate\b|\bcourts?\b|\bjudges?\b|\bbans?\b"
        r"|\bgovernments?\b|\bfederal\b|\blawsuits?\b|\bantitrust\b|\bEU\b|\btariffs?\b"
        r"|luật|toà án|chính phủ|quy định",
    ),
    (
        Kind.SAFETY,
        r"\bsafety\b|\bsecurity\b|\battack\w*\b|\bhack\w*\b|\bvulnerab\w+\b|\bjailbreak\w*\b"
        r"|\boversight\b|\bprivacy\b|\bmalware\b|an toàn|bảo mật|tấn công|lỗ hổng",
    ),
    (
        Kind.STUDY,
        r"\bstud(?:y|ies)\b|\bpapers?\b|\bresearch\w*\b|\bbenchmarks?\b|\bscien\w+\b|\barxiv\b"
        r"|nghiên cứu|khoa học",
    ),
    (
        Kind.BUSINESS,
        r"\bacqui\w+\b|\braises?\b|\bfunding\b|\bvaluation\b|\bIPO\b|\bCEO\b|\brevenue\b"
        r"|\bpartners?(?:hip)?\b|\bstartups?\b|\boffice\b|\$\d+(?:\.\d+)? ?(?:[mb]illion|[MB])\b"
        r"|gọi vốn|mua lại|doanh thu",
    ),
    (
        Kind.MODEL,
        r"\b(?:GPT|Claude|Gemini|Gemma|Llama|Qwen|Mistral|DeepSeek|Phi|LFM|Kimi)[- ]?\w*\d"
        r"|\bopen.weights?\b|\bnew models?\b|\bra mắt model\b|model mới",
    ),
    (
        Kind.TOOL,
        r"\bshow hn\b|\blaunch\w*\b|\breleas\w+\b|\bintroducing\b|\bopen.source\b|\bapps?\b"
        r"|\bSDK\b|\bAPI\b|\bplugin\b|\bCLI\b|\bv?\d+\.\d+(?:\.\d+)?\w*$|ra mắt|phát hành|công cụ",
    ),
)
_COMPILED_KINDS = [(kind, re.compile(pattern, re.IGNORECASE)) for kind, pattern in _KINDS]
_USUAL_KIND = {
    Need.HELP: Kind.GUIDE,
    Need.EDUCATE: Kind.GUIDE,
    Need.UPDATE: Kind.TOOL,
    Need.CONNECT: Kind.BUSINESS,
}


def guess_kind(title: str, need: Need) -> Kind:
    """Used until an AI has read the article."""
    if need is Need.HELP:
        return Kind.GUIDE
    found = (kind for kind, pattern in _COMPILED_KINDS if pattern.search(title))
    return next(found, _USUAL_KIND.get(need, Kind.VIEW))
