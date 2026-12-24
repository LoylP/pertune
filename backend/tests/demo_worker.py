"""The real collecting process, except that it may also visit the pretend sites.

Usage: demo_worker.py <address of the pretend sites>
"""

import sys
from dataclasses import replace
from typing import Any
from urllib.parse import urlsplit

from pertune.collect import BOARDS, SEARCHES, worker
from pertune.collect import search as searching
from pertune.net import Response, http

BOARD_PATHS = {"general": "/site/epoch.csv", "search": "/site/arena-old.json", "document": "/empty"}


SEARCH_PATHS = {
    "arxiv": "/site/search-arxiv.xml",
    "github": "/site/search-github.json",
    "hacker-news": "/site/search-hackernews.json",
}


def allow(site: str) -> None:
    """Every other address still goes through the real check."""
    check = http.site_address

    def check_or_allow(address: str) -> str:
        return address if address.startswith(site) else check(address)

    send = http.send

    def send_or_allow(method: str, url: str, **options: Any) -> Response:
        host = urlsplit(url).hostname or ""
        if host.endswith(".example") or host in ("arxiv.org", "github.com"):
            # Every made-up article has the same page.
            file = "picture.png" if url.endswith(".png") else "article.html"
            return replace(send(method, f"{site}/site/{file}", **options, local=True), url=url)
        return send(method, url, **options, local=url.startswith(site))

    http.site_address = check_or_allow
    http.send = send_or_allow


if __name__ == "__main__":
    allow(sys.argv[1])
    for board in BOARDS.values():
        board.url = sys.argv[1] + BOARD_PATHS.get(board.id, "/site/arena.json")
    for place in SEARCHES.values():
        place.url = f"{sys.argv[1]}{SEARCH_PATHS[place.id]}?q={{phrase}}"
    searching.PAUSE.clear()
    worker.main()
