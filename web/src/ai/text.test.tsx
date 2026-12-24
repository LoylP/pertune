import { expect, test } from "vitest";

import { dollars, matches, modelNote, outcome, parseDollars, shortReason } from "./text";

test.each([
  ["5", 5_000_000],
  ["2,5", 2_500_000],
  [" 0.000001 ", 1],
  ["0", 0],
  ["", null],
  ["-1", null],
  ["1.2.3", null],
  ["năm", null],
  ["1e9", null],
])("reads the amount %j", (text, amount) => {
  expect(parseDollars(text)).toBe(amount);
});

test("small costs are not rounded down to nothing", () => {
  expect(dollars(20)).toBe("0,00002 USD");
  expect(dollars(0)).toBe("0,00 USD");
  expect(dollars(5_000_000)).toBe("5,00 USD");
});

test("says where a model runs and where its price comes from", () => {
  const model = {
    id: "a",
    name: "a",
    price: null,
    price_source: null,
    on_this_machine: false,
    enabled: true,
    problem: null,
  };
  const price = { input: 1_000_000, output: 2_000_000 };
  const free = { input: 0, output: 0 };
  expect(modelNote(model)).toBe("gửi dữ liệu ra ngoài, chưa rõ giá");
  expect(modelNote({ ...model, on_this_machine: true, price: free })).toBe(
    "chạy trên máy này, miễn phí",
  );
  expect(modelNote({ ...model, price, price_source: "reference" })).toMatch(/giá tham khảo/);
  // Not free: it uses up the plan.
  expect(modelNote({ ...model, price: free, price_source: "plan" })).toBe(
    "gửi dữ liệu ra ngoài, tính vào gói Claude của bạn",
  );
  expect(modelNote({ ...model, price, price_source: "provider" })).not.toMatch(/tham khảo|nhập/);
});

test("finds words in any order", () => {
  expect(matches("mini  open", "OpenAI", "gpt-mini")).toBe(true);
  expect(matches("mini x", "OpenAI", "gpt-mini")).toBe(false);
  expect(matches("", "OpenAI")).toBe(true);
});

test("an unknown outcome is never shown as success", () => {
  expect(outcome("something-new")).not.toBe(outcome("ok"));
});

test("an unknown problem is never shown as usable", () => {
  expect(shortReason("something-new")).toMatch(/lỗi/);
});
