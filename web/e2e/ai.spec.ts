import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const KEY = "good-key-7f3a";

async function openSettings(page: Page, launchUrl: string) {
  await page.goto(launchUrl);
  await page.getByRole("navigation").getByRole("link", { name: "Settings" }).click();
  await backToSettings(page);
  await expect(page.getByRole("heading", { name: "Dùng API key" })).toBeVisible();
}

/** Its name comes first, then how it stands. */
const provider = (page: Page, name: string) =>
  page.getByRole("main").getByRole("listitem").getByRole("link", { name: new RegExp(`^${name}`) });

const backToSettings = (page: Page) =>
  page.getByRole("navigation", { name: "Các mục Settings" }).getByRole("link", { name: "AI", exact: true }).click();

async function add(page: Page, name: string, key?: string) {
  await provider(page, name).click();
  await expect(page.getByRole("heading", { name: `Thêm ${name}` })).toBeVisible();
  if (key) await page.getByLabel("Key", { exact: true }).fill(key);
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

async function setLimit(page: Page) {
  await page.getByLabel(/Hạn mức mới/).fill("2,5");
  await page.getByRole("region", { name: "Hạn mức" }).getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("trên 2,50 USD")).toBeVisible();
}

const defaultPicker = (page: Page) => page.getByRole("button", { name: /^Model mặc định/ });
const tryPicker = (page: Page) => page.getByRole("button", { name: /^Model để thử/ });

test("Ollama: from nothing to an answer, then the switch stops it", async ({ page, pertune }) => {
  await openSettings(page, pertune.launchUrl);
  await add(page, "Ollama");
  // The models appear without asking for them.
  const models = page.getByRole("list", { name: "Model" });
  await expect(models.getByRole("listitem", { name: "far:big" })).toContainText("ra ngoài");
  await expect(models.getByRole("listitem", { name: "local:4b" })).toContainText("trên máy này, miễn phí");
  await backToSettings(page);

  await defaultPicker(page).click();
  await page.getByRole("option", { name: /local:4b/ }).click();
  await expect(defaultPicker(page)).toContainText("local:4b, Ollama");
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("tán xạ ánh sáng")).toBeVisible();

  // The box changes only once the choice is saved.
  const allowed = page.getByLabel("Cho phép Pertune gọi AI");
  await allowed.click();
  await expect(allowed).not.toBeChecked();
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("AI đang tắt. Bật lại")).toBeVisible();

  await page.getByRole("navigation", { name: "Các mục Settings" }).getByRole("link", { name: "Mức dùng AI" }).click();
  await expect(page.getByRole("main").getByRole("definition")).toHaveText(["30", "0,00 USD", "1"]);
  await expect(page.getByText(/chặn thêm 1 lần/)).toBeVisible();
  await expect(page.getByRole("row", { name: "local:4b Ollama 1 20 10 0,00 USD" })).toBeVisible();
  const jobs = page.getByRole("region", { name: "Token dùng vào việc gì" });
  await expect(jobs.getByRole("listitem")).toHaveText(["Thử model30 token, 1 lần gọi, 0,00 USD"]);
  await expect(page.getByRole("region", { name: "gần nhất" }).getByRole("listitem")).toHaveCount(2);
});

test("OpenRouter: the key disappears, and the limit must be raised first", async ({
  page,
  pertune,
}) => {
  await openSettings(page, pertune.launchUrl);
  await add(page, "OpenRouter", "wrong-key");
  // OpenRouter lists models for anyone, so a wrong key must stop here.
  await expect(page.getByRole("alert")).toContainText("key không đúng");
  await expect(page.getByRole("list", { name: "Model" })).toBeHidden();

  await page.getByRole("button", { name: "Thay key" }).click();
  await page.getByLabel("Key", { exact: true }).fill(KEY);
  await page.getByRole("button", { name: "Lưu key" }).click();
  await expect(page.getByRole("listitem", { name: "Demo Paid" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Đã có key")).toBeVisible();
  expect(await page.content()).not.toContain(KEY);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(KEY);
  await backToSettings(page);

  // With no budget a paid model is listed apart, with the reason.
  await defaultPicker(page).click();
  await expect(page.getByRole("option", { name: /Demo Free/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Demo Paid/ })).toBeHidden();
  await page.getByText("Chưa dùng được").click();
  await expect(page.getByText(/Demo Paid/)).toBeVisible();
  await expect(page.getByText(/hạn mức tháng đang là 0/)).toBeVisible();
  await page.keyboard.press("Escape");

  await setLimit(page);
  await defaultPicker(page).click();
  await page.getByRole("option", { name: /Demo Paid/ }).click();
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("tán xạ ánh sáng")).toBeVisible();
  await expect(page.getByText("đã dùng 0,00002 USD")).toBeVisible();
});

test("one list has the models of every provider, and works from the keyboard", async ({
  page,
  pertune,
}) => {
  await openSettings(page, pertune.launchUrl);
  await setLimit(page);
  await add(page, "Ollama");
  await backToSettings(page);
  await page.getByLabel(/^Tìm trong \d+ hãng/).fill("open");
  await expect(page.getByRole("list", { name: "Dùng API key" }).getByRole("listitem")).toHaveCount(2);
  await add(page, "OpenAI", KEY);
  const known = page.getByRole("listitem", { name: "demo-model" });
  await expect(known).toContainText("vào 3,00 USD, ra 4,00 USD mỗi triệu token, giá tham khảo");
  await expect(page.getByRole("listitem", { name: "demo-embed" })).toBeHidden();
  await backToSettings(page);

  await defaultPicker(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "Ollama" }).getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("group", { name: "OpenAI" }).getByRole("option")).toHaveCount(1);
  await page.keyboard.type("openai demo");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(defaultPicker(page)).toContainText("demo-model, OpenAI");
  await expect(defaultPicker(page)).toBeFocused();

  // Trying another model leaves the default alone.
  await tryPicker(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(tryPicker(page)).toContainText("local:4b, Ollama");
  await page.getByRole("button", { name: "Thử model" }).click();
  await expect(page.getByText("Đã gửi tới local:4b")).toBeVisible();
  await expect(defaultPicker(page)).toContainText("demo-model, OpenAI");

  // A model turned off leaves the list, and the default says so.
  await provider(page, "OpenAI").click();
  const box = page.getByRole("checkbox", { name: "demo-model" });
  await box.click();
  await expect(box).not.toBeChecked();
  await backToSettings(page);
  await expect(page.getByRole("alert")).toContainText("bạn đã tắt");
  await defaultPicker(page).click();
  await expect(page.getByRole("option", { name: /local:4b/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /demo-model/ })).toBeHidden();
});

test("Gemini asks about the plan; the user's own provider can be added, priced and removed", async ({
  page,
  pertune,
}) => {
  await openSettings(page, pertune.launchUrl);
  await add(page, "Gemini", KEY);
  await expect(page.getByRole("listitem", { name: "demo-model" })).toContainText("chưa rõ giá");
  const free = page.getByLabel(/gói miễn phí/);
  await free.click();
  await expect(free).toBeChecked();
  await expect(page.getByRole("listitem", { name: "demo-model" })).toContainText("miễn phí");
  await backToSettings(page);

  await provider(page, "Máy chủ của bạn").click();
  await page.getByLabel("Tên").fill("Máy của tôi");
  await page.getByLabel(/^Địa chỉ/).fill("http://192.168.1.5/v1");
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("alert")).toContainText("https://");
  await page.getByLabel(/^Địa chỉ/).fill(`${pertune.fakeProvider}/custom`);
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("heading", { name: "Máy của tôi" })).toBeVisible();

  const model = page.getByRole("listitem", { name: "demo-model" });
  await model.getByRole("button", { name: "Nhập giá" }).click();
  await model.getByLabel("Giá đầu vào").fill("0,5");
  await model.getByLabel("Giá đầu ra").fill("1");
  await model.getByRole("button", { name: "Lưu giá" }).click();
  await expect(model).toContainText("vào 0,50 USD, ra 1,00 USD mỗi triệu token, giá bạn nhập");

  await page.getByRole("button", { name: "Xoá hãng" }).click();
  await page.getByRole("button", { name: "Xoá", exact: true }).click();
  await expect(page.getByText("Máy của tôi")).toBeHidden();
  await expect(provider(page, "Gemini")).toContainText("1 trên 1 model dùng được");
});

test("a provider that never answers does not hold back the others", async ({ page, pertune }) => {
  await openSettings(page, pertune.launchUrl);
  await add(page, "OpenAI", KEY);
  await expect(page.getByRole("listitem", { name: "demo-model" })).toBeVisible();
  const openai = page.url().split("/").at(-1) ?? "";
  await page.route(`**/providers/${openai}/connect`, () => {});
  await page.getByRole("button", { name: "Tải lại model" }).click();
  await backToSettings(page);
  await add(page, "Ollama");
  await backToSettings(page);
  await defaultPicker(page).click();
  await page.getByRole("option", { name: /local:4b/ }).click();
  await expect(defaultPicker(page)).toContainText("local:4b");
});
