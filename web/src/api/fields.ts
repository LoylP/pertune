import { client, settle } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Approved = Schemas["Approved"];
export type Evidence = Schemas["Evidence"];
export type Field = Schemas["FieldView"];
export type FieldContent = Schemas["FieldContent"];
export type Fields = Schemas["Fields"];
export type Problem = Schemas["Solved"];
export type SavedProblem = Schemas["SavedProblem"];
export type Suggestion = Schemas["Suggestion"];
export type Way = Schemas["Way"];
export type Work = Schemas["Work"];

const one = (field_id: string) => ({ params: { path: { field_id } } });

export const fields = {
  list: () => settle(client.GET("/api/fields")),
  /** Asks this machine only. */
  suggest: (name: string, english = "") => settle(client.POST("/api/fields/suggest", { body: { name, english } })),
  add: (body: Approved) => settle(client.POST("/api/fields", { body })),
  renew: (id: string, body: Approved | null = null) =>
    settle(client.POST("/api/fields/{field_id}/renew", { ...one(id), body })),
  auto: (id: string, auto: boolean) => settle(client.PATCH("/api/fields/{field_id}", { ...one(id), body: { auto } })),
  remove: (id: string) => settle(client.DELETE("/api/fields/{field_id}", one(id))),
  show: (id: string) => settle(client.POST("/api/fields/{field_id}/show", one(id))),
  news: (id: string) => settle(client.GET("/api/fields/{field_id}/news", one(id))),
  save: (field_id: string, problem_id: string, on: boolean) =>
    settle(
      client.POST("/api/fields/{field_id}/problems/{problem_id}", {
        params: { path: { field_id, problem_id } },
        body: { on },
      }),
    ),
  put: (file: { [key: string]: unknown }) => settle(client.POST("/api/fields/import", { body: file })),
};
