"""The rules. The conventions are written down in docs/PRODUCT.md."""

import re
from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta
from typing import Literal

Part = Literal["morning", "noon", "afternoon", "evening"]

LONGEST = 40 * 60
# A date that just passed is more likely in the past than eleven months away.
JUST_PASSED = 60
# Marks for words that no rule may use any more. Eaten ones leave the title too.
EATEN, KEPT = "\x00", "\x01"

PARTS: dict[str, Part] = {
    "sáng": "morning",
    "sang": "morning",
    "trưa": "noon",
    "trua": "noon",
    "chiều": "afternoon",
    "chieu": "afternoon",
    "tối": "evening",
    "toi": "evening",
}
PART_ENDS: dict[Part, int] = {"morning": 12, "noon": 14, "afternoon": 18, "evening": 24}
WEEKDAYS = {
    "2": 0, "hai": 0, "3": 1, "ba": 1, "4": 2, "tư": 2, "tu": 2, "5": 3, "năm": 3, "nam": 3,
    "6": 4, "sáu": 4, "sau": 4, "7": 5, "bảy": 5, "bẩy": 5, "bay": 5,
}  # fmt: skip
NUMBERS = {"một": 1, "hai": 2, "ba": 3, "bốn": 4, "năm": 5}

PART = r"(?:(?P<part>sáng|trưa|chiều|tối|sang|trua|chieu|toi) )?"
WEEK = r"(?: (?P<week>tuần sau|tuan sau|tuần tới|tuan toi|tuần này|tuan nay))?"
NOT_ORDINAL = r"(?<!lần )(?<!lan )(?<!người )(?<!bước )(?<!phần )(?<!điều )(?<!chương )"
# "Mai" is a name, "khuyến mai" and "hoa mai" are things.
NOT_NAME = "".join(
    f"(?<!{word} )"
    for word in ("chị", "chi", "cô", "co", "em", "anh", "bạn", "bác", "hoa", "khuyến", "quỳnh")
)


def _verbose(pattern: str) -> str:
    """For use in a pattern where a plain space means nothing."""
    return pattern.replace(" ", r"\ ")


DAY = rf"""{_verbose(PART)}(?:
    (?P<tomorrow>{_verbose(NOT_NAME)}(?:ngày\ |ngay\ )?\bmai\b(?!\ mốt))
  | (?P<after>(?:ngày\ |ngay\ )(?:kia|mốt)\b | (?<!theo\ )(?<!thời\ )(?<!mai\ )\bmốt\b)
  | (?P<today>(?:trong\ )?(?:hôm\ nay|hom\ nay)\b)
  | (?P<in>\d{{1,2}})\ (?:ngày|ngay)\ (?:nữa|nua)\b
  | {_verbose(NOT_ORDINAL)}(?:\b(?:thứ|thu)\ ?(?P<weekday>[2-7]\b|hai|ba|tư|năm|sáu|bảy|bẩy)
      | \bt(?P<short>[2-7])\b)(?!/){_verbose(WEEK)}
  | \b(?P<sunday>chủ\ nhật|chu\ nhat|cn)\b{_verbose(WEEK)}
  | \b(?P<weekend>(?:cuối\ tuần|cuoi\ tuan)(?:\ này|\ nay|\ (?:sau|tới|toi))?)\b
  | (?:\b(?:ngày|ngay)\ )?(?<![\d/.,])(?P<date>\d{{1,2}})(?:/|\ tháng\ |\ thang\ )
      (?P<month>\d{{1,2}})(?:/(?P<year>\d{{4}}|\d{{2}}))?(?![\d/])(?!\ (?:số|phần)\b)
  | \b(?:ngày|ngay)\ (?P<alone>\d{{1,2}})\b(?!/)
)"""
THIS = r"\b(?P<part>sáng|trưa|chiều|tối|sang|trua|chieu|toi) nay\b"

BEFORE = r"\b(?P<before>trước|truoc)\ "
UNTIL = r"\b(?:hạn(?:\ là|\ cuối)?|han|deadline|(?:chậm|cham|trễ|muộn)\ (?:nhất|nhat)(?:\ là)?|(?:đến\ |tới\ )?hết|trong)\ "  # noqa: E501
# "before 5 pm tomorrow": the day is understood, the hour stays in the title.
HOUR_BETWEEN = r"(?P<between>\d{1,2}(?:h|g|:|\ giờ)\d{0,2}\ )?"

CLOCK = r"""(?:\b(?P<lead>lúc|luc|vào|vao)\ )?(?<![\d/.,])(?P<hour>\d{1,2})
    (?:(?:h|g|:)(?P<minute>[0-5]\d)?|(?P<word>\ (?:giờ|gio))
      (?:\ (?P<past>[0-5]?\d)\b(?!\ ?(?:p|phút)))?)
    (?![\w/])(?!\ (?:(?:sáng|trưa|chiều|tối|hôm)\ )?qua\b)
    (?:\ (?P<part>sáng|trưa|chiều|tối|sang|trua|chieu|toi)\b)?"""
RANGE = r"""(?:\btừ\ )?(?<![\d/.,])(?P<hour>\d{1,2})(?:h|g|:)(?P<minute>[0-5]\d)?
    \ ?(?:-|–|đến|tới)\ ?(?P<hour2>\d{1,2})(?:h|g|:)(?P<minute2>[0-5]\d)?(?![\w/])
    (?:\ (?P<part>sáng|trưa|chiều|tối)\b)?"""
LENGTH_LEAD = r"(?P<lead>(?:\b(?:chắc|chac|mất|mat|khoảng|khoang|tầm|trong|cỡ)\ )*)"
NUMBER = r"(?:\d{1,3}(?:[.,]5)?|một|hai|ba|bốn|năm)"
LENGTH = rf"""(?<!trước\ )(?<!truoc\ ){LENGTH_LEAD}(?:
    (?<![\d/.,])(?P<minutes>\d{{1,3}})\ ?(?:p|ph|phút|phut)\b
  | \b(?P<half>nửa|nua)\ (?:tiếng|tieng|giờ|gio)\b
  | (?<![\d/.,])(?P<hours>{NUMBER})\ ?(?P<unit>tiếng|tieng|giờ|gio|h)
      (?:\ ?(?P<more>rưỡi|ruoi|\d{{1,2}})(?P<said>\ ?(?:p|ph|phút|phut))?)?\b
  | \b(?P<one>tiếng\ rưỡi|tieng\ ruoi)\b
)(?!\ (?:nữa|nua|trước|truoc|anh\b|việt\b))"""
URGENT = (
    r"(?<!không )(?<!chưa )\b(?:gấp(?! (?:đôi|ba|hai|\d|lại|giấy|quần|áo|chăn|hộp|thùng|file|rưỡi))"
    r"|khẩn cấp|khẩn|asap|urgent)\b"
)
LINK = r"https?://\S+|\S+@\S+\.\S+"
TITLES = r"anh|chị|cô|chú|bác|em|bạn|thầy|sếp"
NAME = re.compile(rf"(?<![^\W_])(?<!tiếng )(?:{TITLES})((?: [^\W\d_]+)+)", re.IGNORECASE)

LEADING = re.compile(
    r"^(?:[\s,.;:–-]+|(?:à|ừ|ờ|nhớ là|nhớ|nho|với lại|phải|mình phải|mình|thì|vào|lúc)\s+)",
    re.IGNORECASE,
)
TRAILING = re.compile(
    r"(?:[\s,.;:–-]+|\s(?:vào|lúc|trước|thì|chắc|mất|khoảng|trong|hạn|và|nhé|nha))$", re.IGNORECASE
)


@dataclass(frozen=True)
class Person:
    name: str


@dataclass(frozen=True)
class Read:
    title: str
    # YYYY-MM-DD. `due` is the last day on which it is still in time.
    day: str | None = None
    due: str | None = None
    # Minutes after midnight.
    at: int | None = None
    part: Part | None = None
    # None: the user did not say.
    minutes: int | None = None
    urgent: bool = False
    person: str | None = None
    # What Pertune guessed and should say so: "day" or "at".
    guessed: tuple[str, ...] = ()


@dataclass(frozen=True)
class _Day:
    day: date
    part: Part | None = None
    guessed: bool = False


def _weekday(now: date, wanted: int, week: str | None) -> date:
    monday = now - timedelta(days=now.weekday())
    if week and ("sau" in week or week.endswith(("tới", "toi"))):
        return monday + timedelta(days=7 + wanted)
    ahead = (wanted - now.weekday() - 1) % 7 + 1
    return now + timedelta(days=ahead)


def _date(now: date, day: int, month: int, year: str | None) -> date | None:
    try:
        if year:
            found = date(int(year) if len(year) == 4 else 2000 + int(year), month, day)
            return found if found >= now else None
        found = date(now.year, month, day)
        if found >= now:
            return found
        return None if (now - found).days <= JUST_PASSED else date(now.year + 1, month, day)
    except ValueError:
        return None


def _day_of_month(now: date, day: int) -> date | None:
    for month in range(now.month, now.month + 3):
        try:
            found = date(now.year + (month - 1) // 12, (month - 1) % 12 + 1, day)
        except ValueError:
            continue
        if found >= now:
            return found
    return None


def _day(match: re.Match[str], now: date) -> _Day | None:  # noqa: C901
    got = match.groupdict()
    part = PARTS.get(got["part"] or "")
    # Without an accent "toi" is mostly "tôi", and "sang" is mostly "go over".
    if got["part"] in ("toi", "sang") and not got["tomorrow"]:
        return None
    if got["tomorrow"]:
        return _Day(now + timedelta(days=1), part)
    if got["after"]:
        return _Day(now + timedelta(days=2), part)
    if got["today"]:
        return _Day(now, part)
    if got["in"]:
        return _Day(now + timedelta(days=int(got["in"])), part)
    if weekday := got["weekday"] or got["short"]:
        return _Day(_weekday(now, WEEKDAYS[weekday], got["week"]), part)
    if got["sunday"]:
        return _Day(_weekday(now, 6, got["week2"]), part)
    if weekend := got["weekend"]:
        later = weekend.endswith(("sau", "tới", "toi"))
        saturday = now + timedelta(days=(5 - now.weekday()) % 7 + (7 if later else 0))
        return _Day(saturday, part, guessed=True)
    if got["date"]:
        found = _date(now, int(got["date"]), int(got["month"]), got["year"])
    else:
        found = _day_of_month(now, int(got["alone"]))
    return _Day(found, part) if found else None


# A group name may appear once in a pattern, so the second "week" gets another name.
_first, _second = DAY.rsplit("(?P<week>", 1)
_DAY = re.compile(f"{_first}(?P<week2>{_second}", re.VERBOSE)


def _with_day(before: str) -> re.Pattern[str]:
    return re.compile(f"{before}{HOUR_BETWEEN}{_DAY.pattern}", re.VERBOSE)


_BEFORE, _UNTIL = _with_day(BEFORE), _with_day(UNTIL)
_BEFORE_HOUR = re.compile(BEFORE + CLOCK, re.VERBOSE)
_THIS = re.compile(THIS)
_CLOCK, _LENGTH, _RANGE = (re.compile(rule, re.VERBOSE) for rule in (CLOCK, LENGTH, RANGE))


class _Reader:
    """Each rule eats the words it understood, so that no word counts twice."""

    def __init__(self, text: str, now: datetime) -> None:
        self.text = text
        # Lower case may not move letters, or the positions would be wrong.
        self.rest = "".join(low if len(low := letter.lower()) == 1 else letter for letter in text)
        self.now = now
        self.found = Read(title="")
        for link in re.finditer(LINK, self.rest):
            self.hide(link.start(), link.end(), KEPT)

    def hide(self, start: int, end: int, mark: str = EATEN) -> None:
        self.rest = self.rest[:start] + mark * (end - start) + self.rest[end:]

    def eat(
        self, pattern: re.Pattern[str], use: Callable[[re.Match[str]], bool | tuple[int, int]]
    ) -> bool:
        """The first match that `use` accepts. It may say which part of the match it used."""
        for match in pattern.finditer(self.rest):
            used = use(match)
            if used is False:
                continue
            start, end = match.span() if used is True else used
            if KEPT not in self.rest[start:end]:
                self.hide(start, end)
            return True
        return False

    def is_name(self, match: re.Match[str]) -> bool:
        """ "Mai" in the middle of a sentence is somebody."""
        word = match.group("tomorrow")
        at = match.end("tomorrow") - 3
        return bool(word) and word == "mai" and at > 0 and self.text[at] == "M"

    def due(self, match: re.Match[str]) -> bool | tuple[int, int]:
        found = None if self.is_name(match) else _day(match, self.now.date())
        if found is None:
            return False
        # "before Friday" ends on Thursday, "before tomorrow afternoon" still ends tomorrow.
        strict = "before" in match.re.groupindex and found.part in (None, "morning")
        due = found.day - timedelta(days=1) if strict and not match["between"] else found.day
        if due < self.now.date():
            return False
        self.found = replace(self.found, due=due.isoformat())
        if not match["between"]:
            return True
        # Only the day is taken out, so that "before 5 in the afternoon" stays in the title.
        start = match.end("part") if match["part"] else match.end("between")
        self.hide(match.start(), start, KEPT)
        return start, match.end()

    def due_hour(self, match: re.Match[str]) -> bool:
        """ "before 5 pm": due today, and the hour stays in the title."""
        self.found = replace(self.found, due=self.now.date().isoformat())
        self.hide(*match.span(), KEPT)
        return True

    def day(self, match: re.Match[str]) -> bool:
        found = None if self.is_name(match) else _day(match, self.now.date())
        if found is None:
            return False
        if self.found.due and found.day.isoformat() > self.found.due:
            # The day of something else: "Thursday we count the stock, print the forms before then".
            return False
        guessed = ("day",) if found.guessed else ()
        self.found = replace(
            self.found, day=found.day.isoformat(), part=found.part, guessed=guessed
        )
        return True

    def this(self, match: re.Match[str]) -> bool:
        part = PARTS[match["part"]]
        if self.now.hour >= PART_ENDS[part]:
            return False
        self.found = replace(self.found, day=self.now.date().isoformat(), part=part)
        return True

    def clock(self, match: re.Match[str]) -> bool:
        hour, minute = int(match["hour"]), int(match["minute"] or match["past"] or 0)
        own = PARTS.get(match["part"] or "")
        part = own or self.found.part
        if match["word"] and not (match["lead"] or part):
            # "5 giờ" may be how long it takes.
            return False
        if hour > 23 or minute > 59 or (part == "morning" and hour > 11):
            return False
        guessed = False
        if part in ("afternoon", "evening") and hour < 12 or part == "noon" and hour < 4:
            hour += 12
        elif part is None and hour < 7:
            # "2h" alone may be two hours of work. "lúc 2h" is in the afternoon.
            if not match["lead"] and ":" not in match.group():
                return False
            hour, guessed = hour + 12, True
        self.found = replace(
            self.found,
            at=hour * 60 + minute,
            part=None,
            day=self.found.day or self.now.date().isoformat(),
            guessed=(*self.found.guessed, "at") if guessed else self.found.guessed,
        )
        return True

    def between(self, match: re.Match[str]) -> bool:
        """ "9h-10h30" says when and how long."""
        start, end = (
            int(match[f"hour{two}"]) * 60 + int(match[f"minute{two}"] or 0) for two in ("", "2")
        )
        part = PARTS.get(match["part"] or "") or self.found.part
        if part in ("afternoon", "evening") and end <= 12 * 60:
            start, end = (
                moment + 12 * 60 if moment < 12 * 60 else moment for moment in (start, end)
            )
        if not 0 <= start < end <= 24 * 60 or (part is None and start < 7 * 60):
            return False
        day = self.found.day or self.now.date().isoformat()
        self.found = replace(self.found, at=start, minutes=end - start, part=None, day=day)
        return True

    def length(self, match: re.Match[str]) -> bool:
        if match["minutes"]:
            minutes = int(match["minutes"])
        elif match["half"]:
            minutes = 30
        elif match["one"]:
            minutes = 90
        else:
            more = match["more"]
            sure = match["lead"] or match["said"] or more in ("rưỡi", "ruoi")
            if match["unit"] in ("giờ", "gio", "h") and not sure:
                # "9h30" is a time of the day.
                return False
            hours = match["hours"].replace(",", ".")
            minutes = int(60 * (NUMBERS.get(hours) or float(hours)))
            minutes += 30 if more in ("rưỡi", "ruoi") else int(more or 0)
        if not 0 < minutes <= LONGEST:
            return False
        self.found = replace(self.found, minutes=minutes)
        return True

    def urgent(self, _match: re.Match[str]) -> bool:
        self.found = replace(self.found, urgent=True)
        return True

    def person(self) -> str | None:
        for match in NAME.finditer(self.text):
            words: list[str] = []
            for word in match[1].split():
                if not word[0].isupper():
                    break
                words.append(word)
            if words:
                called = match.group().split()[0].lower()
                return " ".join([called, *words[:4]])
        return None

    def read(self) -> Read:
        if not self.eat(_BEFORE, self.due) and not self.eat(_UNTIL, self.due):
            self.eat(_BEFORE_HOUR, self.due_hour)
        if not self.eat(_THIS, self.this):
            self.eat(_DAY, self.day)
        if not self.eat(_RANGE, self.between):
            # "1h30p" is a length, and "mất 2h" too.
            self.eat(_LENGTH, self.length)
            self.eat(_CLOCK, self.clock)
        self.eat(re.compile(URGENT), self.urgent)
        return replace(self.found, title=self.title(), person=self.person())

    def title(self) -> str:
        left = "".join(
            " " if eaten == EATEN else letter
            for letter, eaten in zip(self.text, self.rest, strict=True)
        )
        return clean(left) or clean(self.text) or self.text.strip()


def clean(text: str) -> str:
    """One line, without the words around a task that say nothing."""
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"\s*,(?:\s*,)*\s*", ", ", text).strip()
    before = None
    while before != text:
        before = text
        text = TRAILING.sub("", LEADING.sub("", text))
    return text[:1].upper() + text[1:]


def read(text: str, now: datetime) -> Read:
    return _Reader(text, now).read()
