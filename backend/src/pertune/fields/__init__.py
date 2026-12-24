"""Fields: which problems AI solves in a trade, how, and who measured it. Has no network."""

import json
from pathlib import Path

from pertune.fields.model import FieldContent, Solved, slug

PACKS = {
    pack.id: pack
    for pack in (
        FieldContent.model_validate(json.loads(path.read_text("utf-8")))
        for path in sorted((Path(__file__).parent / "packs").glob("*.json"))
    )
}

__all__ = ["PACKS", "FieldContent", "Solved", "slug"]
