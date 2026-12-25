import { language, type Language } from "../language";
import { client, type Result, settle } from "./client";
import type { components } from "./schema";

/** Before the first page is drawn, so it does not change its language a moment later. */
export async function load(): Promise<void> {
  const { data } = await settle(client.GET("/api/language", { signal: AbortSignal.timeout(3000) }));
  if (data) language.set(data.language);
}

/** Shown at once. When it cannot be kept, the page goes back to what it was. */
export async function save(next: Language): Promise<Result<components["schemas"]["LanguageChoice"]>> {
  const before = language.get();
  language.set(next);
  const result = await settle(client.PUT("/api/language", { body: { language: next } }));
  language.set(result.data?.language ?? before);
  return result;
}
