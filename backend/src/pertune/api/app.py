"""The HTTP application: the local API plus the built web interface."""

from importlib.metadata import version
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.types import ASGIApp

from pertune.api.ai import Problem, StoredLedger, create_ai_routes
from pertune.api.backups import create_backup_routes
from pertune.api.cards import create_card_routes
from pertune.api.claude import create_claude_routes
from pertune.api.fields import Researcher, create_field_routes
from pertune.api.guard import LocalOnlyGuard
from pertune.api.languages import create_language_routes
from pertune.api.news import create_news_routes
from pertune.api.notes import create_note_routes
from pertune.api.pictures import create_picture_routes
from pertune.api.pipelines import Pipelines
from pertune.api.schedule import create_schedule_routes
from pertune.api.session import Session, SessionGuard
from pertune.api.skill import create_skill_routes
from pertune.api.system import DiskEncryption, disk_encryption
from pertune.api.tasks import create_task_routes
from pertune.api.writing import Writer, create_writing_routes
from pertune.collect import Collector
from pertune.llm import Gateway, KeyStore, LlmError
from pertune.store import AiStore, Database, LanguageStore, WritingStore
from pertune.store.cards import CardStore
from pertune.store.fields import FieldStore
from pertune.store.tasks import TaskStore
from pertune.tasks import Desk, Refused, Taken


class Status(BaseModel):
    name: str
    version: str


class LaunchCode(BaseModel):
    code: str


class SessionToken(BaseModel):
    token: str


class System(BaseModel):
    data_dir: str
    disk_encryption: DiskEncryption


def create_app(
    database: Database,
    keys: KeyStore,
    session: Session,
    web_dir: Path | None = None,
    pipelines: Pipelines | None = None,
) -> FastAPI:
    # The automatic docs pages load scripts from a CDN, so they stay off.
    app = FastAPI(
        title="Pertune",
        version=version("pertune"),
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        responses={422: {"model": Problem}},
    )

    @app.exception_handler(RequestValidationError)
    def hide_invalid_input(  # pyright: ignore[reportUnusedFunction]
        _request: Request, _error: RequestValidationError
    ) -> JSONResponse:
        # The default answer repeats what was sent, which may be a secret.
        return JSONResponse({"detail": "invalid request"}, status_code=422)

    @app.exception_handler(LlmError)
    def explain_llm_error(  # pyright: ignore[reportUnusedFunction]
        _request: Request, error: LlmError
    ) -> JSONResponse:
        return JSONResponse({"detail": error.reason.value}, status_code=409)

    @app.exception_handler(Refused)
    def explain_refusal(  # pyright: ignore[reportUnusedFunction]
        _request: Request, error: Refused
    ) -> JSONResponse:
        return JSONResponse({"detail": error.reason}, status_code=409)

    @app.exception_handler(Taken)
    def explain_taken(  # pyright: ignore[reportUnusedFunction]
        _request: Request, error: Taken
    ) -> JSONResponse:
        return JSONResponse({"detail": f"taken|{error.start}|{error.title}"}, status_code=409)

    @app.get("/api/status", operation_id="getStatus")
    def get_status() -> Status:  # pyright: ignore[reportUnusedFunction]
        return Status(name="Pertune", version=app.version)

    @app.post("/api/session", operation_id="startSession", responses={403: {"model": Problem}})
    def start_session(body: LaunchCode) -> SessionToken:  # pyright: ignore[reportUnusedFunction]
        token = session.exchange(body.code)
        if token is None:
            raise HTTPException(403, "launch code is wrong or already used")
        return SessionToken(token=token)

    @app.get("/api/system", operation_id="getSystem", responses={401: {"model": Problem}})
    def get_system() -> System:  # pyright: ignore[reportUnusedFunction]
        return System(data_dir=str(database.data_dir), disk_encryption=disk_encryption())

    ai = AiStore(database)
    gateway = Gateway(StoredLedger(ai), keys)
    pipelines = pipelines or Pipelines(database, Collector())
    languages = LanguageStore(database)
    pipelines.writer = Writer(
        pipelines.news, WritingStore(database), ai, gateway, languages, pipelines.clock
    )
    researcher = Researcher(pipelines, FieldStore(database), ai, gateway, languages)
    pipelines.fields = researcher
    desk = Desk(TaskStore(database), pipelines.clock)
    desk.start_day()
    app.include_router(create_task_routes(desk))
    app.include_router(create_note_routes(desk))
    app.include_router(create_schedule_routes(desk))
    app.include_router(create_backup_routes(database))
    app.include_router(create_ai_routes(database, keys, gateway))
    app.include_router(create_news_routes(pipelines, database))
    app.include_router(create_claude_routes(pipelines))
    app.include_router(create_writing_routes(pipelines, pipelines.writer))
    app.include_router(create_card_routes(pipelines, CardStore(database), database))
    app.include_router(create_field_routes(pipelines, researcher, database))
    app.include_router(create_language_routes(languages))
    app.include_router(create_skill_routes())
    app.include_router(create_picture_routes(pipelines.pages))

    if web_dir is not None:
        app.mount("/", StaticFiles(directory=web_dir, html=True), name="web")
    return app


def protect(app: ASGIApp, session: Session, port: int) -> ASGIApp:
    return LocalOnlyGuard(SessionGuard(app, session), port)
