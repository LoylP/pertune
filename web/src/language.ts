import type { components } from "./api/schema";
import { EN } from "./words";

export type Language = components["schemas"]["LanguageChoice"]["language"];
/** Every text of the interface, as written in Vietnamese. Without its English, it does not compile. */
export type Words = keyof typeof EN;

// Each in its own words, so it can be found in any language.
export const NAMES: Record<Language, string> = { vi: "Tiếng Việt", en: "English" };

let now: Language = "vi";
const told = new Set<() => void>();

export const language = {
  get: () => now,
  set(next: Language) {
    now = next;
    document.documentElement.lang = next;
    told.forEach((tell) => tell());
  },
  listen(tell: () => void) {
    told.add(tell);
    return () => void told.delete(tell);
  },
};

export const locale = () => (now === "vi" ? "vi-VN" : "en-US");

/** A text of the interface. {0} and {1} stand for the values. */
export function t(text: Words, ...values: (string | number | undefined)[]): string {
  const value = (at: string) => String(values[Number(at)] ?? "");
  const words = now === "vi" ? text : EN[text].replace(MANY, (all, at: string, noun: string) =>
    value(at) === "1" ? `{${at}} ${noun.replace(/ies$/, "y").replace(/s$/, "")}` : all,
  );
  return words.replace(/\{(\d)\}/g, (_, at: string) => value(at));
}

/** A number and what it counts: "1 way", not "1 ways". */
const MANY = /\{(\d)\} (\w+s)\b/g;

export const number = (value: number, digits?: number) =>
  value.toLocaleString(locale(), { maximumFractionDigits: digits });

/** Words that may exist in both languages. */
export type Told = { [language: string]: string | undefined };

/** In the chosen language, or in whatever there is. */
export const one = (words: Told): string => words[now] || Object.values(words).find(Boolean) || "";
