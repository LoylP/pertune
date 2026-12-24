"""Checks data.json and puts it into the page. Needs only Python 3.9 or newer.

Usage: python3 scripts/build.py data.json pertune.html
"""

import json
import re
import sys
from datetime import datetime
from pathlib import Path

LANGUAGES = {"vi", "en", "ja", "ko", "zh", "fr", "de", "es"}
KINDS = {"model", "tool", "guide", "study", "business", "safety", "policy", "view"}
SKILLS = {"general", "chat", "webdev", "agent", "vision", "document", "search"}
READY = {"now", "try", "wait"}
MEASURED = {"independent", "project"}
LEVELS = {*MEASURED, "vendor", "none"}
PAGE = Path(__file__).resolve().parent.parent / "assets" / "page.html"


class Checker:
    """Collects every problem instead of stopping at the first."""

    def __init__(self):
        self.problems = []
        self.languages = []

    def bad(self, where, why):
        self.problems.append(f"{where}: {why}")

    def part(self, given, where):
        if isinstance(given, dict):
            return given
        self.bad(where, "must be an object")
        return {}

    def many(self, given, where, least, most):
        if isinstance(given, list) and least <= len(given) <= most:
            return [(item, f"{where} {at}") for at, item in enumerate(given, 1)]
        self.bad(where, f"needs a list of {least} to {most}")
        return []

    def words(self, given, where, most, empty=False):
        if not isinstance(given, str) or not (given.strip() or empty):
            self.bad(where, "needs a text")
        elif len(given) > most:
            self.bad(where, f"has {len(given)} letters, at most {most}")

    def told(self, given, where, most):
        """One text in every language of the page."""
        given = self.part(given, where)
        for language in self.languages:
            self.words(given.get(language), f"{where}, {language}", most)
        if set(given) - set(self.languages):
            self.bad(where, "has a language that is not in languages")

    def one_of(self, given, where, known):
        if not isinstance(given, str) or given not in known:
            self.bad(where, f"must be one of {', '.join(sorted(known))}")

    def link(self, given, where):
        if not isinstance(given, str) or not re.fullmatch(r"https://[^\s\"'<>]{3,1990}", given):
            self.bad(where, "needs an https link")

    def day(self, given, where, forms):
        for form in forms:
            try:
                if isinstance(given, str) and datetime.strptime(given, form).strftime(form) == given:
                    return
            except ValueError:
                pass
        self.bad(where, "needs a date like 2026-01-02")

    def own_ids(self, given, where):
        ids = [item.get("id") for item in given if isinstance(item, dict)]
        for one in ids:
            if not isinstance(one, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,59}", one):
                self.bad(where, "an id needs small letters, digits and -")
        if len({str(one) for one in ids}) != len(ids):
            self.bad(where, "an id is used twice")

    def data(self, data):
        data = self.part(data, "file")
        self.day(data.get("day"), "day", ["%Y-%m-%d"])
        self.words(data.get("by"), "by", 60)
        for language, where in self.many(data.get("languages"), "languages", 1, 2):
            self.one_of(language, where, LANGUAGES)
            self.languages.append(str(language))
        if len(set(self.languages)) != len(self.languages):
            self.bad("languages", "the same one twice")
        for item, where in self.many(data.get("news"), "news", 1, 40):
            self.news(self.part(item, where), where)
        fields = self.many(data.get("fields"), "fields", 1, 5)
        self.own_ids([item for item, _ in fields], "fields")
        for item, where in fields:
            self.field(self.part(item, where), where)
        boards = self.many(data.get("boards"), "boards", 1, 7)
        self.own_ids([item for item, _ in boards], "boards")
        for item, where in boards:
            self.board(self.part(item, where), where)

    def news(self, news, where):
        self.one_of(news.get("kind"), f"{where}, kind", KINDS)
        for name, most in (("title", 60), ("line", 110), ("value", 200)):
            self.told(news.get(name), f"{where}, {name}", most)
        for point, at in self.many(news.get("points"), f"{where}, points", 3, 3):
            self.told(point, at, 220)
        self.words(news.get("hook"), f"{where}, hook", 16)
        self.words(news.get("hook_note"), f"{where}, hook_note", 80)
        for fact, at in self.many(news.get("facts"), f"{where}, facts", 2, 5):
            fact = self.part(fact, at)
            self.words(fact.get("name"), f"{at}, name", 30)
            self.words(fact.get("value"), f"{at}, value", 120)
        for word, at in self.many(news.get("keywords"), f"{where}, keywords", 1, 6):
            self.words(word, at, 60)
        self.words(news.get("match"), f"{where}, match", 60, empty=True)
        self.words(news.get("source"), f"{where}, source", 60)
        self.link(news.get("link"), f"{where}, link")
        self.day(news.get("published"), f"{where}, published", ["%Y-%m-%d", "%Y-%m-%dT%H:%M"])

    def field(self, field, where):
        self.told(field.get("name"), f"{where}, name", 40)
        self.one_of(field.get("color"), f"{where}, color", KINDS)
        self.told(field.get("verdict"), f"{where}, verdict", 200)
        for word, at in self.many(field.get("words"), f"{where}, words", 1, 20):
            self.words(word, at, 80)
        problems = self.many(field.get("problems"), f"{where}, problems", 1, 12)
        self.own_ids([item for item, _ in problems], f"{where}, problems")
        for item, at in problems:
            self.problem(self.part(item, at), at)

    def problem(self, problem, where):
        self.one_of(problem.get("ready"), f"{where}, ready", READY)
        limits = {"title": 60, "about": 200, "hook": 24, "hook_note": 110, "advice": 220}
        for name, most in limits.items():
            self.told(problem.get(name), f"{where}, {name}", most)
        for name in ("good", "careful"):
            for item, at in self.many(problem.get(name), f"{where}, {name}", 1, 6):
                self.told(item, at, 160)
        levels = set()
        for way, at in self.many(problem.get("ways"), f"{where}, ways", 1, 5):
            levels |= self.way(self.part(way, at), at)
        if problem.get("ready") == "now" and not levels & MEASURED:
            self.bad(f"{where}, ready", "now needs evidence of level independent or project")

    def way(self, way, where):
        self.told(way.get("title"), f"{where}, title", 60)
        self.told(way.get("when"), f"{where}, when", 110)
        for step, at in self.many(way.get("steps"), f"{where}, steps", 1, 6):
            self.told(step, at, 220)
        for tool, at in self.many(way.get("tools"), f"{where}, tools", 0, 6):
            tool = self.part(tool, at)
            self.words(tool.get("name"), f"{at}, name", 80)
            self.told(tool.get("note"), f"{at}, note", 110)
        self.one_of(way.get("skill"), f"{where}, skill", SKILLS)
        levels = set()
        for item, at in self.many(way.get("evidence"), f"{where}, evidence", 1, 6):
            item = self.part(item, at)
            self.one_of(item.get("level"), f"{at}, level", LEVELS)
            self.told(item.get("says"), f"{at}, says", 220)
            levels.add(str(item.get("level")))
            if item.get("level") != "none":
                self.words(item.get("source"), f"{at}, source", 120)
                self.link(item.get("link"), f"{at}, link")
                if item.get("date"):
                    self.day(item["date"], f"{at}, date", ["%Y", "%Y-%m", "%Y-%m-%d"])
        return levels

    def board(self, board, where):
        self.one_of(board.get("id"), f"{where}, id", SKILLS)
        self.words(board.get("source"), f"{where}, source", 80)
        self.link(board.get("page"), f"{where}, page")
        if board.get("published"):
            self.day(board["published"], f"{where}, published", ["%Y-%m-%d"])
        scores = []
        for row, at in self.many(board.get("ranked"), f"{where}, ranked", 3, 10):
            row = self.part(row, at)
            self.words(row.get("model"), f"{at}, model", 80)
            self.words(row.get("organization"), f"{at}, organization", 80)
            score = row.get("score")
            if isinstance(score, bool) or not isinstance(score, (int, float)):
                self.bad(f"{at}, score", "must be a number")
            else:
                scores.append(score)
        if scores != sorted(scores, reverse=True):
            self.bad(f"{where}, ranked", "the best model comes first")


def refuse(constant):
    raise ValueError(f"{constant} is not a number")


def build(text, page):
    """The finished page, or what is wrong."""
    checker = Checker()
    try:
        data = json.loads(text, parse_constant=refuse)
    except ValueError as error:
        return None, [f"file: not JSON, {error}"]
    checker.data(data)
    if checker.problems:
        return None, checker.problems
    # Without a "<" no text can end the script element it is in.
    safe = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    return page.replace("__DATA__", safe, 1), []


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    text = Path(sys.argv[1]).read_text(encoding="utf-8")
    page, problems = build(text, PAGE.read_text(encoding="utf-8"))
    if page is None:
        sys.exit("\n".join(["Nothing was built. Fix these in the data:", *problems]))
    Path(sys.argv[2]).write_text(page, encoding="utf-8")
    print(f"Built {sys.argv[2]}. Publish it unchanged.")


if __name__ == "__main__":
    main()
