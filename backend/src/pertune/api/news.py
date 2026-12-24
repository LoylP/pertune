"""News, sources, rankings and pipelines for the web interface."""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field, StringConstraints

from pertune.api.ai import Name, Problem
from pertune.api.models import UsableModel, plain_name, usable_models
from pertune.api.pipelines import Pipelines
from pertune.api.words import Newsroom, NewsView
from pertune.cards.article import Kind
from pertune.collect import BOARDS, Found
from pertune.store import AiStore, Database, RunRow, SourceRow

PAGE = 50
OLD_DAYS = 30
MAX_OWN_SOURCES = 40

PipelineId = Literal["news", "pages", "rankings", "cards", "fields"]
Address = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Word = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Words = Annotated[list[Word], Field(max_length=50)]


class NewsPage(BaseModel):
    items: list[NewsView]
    more: bool


class SourceView(BaseModel):
    id: str
    name: str
    url: str
    kind: str
    own: bool
    enabled: bool
    words: list[str]
    checked_at: float | None
    problem: str | None


class SourceChange(BaseModel):
    enabled: bool | None = None
    words: Words | None = None


class FindSource(BaseModel):
    address: Address


class NewSource(BaseModel):
    name: Name
    url: Address


class RankedView(BaseModel):
    rank: int
    model: str
    organization: str
    score: float
    # The same model at a provider the user connected.
    usable: UsableModel | None


class BoardView(BaseModel):
    id: str
    title: str
    note: str
    source: str
    page: str
    license: str
    published: str | None
    fetched_at: float | None
    old: bool
    problem: str | None
    ranked: list[RankedView]


class RunView(BaseModel):
    started_at: float
    seconds: float | None
    outcome: Literal["running", "ok", "partial", "failed", "interrupted"]
    total: int
    failed: int
    added: int


class PartProblem(BaseModel):
    name: str
    problem: str


class PipelineView(BaseModel):
    id: PipelineId
    enabled: bool
    running: bool
    every_hours: int
    # Newest first.
    runs: list[RunView]
    problems: list[PartProblem]


class PipelineChange(BaseModel):
    enabled: bool


def _source_view(row: SourceRow) -> SourceView:
    return SourceView.model_validate(row, from_attributes=True)


def _run_view(row: RunRow) -> RunView:
    seconds = None if row.ended_at is None else round(max(0, row.ended_at - row.started_at), 1)
    return RunView.model_validate({**vars(row), "seconds": seconds})


def _is_old(published: str | None) -> bool:
    if published is None:
        return False
    age = datetime.now(UTC).date() - datetime.strptime(published, "%Y-%m-%d").date()  # noqa: DTZ007
    return age.days > OLD_DAYS


def create_news_routes(pipelines: Pipelines, database: Database) -> APIRouter:  # noqa: C901
    store = pipelines.news
    newsroom = Newsroom(database, pipelines.pages)
    ai = AiStore(database)
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api", responses=problems)

    def sources_view() -> list[SourceView]:
        return [_source_view(row) for row in store.sources()]

    def pipelines_view() -> list[PipelineView]:
        broken: dict[PipelineId, list[PartProblem]] = {
            "news": [
                PartProblem(name=s.name, problem=s.problem)
                for s in store.sources()
                if s.enabled and s.problem
            ],
            "pages": [],
            "rankings": [
                PartProblem(name=BOARDS[b.id].title, problem=b.problem)
                for b in store.boards().values()
                if b.problem and b.id in BOARDS
            ],
            "cards": [],
            "fields": [],
        }
        return [
            PipelineView(
                id=pipeline,
                enabled=pipelines.runs.enabled(pipeline),
                running=pipelines.running(pipeline),
                every_hours=pipelines.every[pipeline],
                runs=[_run_view(row) for row in pipelines.runs.recent(pipeline)],
                problems=found,
            )
            for pipeline, found in broken.items()
        ]

    @routes.get("/news", operation_id="listNews")
    def news(  # pyright: ignore[reportUnusedFunction]
        source: str | None = None,
        kind: Kind | None = None,
        search: Annotated[str, Query(max_length=200)] = "",
        skip: Annotated[int, Query(ge=0, le=100_000)] = 0,
    ) -> NewsPage:
        found = newsroom.views(store.news(source), kind=kind, search=search)
        return NewsPage(items=found[skip : skip + PAGE], more=len(found) > skip + PAGE)

    @routes.get("/sources", operation_id="listSources")
    def sources() -> list[SourceView]:  # pyright: ignore[reportUnusedFunction]
        return sources_view()

    @routes.post("/sources/find", operation_id="findSource")
    def find(body: FindSource) -> Found:  # pyright: ignore[reportUnusedFunction]
        """Look at an address without saving anything."""
        return pipelines.collector.find(body.address)

    @routes.post("/sources", operation_id="addSource")
    def add(new: NewSource) -> list[SourceView]:  # pyright: ignore[reportUnusedFunction]
        if sum(row.own for row in store.sources()) >= MAX_OWN_SOURCES:
            raise HTTPException(409, "too-many-sources")
        # Every use of the address checks it again, so nothing unsafe can be reached.
        if not store.add_source(uuid4().hex, new.name, new.url, []):
            raise HTTPException(409, "source-exists")
        if pipelines.runs.enabled("news"):
            pipelines.run("news", again=True)
        return sources_view()

    @routes.patch("/sources/{source_id}", operation_id="changeSource")
    def change(  # pyright: ignore[reportUnusedFunction]
        source_id: str, change: SourceChange
    ) -> list[SourceView]:
        row = store.source(source_id)
        if row is None:
            raise HTTPException(404, "source-missing")
        store.change_source(
            source_id,
            row.enabled if change.enabled is None else change.enabled,
            row.words if change.words is None else list(dict.fromkeys(change.words)),
        )
        return sources_view()

    @routes.delete("/sources/{source_id}", operation_id="deleteSource")
    def delete(source_id: str) -> list[SourceView]:  # pyright: ignore[reportUnusedFunction]
        row = store.source(source_id)
        if row is None or not row.own:
            raise HTTPException(404, "source-missing")
        store.delete_own_source(source_id)
        pipelines.share()
        return sources_view()

    @routes.get("/rankings", operation_id="listRankings")
    def rankings() -> list[BoardView]:  # pyright: ignore[reportUnusedFunction]
        saved, usable = store.boards(), usable_models(ai)
        views: list[BoardView] = []
        for info in BOARDS.values():
            row = saved.get(info.id)
            views.append(
                BoardView(
                    id=info.id,
                    title=info.title,
                    note=info.note,
                    source=info.source,
                    page=info.page,
                    license=info.license,
                    published=row.published if row else None,
                    fetched_at=row.fetched_at if row else None,
                    old=_is_old(row.published if row else None),
                    problem=row.problem if row else None,
                    ranked=[
                        RankedView(
                            rank=rank,
                            model=model,
                            organization=organization,
                            score=score,
                            usable=usable.get(plain_name(model)),
                        )
                        for rank, model, organization, score in (row.ranked if row else [])
                    ],
                )
            )
        return views

    @routes.get("/pipelines", operation_id="listPipelines")
    def list_pipelines() -> list[PipelineView]:  # pyright: ignore[reportUnusedFunction]
        return pipelines_view()

    @routes.patch("/pipelines/{pipeline_id}", operation_id="changePipeline")
    def change_pipeline(  # pyright: ignore[reportUnusedFunction]
        pipeline_id: PipelineId, change: PipelineChange
    ) -> list[PipelineView]:
        pipelines.runs.set_enabled(pipeline_id, change.enabled)
        return pipelines_view()

    @routes.post("/pipelines/{pipeline_id}/run", operation_id="runPipeline")
    def run_pipeline(  # pyright: ignore[reportUnusedFunction]
        pipeline_id: PipelineId,
    ) -> list[PipelineView]:
        """Start it. When it is already running, that run simply goes on."""
        if not pipelines.runs.enabled(pipeline_id):
            raise HTTPException(409, "pipeline-off")
        pipelines.run(pipeline_id)
        return pipelines_view()

    return routes
