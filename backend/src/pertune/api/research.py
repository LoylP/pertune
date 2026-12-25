"""Looks for pages about a few words, at places that need no key. Uses no AI.

Gets nothing but the words the user approved, so it cannot know what they are for.
"""

from pertune.api.pipelines import Collects
from pertune.collect import SEARCHES, Hit

MOST = 9
PLACES = [info.name for info in SEARCHES.values()]


def look_for(collector: Collects, words: str) -> list[Hit] | None:
    """None: no place answered. A few from every place, so that one does not hide the others."""
    found = collector.search([words])
    if found is None:
        return None
    by_place: dict[str, list[Hit]] = {}
    for hit in found:
        by_place.setdefault(_place(hit), []).append(hit)
    turns = [hits[turn] for turn in range(MOST) for hits in by_place.values() if turn < len(hits)]
    return turns[:MOST]


def _place(hit: Hit) -> str:
    return hit.source.split(",")[0]
