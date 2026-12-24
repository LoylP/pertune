"""The HTTP application: a status endpoint plus the built web interface."""

from importlib.metadata import version
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel


class Status(BaseModel):
    name: str
    version: str


def create_app(web_dir: Path | None = None) -> FastAPI:
    # The automatic docs pages load scripts from a CDN, so they stay off.
    app = FastAPI(
        title="Pertune", version=version("pertune"), docs_url=None, redoc_url=None, openapi_url=None
    )

    @app.get("/api/status", operation_id="getStatus")
    def get_status() -> Status:  # pyright: ignore[reportUnusedFunction]
        return Status(name="Pertune", version=app.version)

    if web_dir is not None:
        app.mount("/", StaticFiles(directory=web_dir, html=True), name="web")
    return app
