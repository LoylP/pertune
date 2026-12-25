import createClient from "openapi-fetch";

import type { components, paths } from "./schema";
import { currentToken } from "./session";

export type Status = components["schemas"]["Status"];
export type System = components["schemas"]["System"];

/** "no-session": this browser was not opened by Pertune. "offline": no proper answer. */
export type Failure = "no-session" | "offline";

export const client = createClient<paths>({
  baseUrl: window.location.origin,
  fetch: (request: Request) => {
    // Looked up on each call, so an old tab picks up a new session.
    const token = currentToken();
    if (token) request.headers.set("X-Pertune-Session", token);
    return fetch(request);
  },
});

const timeout = () => AbortSignal.timeout(8000);

export async function fetchStatus(): Promise<Status | null> {
  try {
    const { data } = await client.GET("/api/status", { signal: timeout() });
    return data ?? null;
  } catch {
    return null;
  }
}

export async function fetchSystem(): Promise<System | Failure> {
  try {
    const { data, response } = await client.GET("/api/system", { signal: timeout() });
    return data ?? (response.status === 401 ? "no-session" : "offline");
  } catch {
    return "offline";
  }
}

/** `problem` is one of the fixed words explained in a text.ts. */
export type Result<T> = { data: T; problem?: undefined } | { data?: undefined; problem: string };

export async function settle<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<Result<T>> {
  try {
    const { data, error, response } = await request;
    // Nothing to tell is an answer too.
    if (data !== undefined || response.status === 204) return { data: data as T };
    if (response.status === 401) return { problem: "no-session" };
    if (response.status === 422) return { problem: "invalid-input" };
    const detail = (error as { detail?: unknown } | undefined)?.detail;
    return { problem: typeof detail === "string" ? detail : "app-error" };
  } catch {
    return { problem: "offline" };
  }
}
