"""Sources Pertune knows. Adding one means adding an entry to sources.json."""

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, TypeAdapter

from pertune.collect.model import Kind


class Preset(BaseModel):
    id: str
    name: str
    url: str
    kind: Kind = "feed"
    enabled: bool = True
    words: list[str] = []
    # What its articles usually offer a reader; see pertune.cards.article.
    need: str = "update"


class BoardInfo(BaseModel):
    id: str
    title: str
    format: Literal["arena", "epoch"]
    url: str
    source: str
    page: str
    license: str
    note: str


class SearchInfo(BaseModel):
    """A place to search without a key. {phrase} is replaced."""

    id: str
    name: str
    url: str


_data = json.loads((Path(__file__).parent / "sources.json").read_text(encoding="utf-8"))
PRESETS = TypeAdapter(list[Preset]).validate_python(_data["news"])
BOARDS = {
    board.id: board for board in TypeAdapter(list[BoardInfo]).validate_python(_data["boards"])
}
SEARCHES = {
    info.id: info for info in TypeAdapter(list[SearchInfo]).validate_python(_data["searches"])
}
