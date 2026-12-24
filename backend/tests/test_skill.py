"""The skill for AI chats: what it packs, and what its check lets through."""

import copy
import importlib.util
import io
import json
import re
import zipfile
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from pertune.api.skill import SKILL, pack
from pertune.fields import PACKS, FieldContent
from pertune.handoff import write_brief

ROOT = Path(__file__).parents[2]
EXAMPLE: dict[str, Any] = json.loads((SKILL / "assets/example.json").read_text("utf-8"))


def build(data: Any) -> tuple[str | None, list[str]]:
    spec = importlib.util.spec_from_file_location("build", SKILL / "scripts/build.py")
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    text = data if isinstance(data, str) else json.dumps(data)
    return module.build(text, "<script>__DATA__</script>")


def test_the_example_builds_and_its_field_fits_the_app() -> None:
    page, problems = build(EXAMPLE)
    assert problems == [] and page
    assert json.loads(page.removeprefix("<script>").removesuffix("</script>")) == EXAMPLE
    for field in EXAMPLE["fields"]:
        FieldContent.model_validate(field)


@pytest.mark.parametrize("pack_id", PACKS)
def test_the_fields_of_the_app_fit_the_skill(pack_id: str) -> None:
    field = PACKS[pack_id].model_dump(mode="json")
    problems = build({**EXAMPLE, "fields": [field]})[1]
    # The skill asks for shorter texts than the app does, and nothing else.
    assert [p for p in problems if "at most" not in p] == []


def _set(path: str, value: Any) -> Callable[[dict[str, Any]], None]:
    *before, last = path.split(".")

    def change(data: Any) -> None:
        for part in before:
            data = data[int(part) if part.isdigit() else part]
        data[last] = value

    return change


WAY = "fields.0.problems.0.ways.0"
BAD: list[tuple[str, Any, str]] = [
    ("news.0.link", "", "news 1, link"),
    ("news.0.link", "http://demo.example/a", "news 1, link"),
    ("news.0.link", 'https://demo.example/" onclick="x', "news 1, link"),
    ("news.0.title", {"vi": "Chỉ có tiếng Việt"}, "news 1, title, en"),
    ("news.0.title", "text", "news 1, title"),
    ("news.0.line", {"vi": "a" * 111, "en": "b"}, "news 1, line, vi: has 111 letters, at most 110"),
    ("news.0.points", [], "news 1, points"),
    ("news.0.kind", "gossip", "news 1, kind"),
    ("news.0.kind", ["model"], "news 1, kind"),
    ("news.0.published", "yesterday", "news 1, published"),
    ("news", [None], "news 1"),
    ("news", [], "news"),
    ("day", "2026-02-30", "day"),
    ("languages", ["vi", "tlh"], "languages 2"),
    ("fields.0.problems.0.id", "Có Dấu", "fields 1, problems"),
    ("fields.0.problems.1.id", "match-invoices", "twice"),
    ("fields.0.problems.1.ready", "now", ""),
    ("fields.0.problems.2.ways.0.evidence.0.link", "", "evidence 1, link"),
    (f"{WAY}.skill", "magic", "ways 1, skill"),
    (f"{WAY}.steps", [], "ways 1, steps"),
    ("boards.0.ranked.0.score", "150", "ranked 1, score"),
    ("boards.0.ranked.0.score", 1, "best model comes first"),
    ("boards.1.id", "general", "twice"),
]


@pytest.mark.parametrize(("path", "value", "says"), BAD)
def test_bad_data_builds_nothing_and_names_the_place(path: str, value: Any, says: str) -> None:
    data = copy.deepcopy(EXAMPLE)
    _set(path, value)(data)
    page, problems = build(data)
    if not says:  # measured in one project, so it may be called useful
        assert page
        return
    assert page is None
    assert says in "\n".join(problems)


def test_useful_now_needs_someone_who_measured_it() -> None:
    data = copy.deepcopy(EXAMPLE)
    data["fields"][0]["problems"][0]["ways"].pop(0)
    page, problems = build(data)
    assert page is None and any("ready: now needs evidence" in p for p in problems)


@pytest.mark.parametrize("text", ["", "[]", "null", "{", '{"day": NaN}', '"text"'])
def test_what_is_not_data_is_refused(text: str) -> None:
    page, problems = build(text)
    assert page is None and problems


def test_no_text_can_leave_the_place_of_the_data() -> None:
    data = copy.deepcopy(EXAMPLE)
    data["news"][0]["hook"] = "</script><b>"
    data["news"][0]["hook_note"] = "__DATA__ \\1 $&"
    page, _ = build(data)
    assert page and page.count("<") == 2
    assert json.loads(page.removeprefix("<script>").removesuffix("</script>")) == data


def test_the_package_has_the_skill_and_nothing_else() -> None:
    packed = pack()
    assert packed == pack()
    with zipfile.ZipFile(io.BytesIO(packed)) as file:
        names = file.namelist()
        skill = file.read("pertune/SKILL.md").decode()
        page = file.read("pertune/assets/page.html").decode()
    assert sorted(names) == [
        "pertune/SKILL.md",
        "pertune/assets/example.json",
        "pertune/assets/page.html",
        "pertune/references/data.md",
        "pertune/references/hosts.md",
        "pertune/scripts/build.py",
    ]
    assert re.match(r"---\nname: pertune\ndescription: .{20,1000}\n", skill)
    for name in re.findall(r"`((?:assets|references|scripts)/[\w.-]+)`", skill):
        assert f"pertune/{name}" in names
    # The common steps work with any product. What differs is in hosts.md.
    assert not re.search(r"Claude|ChatGPT|Gemini", skill)
    assert page.count("__DATA__") == 1
    assert not re.search(r"""(?:src|href)=["']?(?:https?:)?//""", page.split("<script")[0])


def test_a_brief_has_the_same_words_in_a_chat() -> None:
    brief = write_brief(
        link="https://demo.example/a", why="", want="Một bản thử", repo="demo/app", done="Chạy được"
    )
    assert brief == (ROOT / "fixtures/brief.txt").read_text("utf-8")
