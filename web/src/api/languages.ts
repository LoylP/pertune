import { languages, type Languages } from "../language";
import { client, type Result, settle } from "./client";

/** Before the first page is drawn, so it does not change its language a moment later. */
export async function load(): Promise<void> {
  const { data } = await settle(client.GET("/api/languages", { signal: AbortSignal.timeout(3000) }));
  if (data) languages.set(data);
}

/** Shown at once. When it cannot be kept, the page goes back to what it was. */
export async function save(next: Languages): Promise<Result<Languages>> {
  const before = languages.get();
  languages.set(next);
  const result = await settle(client.PUT("/api/languages", { body: next }));
  languages.set(result.data ?? before);
  return result;
}
