import { client, type Result, settle } from "./client";
import type { components } from "./schema";
import type { Corrected, Done } from "./work";

type Schemas = components["schemas"];
export type ClaudeState = Schemas["ClaudeState"];
export type FoundPage = Schemas["FoundPage"];
export type Item = Schemas["ItemView"];
export type Match = Schemas["MatchView"];
export type NewsHelp = Schemas["NewsHelp"];
export type NoteHelp = Schemas["NoteHelp"];
export type Preview = Schemas["Preview"];
export type Run = Schemas["AiRunView"];
export type Sent = Schemas["Sent"];
export type TaskHelp = Schemas["TaskHelp"];
export type Way = Schemas["WayView"];
export type Wish =
  | ({ job: "split" } & Partial<Omit<Schemas["SplitWish"], "job">>)
  | Schemas["NewsWish"]
  | ({ job: "solve"; task_id: number } & Partial<Omit<Schemas["SolveWish"], "job" | "task_id">>);

const run = (run_id: number) => ({ params: { path: { run_id } } });
// The backend fills in what is left out.
const full = (wish: Wish) => wish as Schemas["SplitWish"];

/** What the user asks Claude Code for. Only `send` lets anything leave this computer, and `search`. */
export const assist = {
  claude: (again = false) => settle(client.GET("/api/assist/claude", again ? { params: { query: { again } } } : {})),
  change: (body: Schemas["ClaudeSettings"]) => settle(client.PATCH("/api/assist/claude", { body })),
  /** Sends nothing. */
  preview: (wish: Wish) => settle(client.POST("/api/assist/preview", { body: full(wish) })),
  /** `seal` is of the preview the user has seen. */
  send: (wish: Wish, seal: string) => settle(client.POST("/api/assist/runs", { body: { wish: full(wish), seal } })),
  runs: () => settle(client.GET("/api/assist/runs")),
  stop: (id: number) => settle(client.POST("/api/assist/runs/{run_id}/stop", run(id))),
  remove: (id: number) => settle(client.DELETE("/api/assist/runs/{run_id}", run(id))),
  removeAll: () => settle(client.DELETE("/api/assist/runs")),
  note: (note_id: number) => settle(client.GET("/api/assist/notes/{note_id}", { params: { path: { note_id } } })),
  news: () => settle(client.GET("/api/assist/news")),
  task: (task_id: number) => settle(client.GET("/api/assist/tasks/{task_id}", { params: { path: { task_id } } })),
  take: (ids: number[], corrected: Corrected = {}): Promise<Result<Done>> =>
    settle(client.POST("/api/assist/suggestions/take", { body: { ids, corrected: corrected as Schemas["Corrected"] } })),
  drop: (suggestion_id: number) =>
    settle(client.POST("/api/assist/suggestions/{suggestion_id}/drop", { params: { path: { suggestion_id } } })),
  search: (words: string) => settle(client.POST("/api/assist/search", { body: { words } })),
};
