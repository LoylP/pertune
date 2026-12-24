import type { ReactNode } from "react";

import type { Card } from "./api/cards";
import type { NewsItem } from "./api/news";
import { shown } from "./language";

/** The same words by language. "source" when nobody knows which language it is. */
export type Told = { [language: string]: string | undefined };

/** What of it to show. When the wanted language is missing, whatever there is. */
export function pick(words: Told): [string, string][] {
  const there = Object.entries(words).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const wanted = shown().flatMap((language) => there.filter(([code]) => code === language));
  return wanted.length > 0 ? wanted : there.slice(0, 1);
}

/** For places with room for one language only. */
export const one = (words: Told): string => pick(words)[0]?.[1] ?? "";

type Props = { words: Told; as?: (text: string) => ReactNode; clamp?: string };

/** The main language, and the second one below it, smaller and paler. */
export function Say({ words, as = (text) => text, clamp = "" }: Props) {
  return pick(words).map(([language, text], at) => (
    <span
      key={language}
      lang={language === "source" ? undefined : language}
      className={`block ${clamp} ${at > 0 ? "second" : ""}`}
    >
      {as(text)}
    </span>
  ));
}

type Part = "title" | "text" | "value";

export function told(card: Card | NewsItem, part: Part): Told {
  const own = part in card ? (card as Card)[part] : (card as NewsItem).excerpt;
  return { [card.language ?? "source"]: own, ...(card.other && { [card.other.language]: card.other[part] }) };
}

export const toldPoints = ({ language, other, points }: Card): Told[] =>
  points.map((point, at) => ({ [language ?? "source"]: point, ...(other && { [other.language]: other.points[at] }) }));
