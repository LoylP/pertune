"""Puts articles about the same event together, by their words. Knows nothing about the user."""

import math
import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from pertune.cards.article import Article

# Measured on a week of real news: lower values join unrelated articles.
SAME_EVENT = 0.4
SAME_EVENT_SECONDS = 4 * 86400
TITLE_WEIGHT = 3
EXCERPT_CHARACTERS = 300


def word_set(text: str) -> frozenset[str]:
    return frozenset(text.split())


COMMON = word_set(
    """
    a about after ai all an and are as at be but by can could do does for from get has have her
    his how if in into is it its just like more most new not now of on one or our out over says
    she so some than that the their them they this to up use using was we what when which who why
    will with would you your llm model models bài bằng cách cái cho chưa có các còn của cùng được
    đã đang đến để đó gì hay hơn khi không là làm lên lại mà mới một này những như nhiều nói ở
    phải qua ra rất sau sẽ số tại theo thì tôi trên trong từ và vào về vì với
    """
)


@dataclass(frozen=True)
class Topic:
    """One event. `main` is the article with the most to read."""

    main: Article
    others: tuple[Article, ...] = ()

    @property
    def articles(self) -> tuple[Article, ...]:
        return (self.main, *self.others)

    @property
    def sources(self) -> tuple[str, ...]:
        return tuple(dict.fromkeys(name for a in self.articles for name in a.sources))

    @property
    def source_ids(self) -> frozenset[str]:
        return frozenset(source for a in self.articles for source in a.source_ids)

    @property
    def newest(self) -> float:
        return max(a.published_at for a in self.articles)


def words_of(text: str) -> list[str]:
    found = re.findall(r"\w(?:[\w.'-]*\w)?", text.casefold())
    return [word for word in found if len(word) > 1 and word not in COMMON]


type Vector = dict[str, float]


def vectors(texts: Sequence[tuple[str, str]]) -> list[Vector]:
    """Weigh each word by how rare it is among these titles and excerpts."""
    counts: list[Counter[str]] = []
    for title, excerpt in texts:
        count = Counter(words_of(excerpt[:EXCERPT_CHARACTERS]))
        for word in words_of(title):
            count[word] += TITLE_WEIGHT
        counts.append(count)
    used_in = Counter(word for count in counts for word in count)
    result: list[Vector] = []
    for count in counts:
        vector = {
            word: (1 + math.log(n)) * math.log((len(counts) + 1) / used_in[word])
            for word, n in count.items()
        }
        length = math.sqrt(sum(value * value for value in vector.values())) or 1
        result.append({word: value / length for word, value in vector.items()})
    return result


def likeness(one: Vector, other: Vector) -> float:
    if len(other) < len(one):
        one, other = other, one
    return sum(value * other.get(word, 0) for word, value in one.items())


def find_topics(articles: Iterable[Article]) -> list[Topic]:
    items = sorted(articles, key=lambda a: a.key)  # the order of arrival must not matter
    found = vectors([(a.title, a.excerpt) for a in items])
    group = list(range(len(items)))

    def root(index: int) -> int:
        while group[index] != index:
            index = group[index]
        return index

    for i, one in enumerate(items):
        for j in range(i):
            near = abs(one.published_at - items[j].published_at) < SAME_EVENT_SECONDS
            if near and likeness(found[i], found[j]) >= SAME_EVENT:
                group[root(i)] = root(j)
    together: defaultdict[int, list[Article]] = defaultdict(list)
    for index, article in enumerate(items):
        together[root(index)].append(article)
    topics: list[Topic] = []
    for some in together.values():
        some.sort(key=lambda a: (-len(a.body or a.excerpt), a.key))
        topics.append(Topic(some[0], tuple(some[1:])))
    return topics


def loudness(topic: Topic, now: float) -> float:
    """How much an article stands out for anyone: how many sources, how new."""
    age_in_days = max(0.0, now - topic.newest) / 86400
    return min(len(topic.source_ids) - 1, 3) + 2 * 0.5**age_in_days


def matching_words(words: Iterable[str], text: str) -> list[str]:
    """Which of these appear as whole words, ignoring case and a plural s."""
    return [w for w in words if re.search(rf"(?<!\w){re.escape(w)}s?(?!\w)", text, re.IGNORECASE)]
