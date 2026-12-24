import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import type { Page, TestInfo } from "@playwright/test";

import { answers, type Data } from "../src/host/answers";
import { expect, test } from "./pertune";

const SKILL = join(import.meta.dirname, "../../skills/pertune");
const EXAMPLE = join(SKILL, "assets/example.json");
const data = JSON.parse(readFileSync(EXAMPLE, "utf8")) as Data;

function build(from: string, info: TestInfo): string {
  const page = info.outputPath("pertune.html");
  execFileSync("python3", [join(SKILL, "scripts/build.py"), from, page]);
  return pathToFileURL(page).href;
}

/** Follows a link, since the page in a chat has no address of its own. */
const go = (page: Page, address: string) =>
  page.evaluate((to) => {
    const link = document.createElement("a");
    link.href = to;
    document.body.append(link);
    link.click();
    link.remove();
  }, address);

async function picture(page: Page, address: string): Promise<Buffer> {
  await go(page, "#/library");
  await go(page, address);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading").first()).toBeVisible();
  await expect(main.getByRole("listitem").or(main.getByRole("link")).first()).toBeAttached();
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
  return main.screenshot({ animations: "disabled" });
}

test("the page in a chat looks exactly like the app", async ({ page: app, context, pertune }, info) => {
  test.setTimeout(60_000);
  const chat = await context.newPage();
  const asked: string[] = [];
  chat.on("request", (request) => asked.push(request.url().slice(0, 40)));

  // The app gets the same data, so only what draws it can differ.
  const answer = answers(data);
  await app.route("**/api/**", async (route) => {
    const request = route.request();
    const found = answer(request.method(), new URL(request.url()), request.postDataJSON());
    await route.fulfill(found === undefined ? { status: 404, json: { detail: "app-error" } } : { json: found });
  });
  await app.goto(pertune.url);
  await chat.goto(build(EXAMPLE, info));

  const field = "#/fields/accounting";
  const same = [
    "#/",
    field,
    `${field}/match-invoices`,
    `${field}/tax-advice`,
    "#/news",
    "#/models",
    "#/models/document",
    "#/library",
    "#/library/problems",
  ];
  for (const page of [app, chat]) {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The few parts that only one of them has. On a phone the menu lies over the page.
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync("[data-only] { display: none } body > div > div > nav { visibility: hidden }");
      document.adoptedStyleSheets = [sheet];
    });
    await page.evaluate(() => document.fonts.ready);
  }
  for (const [width, height] of [[1280, 900], [390, 800]] as const) {
    for (const page of [app, chat]) await page.setViewportSize({ width, height });
    for (const address of same) {
      const [one, other] = await Promise.all([app, chat].map((page) => picture(page, address)));
      expect(one?.equals(other ?? Buffer.of()), `${address} at ${width}`).toBe(true);
    }
  }
  expect(asked.filter((url) => !url.startsWith("file:") && !url.startsWith("data:"))).toEqual([]);
});

test("a page built in a chat works by itself", async ({ page }, info) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(build(EXAMPLE, info));
  const pages = page.getByRole("navigation", { name: "Các trang" });
  await expect(pages.getByRole("link")).toHaveText(["Hôm nay", "Lĩnh vực", "Tin mới", "Model mạnh", "Kho"]);

  const box = page.getByRole("main").getByRole("listitem").first();
  await box.getByRole("link").click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByRole("heading", { level: 2 })).toContainText("Sao Mai 2 runs on a personal computer");
  await detail.getByRole("button", { name: "Theo dõi" }).click();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(page.getByText(`Đã xem 1/${data.news.length}`)).toBeVisible();

  // One switch changes the menu, the buttons and what the page says.
  await page.getByRole("group", { name: "Ngôn ngữ đang hiện" }).getByRole("button", { name: "EN", exact: true }).click();
  const english = page.getByRole("navigation", { name: "Pages" });
  await expect(box.getByRole("heading")).toHaveText("Sao Mai 2 runs on a personal computer");
  await english.getByRole("link", { name: "Fields" }).click();
  await page.getByRole("link", { name: /Match invoices to bank lines/ }).click();
  await page.getByRole("button", { name: "Save to Library" }).click();
  await english.getByRole("link", { name: "Library" }).click();
  await expect(page.getByRole("region", { name: "Following" }).getByRole("listitem")).toHaveCount(1);
  await page.getByRole("link", { name: /^Saved problems/ }).click();
  await expect(page.getByRole("region", { name: "Saved problems" })).toContainText("60% faster");
  expect(problems).toEqual([]);
});

test("strange text in the data stays text", async ({ page }, info) => {
  const title = `</script><img src=x onerror="document.title='broken'">`;
  const bad = structuredClone(data);
  bad.news[0] = { ...bad.news[0], title: { vi: title, en: title }, line: { vi: "<!-- a", en: "$& b" } } as Data["news"][0];
  const file = info.outputPath("data.json");
  writeFileSync(file, JSON.stringify(bad));
  await page.goto(build(file, info));
  await expect(page.getByRole("heading", { name: title }).first()).toBeVisible();
  await expect(page).toHaveTitle("Pertune");
});

test("the app gives out the package", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await page.goto(`${pertune.url}/#/settings/chat`);
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải gói pertune.zip" }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("pertune.zip");
  expect(readFileSync(await file.path()).subarray(0, 2).toString()).toBe("PK");
});
