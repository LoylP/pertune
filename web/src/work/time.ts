import { language, locale, t } from "../language";

// Days are "2027-01-05" and times are minutes after midnight, on the user's clock. Only the
// backend decides what a word such as "tomorrow" means; here they are only shown and moved.

const parse = (day: string) => new Date(`${day}T12:00:00Z`);

export const addDays = (day: string, count: number): string =>
  new Date(parse(day).getTime() + count * 86_400_000).toISOString().slice(0, 10);

/** Monday is 0. */
export const weekday = (day: string): number => (parse(day).getUTCDay() + 6) % 7;

export const monday = (day: string): string => addDays(day, -weekday(day));

/** What the clock of this computer says, until the backend has answered. */
export function guessToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export const dayNumber = (day: string): number => Number(day.slice(8));

const inWords = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale(), { ...options, timeZone: "UTC" }).format(parse(day));

/** "T4" or "Wed". */
export function shortWeekday(at: number): string {
  if (language.get() === "vi") return at === 6 ? "CN" : `T${at + 2}`;
  return inWords(addDays("2027-01-04", at), { weekday: "short" });
}

/** "Thứ 4" or "Wednesday". */
export function weekdayName(at: number): string {
  if (language.get() === "vi") return at === 6 ? t("Chủ nhật") : t("Thứ {0}", at + 2);
  return inWords(addDays("2027-01-04", at), { weekday: "long" });
}

/** "tháng 1" or "January". */
export const monthOf = (day: string): string =>
  language.get() === "vi" ? t("tháng {0}", Number(day.slice(5, 7))) : inWords(day, { month: "long" });

/** Weekday and date, such as "Thứ 4, 6/1" or "Wed, Jan 6". */
export function dayName(day: string): string {
  if (language.get() === "vi") {
    const year = day.slice(0, 4) === guessToday().slice(0, 4) || Math.abs(daysBetween(guessToday(), day)) < 180;
    const date = `${dayNumber(day)}/${Number(day.slice(5, 7))}`;
    return `${weekdayName(weekday(day))}, ${year ? date : `${date}/${day.slice(0, 4)}`}`;
  }
  return inWords(day, { weekday: "short", month: "short", day: "numeric" });
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

/** At the start of a line. */
export function dayTitle(day: string, today: string): string {
  const ahead = daysBetween(today, day);
  if (ahead === 0) return t("Hôm nay");
  if (ahead === 1) return t("Ngày mai");
  return ahead === -1 ? t("Hôm qua") : dayName(day);
}

/** Inside a sentence: "hôm nay", "thứ 4, 6/1", but "Wed, Jan 6". */
export function onDay(day: string, today: string): string {
  const words = dayTitle(day, today);
  return language.get() === "vi" || words !== dayName(day) ? words.charAt(0).toLowerCase() + words.slice(1) : words;
}

export const clock = (minute: number): string =>
  `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;

/** "45 phút", "2 giờ", "1 giờ 30". */
export function length(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  if (hours === 0) return t("{0} phút", rest);
  return rest === 0 ? t("{0} giờ", hours) : t("{0} giờ {1}", hours, String(rest).padStart(2, "0"));
}

/** From a moment in seconds, such as when a note was written. */
export function moment(at: number, today: string): string {
  const date = new Date(at * 1000);
  const day = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return `${dayTitle(day, today)}, ${clock(date.getHours() * 60 + date.getMinutes())}`;
}

/** 15 and 30 come up most. `own` is a length the user chose earlier. */
export const lengths = (own: number | null): number[] =>
  [...new Set([15, 30, 45, 60, 90, 120, 180, 240, ...(own ? [own] : [])])].sort((a, b) => a - b);
