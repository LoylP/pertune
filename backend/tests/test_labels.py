import pytest

from pertune.labels import Label, strictest

PUBLIC, TOPIC, PRIVATE = Label.PUBLIC, Label.TOPIC, Label.PRIVATE


@pytest.mark.parametrize(
    ("labels", "expected"),
    [
        ([PUBLIC, PUBLIC], PUBLIC),
        ([PUBLIC, TOPIC], TOPIC),
        ([PUBLIC, TOPIC, PRIVATE], PRIVATE),
        ([], PRIVATE),
        ([PUBLIC, None], PRIVATE),
        ([PUBLIC, "public"], PRIVATE),
        ([PUBLIC, "secret"], PRIVATE),
    ],
)
def test_strictest_label_wins_and_unknown_is_private(labels: list[object], expected: Label) -> None:
    assert strictest(labels) is expected
