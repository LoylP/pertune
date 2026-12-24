import { explain as explainApp } from "../ai/text";
import type { Pipeline, Run } from "../api/news";

const PROBLEMS: Record<string, string> = {
  "address-refused":
    "Pertune không kết nối tới địa chỉ này. Địa chỉ phải bắt đầu bằng https:// và không được trỏ vào mạng nội bộ.",
  unreachable: "Không kết nối được. Kiểm tra mạng hoặc địa chỉ.",
  interrupted: "Trang trả lời quá chậm hoặc ngắt giữa chừng.",
  "too-big": "Trang gửi về quá nhiều dữ liệu.",
  missing: "Địa chỉ này không còn.",
  "turned-away": "Trang từ chối cho chương trình đọc.",
  "site-error": "Trang đang gặp lỗi.",
  "not-a-feed": "Không tìm thấy RSS ở địa chỉ này.",
  "bad-format": "Nội dung không đúng dạng Pertune đọc được.",
  "timed-out": "Chờ quá lâu nên Pertune dừng lại.",
  "source-exists": "Nguồn này đã có trong danh sách.",
  "source-missing": "Nguồn này đã bị xoá. Hãy tải lại trang.",
  "too-many-sources": "Đã đủ 40 nguồn tự thêm. Xoá bớt một nguồn rồi thử lại.",
  "pipeline-off": "Pipeline này đang tắt. Bật lại trong Settings.",
};

export function explain(problem: string): string {
  return PROBLEMS[problem] ?? explainApp(problem);
}

export const PIPELINES: Record<Pipeline["id"], { name: string; does: string; unit: string }> = {
  news: {
    name: "Lấy tin",
    does: "Đọc RSS của các nguồn đang bật và Hacker News, bỏ tin trùng.",
    unit: "nguồn",
  },
  pages: {
    name: "Đọc bài và ảnh",
    does: "Tải trang của mọi bài từ nguồn có sẵn, lấy chữ và ảnh, để bạn đọc ngay trong app.",
    unit: "bài",
  },
  rankings: {
    name: "Bảng model",
    does: "Tải bảng xếp hạng công khai của Arena và Epoch AI.",
    unit: "bảng",
  },
  cards: {
    name: "Viết bằng AI",
    does: "Viết bản tin tiếng Việt và gom câu chuyện từ tin công khai, khi bạn đã bật trong Settings, mục AI.",
    unit: "việc",
  },
};

export function runText(id: Pipeline["id"], run: Run): string {
  const { unit } = PIPELINES[id];
  const added = id === "news" ? `, thêm ${run.added} tin` : "";
  if (id === "cards" && run.outcome === "ok" && run.total === 0) return "Không có gì mới để viết";
  switch (run.outcome) {
    case "running":
      return "Đang chạy";
    case "interrupted":
      return "Bị ngắt vì Pertune dừng";
    case "failed":
      return run.total ? `Lỗi ở cả ${run.total} ${unit}` : "Lỗi";
    case "partial":
      return `Xong một phần${added}, lỗi ${run.failed} trên ${run.total} ${unit}`;
    case "ok":
      return `Xong ${run.total} ${unit}${added}`;
  }
}

const date = (seconds: number) => new Date(seconds * 1000);

export const time = (seconds: number) =>
  date(seconds).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

export const dateOnly = (seconds: number) => date(seconds).toLocaleDateString("vi-VN");

export const moment = (seconds: number) =>
  dayName(seconds) === "Hôm nay" ? `${time(seconds)} hôm nay` : `${time(seconds)} ngày ${dateOnly(seconds)}`;

/** The day a piece of news belongs to, in the time zone of this machine. */
export function dayName(seconds: number, now = new Date()): string {
  const day = date(seconds);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day.toDateString() === now.toDateString()) return "Hôm nay";
  if (day.toDateString() === yesterday.toDateString()) return "Hôm qua";
  const name = day.toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** "Thứ Năm, 24 tháng 12". Without a day from the backend: today on this machine. */
export function longDate(day?: string): string {
  const name = (day ? new Date(`${day}T12:00:00`) : new Date()).toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Each ranking has its own scale, from 0.3 to 1900. */
export const score = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: Math.abs(value) < 10 ? 3 : 0 });
