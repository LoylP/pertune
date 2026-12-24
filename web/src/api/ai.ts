import { client } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type AiSettings = Schemas["AiSettings"];
export type Call = Schemas["CallView"];
export type CatalogEntry = Schemas["CatalogView"];
export type Choice = Schemas["DefaultModel"];
export type Model = Schemas["ModelView"];
export type Models = Schemas["Models"];
export type Provider = Schemas["ProviderView"];
export type ProviderModels = Schemas["ProviderModels"];
export type UsageLine = Schemas["UsageLine"];
export type UsageReport = Schemas["UsageReport"];
export type TryResult = Schemas["TryResult"];

/** `problem` is one of the fixed words explained in ai/text.ts. */
export type Result<T> = { data: T; problem?: undefined } | { data?: undefined; problem: string };

async function settle<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<Result<T>> {
  try {
    const { data, error, response } = await request;
    if (data !== undefined) return { data };
    if (response.status === 401) return { problem: "no-session" };
    if (response.status === 422) return { problem: "invalid-input" };
    const detail = (error as { detail?: unknown } | undefined)?.detail;
    return { problem: typeof detail === "string" ? detail : "app-error" };
  } catch {
    return { problem: "offline" };
  }
}

const one = (provider_id: string) => ({ params: { path: { provider_id } } });

export const ai = {
  get: () => settle(client.GET("/api/ai")),
  change: (body: Schemas["AiChange"]) => settle(client.PATCH("/api/ai", { body })),
  add: (body: Schemas["NewProvider"]) => settle(client.POST("/api/ai/providers", { body })),
  changeProvider: (id: string, body: Schemas["ProviderChange"]) =>
    settle(client.PATCH("/api/ai/providers/{provider_id}", { ...one(id), body })),
  remove: (id: string) =>
    settle(client.DELETE("/api/ai/providers/{provider_id}", one(id))),
  saveKey: (id: string, key: string) =>
    settle(client.PUT("/api/ai/providers/{provider_id}/key", { ...one(id), body: { key } })),
  declarePrice: (id: string, body: Schemas["DeclaredPrice"]) =>
    settle(client.PUT("/api/ai/providers/{provider_id}/price", { ...one(id), body })),
  switchModel: (id: string, body: Schemas["ModelSwitch"]) =>
    settle(client.PUT("/api/ai/providers/{provider_id}/models", { ...one(id), body })),
  connect: (id: string) =>
    settle(client.POST("/api/ai/providers/{provider_id}/connect", one(id))),
  models: () => settle(client.GET("/api/ai/models")),
  refreshPrices: () => settle(client.POST("/api/ai/prices")),
  setDefault: (body: Choice) => settle(client.PUT("/api/ai/default-model", { body })),
  tryModel: (body: Choice) => settle(client.POST("/api/ai/try", { body })),
  usage: (month?: string) =>
    settle(client.GET("/api/ai/usage", { params: { query: { month } } })),
  calls: () => settle(client.GET("/api/ai/calls")),
};
