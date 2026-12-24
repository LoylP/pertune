"""Pictures of articles, from this machine only.

An <img> cannot send the session header, so the name itself is the secret: 128 random bits, told
only to pages that have a session. Other sites cannot show them either; see the guard's headers.
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from pertune.store import PageStore

TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp"}


def create_picture_routes(pages: PageStore) -> APIRouter:
    routes = APIRouter(include_in_schema=False)

    @routes.get("/pictures/{name}")
    def picture(name: str) -> FileResponse:  # pyright: ignore[reportUnusedFunction]
        path = pages.picture_file(name)
        if path is None:
            raise HTTPException(404, "picture-missing")
        return FileResponse(path, media_type=TYPES[path.suffix])

    return routes
