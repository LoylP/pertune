import { expect, test } from "./pertune";

const PAGES = [
  "",
  "welcome",
  "library",
  "news",
  "models",
  "usage",
  "settings/profile",
  "settings/ai",
  "settings/add/openrouter",
  "settings/sources",
  "settings/pipelines",
  "settings/claude",
  "settings/data",
];

test("a phone 360 points wide shows every page without scrolling sideways", async ({
  page,
  pertune,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(pertune.launchUrl);
  const pages = page.getByRole("navigation", { name: "Các trang" });
  await pages.getByRole("link", { name: "Tin mới" }).click();
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();

  for (const name of PAGES) {
    await page.goto(`${pertune.url}/#/${name}`);
    await expect(page.getByRole("heading").first(), name).toBeVisible();
    await expect(page.getByText("Đang tải…")).toBeHidden();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(wide, name).toBeLessThanOrEqual(0);
  }
  // Nothing was ever asked of an AI here; that page once went blank because of it.
  await page.goto(`${pertune.url}/#/usage`);
  await expect(page.getByText("Tháng này chưa gọi AI lần nào.")).toBeVisible();

  // The navigation stays at the bottom, within reach.
  const box = await pages.boundingBox();
  expect(box && box.y + box.height).toBe(740);
});
