"""Where a task fits, and why there."""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal

STEP = 15
USUAL_MINUTES = 30
LONG = 90
SHORTEST_PART = 30
# A day keeps some room for what nobody planned.
FULL_SHARE = 0.8
AHEAD = 14
EVENING = (18 * 60, 22 * 60)
USUAL_DAY = (8 * 60, 17 * 60)
WINDOWS = {"morning": (0, 12 * 60), "noon": (11 * 60, 14 * 60), "afternoon": (12 * 60, 18 * 60)}

# Why a slot is where it is. `value` is what the text needs: a day or a number of minutes.
Code = Literal[
    "given-time", "given-part", "urgent", "due", "late", "earliest", "estimated", "split",
    "later-day",
    "chosen",
    "chosen-day",
]  # fmt: skip


@dataclass(frozen=True)
class Reason:
    code: Code
    value: str | int | None = None


@dataclass(frozen=True)
class Job:
    id: int
    # None: the user did not say, so it counts as USUAL_MINUTES.
    minutes: int | None = None
    day: str | None = None
    due: str | None = None
    at: int | None = None
    part: str | None = None
    urgent: bool = False

    @property
    def needs(self) -> int:
        return self.minutes or USUAL_MINUTES


@dataclass(frozen=True)
class Busy:
    day: str
    start: int
    minutes: int
    # Work counts against the room that a day keeps free. A lunch break does not.
    work: bool = True

    @property
    def end(self) -> int:
        return self.start + self.minutes


@dataclass(frozen=True)
class Slot:
    job: int
    day: str
    start: int
    minutes: int
    reasons: tuple[Reason, ...]


# For each day of the week from Monday: when work starts and ends, or None.
Hours = Mapping[int, tuple[int, int] | None]


def parts(minutes: int) -> list[int]:
    """A long task in pieces that can each be done in one go."""
    if minutes <= LONG:
        return [minutes]
    count = -(-minutes // LONG)
    sizes: list[int] = []
    for left in range(count, 0, -1):
        size = minutes if left == 1 else -(-minutes // left // STEP) * STEP
        sizes.append(size)
        minutes -= size
    if sizes[-1] < SHORTEST_PART:
        sizes[-2:] = [sum(sizes[-2:])]
    return sizes


def clash(busy: Iterable[Busy], day: str, start: int, minutes: int) -> Busy | None:
    return next(
        (b for b in busy if b.day == day and b.start < start + minutes and start < b.end), None
    )


def window(hours: Hours, day: date, job: Job) -> tuple[int, int] | None:
    if job.part == "evening":
        return EVENING
    work = hours.get(day.weekday())
    if work is None and job.day == day.isoformat():
        # The user asked for this day off.
        work = USUAL_DAY
    if work is None or job.part is None:
        return work
    early, late = WINDOWS[job.part]
    start, end = max(work[0], early), min(work[1], late)
    return (start, end) if start < end else (early or USUAL_DAY[0], late)


def _soonest(now: datetime) -> int:
    return (now.hour * 60 + now.minute) // STEP * STEP + STEP


class _Planner:
    def __init__(self, busy: Sequence[Busy], hours: Hours, now: datetime) -> None:
        self.busy, self.hours, self.now = list(busy), hours, now
        self.today = now.date()

    def worked(self, day: str) -> int:
        return sum(b.minutes for b in self.busy if b.work and b.day == day)

    def is_late(self, job: Job) -> bool:
        """Then there is nothing left to be in time for, only as soon as possible."""
        return job.due is not None and job.due < self.today.isoformat()

    def place(self, job: Job, minutes: int) -> tuple[date, int] | None:
        """The earliest gap before it is due."""
        first = max(self.today, date.fromisoformat(job.day)) if job.day else self.today
        last = first + timedelta(days=AHEAD)
        if job.due and not self.is_late(job):
            last = min(last, date.fromisoformat(job.due))
        days = [first + timedelta(days=n) for n in range((last - first).days + 1)]
        for share in (FULL_SHARE, 1.0):
            for day in days:
                around = window(self.hours, day, job)
                if around is None:
                    continue
                text = day.isoformat()
                room = (around[1] - around[0]) * share
                if self.worked(text) + minutes > room and job.part is None:
                    continue
                start = max(around[0], _soonest(self.now)) if day == self.today else around[0]
                while start + minutes <= around[1]:
                    taken = clash(self.busy, text, start, minutes)
                    if taken is None:
                        return day, start
                    # The next step after what is in the way.
                    start += -(-(taken.end - start) // STEP) * STEP
        return None

    def reasons(self, job: Job, day: date, minutes: int, split: bool) -> tuple[Reason, ...]:
        found: list[Reason] = []
        if job.urgent:
            found.append(Reason("urgent"))
        if job.due:
            found.append(Reason("late" if self.is_late(job) else "due", job.due))
        if job.part:
            found.append(Reason("given-part", job.part))
        if job.day and job.day < day.isoformat() and job.day >= self.today.isoformat():
            found.append(Reason("later-day", job.day))
        found.append(Reason("earliest", minutes))
        if split:
            found.append(Reason("split", job.needs))
        if job.minutes is None:
            found.append(Reason("estimated", USUAL_MINUTES))
        return tuple(found)

    def take(self, slot: Slot) -> Slot:
        self.busy.append(Busy(slot.day, slot.start, slot.minutes))
        return slot

    def given(self, job: Job, at: int) -> Slot | None:
        """The user said when, so it goes there or nowhere."""
        day = max(self.today.isoformat(), job.day or "")
        past = day == self.today.isoformat() and at < self.now.hour * 60 + self.now.minute
        if past or at + job.needs > 24 * 60 or clash(self.busy, day, at, job.needs):
            return None
        reasons = [Reason("given-time")]
        if job.minutes is None:
            reasons.append(Reason("estimated", USUAL_MINUTES))
        return self.take(Slot(job.id, day, at, job.needs, tuple(reasons)))

    def slots(self, job: Job) -> list[Slot]:
        if job.at is not None:
            slot = self.given(job, job.at)
            return [slot] if slot else []
        sizes = parts(job.needs)
        found: list[Slot] = []
        for minutes in sizes:
            if place := self.place(job, minutes):
                reasons = self.reasons(job, place[0], minutes, len(sizes) > 1)
                slot = Slot(job.id, place[0].isoformat(), place[1], minutes, reasons)
                found.append(self.take(slot))
        return found


def _order(job: Job) -> tuple[object, ...]:
    return (
        job.at is None,
        not job.urgent,
        min(job.due or "9999", job.day or "9999"),
        job.id,
    )


def propose(
    jobs: Iterable[Job], busy: Sequence[Busy], hours: Hours, now: datetime
) -> tuple[list[Slot], dict[int, int]]:
    """Slots for these tasks, and how many minutes of each found no room.

    Nothing in `busy` ever moves.
    """
    planner = _Planner(busy, hours, now)
    found: list[Slot] = []
    missing: dict[int, int] = {}
    for job in sorted(jobs, key=_order):
        slots = planner.slots(job)
        found += slots
        if left := job.needs - sum(slot.minutes for slot in slots):
            missing[job.id] = left
    return found, missing
