import type { Call, Model } from "../api/ai";

/** Every job that uses AI. The type makes a new job without a name an error. */
export const PURPOSE_NAMES: Record<Call["purpose"], string> = {
  try: "Thử model",
  cards: "Viết tin",
  stories: "Gom câu chuyện",
  grade: "Chấm model",
};

export function monthName(month: string): string {
  const [year, number] = month.split("-");
  return `Tháng ${Number(number)}/${year}`;
}

const PROBLEMS: Record<string, string> = {
  "ai-off": "AI đang tắt. Bật lại ở đầu trang này.",
  "provider-off": "Hãng này đang tắt.",
  "model-off": "Model này đang tắt. Bật lại ở trang của hãng, hoặc chọn model khác.",
  "label-refused": "Pertune chặn vì dữ liệu này không được gửi tới hãng này.",
  "price-unknown": "Chưa biết giá của model này. Hãy nhập giá ở trang của hãng, hoặc cho biết đây là gói miễn phí.",
  "over-limit": "Lời gọi này có thể vượt hạn mức tháng. Tăng hạn mức hoặc chọn model miễn phí.",
  "key-missing": "Chưa có key. Hãy nhập key trước.",
  "key-store-unavailable":
    "Không dùng được kho khoá của máy. Nếu máy vừa hỏi quyền, hãy chọn cho phép rồi thử lại. Pertune không lưu key ra file.",
  "address-refused":
    "Pertune không kết nối tới địa chỉ này. Địa chỉ phải bắt đầu bằng https://, trừ khi nằm trên máy này, và không được trỏ vào mạng nội bộ hoặc chuyển hướng.",
  "bad-key": "Hãng báo key không đúng.",
  "no-credit": "Tài khoản ở hãng đã hết tiền.",
  "model-missing": "Hãng không có model này. Hãy chọn model khác.",
  "rate-limited": "Hãng đang giới hạn số lần gọi. Chờ một lúc rồi thử lại.",
  unreachable: "Không kết nối được. Kiểm tra mạng, địa chỉ, hoặc chương trình chạy model trên máy đã mở chưa.",
  interrupted: "Mất kết nối khi đang chờ trả lời. Nếu model tính tiền, Pertune tạm tính mức cao nhất.",
  "not-installed":
    "Không thấy Claude Code trên máy này. Cài Claude Code, mở một lần để đăng nhập, rồi bấm Thử lại.",
  "not-signed-in": "Claude Code chưa đăng nhập. Mở Terminal, chạy claude, đăng nhập, rồi thử lại.",
  "plan-limit": "Gói Claude của bạn đang hết lượt. Tin chưa viết giữ chữ gốc, Pertune sẽ tự thử lại sau.",
  "provider-error": "Hãng đang gặp lỗi. Thử lại sau.",
  "bad-answer": "Hãng trả lời không đúng dạng.",
  "answer-cut": "Model dùng hết giới hạn để suy nghĩ nên chưa kịp trả lời. Hãy thử model khác.",
  "default-model-missing": "Chưa chọn model mặc định.",
  "job-needs-model": "Hãy chọn model cho việc này trước.",
  "already-grading": "Đang chấm một model khác. Chờ xong hoặc bấm Dừng.",
  "answer-rejected": "Model trả lời không dùng được. Hãy thử model khác.",
  "provider-missing": "Hãng này đã bị xoá. Hãy tải lại trang.",
  "invalid-input": "Nội dung vừa nhập không hợp lệ. Kiểm tra lại, ví dụ key có dấu cách thừa.",
  offline: "Không gọi được Pertune trên máy bạn.",
};

export function explain(problem: string): string {
  return PROBLEMS[problem] ?? "Pertune gặp lỗi. Hãy tải lại trang rồi thử lại.";
}

const OUTCOMES: Record<string, string> = {
  ok: "Xong",
  pending: "Chưa xong",
};

export function outcome(value: string): string {
  return OUTCOMES[value] ?? explain(value);
}

/** Amounts are millionths of a US dollar. */
export function dollars(amount: number): string {
  const digits = amount > 0 && amount < 10_000 ? 6 : 2;
  return `${(amount / 1_000_000).toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  })} USD`;
}

/** Accepts "1.5" and "1,5". Null when it is not an amount. */
export function parseDollars(text: string): number | null {
  const plain = text.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,6})?$/.test(plain)) return null;
  return Math.round(Number(plain) * 1_000_000);
}

/** Why a model or provider is in the "cannot be used" part of a list. */
const SHORT: Record<string, string> = {
  "ai-off": "AI đang tắt",
  "provider-off": "hãng đang tắt",
  "model-off": "bạn đã tắt",
  "price-unknown": "chưa rõ giá",
  "over-limit": "tính tiền, mà hạn mức tháng đang là 0",
  "key-missing": "chưa có key",
  "key-store-unavailable": "không đọc được kho khoá",
  "bad-key": "key không đúng",
  "no-credit": "tài khoản hết tiền",
  "rate-limited": "hãng đang giới hạn số lần gọi",
  "address-refused": "địa chỉ không được phép",
  unreachable: "không kết nối được",
  "not-installed": "chưa cài Claude Code",
  "not-signed-in": "Claude Code chưa đăng nhập",
  "plan-limit": "gói đang hết lượt",
};

export function shortReason(problem: string): string {
  return SHORT[problem] ?? "hãng đang gặp lỗi";
}

export function priceNote({ price, price_source: source, on_this_machine }: Model): string {
  if (source === "plan") return "tính vào gói Claude của bạn";
  if (!price) return "chưa rõ giá";
  if (price.input === 0 && price.output === 0) return "miễn phí";
  if (on_this_machine) return "miễn phí";
  const from = { provider: "", user: ", giá bạn nhập", reference: ", giá tham khảo", plan: "" };
  return `vào ${dollars(price.input)}, ra ${dollars(price.output)} mỗi triệu token${from[source ?? "provider"]}`;
}

export function modelNote(model: Model): string {
  const place = model.on_this_machine ? "chạy trên máy này" : "gửi dữ liệu ra ngoài";
  return `${place}, ${priceNote(model)}`;
}

/** Every typed word must appear somewhere, in any order. */
export function matches(search: string, ...texts: string[]): boolean {
  const text = texts.join(" ").toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}
