import { explain as explainApp } from "../ai/text";
import type { Board, Pipeline, Run } from "../api/news";
import { interfaceLanguage, locale, t, type Words } from "../language";
import { EN } from "../words";

const PROBLEMS: Record<string, Words> = {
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
  const known = PROBLEMS[problem];
  return known ? t(known) : explainApp(problem);
}

export const PIPELINES: Record<Pipeline["id"], { name: Words; does: Words; unit: Words }> = {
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
  fields: {
    name: "Tìm hiểu lĩnh vực",
    does: "Tìm, đọc và viết các lĩnh vực bạn đã duyệt. Tự làm mới mỗi tuần khi bạn bật ở trang của lĩnh vực đó.",
    unit: "lĩnh vực",
  },
};

const VOTES: Words =
  "Người dùng so sánh hai câu trả lời mà không biết tên model. Điểm cao hơn là được chọn nhiều hơn.";

const BOARDS: Record<string, { name: Words; note: Words }> = {
  general: { name: "Năng lực chung", note: "Epoch AI gộp kết quả nhiều bài kiểm tra thành một điểm." },
  chat: { name: "Hỏi đáp", note: VOTES },
  webdev: { name: "Lập trình web", note: VOTES },
  agent: {
    name: "Agent tự làm việc",
    note: "Arena tính điểm từ các phiên agent làm việc thật. Điểm này không so được với các bảng khác.",
  },
  vision: { name: "Đọc ảnh", note: VOTES },
  document: { name: "Đọc tài liệu", note: VOTES },
  search: { name: "Tìm kiếm trên mạng", note: VOTES },
};

export function boardName({ id, title }: Pick<Board, "id" | "title">): string {
  const known = BOARDS[id];
  return known ? t(known.name) : title;
}

export function boardNote({ id, note }: Pick<Board, "id" | "note">): string {
  const known = BOARDS[id];
  return known ? t(known.note) : note;
}

/** Names the machine sends in Vietnamese: the boards, and which part of a source Pertune reads. */
export function sourceName(name: string): string {
  if (interfaceLanguage() === "vi") return name;
  if (name in EN) return t(name as Words);
  return name.replace(", mục ", ", ").replace(/, từ (\d+) điểm/, ", $1+ points");
}

export function runText(id: Pipeline["id"], run: Run): string {
  const unit = t(PIPELINES[id].unit);
  const added = id === "news" ? t(", thêm {0} tin", run.added) : "";
  if (id === "cards" && run.outcome === "ok" && run.total === 0) return t("Không có gì mới để viết");
  switch (run.outcome) {
    case "running":
      return t("Đang chạy");
    case "interrupted":
      return t("Bị ngắt vì Pertune dừng");
    case "failed":
      return run.total ? t("Lỗi ở cả {0} {1}", run.total, unit) : t("Lỗi");
    case "partial":
      return t("Xong một phần{0}, lỗi {1} trên {2} {3}", added, run.failed, run.total, unit);
    case "ok":
      return t("Xong {0} {1}{2}", run.total, unit, added);
  }
}

const date = (seconds: number) => new Date(seconds * 1000);

export const time = (seconds: number) =>
  date(seconds).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });

export const dateOnly = (seconds: number) => date(seconds).toLocaleDateString(locale());

/** The day and the month of YYYY-MM-DD, or as much as there is of it. */
export const shortDate = (day: string) =>
  day.length === 10
    ? new Date(`${day}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "numeric" })
    : day.split("-").reverse().join("/");

export const moment = (seconds: number) =>
  dayName(seconds) === t("Hôm nay") ? t("{0} hôm nay", time(seconds)) : t("{0} ngày {1}", time(seconds), dateOnly(seconds));

/** The day a piece of news belongs to, in the time zone of this machine. */
export function dayName(seconds: number, now = new Date()): string {
  const day = date(seconds);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day.toDateString() === now.toDateString()) return t("Hôm nay");
  if (day.toDateString() === yesterday.toDateString()) return t("Hôm qua");
  const name = day.toLocaleDateString(locale(), {
    weekday: "long",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** "Thứ Năm, 24 tháng 12". Without a day from the backend: today on this machine. */
export function longDate(day?: string): string {
  const name = (day ? new Date(`${day}T12:00:00`) : new Date()).toLocaleDateString(locale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Each ranking has its own scale, from 0.3 to 1900. */
export const score = (value: number) =>
  value.toLocaleString(locale(), { maximumFractionDigits: Math.abs(value) < 10 ? 3 : 0 });
