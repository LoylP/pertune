import { client, settle } from "./client";
import type { components } from "./schema";

export type ClaudeAccess = components["schemas"]["ClaudeView"];

export const claude = {
  get: () => settle(client.GET("/api/claude")),
  change: (enabled: boolean) => settle(client.PATCH("/api/claude", { body: { enabled } })),
};
