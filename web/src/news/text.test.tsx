import { expect, test } from "vitest";

import type { Run } from "../api/news";
import { dayName, explain, runText, score } from "./text";

const at = (text: string) => new Date(text).getTime() / 1000;

test("days are named the way people say them", () => {
  const now = new Date("2027-01-01T09:00:00");
  expect(dayName(at("2027-01-01T00:10:00"), now)).toBe("Hôm nay");
  expect(dayName(at("2026-12-31T23:50:00"), now)).toBe("Hôm qua");
  expect(dayName(at("2026-12-29T12:00:00"), now)).toMatch(/^Thứ Ba.*29.*12.*2026$/);
});

test("a run says what happened", () => {
  const run: Run = { started_at: 0, seconds: 1, outcome: "ok", total: 20, failed: 0, added: 7 };
  expect(runText("news", run)).toBe("Xong 20 nguồn, thêm 7 tin");
  expect(runText("news", { ...run, outcome: "partial", failed: 2 })).toBe(
    "Xong một phần, thêm 7 tin, lỗi 2 trên 20 nguồn",
  );
  expect(runText("rankings", { ...run, total: 7 })).toBe("Xong 7 bảng");
  expect(runText("rankings", { ...run, outcome: "failed", total: 7 })).toBe("Lỗi ở cả 7 bảng");
});

test("scores keep the digits that matter on their own scale", () => {
  expect(score(0.34932)).toBe("0,349");
  expect(score(1548.25)).toBe("1.548");
});

test("every kind of problem is explained in Vietnamese", () => {
  expect(explain("not-a-feed")).toContain("RSS");
  expect(explain("offline")).toContain("Pertune");
});
