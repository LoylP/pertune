"""Chooses cards using private data, by rules only. Must never reach the LLM."""

import re
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence, Set
from dataclasses import dataclass, field
from enum import StrEnum

from pertune.cards.article import Need
from pertune.cards.topics import COMMON, Topic, likeness, loudness, vectors, word_set

# The large boxes at the top, and all of them.
LARGE = 5
CARDS = 25
PER_SOURCE = 2
PER_SOURCE_OF_ALL = 5
PER_NEED = 2
RECENT_SECONDS = 3 * 86400
FOLLOWED_LIKENESS = 0.2
MAX_WORDS = 30
# News the AI has not written about gives way, unless the user asked for it in two ways.
UNWRITTEN = 4


class Why(StrEnum):
    """The thing that counted most. Shown to the user, so it has to be true."""

    NEED = "need"
    WORDS = "words"
    FOLLOWED = "followed"
    LOUD = "loud"
    OUTSIDE = "outside"


@dataclass(frozen=True)
class Profile:
    needs: tuple[Need, ...]
    unwanted: Need | None = None
    words: tuple[str, ...] = ()
    # How often a need was preferred to another one, minus the opposite.
    leaning: Mapping[Need, int] = field(default_factory=dict[Need, int])


@dataclass(frozen=True)
class Pick:
    topic: Topic
    why: Why
    # The words that matched, or the title that is followed.
    detail: str = ""


def matching_words(words: Iterable[str], text: str) -> list[str]:
    """Which of these appear as whole words, ignoring case and a plural s."""
    return [w for w in words if re.search(rf"(?<!\w){re.escape(w)}s?(?!\w)", text, re.IGNORECASE)]


def suggest_words(tools: str, *texts: str) -> list[str]:
    """Words worth watching in what the user wrote. They can change them afterwards.

    Most news is in English, so only names and English words can match anything.
    """
    found = [tool.strip() for tool in re.split(r"[,;\n]", tools) if 1 < len(tool.strip()) <= 40]
    for text in texts:
        for word in re.findall(r"(?<!\w)[A-Za-z][A-Za-z0-9.+#-]*(?!\w)", text):
            clean = word.rstrip(".-")
            if len(clean) > 1 and clean.casefold() not in COMMON | _PLAIN_VIETNAMESE:
                found.append(clean)
    unique: dict[str, str] = {}
    for word in found:
        unique.setdefault(word.casefold(), word)
    return list(unique.values())[:MAX_WORDS]


# Vietnamese syllables without accents, which would otherwise look like English words.
_PLAIN_VIETNAMESE = word_set(
    """
    ai anh ban bao bay cao chi cho chung chuy con cung dai dang doanh em gia giao giang giao ham
    hai hay hoa hoc hoi hon hai kinh khi khai lao lam lan linh lo long mai minh mong mua nay nam
    ngon ngang nghe nghi nhanh nhau nhe nho phong quan quen quy sang sinh so sai tay than thanh
    theo thi tinh tham thay thu tin to toi trang tranh trao trong tri trung truy tuy tung vai van
    vui xem xong xoay xin yeu
    """
)


def choose(
    topics: Sequence[Topic],
    profile: Profile,
    followed: Sequence[str],
    now: float,
    unwritten: Set[str] = frozenset(),
) -> list[Pick]:
    """Five large ones first: up to four for this user and one from outside what they asked for.

    Then the best of the rest. `unwritten` are the keys an AI could have written about, but has
    not.
    """
    recent = [
        t for t in topics if t.newest > now - RECENT_SECONDS and t.main.need is not profile.unwanted
    ]
    texts = [(t.main.title, t.main.excerpt) for t in recent]
    found = vectors([*texts, *((title, "") for title in followed)])
    liked: list[tuple[float, Pick]] = []
    others: list[tuple[float, Pick]] = []
    for topic, vector in zip(recent, found, strict=False):
        parts: list[tuple[float, Why, str]] = []
        need = topic.main.need
        if need in profile.needs:
            parts.append((3 - 0.3 * profile.needs.index(need), Why.NEED, need.value))
        text = f"{topic.main.title} {topic.main.excerpt}"
        if words := matching_words(profile.words, text):
            in_title = matching_words(words, topic.main.title)
            points = min(5.0, len(words) + 2.5 * len(in_title))
            parts.append((points, Why.WORDS, ", ".join((in_title or words)[:3])))
        near = [
            (likeness(vector, other), title)
            for other, title in zip(found[len(recent) :], followed, strict=True)
        ]
        if near and (best := max(near))[0] >= FOLLOWED_LIKENESS:
            parts.append((4.5, Why.FOLLOWED, best[1]))
        loud = loudness(topic, now)
        score = sum(part[0] for part in parts) + loud
        if all(article.key in unwritten for article in topic.articles):
            score -= UNWRITTEN
        score += max(-1.0, min(1.0, 0.5 * profile.leaning.get(need, 0)))
        if parts:
            top = max(parts, key=lambda part: part[0])
            # Several sources reporting it can be the stronger reason.
            if len(topic.source_ids) - 1 > top[0]:
                top = (0.0, Why.LOUD, "")
            liked.append((score, Pick(topic, top[1], top[2])))
        else:
            others.append((score, Pick(topic, Why.OUTSIDE, need.value)))

    used: Counter[str] = Counter()
    # Four cards of one kind only when there is nothing else.
    picks = _take(liked, LARGE - 1, used, PER_NEED)
    rest = [entry for entry in liked if entry[1] not in picks]
    picks += _take(rest, LARGE - 1 - len(picks), used, LARGE)
    picks += _take(others, 1, used, LARGE)
    rest = [entry for entry in liked + others if entry[1] not in picks]
    return picks + _take(rest, CARDS - len(picks), used, CARDS, PER_SOURCE_OF_ALL)


def _take(
    scored: list[tuple[float, Pick]],
    limit: int,
    used: Counter[str],
    per_need: int,
    per_source: int = PER_SOURCE,
) -> list[Pick]:
    taken: list[Pick] = []
    needs: Counter[Need] = Counter()
    for _, pick in sorted(scored, key=lambda entry: (-entry[0], entry[1].topic.main.key)):
        main = pick.topic.main
        if len(taken) == limit:
            break
        if needs[main.need] >= per_need or any(
            used[source] >= per_source for source in main.source_ids
        ):
            continue
        used.update(main.source_ids)
        needs[main.need] += 1
        taken.append(pick)
    return taken


def make_pairs(topics: Sequence[Topic], now: float, count: int = 5) -> list[tuple[Topic, Topic]]:
    """Real news to choose between, each pair serving two different needs.

    The second one of a pair is the quietest, so less popular things get a chance too.
    """
    by_need: dict[Need, list[Topic]] = {}
    for topic in sorted(topics, key=lambda t: (-loudness(t, now), t.main.key)):
        if topic.main.excerpt:
            by_need.setdefault(topic.main.need, []).append(topic)
    pairs: list[tuple[Topic, Topic]] = []
    seen: Counter[Need] = Counter()
    while len(pairs) < count:
        ready = sorted((n for n in by_need if by_need[n]), key=lambda n: (seen[n], n.value))
        if len(ready) < 2:
            break
        one, other = ready[:2]
        pairs.append((by_need[one].pop(0), by_need[other].pop()))
        seen.update((one, other))
    return pairs
