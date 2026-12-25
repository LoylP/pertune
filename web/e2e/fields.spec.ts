import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const open = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Các trang" }).getByRole("link", { name }).click();

test("a field of the user is searched and written only after they agreed", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await page.goto(`${pertune.url}/#/settings/add/ollama`);
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("list", { name: "Model" })).toBeVisible();

  await open(page, "Bản tin");
  await page.getByRole("link", { name: "Cách làm" }).click();
  await page.getByRole("link", { name: "+ Thêm lĩnh vực" }).click();
  await page.getByLabel("Tên lĩnh vực").fill("Ngành thử");
  await page.getByRole("button", { name: "Tiếp" }).click();
  await page.getByLabel(/^Tên tiếng Anh/).fill("demo trade");
  await page.getByRole("button", { name: "Tiếp" }).click();
  const phrases = page.getByLabel(/^Cụm từ sẽ tìm/);
  await expect(phrases).toHaveValue(/demo trade/);
  await phrases.fill("accounting AI");
  // Who gets what is on the screen before anything is sent.
  await page.getByRole("button", { name: /^AI sẽ đọc và viết/ }).click();
  await page.getByRole("option", { name: /local:4b/ }).click();
  await expect(page.getByText(/^arXiv, GitHub và Hacker News nhận/)).toBeVisible();
  await expect(page.getByText(/^local:4b ở Ollama nhận/)).toBeVisible();
  await page.getByRole("button", { name: "Đồng ý và gửi" }).click();

  const box = page.getByRole("main").getByRole("link", { name: /Đọc giấy tờ/ });
  await expect(box).toBeVisible({ timeout: 15_000 });
  await box.click();
  await expect(page.getByRole("heading", { name: "Ai đã đo" })).toBeVisible();
  // It is in none of the pages that were read.
  await expect(page.getByText("Tool Nobody Mentioned")).toBeHidden();
  await page.getByRole("button", { name: "Thành việc" }).click();
  await expect(page.getByRole("button", { name: "Đã thành việc" })).toBeVisible();

  await page.getByRole("link", { name: /Ngành thử/ }).click();
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "accounting AI" })).toBeVisible();
  await page.getByRole("button", { name: "Bỏ lĩnh vực này" }).click();
  await page.getByRole("button", { name: "Xoá", exact: true }).click();
  await expect(page.getByRole("link", { name: /Ngành thử/ })).toBeHidden();
  // What was kept stays.
  await open(page, "Hôm nay");
  await expect(page.getByRole("region", { name: "Việc hôm nay" })).toContainText("Đọc giấy tờ");
});

test("one choice changes the menu, the buttons and what the page says", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await page.goto(`${pertune.url}/#/settings/language`);
  await page.getByLabel("Ngôn ngữ của app").selectOption({ label: "English" });
  const pages = page.getByRole("navigation", { name: "Pages" });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await pages.getByRole("link", { name: "News" }).click();
  await page.getByRole("link", { name: "Ways to do it" }).click();
  const works = page.getByRole("region", { name: "Works now" });
  await expect(works).toContainText("Quantity takeoff from drawings");
  await expect(works).not.toContainText("Bóc khối lượng");
  // It is still so the next time.
  await page.reload();
  await expect(works).toBeVisible();
});
