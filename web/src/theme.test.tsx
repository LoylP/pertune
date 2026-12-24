import { readFileSync } from "node:fs";

import { expect, test } from "vitest";

import { KIND_IDS } from "./cards/text";

const css = readFileSync("src/theme.css", "utf8");

/** [light, dark] of a color in theme.css. */
function pair(name: string, inside = css): [string, string] {
  const found = new RegExp(`${name}: light-dark\\((#\\w{6}), (#\\w{6})\\)`).exec(inside);
  if (!found?.[1] || !found[2]) throw new Error(`No ${name}`);
  return [found[1], found[2]];
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

function light(color: number[]): number {
  const [r = 0, g = 0, b = 0] = color.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: number[], other: number[]): number {
  const [low = 0, high = 0] = [light(one), light(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

const mix = (color: number[], paper: number[], share: number) =>
  color.map((c, at) => c * share + (paper[at] ?? 0) * (1 - share));

const SHARE = [0.08, 0.12];

test.each(KIND_IDS)("words can be read in and on the color for %s, light and dark", (kind) => {
  const block = css.split(`[data-kind="${kind}"]`)[1]?.split("}")[0] ?? "";
  const deep = channels(/--kind-deep: (#\w{6})/.exec(block)?.[1] ?? "");
  const white = channels("#ffffff");
  // The quieter words on a large box are white too, but let some of the color through.
  for (const text of [white, mix(white, deep, 0.87)]) {
    expect(contrast(text, deep)).toBeGreaterThanOrEqual(4.5);
  }
  for (const mode of [0, 1]) {
    const color = channels(pair("--kind", block)[mode] ?? "");
    expect(contrast(color, channels(pair("--color-paper")[mode] ?? ""))).toBeGreaterThanOrEqual(4.5);
  }
});

test("plain text, notes and problems can be read, and boxes can be seen", () => {
  for (const mode of [0, 1]) {
    const at = (name: string) => channels(pair(`--color-${name}`)[mode] ?? "");
    for (const back of [at("back"), at("paper"), at("soft")]) {
      for (const text of ["ink", "muted", "alert", "good"]) {
        expect(contrast(at(text), back)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(at("alert"), mix(at("alert"), at("paper"), SHARE[mode] ?? 0))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(at("ink"), at("mark"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(at("field"), at("paper"))).toBeGreaterThanOrEqual(3);
  }
});
