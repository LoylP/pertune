import type { Card, Need } from "../api/cards";
import { t, type Words } from "../language";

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
    case "recent":
      return t("Tin mới nhất từ các nguồn của bạn.");
    case "opened":
      return t("Bạn tự mở tin này.");
  }
}

export const splitWords = (text: string) =>
  text
    .split(/[,;\n]/)
    .map((word) => word.trim())
    .filter((word) => word.length > 1);
