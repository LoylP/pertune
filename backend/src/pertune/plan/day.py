"""Whether today fits."""

from collections.abc import Sequence
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta

from pertune.plan.slots import Busy, Hours, Job, propose


@dataclass(frozen=True)
class Overload:
    minutes: int
    # The task that can wait without being late, and the day that has room for it.
    job: int | None = None
    day: str | None = None


def free(busy: Sequence[Busy], hours: Hours, now: datetime) -> int:
    """Minutes of today's working hours that are still open."""
    today, around = now.date().isoformat(), hours.get(now.weekday())
    if around is None:
        return 0
    at = max(around[0], now.hour * 60 + now.minute)
    left = 0
    for taken in sorted((b for b in busy if b.day == today), key=lambda b: b.start):
        left += max(0, min(taken.start, around[1]) - at)
        at = max(at, taken.end)
    return left + max(0, around[1] - at)


def overload(
    waiting: Sequence[Job], placed: Sequence[Job], busy: Sequence[Busy], hours: Hours, now: datetime
) -> Overload | None:
    """`waiting` are today's tasks without a time, `placed` those that have one later today."""
    # In the evening and at the weekend nothing has to fit.
    if (around := hours.get(now.weekday())) is None or now.hour * 60 + now.minute >= around[1]:
        return None
    # What is meant for the evening does not need the working hours.
    needs = sum(job.needs for job in waiting if job.part != "evening" and job.at is None)
    short = needs - free(busy, hours, now)
    if short <= 0:
        return None
    today = now.date().isoformat()
    can_wait = [
        job
        for job in (*waiting, *placed)
        if not job.urgent and job.at is None and (job.due is None or job.due > today)
    ]
    # One that solves it alone, as small as possible. Otherwise the largest.
    enough = sorted((j for j in can_wait if j.needs >= short), key=lambda j: (j.needs, j.id))
    rest = sorted((j for j in can_wait if j.needs < short), key=lambda j: (-j.needs, j.id))
    tomorrow = (date.fromisoformat(today) + timedelta(days=1)).isoformat()
    for job in (*enough, *rest):
        slots, missing = propose([replace(job, day=tomorrow)], busy, hours, now)
        if slots and not missing:
            return Overload(short, job.id, slots[0].day)
    return Overload(short)
