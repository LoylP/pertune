"""Read the page of an article: its text and its picture. Runs no scripts."""

from base64 import b64encode
from html.parser import HTMLParser

from pertune import net
from pertune.collect.feeds import download
from pertune.collect.model import MAX_BODY, CollectError, Page, PictureKind
from pertune.collect.text import HIDDEN, shorten

PAGE_BYTES = 4_000_000
PICTURE_BYTES = 4_000_000
# Shorter ones are mostly buttons, dates and captions.
SHORTEST = 60
AROUND = HIDDEN | {"nav", "footer", "aside", "form", "button", "figcaption"}
TEXT = {"p", "li", "h2", "h3", "blockquote"}
PICTURES = ("og:image", "og:image:url", "twitter:image")


class _Article(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.found: list[tuple[bool, str]] = []
        self.pictures: dict[str, str] = {}
        self._around = 0
        self._inside = 0
        self._parts: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "meta":
            values = {name: value or "" for name, value in attrs}
            name = (values.get("property") or values.get("name") or "").lower()
            if name in PICTURES and values.get("content"):
                self.pictures.setdefault(name, values["content"])
        self._around += tag in AROUND
        self._inside += tag == "article"
        if tag in TEXT:
            self._finish()
            self._parts = []
        elif tag == "br" and self._parts is not None:
            self._parts.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag in TEXT:
            self._finish()
        if tag in AROUND and self._around:
            self._around -= 1
        if tag == "article" and self._inside:
            self._inside -= 1

    def handle_data(self, data: str) -> None:
        if self._parts is not None and not self._around:
            self._parts.append(data)

    def _finish(self) -> None:
        text = " ".join("".join(self._parts or []).split())
        if len(text) >= SHORTEST:
            self.found.append((self._inside > 0, text))
        self._parts = None


def read_page(html: str) -> tuple[str, str | None]:
    """The words of the article, and the address of the picture it is shared with."""
    parser = _Article()
    parser.feed(html)
    parser.close()
    inside = [text for within, text in parser.found if within]
    # Some pages use <article> only for the teasers below the real text.
    everything = [text for _, text in parser.found]
    chosen = inside if len("".join(inside)) * 2 > len("".join(everything)) else everything
    picture = next((parser.pictures[name] for name in PICTURES if name in parser.pictures), None)
    return shorten(" ".join(dict.fromkeys(chosen)), MAX_BODY), picture


def picture_kind(data: bytes) -> PictureKind | None:
    """What the bytes really are. What the site calls them does not count."""
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "webp"
    return None


def collect_page(link: str, *, pictures: bool = True) -> Page:
    try:
        response = download(link, max_bytes=PAGE_BYTES)
    except CollectError as error:
        return Page(link=link, failure=error.failure)
    text, address = read_page(response.body.decode("utf-8", "replace"))
    page = Page(link=link, text=text)
    if address and pictures:
        try:
            data = download(net.absolute(response.url, address), max_bytes=PICTURE_BYTES).body
        except CollectError:
            return page
        if kind := picture_kind(data):
            page.picture, page.picture_kind = b64encode(data).decode(), kind
    return page
