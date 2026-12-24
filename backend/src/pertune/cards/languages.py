"""The languages Pertune can write in. Knows nothing about the user."""

import re
from dataclasses import dataclass

# Code: how the prompt calls it.
LANGUAGES = {
    "vi": "tiếng Việt",
    "en": "tiếng Anh",
    "ja": "tiếng Nhật",
    "ko": "tiếng Hàn",
    "zh": "tiếng Trung giản thể",
    "fr": "tiếng Pháp",
    "de": "tiếng Đức",
    "es": "tiếng Tây Ban Nha",
}


@dataclass(frozen=True)
class Pair:
    main: str = "vi"
    second: str | None = None


# What a caller gets without choosing.
VIETNAMESE = Pair()

_VIETNAMESE = "ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ"
_VIETNAMESE_TOO = _VIETNAMESE + "âêô"
_LETTERS = {"ja": r"[\u3040-\u30ff]", "ko": r"[\uac00-\ud7af]", "zh": r"[\u4e00-\u9fff]"}


def is_written_in(text: str, language: str) -> bool:
    """A model that ignores the language it was asked for shows in the letters it used."""
    small = text.casefold()
    if language == "vi":
        return any(letter in _VIETNAMESE_TOO for letter in small)
    if language in _LETTERS:
        return re.search(_LETTERS[language], text) is not None
    # Names keep their letters in every language, so an English text may mention Đà Nẵng.
    common = " ".join(word for word in text.split() if word[0].islower())
    return re.search(r"[a-z]", small) is not None and not any(c in _VIETNAMESE for c in common)
