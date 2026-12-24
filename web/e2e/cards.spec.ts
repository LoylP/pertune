import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const open = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Các trang" }).getByRole("link", { name }).click();

test("two minutes of questions become cards, and a card becomes a brief", async ({
  page,
  context,
  pertune,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: pertune.url });
  const outside: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== pertune.url) outside.push(request.url());
  });
  await page.goto(pertune.launchUrl);
  await page.getByRole("link", { name: "Bắt đầu" }).click();

  const next = page.getByRole("button", { name: "Tiếp" });
  await expect(next).toBeDisabled();
  await page.getByLabel(/^Làm được/).focus();
  await page.keyboard.press("Space");
  await page.getByLabel(/^Góc nhìn/).check();
  await page.getByLabel(/^Cập nhật/).check();
  await expect(page.getByLabel(/^Thư giãn/)).toBeDisabled();
  await next.click();
  await expect(page.getByRole("heading", { name: "Về bạn" })).toBeFocused();
  await page.getByLabel("Bạn làm gì").fill("Người thử demo");
  await page.getByLabel(/Công cụ đang dùng/).fill("Sao Mai");
  await next.click();

  // The pairs are real news, so there are none before the first collection.
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/Bạn muốn đọc tin nào hơn/)).toBeVisible();
  await page.getByRole("button", { name: "Bỏ qua bước này" }).click();

  await expect(page.getByText("Bạn làm: Người thử demo.")).toBeVisible();
  await expect(page.getByLabel(/Từ cần để ý/)).toHaveValue(/Sao Mai/);
  await page.getByRole("button", { name: "Đúng rồi, chọn thẻ cho tôi" }).click();

  await expect(page.getByText("Hết thẻ hôm nay.")).toBeVisible();
  const cards = page.getByRole("main").getByRole("listitem");
  const count = await cards.count();
  expect(count).toBeGreaterThan(1);
  expect(count).toBeLessThanOrEqual(5);
  await expect(page.getByText(/^(Vì |Ngoài sở thích)/)).toHaveCount(count);
  await expect(page.getByText("Vì có từ bạn quan tâm: Sao Mai.").first()).toBeVisible();

  const card = page.getByRole("article").first();
  await card.getByRole("button", { name: "Theo dõi" }).click();
  await expect(card.getByRole("button", { name: "Đang theo dõi" })).toBeVisible();
  await page.getByRole("article").nth(1).getByRole("button", { name: "Bỏ qua" }).click();
  await expect(page.getByText(/^Đã bỏ qua:/)).toBeVisible();
  await page.getByRole("button", { name: "Hiện lại" }).click();
  await expect(page.getByText(/^Đã bỏ qua:/)).toBeHidden();

  await card.getByRole("button", { name: "Giao việc" }).click();
  await card.getByLabel("Bạn muốn có gì").fill("Một bản thử nhỏ");
  await card.getByLabel("Thế nào là xong").fill("Chạy được trên máy");
  await card.getByRole("button", { name: "Soạn bản giao việc" }).click();
  const brief = card.getByLabel("Bản giao việc");
  await expect(brief).toContainText("Một bản thử nhỏ");
  await card.getByRole("button", { name: "Sao chép" }).click();
  await expect(card.getByText("Đã sao chép. Pertune chưa gửi đi đâu.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(await brief.textContent());
  // Words of the article must not reach an agent as if the user had said them.
  expect(copied).not.toContain(await card.getByRole("heading").innerText());

  await open(page, "Kho");
  const followed = page.getByRole("region", { name: "Đang theo dõi" });
  await expect(followed.getByRole("article")).toHaveCount(1);
  await expect(page.getByText(/giao 1 việc/)).toBeVisible();

  await open(page, "Settings");
  await page.getByRole("button", { name: "Xoá hết" }).click();
  await page.getByRole("button", { name: "Xoá, không lấy lại được" }).click();
  await expect(page.getByRole("link", { name: "Bắt đầu làm quen" })).toBeVisible();
  await open(page, "Hôm nay");
  await expect(page.getByRole("link", { name: "Bắt đầu" })).toBeVisible();
  expect(outside).toEqual([]);
});

test("AI writes cards only after it is graded and turned on", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await open(page, "Tin mới");
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();
  const parts = page.getByRole("navigation", { name: "Các mục Settings" });
  await open(page, "Settings");
  await parts.getByRole("link", { name: "AI" }).click();
  await page.getByRole("list", { name: "Thêm hãng" }).getByRole("link", { name: "Ollama" }).click();
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("list", { name: "Model" })).toBeVisible();
  await parts.getByRole("link", { name: "AI" }).click();

  const job = page.getByRole("group", { name: "Viết thẻ tiếng Việt" });
  const enabled = job.getByRole("checkbox");
  await expect(enabled).not.toBeChecked();
  await job.getByRole("button", { name: /^Model/ }).click();
  await page.getByRole("option", { name: /local:4b/ }).click();
  await enabled.click();
  await expect(job.getByText(/Model này chưa được chấm/)).toBeVisible();
  await expect(enabled).not.toBeChecked();
  await job.getByRole("button", { name: "Chấm model" }).click();
  await expect(job.getByText(/^Đạt: 20 trên 20 bài/)).toBeVisible();
  await enabled.click();
  await expect(enabled).toBeChecked();
  // Finding stories stays its own decision.
  await expect(
    page.getByRole("group", { name: "Gom câu chuyện" }).getByRole("checkbox"),
  ).not.toBeChecked();

  await page.goto(`${pertune.url}/#/welcome`);
  await page.getByLabel(/^Cập nhật/).check();
  await page.getByRole("button", { name: "Tiếp" }).click();
  await page.getByRole("button", { name: "Tiếp" }).click();
  await page.getByRole("button", { name: "Bỏ qua bước này" }).click();
  await page.getByRole("button", { name: "Đúng rồi, chọn thẻ cho tôi" }).click();
  await expect(page.getByText("Hết thẻ hôm nay.")).toBeVisible();

  await open(page, "Settings");
  await parts.getByRole("link", { name: "Nguồn tin" }).click();
  await page.getByRole("link", { name: "Xem, bật tắt và chạy lại" }).click();
  await page
    .getByRole("region", { name: "Viết bằng AI" })
    .getByRole("button", { name: "Chạy lại" })
    .click();
  await open(page, "Hôm nay");
  const card = page.getByRole("article").first();
  await expect(card.getByRole("heading")).toContainText("Bản tiếng Việt");
  await card.getByText("AI viết, có thể sai. Xem chữ gốc").click();
  await expect(card.getByText("Model: local:4b")).toBeVisible();
});
