import { expect, test } from "vitest";

import { dollars, modelNote, outcome, parseDollars } from "./text";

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

test("says when an Ollama model sends data away", () => {
  const model = { id: "a", name: "a", price: null, on_this_machine: false };
  expect(modelNote(model, "ollama")).toMatch(/ra ngoài máy/);
  expect(modelNote({ ...model, on_this_machine: true }, "ollama")).toMatch(/trên máy này/);
  expect(modelNote(model, "custom")).toBe("không rõ giá");
});

test("an unknown outcome is never shown as success", () => {
  expect(outcome("something-new")).not.toBe(outcome("ok"));
});
