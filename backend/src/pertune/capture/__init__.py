"""Reads what the user typed: when, how long, how urgent, who. Rules only, in Vietnamese.

Pure functions. What a rule is not sure about stays in the title.
"""

from pertune.capture.read import Part, Person, Read, clean, read
from pertune.capture.text import NOTE_LENGTH, Sentence, is_note, plain, sentences

__all__ = [
    "NOTE_LENGTH",
    "Part",
    "Person",
    "Read",
    "Sentence",
    "clean",
    "is_note",
    "plain",
    "read",
    "sentences",
]
