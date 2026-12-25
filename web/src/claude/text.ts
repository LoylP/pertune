import type { ClaudeState, Match, Run } from "../api/assist";
import { number, t, type Words } from "../language";

export const JOBS: Record<Run["job"], Words> = {
  split: "Tách ghi chú",
  news: "Đọc bản tin",
  solve: "Tìm hướng giải quyết",
};

export const modelName = (claude: ClaudeState | undefined, model: string): string =>
  claude?.models.find(({ id }) => id === model)?.name ?? model;

export const seconds = (count: number): string => t("{0} giây", number(count, count < 10 ? 1 : 0));

/** "Khoảng 1.600 token" when nobody has told the real number. */
export const tokens = ({ tokens: count, estimated }: Run): string =>
  count === null ? "" : estimated ? t("khoảng {0} token", number(count)) : t("{0} token", number(count));

/** Where the words of a suggestion come from. */
export const sourceOf = ({ title, source, way }: Match): string =>
  way ? t("{0}, cách làm có sẵn", title) : [title, source].filter(Boolean).join(", ");
