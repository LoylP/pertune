"""Turn text from the Internet into plain, short text."""

import re
from html.parser import HTMLParser

HIDDEN = {"script", "style", "template", "noscript", "svg"}


class _Plain(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._hidden = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self._hidden += tag in HIDDEN
        self.parts.append(" ")

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.parts.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag in HIDDEN and self._hidden:
            self._hidden -= 1
        # Inline endings stay tight, so "<b>word</b>," does not get a gap.
        if tag not in {"a", "b", "code", "em", "i", "span", "strong"}:
            self.parts.append(" ")

    def handle_data(self, data: str) -> None:
        if not self._hidden:
            self.parts.append(data)


def plain(html: str, limit: int) -> str:
    # Only the beginning is shown, so a very long article is not worth reading through.
    parser = _Plain()
    parser.feed(html[: limit * 40])
    parser.close()
    return shorten("".join(parser.parts), limit)


def shorten(text: str, limit: int) -> str:
    # Unprintable characters include the ones that reverse the writing direction.
    text = "".join(c if c.isprintable() else " " for c in text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    return (cut.rsplit(" ", 1)[0] if " " in cut[limit // 2 :] else cut).rstrip(" ,.;:") + "…"


def mentions(words: list[str], *texts: str) -> bool:
    """Whether any of these words appears as a whole word. No words means everything fits."""
    if not words:
        return True
    pattern = "|".join(re.escape(word) for word in words)
    return re.search(rf"(?<!\w)(?:{pattern})(?!\w)", " ".join(texts), re.IGNORECASE) is not None
