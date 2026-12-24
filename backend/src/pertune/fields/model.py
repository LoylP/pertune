"""One shape for every field: shipped with Pertune, written here, or made in an AI chat.

Everything in it may come from outside, so reading it checks lengths, links and evidence.
"""

import re
import unicodedata
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

Language = Literal["vi", "en", "ja", "ko", "zh", "fr", "de", "es"]
# A board of the models page. Which models are strong is looked up there, never written here.
Skill = Literal["general", "chat", "webdev", "agent", "vision", "document", "search"]
Color = Literal["model", "tool", "guide", "study", "business", "safety", "policy", "view"]
# Measured by others, measured in one project, the seller's own numbers, or nothing found.
Level = Literal["independent", "project", "vendor", "none"]
Ready = Literal["now", "try", "wait"]

MEASURED: tuple[Level, ...] = ("independent", "project")


def _some(text: dict[Language, str]) -> dict[Language, str]:
    if not text:
        raise ValueError("needs at least one language")
    return text


Short = Annotated[
    dict[
        Language,
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)],
    ],
    AfterValidator(_some),
]
Long = Annotated[
    dict[
        Language,
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)],
    ],
    AfterValidator(_some),
]
Id = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{0,59}$")]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
WebLink = Annotated[str, StringConstraints(pattern=r"^(https://[^\s\"'<>]+)?$", max_length=2000)]
Day = Annotated[str, StringConstraints(pattern=r"^(\d{4}(-\d{2}){0,2})?$")]


class Part(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Evidence(Part):
    level: Level
    says: Long
    source: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""
    # YYYY, YYYY-MM or YYYY-MM-DD, as exact as the source is.
    date: Day = ""
    link: WebLink = ""

    @model_validator(mode="after")
    def points_somewhere(self) -> "Evidence":
        if self.level != "none" and not (self.link and self.source):
            raise ValueError("evidence needs a source and a link")
        return self


class Tool(Part):
    name: Name
    note: Short


class Way(Part):
    title: Short
    when: Short
    steps: Annotated[list[Long], Field(min_length=1, max_length=6)]
    tools: Annotated[list[Tool], Field(max_length=6)] = []
    skill: Skill = "general"
    evidence: Annotated[list[Evidence], Field(min_length=1, max_length=6)]


class Solved(Part):
    """One problem and how AI helps with it."""

    id: Id
    ready: Ready
    title: Short
    about: Long
    hook: Short
    hook_note: Short
    advice: Long
    good: Annotated[list[Long], Field(max_length=6)]
    careful: Annotated[list[Long], Field(max_length=6)]
    ways: Annotated[list[Way], Field(min_length=1, max_length=5)]

    @model_validator(mode="after")
    def works_only_when_measured(self) -> "Solved":
        if self.ready == "now" and not any(
            e.level in MEASURED for w in self.ways for e in w.evidence
        ):
            raise ValueError("works now needs a measurement")
        return self


class FieldContent(Part):
    id: Id
    name: Short
    color: Color = "business"
    verdict: Long
    # News with one of these belongs to the field.
    words: Annotated[list[Name], Field(max_length=20)] = []
    # When and by which model it was written.
    updated: Day = ""
    by: Annotated[str, StringConstraints(max_length=120)] = ""
    problems: Annotated[list[Solved], Field(min_length=1, max_length=12)]

    @model_validator(mode="after")
    def every_problem_has_its_own_id(self) -> "FieldContent":
        if len({problem.id for problem in self.problems}) != len(self.problems):
            raise ValueError("two problems have the same id")
        return self


def slug(text: str) -> str:
    plain = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    plain = "".join(letter for letter in plain if not unicodedata.combining(letter))
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:50].strip("-")
