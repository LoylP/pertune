import type { Choice } from "./ai";
import { client, settle } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Grade = Schemas["GradeView"];
export type JobId = Schemas["Job"];
export type Job = Schemas["JobView"];
export type Writing = Schemas["WritingView"];

const one = (job: JobId) => ({ params: { path: { job } } });

export const writing = {
  get: () => settle(client.GET("/api/writing")),
  change: (job: JobId, body: Schemas["JobChange"]) =>
    settle(client.PUT("/api/writing/{job}", { ...one(job), body })),
  grade: (job: JobId, body: Choice) =>
    settle(client.POST("/api/writing/{job}/grade", { ...one(job), body })),
  stop: () => settle(client.DELETE("/api/writing/grading")),
};
