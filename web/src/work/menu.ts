import { t } from "../language";

export type Command = "task" | "note" | "meeting" | "plan";

/** What "/" and "@" offer. */
export type Choice = { text: string; command?: Command };
/** `from` is where the sign stands in the text. */
export type Menu = { sign: "/" | "@"; from: number; choices: Choice[] };

const MOST = 6;
// Only at the start of a word, so a date like 25/1 and an address like a@b.vn open nothing.
const OPENS = /(?:^|\s)([/@])([^\s/@]*)$/;

const commands = (): Choice[] => [
  { text: t("Tạo việc"), command: "task" },
  { text: t("Ghi chú"), command: "note" },
  { text: t("Ghi chú họp, rồi chọn việc"), command: "meeting" },
  { text: t("Xếp giờ cho việc hôm nay"), command: "plan" },
];

/** Without marks, so that "tuan" finds "Tuấn". */
export const flat = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

export function menuAt(text: string, cursor: number, names: string[]): Menu | null {
  const found = OPENS.exec(text.slice(0, cursor));
  if (!found) return null;
  const sign = found[1] as Menu["sign"];
  const typed = flat(found[2] ?? "");
  const all = sign === "/" ? commands() : names.map((name) => ({ text: name }));
  const choices = all.filter((choice) => flat(choice.text).includes(typed)).slice(0, MOST);
  return choices.length > 0 ? { sign, from: cursor - (found[2] ?? "").length - 1, choices } : null;
}
