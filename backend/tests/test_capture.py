"""What Pertune understands of a sentence. The conventions are in docs/PRODUCT.md."""

from datetime import datetime

import pytest

from pertune.capture import is_note, plain, read, sentences

# A Tuesday morning.
NOW = datetime(2027, 1, 5, 9, 10)


def understood(text: str, now: datetime = NOW) -> dict[str, object]:
    return {name: value for name, value in vars(read(text, now)).items() if value}


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        (
            "mai nhớ hỏi anh Nam vụ bản vẽ, chắc mất 30p, gấp trước thứ 6",
            {
                "title": "Hỏi anh Nam vụ bản vẽ",
                "day": "2027-01-06",
                "due": "2027-01-07",
                "minutes": 30,
                "urgent": True,
                "person": "anh Nam",
            },
        ),
        ("3h chiều mai họp với kho", {"title": "Họp với kho", "day": "2027-01-06", "at": 900}),
        ("chiều mai 3h họp", {"title": "Họp", "day": "2027-01-06", "at": 900}),
        ("15h họp", {"title": "Họp", "day": "2027-01-05", "at": 900}),
        ("họp lúc 9 giờ 30 sáng mai", {"title": "Họp", "day": "2027-01-06", "at": 570}),
        ("mốt nộp đơn", {"title": "Nộp đơn", "day": "2027-01-07"}),
        ("đặt vé 3 ngày nữa", {"title": "Đặt vé", "day": "2027-01-08"}),
        ("dọn kho mất 2h", {"title": "Dọn kho", "minutes": 120}),
        ("viết báo cáo 1 tiếng rưỡi", {"title": "Viết báo cáo", "minutes": 90}),
        ("sửa mẫu, chắc mất tiếng rưỡi", {"title": "Sửa mẫu", "minutes": 90}),
        ("đọc sách nửa tiếng", {"title": "Đọc sách", "minutes": 30}),
        ("1h30p viết bài", {"title": "Viết bài", "minutes": 90}),
        (
            "họp 9h-10h30 mai",
            {"title": "Họp", "day": "2027-01-06", "at": 540, "minutes": 90},
        ),
        (
            "học tiếng Anh nửa tiếng tối nay",
            {"title": "Học tiếng Anh", "day": "2027-01-05", "part": "evening", "minutes": 30},
        ),
        ("mai goi chi Ha", {"title": "Goi chi Ha", "day": "2027-01-06"}),
    ],
)
def test_an_everyday_sentence(text: str, expected: dict[str, object]) -> None:
    assert understood(text) == expected


@pytest.mark.parametrize(
    ("text", "due"),
    [
        ("gửi trước thứ 6", "2027-01-07"),
        ("in phiếu trước chiều mai", "2027-01-06"),
        ("in phiếu trước ngày mai", "2027-01-05"),
        ("gửi trước sáng thứ 6", "2027-01-07"),
        ("gửi trước ngày 10/1", "2027-01-09"),
        ("hạn 10/1 nộp thuế", "2027-01-10"),
        ("nộp chậm nhất thứ 6", "2027-01-08"),
        ("xong trong hôm nay", "2027-01-05"),
        # On that weekday itself it means the one next week.
        ("gửi trước thứ 3", "2027-01-11"),
    ],
)
def test_the_last_day_on_which_it_is_in_time(text: str, due: str) -> None:
    found = read(text, NOW)
    assert (found.due, found.day) == (due, None)


@pytest.mark.parametrize(
    ("now", "text", "day"),
    [
        (NOW, "thứ 6 họp", "2027-01-08"),
        (NOW, "thứ 3 họp", "2027-01-12"),
        (NOW, "thứ năm họp", "2027-01-07"),
        (NOW, "thứ 6 tuần sau họp", "2027-01-15"),
        (NOW, "chủ nhật đi chợ", "2027-01-10"),
        (NOW, "25/1 nộp", "2027-01-25"),
        (NOW, "ngày 3 trả phòng", "2027-02-03"),
        (datetime(2026, 12, 31, 8), "mai họp", "2027-01-01"),
        (datetime(2026, 12, 31, 8), "2/1 họp", "2027-01-02"),
        (datetime(2027, 2, 28, 8), "mốt họp", "2027-03-02"),
        (datetime(2027, 1, 31, 8), "ngày 30 họp", "2027-03-30"),
        (datetime(2028, 2, 28, 8), "mai họp", "2028-02-29"),
    ],
)
def test_days_at_the_edges(now: datetime, text: str, day: str) -> None:
    assert read(text, now).day == day


def test_a_guess_is_marked() -> None:
    weekend = read("cuối tuần dọn nhà", NOW)
    assert (weekend.day, weekend.guessed) == ("2027-01-09", ("day",))
    afternoon = read("lúc 2h gọi khách", NOW)
    assert (afternoon.at, afternoon.guessed) == (14 * 60, ("at",))


@pytest.mark.parametrize(
    "text",
    [
        "Họp 2h",
        "Họp 5 giờ",
        "Nộp 31/2",
        "3/1 đã nộp",
        "Mai mốt học vẽ",
        "Gọi Mai",
        "Chị Mai gọi lại",
        "Mua gấp đôi giấy",
        "Đọc phần thứ 2",
        "In 3/4 số phiếu",
        "30p nữa gọi lại",
        "3h chiều qua đón con",
        "Một việc nhỏ",
        "Học tiếng Anh",
        "Không gấp",
        "Viết cho a@b.vn",
        "Xem https://vi.example/25/1?t=30p",
    ],
)
def test_what_is_not_sure_stays_in_the_title(text: str) -> None:
    found = read(text, NOW)
    assert found.title == text
    assert (found.day, found.due, found.at, found.minutes, found.urgent) == (
        None, None, None, None, False,
    )  # fmt: skip


def test_an_hour_before_which_it_has_to_be_done_stays_visible() -> None:
    found = read("gửi báo cáo trước 5h chiều mai", NOW)
    assert (found.title, found.due, found.at) == (
        "Gửi báo cáo trước 5h chiều", "2027-01-06", None,
    )  # fmt: skip


def test_words_alone_still_make_a_title() -> None:
    assert read("mai", NOW).title == "Mai"
    assert read("  gấp  ", NOW).title == "Gấp"


def test_a_note_is_long_or_has_lines() -> None:
    assert not is_note("mai gọi anh Nam\n")
    assert is_note("a\nb")
    assert is_note("x" * 141)


def test_sentences_point_into_the_note() -> None:
    note = "Họp kho. chốt thứ 5 kiểm kê!\n\n- in phiếu v.v. rồi gửi\n1. số 1.5 là đúng"
    found = sentences(note)
    assert [one.text for one in found] == [
        "Họp kho.",
        "chốt thứ 5 kiểm kê!",
        "in phiếu v.v. rồi gửi",
        "số 1.5 là đúng",
    ]
    assert all(note[one.start : one.end] == one.text for one in found)


def test_a_sentence_may_end_with_a_number() -> None:
    found = sentences("Xong trước thứ 5. Đã chốt.\n 1. Một\n12. Mười hai")
    assert [one.text for one in found] == ["Xong trước thứ 5.", "Đã chốt.", "Một", "Mười hai"]


def test_search_text_has_no_accents() -> None:
    assert plain("Kiểm kê kệ Đ") == "kiem ke ke d"


def test_a_day_after_the_due_date_is_about_something_else() -> None:
    found = read("chốt là thứ 5 kiểm kê lại kệ B, mình phải in phiếu trước chiều mai", NOW)
    assert (found.day, found.due) == (None, "2027-01-06")
    assert found.title == "Chốt là thứ 5 kiểm kê lại kệ B, mình phải in phiếu"
