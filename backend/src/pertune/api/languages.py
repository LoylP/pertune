"""Which two languages the user reads."""

from typing import Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from pertune.api.ai import Problem
from pertune.fields.model import Language
from pertune.store import LanguageRow, LanguageStore


class Languages(BaseModel):
    """Texts are written in `main` and `second`. `show` is only about what is on the screen."""

    main: Language
    second: Language | None
    show: Literal["main", "both", "second"]


def create_language_routes(store: LanguageStore) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 409)
    }
    routes = APIRouter(prefix="/api/languages", responses=problems)

    def view() -> Languages:
        return Languages.model_validate(store.read(), from_attributes=True)

    @routes.get("", operation_id="getLanguages")
    def get_languages() -> Languages:  # pyright: ignore[reportUnusedFunction]
        return view()

    @routes.put("", operation_id="saveLanguages")
    def save_languages(new: Languages) -> Languages:  # pyright: ignore[reportUnusedFunction]
        if new.main == new.second:
            raise HTTPException(409, "same-language")
        show = new.show if new.second else "main"
        store.save(LanguageRow(new.main, new.second, show))
        return view()

    return routes
