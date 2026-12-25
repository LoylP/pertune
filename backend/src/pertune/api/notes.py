"""Notes: kept exactly as typed, and turned into tasks sentence by sentence."""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from pertune.api.ai import Problem
from pertune.api.tasks import DoneView, Text, done_view
from pertune.capture import sentences
from pertune.store.tasks import NoteRow
from pertune.tasks import Desk

SHOWN = 160


class NewNote(BaseModel):
    text: Text


class NoteInList(BaseModel):
    id: int
    start: str
    at: float
    tasks: int


class SentenceView(BaseModel):
    start: int
    end: int
    # The task it became.
    task: int | None


class NoteView(BaseModel):
    id: int
    text: str
    at: float
    sentences: list[SentenceView]


class FromSentence(BaseModel):
    start: int


def create_note_routes(desk: Desk) -> APIRouter:
    problems: dict[int | str, dict[str, Any]] = {
        status: {"model": Problem} for status in (401, 404, 409)
    }
    routes = APIRouter(prefix="/api/notes", responses=problems)

    def view(note: NoteRow) -> NoteView:
        tasks = {
            task.note_start: task.id
            for task in desk.store.tasks_of_note(note.id)
            if task.status != "dropped"
        }
        return NoteView(
            id=note.id,
            text=note.text,
            at=note.at,
            sentences=[
                SentenceView(start=one.start, end=one.end, task=tasks.get(one.start))
                for one in sentences(note.text)
            ],
        )

    @routes.get("", operation_id="listNotes")
    def notes() -> list[NoteInList]:  # pyright: ignore[reportUnusedFunction]
        with desk.store.together():
            return [
                NoteInList(
                    id=note.id,
                    start=note.text.strip()[:SHOWN],
                    at=note.at,
                    tasks=len(desk.store.tasks_of_note(note.id)),
                )
                for note in desk.store.notes()
            ]

    @routes.post("", operation_id="keepNote")
    def keep(new: NewNote) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.keep(new.text))

    @routes.get("/{note_id}", operation_id="getNote")
    def get(note_id: int) -> NoteView:  # pyright: ignore[reportUnusedFunction]
        note = desk.store.note(note_id)
        if note is None:
            raise HTTPException(404, "note-missing")
        return view(note)

    @routes.delete("/{note_id}", operation_id="deleteNote")
    def delete(note_id: int) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.delete_note(note_id))

    @routes.post("/{note_id}/tasks", operation_id="addTaskFromNote")
    def add(note_id: int, body: FromSentence) -> DoneView:  # pyright: ignore[reportUnusedFunction]
        return done_view(desk.from_sentence(note_id, body.start))

    return routes
