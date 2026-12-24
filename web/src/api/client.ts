import createClient from "openapi-fetch";

import type { components, paths } from "./schema";

export type Status = components["schemas"]["Status"];

const client = createClient<paths>({
  baseUrl: window.location.origin,
  // Look fetch up on each call; the library would otherwise keep the first one.
  fetch: (request) => fetch(request),
});

/** Returns null when Pertune cannot be reached or does not answer properly. */
export async function fetchStatus(): Promise<Status | null> {
  try {
    const { data } = await client.GET("/api/status", {
      signal: AbortSignal.timeout(4000),
    });
    return data ?? null;
  } catch {
    return null;
  }
}
