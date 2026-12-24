import { client, settle } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type Board = Schemas["BoardView"];
export type Found = Schemas["Found"];
export type FoundFeed = Schemas["FoundFeed"];
export type NewsItem = Schemas["NewsView"];
export type Pipeline = Schemas["PipelineView"];
export type Run = Schemas["RunView"];
export type Source = Schemas["SourceView"];

const source = (source_id: string) => ({ params: { path: { source_id } } });
const pipeline = (pipeline_id: Pipeline["id"]) => ({ params: { path: { pipeline_id } } });

export const news = {
  list: (query: { source?: string; kind?: NewsItem["kind"]; search?: string; skip?: number }) =>
    settle(client.GET("/api/news", { params: { query } })),
  sources: () => settle(client.GET("/api/sources")),
  find: (address: string) => settle(client.POST("/api/sources/find", { body: { address } })),
  addSource: (body: Schemas["NewSource"]) => settle(client.POST("/api/sources", { body })),
  changeSource: (id: string, body: Schemas["SourceChange"]) =>
    settle(client.PATCH("/api/sources/{source_id}", { ...source(id), body })),
  removeSource: (id: string) => settle(client.DELETE("/api/sources/{source_id}", source(id))),
  rankings: () => settle(client.GET("/api/rankings")),
  pipelines: () => settle(client.GET("/api/pipelines")),
  changePipeline: (id: Pipeline["id"], enabled: boolean) =>
    settle(client.PATCH("/api/pipelines/{pipeline_id}", { ...pipeline(id), body: { enabled } })),
  run: (id: Pipeline["id"]) =>
    settle(client.POST("/api/pipelines/{pipeline_id}/run", pipeline(id))),
};
