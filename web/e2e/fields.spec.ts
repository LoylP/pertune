import { join } from "node:path";

import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const open = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Các trang" }).getByRole("link", { name }).click();
const EXAMPLE = join(import.meta.dirname, "../../skills/pertune/assets/example.json");

test("a field of the user is searched and written only after they agreed", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await page.goto(`${pertune.url}/#/settings/add/ollama`);
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("list", { name: "Model" })).toBeVisible();

  await open(page, "Lĩnh vực");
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
  await page.getByRole("button", { name: "Lưu vào Kho" }).click();
  await expect(page.getByRole("button", { name: "Bỏ khỏi Kho" })).toBeVisible();

  await page.getByRole("link", { name: /Ngành thử/ }).click();
  await page.getByRole("button", { name: "Cập nhật", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "accounting AI" })).toBeVisible();
  await page.getByRole("button", { name: "Bỏ lĩnh vực này" }).click();
  await page.getByRole("button", { name: "Xoá", exact: true }).click();
  await expect(page.getByRole("link", { name: /Ngành thử/ })).toBeHidden();
  // What was kept stays.
  await page.goto(`${pertune.url}/#/library/problems`);
  await expect(page.getByRole("region", { name: "Bài toán đã lưu" })).toContainText("Đọc giấy tờ");
});

test("a field made in a chat comes in as a file, and a bad file changes nothing", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await page.goto(`${pertune.url}/#/fields/add`);
  const file = page.getByLabel("Chọn file");
  await file.setInputFiles({ name: "a.json", mimeType: "application/json", buffer: Buffer.from('{"fields": [{"id": "x"}]}') });
  await expect(page.getByRole("alert")).toContainText("chỗ sai: fields 1, name");
  const fields = page.getByRole("navigation", { name: "Các lĩnh vực" }).getByRole("link");
  await expect(fields).toHaveCount(4);

  await file.setInputFiles(EXAMPLE);
  await expect(page.getByText(/^Đã nhập: Kế toán/)).toBeVisible();
  await fields.filter({ hasText: "Kế toán" }).click();
  await expect(page.getByRole("region", { name: "Chưa nên dựa vào" })).toContainText("Trả lời câu hỏi về thuế");
});

test("one switch changes the menu, the buttons and what the page says", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await open(page, "Lĩnh vực");
  const box = page.getByRole("main").getByRole("listitem").first().getByRole("link");
  await expect(box).toContainText("Bóc khối lượng từ bản vẽ");
  await expect(box).toContainText("Quantity takeoff from drawings");
  const choose = (name: string) =>
    page.getByRole("group").filter({ hasText: "VI + EN" }).getByRole("button", { name, exact: true }).click();
  await choose("EN");
  await expect(box).not.toContainText("Bóc khối lượng");
  await expect(page.getByRole("heading", { name: "Works now" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Latest news" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // It is still so the next time.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Works now" })).toBeVisible();
  await choose("VI");
  await expect(box).not.toContainText("Quantity takeoff");

  await page.goto(`${pertune.url}/#/settings/language`);
  await page.getByLabel("Ngôn ngữ thứ hai").selectOption({ label: "Không dùng" });
  await expect(page.getByRole("button", { name: "VI + EN" })).toBeHidden();
  await page.getByLabel("Ngôn ngữ chính").selectOption({ label: "日本語" });
  // There are no Japanese buttons, and the page says so before.
  await expect(page.getByRole("navigation", { name: "Pages" })).toBeVisible();
});
