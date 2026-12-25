"""Which language the buttons and the fields use."""

from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel

from pertune.api.ai import Problem
from pertune.store import LanguageStore


class LanguageChoice(BaseModel):
    language: Literal["vi", "en"]


def create_language_routes(store: LanguageStore) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {401: {"model": Problem}}
    routes = APIRouter(prefix="/api/language", responses=problems)

    @routes.get("", operation_id="getLanguage")
    def get_language() -> LanguageChoice:  # pyright: ignore[reportUnusedFunction]
        return LanguageChoice.model_validate({"language": store.read()})

    @routes.put("", operation_id="saveLanguage")
    def save_language(new: LanguageChoice) -> LanguageChoice:  # pyright: ignore[reportUnusedFunction]
        store.save(new.language)
        return new

    return routes
