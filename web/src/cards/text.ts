import type { Card, Kind, Need } from "../api/cards";
import { t, type Words } from "../language";
import { told } from "../Say";

/** What a piece of news is about. The names go with the colors in theme.css. */
export const KINDS: Record<Kind, Words> = {
  model: "Model mới",
  tool: "Công cụ",
  guide: "Hướng dẫn",
  study: "Nghiên cứu",
  business: "Doanh nghiệp",
  safety: "An toàn",
  policy: "Chính sách",
  view: "Góc nhìn",
};

export const KIND_IDS = Object.keys(KINDS) as Kind[];

/** User Needs Model 2.0 by smartocto and Dmitry Shishkin, CC BY-SA 4.0. */
export const NEEDS: Record<Need, { name: Words; means: Words }> = {
  update: { name: "Cập nhật", means: "Chuyện gì vừa xảy ra" },
  engage: { name: "Theo kịp", means: "Mọi người đang bàn gì" },
  educate: { name: "Hiểu sâu", means: "Một thứ hoạt động ra sao" },
  perspective: { name: "Góc nhìn", means: "Ý kiến và phân tích" },
  help: { name: "Làm được", means: "Hướng dẫn làm một việc cụ thể" },
  inspire: { name: "Cảm hứng", means: "Người khác đã làm được gì" },
  connect: { name: "Kết nối", means: "Cộng đồng và sự kiện" },
  divert: { name: "Thư giãn", means: "Chuyện vui, chuyện lạ" },
};

export const NEED_IDS = Object.keys(NEEDS) as Need[];

export function reason({ why, detail }: Pick<Card, "why" | "detail">): string {
  switch (why) {
    case "need":
      return t("Vì bạn ưu tiên “{0}”.", t(NEEDS[detail as Need].name));
    case "words":
      return t("Vì có từ bạn quan tâm: {0}.", detail);
    case "followed":
      return t("Vì bạn đang theo dõi “{0}”.", detail);
    case "loud":
      return t("Vì nhiều nguồn cùng đưa tin này.");
    case "outside":
      return t("Ngoài sở thích của bạn, để bạn không chỉ thấy điều đã biết.");
    case "opened":
      return t("Bạn tự mở từ trang Tin mới.");
  }
}

export const splitWords = (text: string) =>
  text
    .split(/[,;\n]/)
    .map((word) => word.trim())
    .filter((word) => word.length > 1);

/** The words of one piece of news that a search looks through. */
export const searchable = (card: Card): string[] => [
  ...Object.values(told(card, "title")).map(String),
  ...Object.values(told(card, "text")).map(String),
  card.value,
  card.original_title,
  t(KINDS[card.kind]),
  ...card.sources,
  ...card.keywords,
  ...card.points,
];

const PROBLEMS: Record<string, Words> = {
  "card-missing": "Tin này không còn. Hãy tải lại trang.",
  "brief-incomplete": "Hãy điền bạn muốn có gì và thế nào là xong.",
  "invalid-input": "Có ô quá dài hoặc chưa hợp lệ. Hãy rút ngắn rồi thử lại.",
};

export const explainCard = (problem: string): string | undefined => {
  const known = PROBLEMS[problem];
  return known ? t(known) : undefined;
};
