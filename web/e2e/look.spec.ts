import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const PAGES = [
  "",
  "tasks",
  "week",
  "notes",
  "notes/1",
  "news",
  "news/ways",
  "news/ways/construction",
  "news/ways/earning/ai-in-your-trade",
  "news/ways/add",
  "settings/hours",
  "settings/spaces",
  "settings/news",
  "settings/news/sources",
  "settings/news/pipelines",
  "settings/ai",
  "settings/add/openrouter",
  "settings/usage",
  "settings/models",
  "settings/claude",
  "settings/claude-code",
  "settings/language",
  "settings/data",
  "settings/old",
];

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("a phone 360 points wide shows every page without scrolling sideways", async ({ page, pertune }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(pertune.launchUrl);
  await page.getByRole("button", { name: "Ghi nhanh" }).click();
  await page.keyboard.type("hôm nay soạn tài liệu hướng dẫn rất dài cho người mới vào nhóm trực, 1 tiếng rưỡi, gấp");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Đã tạo việc/)).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.keyboard.insertText("phải in phiếu kiểm trước chiều mai\nchưa biết ai ký biên bản");
  await page.getByRole("button", { name: "Chỉ cất" }).click();
  await expect(page.getByText("Đã cất vào Ghi chú")).toBeVisible();
  const pages = page.getByRole("navigation", { name: "Các trang" });
  await pages.getByRole("link", { name: "Bản tin" }).click();
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();

  for (const name of PAGES) {
    await page.goto(`${pertune.url}/#/${name}`);
    await expect(page.getByRole("heading").first(), name).toBeVisible();
    await expect(page.getByText("Đang tải…")).toBeHidden();
    expect(await sideways(page), name).toBeLessThanOrEqual(0);
  }
  // Nothing was ever asked of an AI here; that page once went blank because of it.
  await page.goto(`${pertune.url}/#/settings/usage`);
  await expect(page.getByText("Tháng này chưa gọi AI lần nào.")).toBeVisible();

  // The navigation stays at the bottom, within reach, and so does writing something down.
  const box = await pages.boundingBox();
  expect(box && box.y + box.height).toBe(740);
  await expect(page.getByRole("button", { name: "Ghi nhanh" })).toBeInViewport();
});

test("the week shows seven days on a wide screen and one on a phone", async ({ page, pertune }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(pertune.launchUrl);
  await page.goto(`${pertune.url}/#/week`);
  const days = page.locator("[data-day]:visible");
  await expect(days).toHaveCount(7);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(days).toHaveCount(1);
  await page.getByRole("group", { name: "Chọn ngày" }).getByRole("button").last().click();
  await expect(days).toHaveCount(1);
  await expect(days).toHaveAccessibleName(/Chủ nhật/);
});
