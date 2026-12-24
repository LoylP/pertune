import type { Card, Need } from "../api/cards";

/** User Needs Model 2.0 by smartocto and Dmitry Shishkin, CC BY-SA 4.0. */
export const NEEDS: Record<Need, { name: string; means: string }> = {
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
      return `Vì bạn ưu tiên “${NEEDS[detail as Need].name}”.`;
    case "words":
      return `Vì có từ bạn quan tâm: ${detail}.`;
    case "followed":
      return `Vì bạn đang theo dõi “${detail}”.`;
    case "loud":
      return "Vì nhiều nguồn cùng đưa tin này.";
    case "outside":
      return "Ngoài sở thích của bạn, để bạn không chỉ thấy điều đã biết.";
  }
}

export const splitWords = (text: string) =>
  text
    .split(/[,;\n]/)
    .map((word) => word.trim())
    .filter((word) => word.length > 1);

const PROBLEMS: Record<string, string> = {
  "card-missing": "Thẻ này không còn. Hãy tải lại trang.",
  "brief-incomplete": "Hãy điền bạn muốn có gì và thế nào là xong.",
  "invalid-input": "Có ô quá dài hoặc chưa hợp lệ. Hãy rút ngắn rồi thử lại.",
};

export const explainCard = (problem: string): string | undefined => PROBLEMS[problem];
