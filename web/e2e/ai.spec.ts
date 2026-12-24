import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const KEY = "good-key-7f3a";

async function openSettings(page: Page, launchUrl: string) {
  await page.goto(launchUrl);
  await page.getByRole("navigation").getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Hãng AI" })).toBeVisible();
}

async function chooseModel(page: Page, provider: string, model: string) {
  await page.getByRole("button", { name: /(Chọn|Đổi) model/ }).click();
  await page.getByRole("combobox", { name: "Hãng" }).selectOption({ label: provider });
  await page.getByLabel(/Tìm trong/).fill(model);
  await page.getByRole("button", { name: model }).click();
}

test("Ollama: from nothing to an answer, then the switch stops it", async ({ page, pertune }) => {
  await openSettings(page, pertune.launchUrl);
  await page.getByRole("button", { name: "Thêm Ollama" }).click();
  await page.getByRole("button", { name: "Kiểm tra kết nối" }).click();
  await expect(page.getByText("Kết nối được.")).toBeVisible();

  await page.getByRole("button", { name: "Chọn model" }).click();
  await page.getByRole("combobox", { name: "Hãng" }).selectOption({ label: "Ollama" });
  await expect(page.getByRole("button", { name: /far:big.*ra ngoài máy/ })).toBeVisible();
  await page.getByRole("button", { name: /local:4b.*trên máy này/ }).click();

  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("tán xạ ánh sáng")).toBeVisible();

  // The box changes only once the choice is saved.
  const allowed = page.getByLabel("Cho phép Pertune gọi AI");
  await allowed.click();
  await expect(allowed).not.toBeChecked();
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByRole("region", { name: "Model" }).getByRole("alert")).toContainText("AI đang tắt");

  await page.getByRole("navigation").getByRole("link", { name: "Mức dùng AI" }).click();
  await expect(page.getByText("0,00 USD cho 1 lần gọi, gồm 20 token vào và 10 token ra.")).toBeVisible();
  await expect(page.getByText(/chặn thêm 1 lần/)).toBeVisible();
  await expect(page.getByRole("row", { name: "local:4b Ollama 1 20 10 0,00 USD" })).toBeVisible();
  await expect(page.getByRole("row", { name: "Thử model 1 20 10 0,00 USD" })).toBeVisible();
  await expect(page.getByRole("region", { name: "gần nhất" }).getByRole("listitem")).toHaveCount(2);
});

test("OpenRouter: the key disappears, and the limit must be raised first", async ({
  page,
  pertune,
}) => {
  await openSettings(page, pertune.launchUrl);
  await page.getByRole("button", { name: "Thêm OpenRouter" }).click();
  await page.getByLabel("Key", { exact: true }).fill("wrong-key");
  await page.getByRole("button", { name: "Lưu key" }).click();
  await page.getByRole("button", { name: "Kiểm tra kết nối" }).click();
  await expect(page.getByRole("alert")).toContainText("key không đúng");

  await page.getByRole("button", { name: "Thay key" }).click();
  await page.getByLabel("Key", { exact: true }).fill(KEY);
  await page.getByRole("button", { name: "Lưu key" }).click();
  await expect(page.getByText("Đã có key")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Đã có key")).toBeVisible();
  expect(await page.content()).not.toContain(KEY);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(KEY);

  await chooseModel(page, "OpenRouter", "Demo Paid");
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByRole("region", { name: "Model" }).getByRole("alert")).toContainText("hạn mức");

  await page.getByLabel(/Hạn mức mới/).fill("2,5");
  await page.getByRole("region", { name: "Hạn mức" }).getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("trên 2,50 USD")).toBeVisible();
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("tán xạ ánh sáng")).toBeVisible();
  await expect(page.getByText("đã dùng 0,00002 USD")).toBeVisible();
});

test("Gemini asks about the plan; a custom address can be added and removed", async ({
  page,
  pertune,
}) => {
  await openSettings(page, pertune.launchUrl);
  await page.getByRole("button", { name: "Thêm Gemini" }).click();
  await page.getByLabel("Key", { exact: true }).fill(KEY);
  await page.getByRole("button", { name: "Lưu key" }).click();
  await chooseModel(page, "Gemini", "demo-model");
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByRole("region", { name: "Model" }).getByRole("alert")).toContainText("Chưa biết giá");
  const free = page.getByLabel("Key này thuộc gói miễn phí");
  await free.click();
  await expect(free).toBeChecked();
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("tán xạ ánh sáng")).toBeVisible();

  await page.getByRole("button", { name: "Thêm địa chỉ khác" }).click();
  await page.getByLabel(/tương thích OpenAI/).fill("http://192.168.1.5/v1");
  await page.getByRole("button", { name: "Thêm địa chỉ", exact: true }).click();
  await expect(page.getByRole("region", { name: "Hãng AI" }).getByRole("alert")).toContainText("https://");
  await page.getByLabel(/tương thích OpenAI/).fill(`${pertune.fakeProvider}/custom`);
  await page.getByRole("button", { name: "Thêm địa chỉ", exact: true }).click();

  const card = page.getByRole("listitem", { name: "Địa chỉ tuỳ chỉnh" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Xoá hãng" }).click();
  await card.getByRole("button", { name: "Xoá", exact: true }).click();
  await expect(card).toBeHidden();
});
