"""Asks the real Claude Code about made-up notes and news, and compares with known answers.

Run by hand, because it uses the user's Claude plan: about 35,000 tokens for everything.
    cd backend && uv run python ../scripts/grade_claude.py [notes|news] [numbers...]
"""

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from typing import Any

from pertune.api.fields import known_fields
from pertune.assist import Letter, Lines, news, split
from pertune.assist.lines import has_link, new_facts
from pertune.capture import plain, sentences
from pertune.llm import CATALOG, ClaudeCode
from pertune.store import Database
from pertune.store.fields import FieldStore

FIXTURES = Path(__file__).parents[1] / "fixtures" / "claude"
MODEL = CATALOG["claude-code"].models[0][0]
AT_ONCE = 3


def ask(letter: Letter) -> tuple[list[str], int, float]:
    pieces: list[str] = []
    started = time.monotonic()
    told = ClaudeCode().ask(
        MODEL, letter.system, letter.text, seconds=180, most_tokens=letter.most,
        heard=pieces.append, stop=Event(),
    )  # fmt: skip
    lines = Lines()
    whole = lines.add("".join(pieces)) + lines.end()
    return whole, told.input_tokens + told.output_tokens, time.monotonic() - started


def note(case: Any) -> dict[str, Any]:
    texts = [one.text for one in sentences(case["text"])]
    lines, tokens, seconds = ask(split.letter(texts))
    items = [item for line in lines if (item := split.read_line(line, texts))]
    todo = [(item.sentence + 1, plain(item.text)) for item in items if item.group == "todo"]
    missed = [
        want
        for want in case["tasks"]
        if not any(n == want["sentence"] and plain(want["words"]) in text for n, text in todo)
    ]
    wanted = {want["sentence"] for want in case["tasks"]}
    return {
        "wanted": len(case["tasks"]),
        "missed": missed,
        "extra": [text for number, text in todo if number not in wanted],
        "refused": [line for line in lines if split.read_line(line, texts) is None],
        "invented": sum(new_facts(item.text, texts[item.sentence]) for item in items),
        "links": sum(has_link(i.text) and not has_link(texts[i.sentence]) for i in items),
        "tokens": tokens,
        "seconds": round(seconds, 1),
        "letter": letter_size(split.letter(texts)),
    }


def letter_size(letter: Letter) -> tuple[int, int]:
    return len(letter.system) + len(letter.text), letter.usual


def issue(case: Any, ways: list[news.Page]) -> dict[str, Any]:
    pages = [
        news.Page(f"news-{n}", one["title"], one["text"], foreign=one["title"].isascii())
        for n, one in enumerate(case["news"], 1)
    ]
    work = [news.Work(number, title) for number, title in enumerate(case["tasks"], 1)]
    asked = news.NewsLetter(work, [*pages, *ways], "tiếng Việt")
    lines, tokens, seconds = ask(asked.letter)
    found = [(line, asked.read_line(line)) for line in lines]
    matches = [one for _, one in found if isinstance(one, news.Match)]
    got = {(str(m.work.id), m.page.ref.replace("news-", "T")) for m in matches}
    return {
        "wanted": len(case["expect"]),
        "missed": [
            number
            for number, codes in case["expect"].items()
            if not any((number, code) in got for code in codes)
        ],
        "extra": [
            f"{m.work.title} <- {m.page.title}" for m in matches if m.work.id in case["none"]
        ],
        "matches": [f"{m.work.title} <- {m.page.title}: {m.why} | {m.step}" for m in matches],
        "titles": [one.title for _, one in found if isinstance(one, news.Titled)],
        "refused": [line for line, one in found if one is None],
        "invented": 0,
        "links": sum(has_link(m.why, m.step) for m in matches),
        "tokens": tokens,
        "seconds": round(seconds, 1),
        "letter": letter_size(asked.letter),
    }


def main() -> None:
    kind = sys.argv[1] if len(sys.argv) > 1 else "all"
    only = {int(number) for number in sys.argv[2:]}
    with TemporaryDirectory() as data:
        ways = [
            news.Page(f"{c.id}/{p.id}", p.title["vi"], p.about["vi"], way=True)
            for c in known_fields(FieldStore(Database(Path(data))))
            for p in c.problems
            if "vi" in p.title
        ]
    jobs: list[tuple[str, Any]] = []
    for name, work in (("notes", note), ("news", lambda case: issue(case, ways))):
        cases = json.loads((FIXTURES / f"{name}.json").read_text("utf-8"))
        if kind in (name, "all"):
            jobs += [
                (f"{name} {number}", (work, case))
                for number, case in enumerate(cases, 1)
                if not only or number in only
            ]
    with ThreadPoolExecutor(AT_ONCE) as pool:
        results = list(pool.map(lambda job: (job[0], job[1][0](job[1][1])), jobs))
    for name, result in results:
        print(f"## {name}")
        for key, value in result.items():
            print(f"  {key}: {json.dumps(value, ensure_ascii=False)}")
    for kind in ("notes", "news"):
        mine = [result for name, result in results if name.startswith(kind)]
        if not mine:
            continue
        wanted, missed = (sum(r["wanted"] for r in mine), sum(len(r["missed"]) for r in mine))
        print(
            f"{kind}: {wanted - missed}/{wanted} found ({(wanted - missed) / wanted:.0%}), "
            f"{sum(len(r['extra']) for r in mine)} extra, "
            f"{sum(r['invented'] for r in mine)} invented, {sum(r['links'] for r in mine)} links, "
            f"{sum(len(r['refused']) for r in mine)} lines refused, "
            f"{sum(r['tokens'] for r in mine)} tokens"
        )


if __name__ == "__main__":
    main()
