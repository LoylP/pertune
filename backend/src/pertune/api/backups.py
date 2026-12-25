"""Copies of the database on this machine: looking, going back to one, deleting."""

from datetime import datetime
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from pertune.api.ai import Problem
from pertune.store import Database


class BackupView(BaseModel):
    name: str
    at: float
    size: int
    # One of the last 14 days. The others were made before an update or by going back.
    daily: bool


class Backups(BaseModel):
    # False when today's copy could not be made.
    today: bool
    items: list[BackupView]


def create_backup_routes(database: Database) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404)
    }
    routes = APIRouter(prefix="/api/backups", responses=problems)

    def view() -> Backups:
        items = [BackupView.model_validate(b, from_attributes=True) for b in database.backups()]
        return Backups(
            today=any(b.name == f"pertune-day-{datetime.now():%Y%m%d}.db" for b in items),
            items=items,
        )

    @routes.get("", operation_id="listBackups")
    def backups() -> Backups:  # pyright: ignore[reportUnusedFunction]
        return view()

    @routes.post("/{name}/restore", operation_id="restoreBackup")
    def restore(name: str) -> Backups:  # pyright: ignore[reportUnusedFunction]
        """What is there now is backed up first."""
        if not database.restore(name):
            raise HTTPException(404, "backup-missing")
        return view()

    @routes.delete("/{name}", operation_id="deleteBackup")
    def delete(name: str) -> Backups:  # pyright: ignore[reportUnusedFunction]
        if not database.delete_backup(name):
            raise HTTPException(404, "backup-missing")
        return view()

    return routes
