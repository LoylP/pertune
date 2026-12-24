"""Data labels shared by every module. Imports nothing else from Pertune."""

from collections.abc import Iterable
from enum import StrEnum


class Label(StrEnum):
    PUBLIC = "public"
    TOPIC = "topic"
    PRIVATE = "private"


def strictest(labels: Iterable[object]) -> Label:
    """Combine labels. Anything missing or unknown counts as PRIVATE."""
    found = list(labels)
    if not found or not all(isinstance(label, Label) for label in found):
        return Label.PRIVATE
    return next(label for label in (Label.PRIVATE, Label.TOPIC, Label.PUBLIC) if label in found)
