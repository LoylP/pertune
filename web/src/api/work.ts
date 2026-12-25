import { client, type Result, settle } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Backups = Schemas["Backups"];
export type Block = Schemas["BlockView"];
export type Corrected = Partial<Schemas["Corrected"]>;
export type Done = Schemas["DoneView"];
export type Fixed = Schemas["FixedView"];
export type Hours = Schemas["HoursView"];
export type Meeting = Schemas["MeetingView"];
export type Note = Schemas["NoteView"];
export type Reason = Schemas["ReasonView"];
export type Space = Schemas["SpaceView"];
export type Status = Task["status"];
export type Task = Schemas["TaskView"];
export type TaskChange = Partial<Schemas["TaskChange"]>;
export type Understood = Schemas["Understood"];
export type Work = Schemas["WorkView"];

const task = (task_id: number) => ({ params: { path: { task_id } } });
const note = (note_id: number) => ({ params: { path: { note_id } } });
const fixed = (fixed_id: number) => ({ params: { path: { fixed_id } } });
const space = (space_id: number) => ({ params: { path: { space_id } } });
const backup = (name: string) => ({ params: { path: { name } } });

export const work = {
  // The client makes plain lists of the pairs of hours.
  look: (first: string, days: number) =>
    settle(client.GET("/api/work", { params: { query: { first, days } } })) as Promise<Result<Work>>,
  undo: (change_id: number) =>
    settle<unknown>(client.POST("/api/changes/{change_id}/undo", { params: { path: { change_id } } })),

  /** Nothing is saved. */
  read: (text: string) => settle(client.POST("/api/capture/read", { body: { text } })),
  /** The text goes along as typed and is read again, so nothing comes from an outdated answer. */
  capture: (text: string, corrected: Corrected, space_id: number | null, as_task: boolean) =>
    settle(
      client.POST("/api/capture", { body: { text, corrected: corrected as Schemas["Corrected"], space_id, as_task } }),
    ),
  draft: () => settle(client.GET("/api/draft")),
  /** Also while the page is being closed. */
  saveDraft: (text: string) => settle(client.PUT("/api/draft", { body: { text }, keepalive: text.length < 15_000 })),
  people: () => settle(client.GET("/api/people")),

  tasks: (query: { search?: string; space?: number; status?: Status }) =>
    settle(client.GET("/api/tasks", { params: { query } })),
  task: (id: number) => settle(client.GET("/api/tasks/{task_id}", task(id))),
  add: (body: Partial<Schemas["NewTask"]> & { title: string }) =>
    settle(client.POST("/api/tasks", { body: body as Schemas["NewTask"] })),
  change: (id: number, body: TaskChange) =>
    settle(client.PATCH("/api/tasks/{task_id}", { ...task(id), body: body as Schemas["TaskChange"] })),
  setStatus: (id: number, status: Status, waiting_for = "", ask_on: string | null = null) =>
    settle(client.PUT("/api/tasks/{task_id}/status", { ...task(id), body: { status, waiting_for, ask_on } })),
  postpone: (id: number, day: string) =>
    settle(client.POST("/api/tasks/{task_id}/postpone", { ...task(id), body: { day } })),
  later: (id: number) => settle(client.POST("/api/tasks/{task_id}/later", task(id))),
  brief: (id: number, body: Schemas["BriefWish"]) =>
    settle(client.POST("/api/tasks/{task_id}/brief", { ...task(id), body })),

  attach: (id: number, body: { link: string } & Partial<Schemas["NewLink"]>) =>
    settle(client.POST("/api/tasks/{task_id}/links", { ...task(id), body: body as Schemas["NewLink"] })),
  detach: (link_id: number) => settle(client.DELETE("/api/links/{link_id}", { params: { path: { link_id } } })),

  propose: (tasks: number[]) => settle(client.POST("/api/blocks/propose", { body: { tasks } })),
  accept: (blocks: number[]) => settle(client.POST("/api/blocks/accept", { body: { blocks } })),
  drop: (blocks: number[]) => settle(client.POST("/api/blocks/drop", { body: { blocks } })),
  place: (task_id: number, day: string, start: number, block_id: number | null = null) =>
    settle(client.POST("/api/blocks/place", { body: { task_id, day, start, block_id } })),

  notes: () => settle(client.GET("/api/notes")),
  note: (id: number) => settle(client.GET("/api/notes/{note_id}", note(id))),
  keep: (text: string) => settle(client.POST("/api/notes", { body: { text } })),
  deleteNote: (id: number) => settle(client.DELETE("/api/notes/{note_id}", note(id))),
  fromSentence: (id: number, start: number) =>
    settle(client.POST("/api/notes/{note_id}/tasks", { ...note(id), body: { start } })),

  hours: () => settle(client.GET("/api/hours")) as Promise<Result<Hours>>,
  saveHours: (body: Hours) => settle(client.PUT("/api/hours", { body })),
  fixed: () => settle(client.GET("/api/fixed")),
  addFixed: (body: Schemas["NewFixed"]) => settle(client.POST("/api/fixed", { body })),
  changeFixed: (id: number, body: Schemas["FixedChange"]) =>
    settle(client.PUT("/api/fixed/{fixed_id}", { ...fixed(id), body })),
  skipFixed: (id: number, day: string, skip: boolean) =>
    settle(client.POST("/api/fixed/{fixed_id}/skip", { ...fixed(id), body: { day, skip } })),
  deleteFixed: (id: number) => settle(client.DELETE("/api/fixed/{fixed_id}", fixed(id))),

  addSpace: (name: string) => settle(client.POST("/api/spaces", { body: { name } })),
  renameSpace: (id: number, name: string) => settle(client.PUT("/api/spaces/{space_id}", { ...space(id), body: { name } })),
  deleteSpace: (id: number) => settle(client.DELETE("/api/spaces/{space_id}", space(id))),

  backups: () => settle(client.GET("/api/backups")),
  restore: (name: string) => settle(client.POST("/api/backups/{name}/restore", backup(name))),
  deleteBackup: (name: string) => settle(client.DELETE("/api/backups/{name}", backup(name))),
};
