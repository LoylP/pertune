"""Read model rankings. Names and scores stay exactly as the source gives them."""

import csv
import json
from io import StringIO

from pydantic import ValidationError

from pertune.collect.catalog import BoardInfo
from pertune.collect.feeds import download
from pertune.collect.model import Board, CollectError, Failure, Ranked

SHOWN = 10


def collect_board(info: BoardInfo) -> Board:
    try:
        body = download(info.url).body
        return (read_arena if info.format == "arena" else read_epoch)(info.id, body)
    except CollectError as error:
        return Board(board_id=info.id, failure=error.failure)


def read_arena(board_id: str, body: bytes) -> Board:
    try:
        rows = [entry["row"] for entry in json.loads(body)["rows"]]
        rows = [row for row in rows if row["category"] == "overall"]
        ranked = [
            Ranked(
                rank=int(row["rank"]),
                model=row["model_name"],
                organization=row["organization"] or "",
                # The agent ranking has its own kind of score.
                score=row["rating"] if "rating" in row else row["score"],
            )
            for row in rows
        ]
        published = rows[0]["leaderboard_publish_date"]
        return Board(board_id=board_id, published=published, rows=_top(ranked))
    except (ValueError, KeyError, TypeError, IndexError, ValidationError):
        raise CollectError(Failure.BAD_FORMAT) from None


def read_epoch(board_id: str, body: bytes) -> Board:
    try:
        rows = list(csv.DictReader(StringIO(body.decode("utf-8-sig"))))
        scored = [(float(row["eci"]), row) for row in rows if row["eci"]]
        scored.sort(key=lambda pair: pair[0], reverse=True)
        ranked = [
            Ranked(
                rank=place,
                model=row["Display name"],
                organization=row["Organization"] or "",
                score=score,
            )
            for place, (score, row) in enumerate(scored, start=1)
        ]
        return Board(board_id=board_id, rows=_top(ranked))
    except (ValueError, KeyError, TypeError, csv.Error, ValidationError):
        raise CollectError(Failure.BAD_FORMAT) from None


def _top(rows: list[Ranked]) -> list[Ranked]:
    top = sorted(rows, key=lambda row: row.rank)[:SHOWN]
    # A ranking that does not start at the top is not one we understand.
    if len(top) < 3 or top[0].rank != 1:
        raise CollectError(Failure.BAD_FORMAT)
    return top
