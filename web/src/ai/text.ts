import type { Call, Kind, Model } from "../api/ai";

export const KIND_NAMES: Record<Kind, string> = {
  gemini: "Gemini",
  openrouter: "OpenRouter",
  ollama: "Ollama",
  custom: "Địa chỉ tuỳ chỉnh",
};

/** Every job that uses AI. The type makes a new job without a name an error. */
export const PURPOSE_NAMES: Record<Call["purpose"], string> = {
  try: "Thử model",
};

export function monthName(month: string): string {
  const [year, number] = month.split("-");
  return `Tháng ${Number(number)}/${year}`;
}

const PROBLEMS: Record<string, string> = {
  "ai-off": "AI đang tắt. Bật lại ở đầu trang này.",
  "provider-off": "Hãng này đang tắt.",
  "label-refused": "Pertune chặn vì dữ liệu này không được gửi tới hãng này.",
  "price-unknown": "Chưa biết giá của model này. Hãy khai giá hoặc cho biết đây là gói miễn phí.",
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
  unreachable: "Không kết nối được. Kiểm tra mạng, địa chỉ, hoặc chương trình Ollama đã mở chưa.",
  interrupted: "Mất kết nối khi đang chờ trả lời. Nếu model tính tiền, Pertune tạm tính mức cao nhất.",
  "provider-error": "Hãng đang gặp lỗi. Thử lại sau.",
  "bad-answer": "Hãng trả lời không đúng dạng.",
  "answer-cut": "Model dùng hết giới hạn để suy nghĩ nên chưa kịp trả lời. Hãy thử model khác.",
  "default-model-missing": "Chưa chọn model mặc định.",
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

export function modelNote(model: Model, kind: Kind): string {
  const { price } = model;
  if (model.on_this_machine) return "chạy trên máy này, miễn phí";
  if (kind === "ollama") return "gửi dữ liệu ra ngoài máy";
  if (!price) return "không rõ giá";
  if (price.input === 0 && price.output === 0) return "miễn phí";
  return `vào ${dollars(price.input)}, ra ${dollars(price.output)} mỗi triệu token`;
}
