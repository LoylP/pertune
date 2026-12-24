import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";
import { afterEach, expect, test } from "vitest";

import { languages, t } from "./language";
import { one, pick } from "./Say";
import { EN } from "./words";

const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
/** Not the interface: names and examples of languages, and a brief that is always in Vietnamese. */
const NOT_SHOWN = ["words.ts", "language.ts", "settings/example.ts", "host/answers.ts"];

const files = readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" })
  .map((name) => name.replaceAll("\\", "/"))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.|\.d\.ts$/.test(name) && !NOT_SHOWN.includes(name));

/** Shown as it is, without going through t. */
function isBare(node: ts.Node): boolean {
  const { parent } = node;
  if (ts.isConditionalExpression(parent) || ts.isBinaryExpression(parent) || ts.isParenthesizedExpression(parent)) {
    return isBare(parent);
  }
  return ts.isJsxExpression(parent) || ts.isJsxAttribute(parent);
}

/** Every text of a file, and whether it is shown in Vietnamese no matter what. */
function texts(name: string): { text: string; bare: boolean }[] {
  const code = readFileSync(join(import.meta.dirname, name), "utf8");
  const found: { text: string; bare: boolean }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node)) found.push({ text: node.text, bare: isBare(node) });
    if (ts.isTemplateExpression(node)) {
      for (const part of [node.head, ...node.templateSpans.map((span) => span.literal)]) {
        found.push({ text: part.text, bare: true });
      }
    }
    if (ts.isJsxText(node)) found.push({ text: node.text, bare: true });
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return found;
}

const all = files.flatMap((name) => texts(name).map((found) => ({ ...found, name })));

test("every Vietnamese text of the interface has an English one", () => {
  const missing = all.filter(({ text, bare }) => VIETNAMESE.test(text) && (bare || !(text in EN)));
  expect(missing.map(({ name, text }) => `${name}: ${text.trim()}`)).toEqual([]);
});

test("no English text is left over, and both have the same places for values", () => {
  const used = new Set(all.map(({ text }) => text));
  expect(Object.keys(EN).filter((text) => !used.has(text))).toEqual([]);
  const places = (text: string) => [...new Set(text.match(/\{\d\}/g))].sort().join();
  expect(Object.entries(EN).filter(([vi, en]) => places(vi) !== places(en) || VIETNAMESE.test(en))).toEqual([]);
});

afterEach(() => languages.set({ main: "vi", second: "en", show: "both" }));

test("shows what there is when a language is missing", () => {
  expect(pick({ vi: "một", en: "one" })).toEqual([["vi", "một"], ["en", "one"]]);
  languages.set({ main: "vi", second: "en", show: "second" });
  expect(one({ vi: "một", en: "one" })).toBe("one");
  expect(one({ vi: "một", en: "" })).toBe("một");
  expect(t("Hôm nay")).toBe("Today");
  expect(t("{0} cách làm, {1} công cụ", 1, 2)).toBe("1 way, 2 tools");
  // There are no Japanese buttons.
  languages.set({ main: "ja", second: null, show: "main" });
  expect(one({ source: "news" })).toBe("news");
  expect(t("Hôm nay")).toBe("Today");
});
