"""Rules for choosing cards."""

import pytest

from pertune.cards.article import Article, Need, guess_need
from pertune.cards.rank import Pick, Profile, Why, choose, suggest_words
from pertune.cards.topics import find_topics

NOW = 1_800_000_000.0
HOUR = 3600


def article(
    title: str, need: Need = Need.UPDATE, source: str = "", hours: float = 5, excerpt: str = "x"
) -> Article:
    name = source or f"source of {title}"
    return Article(
        title, f"https://n.example/{title}", title, excerpt, "", NOW - hours * HOUR, True,
        (name,), (name,), need,
    )  # fmt: skip


def titles(picks: list[Pick]) -> list[str]:
    return [pick.topic.main.title for pick in picks]


def pick(articles: list[Article], profile: Profile, followed: tuple[str, ...] = ()) -> list[Pick]:
    return choose(find_topics(articles), profile, followed, NOW)


# Unlike words, so that nothing is taken for the same event.
NAMES = ["apple", "birch", "cedar", "daisy", "elder", "fern", "grape", "hazel", "iris", "jasmine"]


@pytest.mark.parametrize(
    ("title", "need"),
    [
        ("How to test an agent", Need.HELP),
        ("Cách đo độ tin cậy của agent", Need.HELP),
        ("Demo Lab ra mắt Sao Mai 2", Need.UPDATE),
        ("Why agents forget", Need.PERSPECTIVE),
        ("Attention, explained", Need.EDUCATE),
        ("Something without any sign", Need.CONNECT),
    ],
)
def test_the_title_says_more_than_the_source(title: str, need: Need) -> None:
    assert guess_need(title, Need.CONNECT) is need


MADE_UP = [
    ("Demo Lab releases Sao Mai 2, a small open model for laptops", "update"),
    ("How to test an agent before you trust it with your files", "help"),
    ("Why bigger context windows will not save your chatbot", "perspective"),
    ("What is speculative decoding? An explainer with pictures", "educate"),
    ("Demo Moon launches cheaper prices for Trang Non 4", "update"),
    ("Survey of 1,200 teachers: AI saves time, but grading remains human", "update"),
    ("Demo Cloud outage caused by an agent that deleted a test database", "update"),
    ("How a two-person bakery built its own ordering assistant", "inspire"),
    ("The weird art of asking models to draw a buffalo on a bicycle", "divert"),
    ("Join us: community call for people who build with local models", "connect"),
    ("Small models learn to say “I don’t know” with 500 examples", "update"),
    ("Demo City drafts rules for AI cameras in public parks", "update"),
    ("demo-notes 0.4: search your notes with a local model", "update"),
    ("Developers debate whether AI-written code needs a label", "engage"),
    ("Biển Đông 7B now available on the Demo Hub", "update"),
    ("Demo Sea opens a new office in Da Nang", "update"),
    ("A checklist for safer prompts", "help"),
    ("Demo Robotics shows a robot that folds towels", "update"),
    ("Independent review of the Demo Phone assistant", "update"),
    ("Bản tin công cụ cho người viết", "update"),
]


def test_most_made_up_titles_get_the_right_need() -> None:
    right = sum(guess_need(title) == need for title, need in MADE_UP)
    assert right >= 17


def test_one_event_in_two_papers_is_one_topic() -> None:
    topics = find_topics(
        [
            article("Friend's AI pendant is now $999 per month", source="A"),
            article("Friend's AI pendant now does errands for a whopping $999 a month", source="B"),
            article("Chip prices expected to rise next year", source="A"),
            article("A new speech model for small phones", source="C"),
        ]
    )
    assert sorted(len(t.articles) for t in topics) == [1, 1, 2]
    joined = next(t for t in topics if t.others)
    assert set(joined.sources) == {"A", "B"}


def test_exactly_one_of_the_five_large_ones_is_from_outside() -> None:
    news = [article(name, Need.UPDATE) for name in NAMES[:6]]
    news += [article(name, Need.DIVERT) for name in NAMES[6:]]
    picks = pick(news, Profile((Need.UPDATE,)))
    assert [p.why for p in picks[:5]].count(Why.OUTSIDE) == 1
    assert picks[4].topic.main.need is Need.DIVERT
    # The rest follows, what the user asked for first, and nothing twice.
    assert [p.why for p in picks[5:]] == [Why.NEED] * 2 + [Why.OUTSIDE] * 3
    assert len({p.topic.main.key for p in picks}) == len(picks) == 10


def test_at_most_twenty_five_and_five_from_one_source() -> None:
    letters = "abcdefghijklmnopqrstuvwxyz"
    many = [article(f"{a}{a}{a} {a}{a}", source=f"S{n % 6}") for n, a in enumerate(letters)]
    many += [article(f"{a}9{a} {a}9") for a in letters]
    picks = pick(many, Profile((Need.UPDATE,)))
    assert len(picks) == 25
    loud = [article(f"{a}{a}{a} {a}{a}", source="Loud") for a in letters]
    assert len(pick(loud, Profile((Need.UPDATE,)))) == 5


def test_the_unwanted_need_never_appears() -> None:
    news = [article("apple", Need.UPDATE), article("birch agent", Need.DIVERT)]
    picks = pick(news, Profile((Need.UPDATE,), Need.DIVERT, ("agent",)))
    assert titles(picks) == ["apple"]


def test_old_news_does_not_fill_the_page() -> None:
    assert pick([article("apple", hours=100)], Profile((Need.UPDATE,))) == []


def test_no_source_and_no_need_takes_over_when_there_is_more() -> None:
    news = [article(name, Need.UPDATE, "Loud") for name in NAMES[:4]]
    news += [article(name, Need.HELP, hours=30) for name in NAMES[4:7]]
    picks = pick(news, Profile((Need.UPDATE, Need.HELP)))[:4]
    sources = [p.topic.main.sources[0] for p in picks]
    assert sources.count("Loud") == 2
    assert [p.topic.main.need for p in picks].count(Need.HELP) == 2


def test_one_source_cannot_take_over_through_different_needs() -> None:
    news = [article(name, Need.UPDATE, "Loud") for name in NAMES[:2]]
    news += [article(name, Need.HELP, "Loud") for name in NAMES[2:4]]
    news += [article(NAMES[4], Need.UPDATE, hours=30), article(NAMES[5], Need.HELP, hours=30)]
    picks = pick(news, Profile((Need.UPDATE, Need.HELP)))
    assert [p.topic.main.sources[0] for p in picks[:4]].count("Loud") == 2
    assert len(picks) == 6


def test_the_reason_is_the_thing_that_counted_most() -> None:
    news = [
        article("apple", Need.UPDATE),
        article("birch for an agent", Need.PERSPECTIVE),
        article("Cedar Lab opens Sao Mai weights", Need.PERSPECTIVE),
    ]
    profile = Profile((Need.UPDATE,), words=("Agent", "nothing"))
    picks = pick(news, profile, ("Cedar Lab trains Sao Mai",))
    why = {p.topic.main.title: (p.why, p.detail) for p in picks}
    assert why["apple"] == (Why.NEED, "update")
    assert why["birch for an agent"] == (Why.WORDS, "Agent")
    assert why["Cedar Lab opens Sao Mai weights"] == (Why.FOLLOWED, "Cedar Lab trains Sao Mai")


def test_without_a_profile_the_loudest_and_newest_come_first() -> None:
    news = [
        article("Demo Lab opens the Sao Mai weights", hours=20, source="one"),
        article("Demo Lab opens Sao Mai weights", hours=20, source="two"),
        article("apple", hours=1),
        article("birch", hours=30),
    ]
    picks = pick(news, Profile())
    assert [p.topic.main.title for p in picks][1:] == ["apple", "birch"]
    # Nothing is outside of what nobody asked for.
    assert [p.why for p in picks] == [Why.LOUD, Why.RECENT, Why.RECENT]


def test_words_come_from_tools_and_english_words_only() -> None:
    found = suggest_words("Claude Code, Ollama", "Xây agent tự động cho công việc QA. Agent tốt.")
    assert found == ["Claude Code", "Ollama", "agent", "QA"]
    assert suggest_words("", "Tôi muốn theo dõi tin nhanh trong ngày") == []
