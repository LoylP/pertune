import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

import { PAGE, sourceHash } from "../../chat-page";
import { writeBrief } from "./answers";

test("the page in the skill was built from this interface. If not, run: make skill", () => {
  const built = /<meta name="pertune-source" content="(\w+)">/.exec(readFileSync(PAGE, "utf8"))?.[1];
  expect(built).toBe(sourceHash());
});

test("a brief from a chat has the same words as one from the app", () => {
  const same = readFileSync(join(import.meta.dirname, "../../../fixtures/brief.txt"), "utf8");
  expect(
    writeBrief("https://demo.example/a", { why: "", want: "Một bản thử", repo: "demo/app", done: "Chạy được" }),
  ).toBe(same);
});
