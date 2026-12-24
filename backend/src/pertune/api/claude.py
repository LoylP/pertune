"""Lets the user decide whether Claude may ask Pertune, and shows how to connect."""

import shlex
import sys

from fastapi import APIRouter
from pydantic import BaseModel

from pertune.api.ai import Problem
from pertune.api.pipelines import Pipelines, is_shareable


class ClaudeView(BaseModel):
    enabled: bool
    # For the user to run themselves. Pertune never changes Claude's settings.
    connect: str
    disconnect: str
    news: int
    boards: int
    # Sources that are on, but whose news Claude does not get.
    kept_back: list[str]


class ClaudeChange(BaseModel):
    enabled: bool


def create_claude_routes(pipelines: Pipelines) -> APIRouter:
    routes = APIRouter(prefix="/api/claude", responses={401: {"model": Problem}})

    def view() -> ClaudeView:
        shared = pipelines.public.shared()
        server = [sys.executable, "-I", "-m", "pertune.mcp", str(pipelines.public.path)]
        name = ["--scope", "user", "pertune"]
        return ClaudeView(
            enabled=pipelines.public.enabled(),
            connect=shlex.join(["claude", "mcp", "add", *name, "--", *server]),
            disconnect=shlex.join(["claude", "mcp", "remove", *name]),
            news=shared.news,
            boards=shared.boards,
            kept_back=[
                row.name
                for row in pipelines.news.sources()
                if row.enabled and not is_shareable(row)
            ],
        )

    @routes.get("", operation_id="getClaude")
    def get_claude() -> ClaudeView:  # pyright: ignore[reportUnusedFunction]
        return view()

    @routes.patch("", operation_id="changeClaude")
    def change_claude(change: ClaudeChange) -> ClaudeView:  # pyright: ignore[reportUnusedFunction]
        pipelines.public.set_enabled(change.enabled)
        return view()

    return routes
