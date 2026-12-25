"""Where tasks land, and why. Everything here is made up."""

from datetime import datetime

from pertune.plan import Busy, Hours, Job, Slot, free, overload, parts, propose

# A Tuesday.
NOW = datetime(2027, 1, 5, 9, 10)
TODAY, WEDNESDAY, FRIDAY, SATURDAY = "2027-01-05", "2027-01-06", "2027-01-08", "2027-01-09"
HOURS: Hours = {day: (480, 1020) if day < 5 else None for day in range(7)}
LUNCH = [Busy(day, 720, 60, work=False) for day in (TODAY, WEDNESDAY, "2027-01-07", FRIDAY)]


def one(job: Job, busy: list[Busy] | None = None, now: datetime = NOW) -> Slot | None:
    slots, _ = propose([job], LUNCH if busy is None else busy, HOURS, now)
    return slots[0] if slots else None


def where(slot: Slot | None) -> tuple[str, int] | None:
    return (slot.day, slot.start) if slot else None


def codes(slot: Slot | None) -> list[str]:
    return [reason.code for reason in slot.reasons] if slot else []


def test_the_earliest_gap_long_enough() -> None:
    busy = [*LUNCH, Busy(TODAY, 570, 30), Busy(TODAY, 615, 30)]
    assert where(one(Job(1, minutes=15), busy)) == (TODAY, 555)
    assert where(one(Job(1, minutes=60), busy)) == (TODAY, 645)
    # An hour and a half fits before lunch no more.
    assert where(one(Job(1, minutes=90), busy)) == (TODAY, 780)


def test_same_data_same_answer() -> None:
    jobs = [Job(3, 45), Job(1, 60, due=FRIDAY), Job(2, 30, urgent=True), Job(4, 120)]
    assert propose(jobs, LUNCH, HOURS, NOW) == propose(jobs[::-1], LUNCH, HOURS, NOW)


def test_urgent_first_then_what_is_due() -> None:
    slots, _ = propose(
        [Job(1, 30), Job(2, 30, due=FRIDAY), Job(3, 30, urgent=True)], [], HOURS, NOW
    )
    assert [slot.job for slot in slots] == [3, 2, 1]
    assert codes(slots[0]) == ["urgent", "earliest"]


def test_never_after_it_is_due() -> None:
    busy = [Busy(TODAY, 480, 540)]
    assert one(Job(1, 30, due=TODAY), busy) is None
    assert propose([Job(1, 30, due=TODAY)], busy, HOURS, NOW)[1] == {1: 30}
    assert where(one(Job(1, 30), busy)) == (WEDNESDAY, 480)


def test_a_day_keeps_some_room_until_nothing_else_is_left() -> None:
    busy = [Busy(TODAY, 600, 420)]
    assert where(one(Job(1, 30), busy)) == (WEDNESDAY, 480)
    assert where(one(Job(1, 30, due=TODAY), busy)) == (TODAY, 555)


def test_long_tasks_come_in_parts() -> None:
    assert [parts(n) for n in (30, 90, 91, 100, 120, 200)] == [
        [30], [90], [60, 31], [60, 40], [60, 60], [75, 75, 50],
    ]  # fmt: skip
    assert all(min(parts(n)) >= 30 and sum(parts(n)) == n for n in range(30, 1200))
    slots, missing = propose([Job(1, 180)], LUNCH, HOURS, NOW)
    assert (sum(slot.minutes for slot in slots), missing) == (180, {})
    assert "split" in codes(slots[0])


def test_nights_and_days_off_stay_free() -> None:
    assert where(one(Job(1, 30), now=datetime(2027, 1, 8, 16, 50))) == ("2027-01-11", 480)
    # Unless the user said so.
    assert where(one(Job(1, 30, day=SATURDAY))) == (SATURDAY, 480)


def test_the_time_the_user_gave() -> None:
    slot = one(Job(1, at=900, day=WEDNESDAY))
    assert (where(slot), codes(slot)) == ((WEDNESDAY, 900), ["given-time", "estimated"])
    # Taken: it does not end up anywhere else.
    assert one(Job(1, at=720, day=WEDNESDAY)) is None
    assert one(Job(1, at=500, day=TODAY)) is None


def test_the_part_of_the_day_the_user_gave() -> None:
    assert where(one(Job(1, part="evening"))) == (TODAY, 18 * 60)
    assert where(one(Job(1, day=WEDNESDAY, part="afternoon"))) == (WEDNESDAY, 780)


def test_a_day_that_was_full_is_explained() -> None:
    slot = one(Job(1, 60, day=TODAY), [Busy(TODAY, 480, 540)])
    assert where(slot) == (WEDNESDAY, 480)
    assert "later-day" in codes(slot)


def test_the_room_left_today() -> None:
    # 9:10 to 17:00 is 470 minutes, minus lunch and an hour of work that overlaps it.
    assert free(LUNCH, HOURS, NOW) == 410
    assert free([*LUNCH, Busy(TODAY, 690, 60)], HOURS, NOW) == 380
    assert free([], HOURS, datetime(2027, 1, 9, 9)) == 0


def test_too_much_for_today() -> None:
    busy = [Busy(TODAY, 540, 435)]
    waiting = [Job(1, 60, due=TODAY), Job(2, 60, due=FRIDAY)]
    found = overload(waiting, [], busy, HOURS, NOW)
    assert found is not None
    # 45 minutes are left and two hours are needed.
    assert (found.minutes, found.job, found.day) == (75, 2, WEDNESDAY)


def test_nothing_to_say_when_it_fits_or_work_is_over() -> None:
    assert overload([Job(1, 60)], [], LUNCH, HOURS, NOW) is None
    assert overload([Job(1, 60)], [], [], HOURS, datetime(2027, 1, 5, 18)) is None


def test_what_cannot_wait_is_not_suggested() -> None:
    busy = [Busy(TODAY, 540, 480)]
    found = overload([Job(1, 60, due=TODAY), Job(2, 60, urgent=True)], [], busy, HOURS, NOW)
    assert found is not None
    assert (found.minutes, found.job) == (120, None)
