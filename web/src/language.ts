import type { components } from "./api/schema";
import { EN } from "./words";

export type Languages = components["schemas"]["Languages"];
export type Language = Languages["main"];
/** Every text of the interface, as written in Vietnamese. Without its English, it does not compile. */
export type Words = keyof typeof EN;

export const NAMES: Record<Language, string> = {
  vi: "Tiếng Việt",
  en: "English",
  ja: "日本語",
  ko: "한국어",
  zh: "中文",
  fr: "Français",
  de: "Deutsch",
  es: "Español",
};

let now: Languages = { main: "vi", second: "en", show: "both" };
const told = new Set<() => void>();

export const languages = {
  get: () => now,
  set(next: Languages) {
    now = next;
    document.documentElement.lang = interfaceLanguage();
    told.forEach((tell) => tell());
  },
  listen(tell: () => void) {
    told.add(tell);
    return () => void told.delete(tell);
  },
};

/** The languages on the screen, the larger one first. */
export function shown(): Language[] {
  if (now.show === "second" && now.second) return [now.second];
  return now.show === "both" && now.second ? [now.main, now.second] : [now.main];
}

/** Buttons and menus exist in two languages. Everyone else gets the English ones. */
export const interfaceLanguage = (): "vi" | "en" => (shown()[0] === "vi" ? "vi" : "en");

export const locale = () => (interfaceLanguage() === "vi" ? "vi-VN" : "en-US");

/** A text of the interface. {0} and {1} stand for the values. */
export function t(text: Words, ...values: (string | number | undefined)[]): string {
  const value = (at: string) => String(values[Number(at)] ?? "");
  const words = interfaceLanguage() === "vi" ? text : EN[text].replace(MANY, (all, at: string, noun: string) =>
    value(at) === "1" ? `{${at}} ${noun.replace(/ies$/, "y").replace(/s$/, "")}` : all,
  );
  return words.replace(/\{(\d)\}/g, (_, at: string) => value(at));
}

/** A number and what it counts: "1 way", not "1 ways". */
const MANY = /\{(\d)\} (\w+s)\b/g;

export const number = (value: number, digits?: number) =>
  value.toLocaleString(locale(), { maximumFractionDigits: digits });
