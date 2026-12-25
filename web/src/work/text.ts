import type { Reason, Status, Task } from "../api/work";
import { t, type Words } from "../language";
import { explain } from "../news/text";
import { clock, length, onDay } from "./time";

export const STATUSES: Record<Status, Words> = {
  todo: "Cần làm",
  doing: "Đang làm",
  waiting: "Đang chờ người khác",
  done: "Xong",
  dropped: "Bỏ",
};

const PARTS: Record<string, Words> = {
  morning: "buổi sáng",
  noon: "buổi trưa",
  afternoon: "buổi chiều",
  evening: "buổi tối",
};

/** Exactly what the rules counted, one sentence each. */
export function reason({ code, value }: Reason, today: string): string {
  switch (code) {
    case "given-time":
      return t("Bạn ghi rõ giờ này.");
    case "given-part":
      return t("Bạn ghi {0}.", t(PARTS[String(value)] ?? "buổi sáng"));
    case "urgent":
      return t("Việc gấp nên xếp trước.");
    case "due":
      return t("Hạn là hết {0}.", onDay(String(value), today));
    case "late":
      return t("Đã quá hạn {0} nên xếp sớm nhất có thể.", onDay(String(value), today));
    case "later-day":
      return t("{0} không còn chỗ đủ dài.", onDay(String(value), today).replace(/^./, (first) => first.toUpperCase()));
    case "earliest":
      return t("Đây là chỗ trống sớm nhất đủ {0} trong giờ làm.", length(Number(value)));
    case "split":
      return t("Việc dài {0} nên chia thành nhiều phần.", length(Number(value)));
    case "estimated":
      return t("Bạn không ghi thời lượng nên tạm tính {0}.", length(Number(value)));
    case "chosen":
      return t("Bạn tự chọn giờ này.");
    case "chosen-day":
      return t("Bạn chọn làm từ {0}.", onDay(String(value), today));
  }
}

const PROBLEMS: Record<string, Words> = {
  "already-a-task": "Câu này đã là một việc rồi.",
  "already-attached": "Trang này đã gắn vào việc rồi.",
  "already-decided": "Đề xuất này bạn đã nhận hoặc bỏ rồi.",
  "already-running": "Claude đang làm mục này rồi.",
  "already-past": "Giờ này đã qua.",
  "backup-missing": "Bản sao lưu này không còn. Hãy tải lại trang.",
  "block-missing": "Giờ này không còn. Hãy tải lại trang.",
  "brief-incomplete": "Hãy điền bạn muốn có gì và thế nào là xong.",
  "nothing-to-send": "Không còn gì để gửi.",
  "suggestion-missing": "Đề xuất này không còn. Hãy tải lại trang.",
  "run-missing": "Lần chạy này không còn.",
  "changed-since": "Không hoàn tác được vì mục này đã được sửa sau đó.",
  "fixed-missing": "Giờ cố định này không còn. Hãy tải lại trang.",
  "last-space": "Cần còn ít nhất một không gian.",
  missing: "Không hoàn tác được nữa.",
  "note-missing": "Ghi chú này không còn.",
  "one-level-only": "Việc con không có việc con của riêng nó.",
  "past-midnight": "Việc không kéo qua nửa đêm được. Chọn giờ sớm hơn.",
  "sentence-missing": "Không tìm thấy câu này. Hãy tải lại trang.",
  "space-exists": "Đã có không gian tên này.",
  "space-in-use": "Không gian này còn việc. Chuyển việc sang không gian khác trước.",
  "space-missing": "Không gian này không còn. Hãy tải lại trang.",
  "task-missing": "Việc này không còn.",
  "waiting-for-whom": "Hãy ghi chờ ai và ngày hỏi lại.",
  "invalid-input": "Có ô quá dài hoặc chưa hợp lệ. Hãy sửa rồi thử lại.",
};

export function explainWork(problem: string): string {
  if (problem.startsWith("taken|")) {
    const [, start, ...title] = problem.split("|");
    return t("Trùng “{0}” lúc {1}.", title.join("|"), clock(Number(start)));
  }
  const known = PROBLEMS[problem];
  return known ? t(known) : explain(problem);
}

export const isOpen = ({ status }: Task): boolean => status === "todo" || status === "doing" || status === "waiting";

/** Nobody said how long, so it counts as half an hour. */
export const USUAL_MINUTES = 30;
export const minutesOf = (task: Task): number => task.minutes ?? USUAL_MINUTES;
