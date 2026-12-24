"""The skill that builds Pertune inside an AI chat, as one file to download."""

import zipfile
from io import BytesIO
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Response

from pertune.api.ai import Problem

SKILL = Path(__file__).parents[4] / "skills" / "pertune"


def pack(folder: Path = SKILL) -> bytes:
    """The same bytes for the same files: names sorted, times left out."""
    target = BytesIO()
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as file:
        for path in sorted(folder.rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts and path.name[0] != ".":
                info = zipfile.ZipInfo(f"pertune/{path.relative_to(folder).as_posix()}")
                info.compress_type = zipfile.ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                file.writestr(info, path.read_bytes())
    return target.getvalue()


def create_skill_routes() -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404)
    }
    routes = APIRouter(prefix="/api/skill", responses=problems)

    @routes.get("", operation_id="downloadSkill", response_class=Response)
    def download() -> Response:  # pyright: ignore[reportUnusedFunction]
        if not (SKILL / "SKILL.md").is_file():
            raise HTTPException(404, "skill-missing")
        headers = {"Content-Disposition": 'attachment; filename="pertune.zip"'}
        return Response(pack(), media_type="application/zip", headers=headers)

    return routes
