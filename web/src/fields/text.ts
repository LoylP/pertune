import type { Evidence, Problem } from "../api/fields";
import { t, type Words } from "../language";
import { explain } from "../news/text";

/** What the evidence allows, best first. */
export const READY: { id: Problem["ready"]; name: Words; means: Words }[] = [
  { id: "now", name: "Làm được ngay", means: "Đã có người đo và thấy có ích." },
  { id: "try", name: "Thử trong phạm vi nhỏ", means: "Mới có kết quả đầu tiên. Tự kiểm trước khi dùng rộng." },
  { id: "wait", name: "Chưa nên dựa vào", means: "Kết quả còn kém, hoặc chưa ai đo." },
];

export const LEVELS: Record<Evidence["level"], Words> = {
  independent: "Bên độc lập đo",
  project: "Đo trong một dự án",
  vendor: "Bên bán tự công bố",
  none: "Chưa có số đo",
};

const PROBLEMS: Record<string, Words> = {
  "search-failed": "Không nơi tìm kiếm nào trả lời. Kiểm tra mạng rồi thử lại.",
  "nothing-found": "Không tìm thấy trang nào hợp. Hãy sửa cụm từ, tiếng Anh thường ra nhiều hơn.",
  "no-problems": "AI đọc xong nhưng chưa thấy bài toán nào có trang nói tới. Hãy sửa cụm từ hoặc chọn model khác.",
  "needs-approval": "Bạn cần xem và duyệt cụm từ trước khi Pertune gửi đi.",
  "label-refused": "Hãng AI bạn đã duyệt đổi địa chỉ, nên cần duyệt lại.",
  "field-exists": "Lĩnh vực này đã có.",
  "too-many-fields": "Đã đủ 20 lĩnh vực tự thêm. Xoá bớt một lĩnh vực rồi thử lại.",
  "field-missing": "Lĩnh vực này không còn. Hãy tải lại trang.",
};

export const explainField = (problem: string): string => {
  const known = PROBLEMS[problem];
  return known ? t(known) : explain(problem);
};
