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
  await page.getByRole("button", { name: "Đúng rồi, chọn tin cho tôi" }).click();

  await expect(page.getByText("Hết tin hôm nay.")).toBeVisible();
  const boxes = page.getByRole("main").getByRole("listitem");
  const count = await boxes.count();
  expect(count).toBeGreaterThan(1);
  expect(count).toBeLessThanOrEqual(25);
  await expect(page.getByText(`Đã xem 0/${count}`)).toBeVisible();
  await expect(page.getByText("Vì có từ bạn quan tâm: Sao Mai.").first()).toBeVisible();
  // The pictures came from the news sites earlier, and now come from this machine.
  const picture = boxes.locator("img").first();
  await expect(picture).toHaveAttribute("src", /^\/pictures\/[0-9a-f]{32}\.png$/);
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  // Everything about one piece of news opens here, and the arrows go on to the next.
  const first = boxes.nth(0).getByRole("link");
  const second = boxes.nth(1).getByRole("link");
  await first.focus();
  await page.keyboard.press("Enter");
  const detail = page.getByRole("dialog");
  const title = detail.getByRole("heading", { level: 2 });
  await expect(title).toBeFocused();
  await expect(title).toHaveText(await first.getByRole("heading").innerText());
  await expect(detail.getByRole("link").last()).toHaveText(/^Đọc bài gốc ở /);
  await expect(detail.getByText(/^(Vì |Ngoài sở thích)/)).toHaveCount(1);
  await expect(detail.getByRole("button", { name: "Tin trước" })).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText(await second.getByRole("heading").innerText());
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(second).toBeFocused();
  await expect(page.getByText(`Đã xem 2/${count}`)).toBeVisible();
  // One step back closes it too, and stays in the app.
  await first.click();
  await expect(detail).toBeVisible();
  await page.goBack();
  await expect(detail).toBeHidden();
  await expect(page.getByText("Hết tin hôm nay.")).toBeVisible();

  await page.getByLabel("Tìm trong hôm nay").fill("không có tin này");
  await expect(page.getByText("Không có tin nào khớp.")).toBeVisible();
  await page.getByLabel("Tìm trong hôm nay").fill("");
  const chip = page.getByRole("group", { name: "Loại tin" }).getByRole("button").nth(1);
  await chip.click();
  await expect(boxes).toHaveCount(Number((await chip.innerText()).match(/\d+$/)?.[0]));
  await chip.click();
  await expect(boxes).toHaveCount(count);

  await second.click();
  await detail.getByRole("button", { name: "Bỏ qua" }).click();
  await expect(title).not.toHaveText(await second.getByRole("heading").innerText());
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(second).toContainText("Đã bỏ qua");
  await second.click();
  await detail.getByRole("button", { name: "Hiện lại" }).click();
  await expect(detail.getByRole("button", { name: "Bỏ qua" })).toBeVisible();
  await detail.getByRole("button", { name: "Đóng" }).click();
  await expect(second).not.toContainText("Đã bỏ qua");

  await first.click();
  await detail.getByRole("button", { name: "Theo dõi" }).click();
  await expect(detail.getByRole("button", { name: "Đang theo dõi" })).toBeVisible();
  await detail.getByRole("button", { name: "Giao việc" }).click();
  await detail.getByLabel("Bạn muốn có gì").fill("Một bản thử nhỏ");
  // Moving inside the text must not go to other news.
  await page.keyboard.press("ArrowRight");
  await detail.getByLabel("Thế nào là xong").fill("Chạy được trên máy");
  await detail.getByRole("button", { name: "Soạn bản giao việc" }).click();
  const brief = detail.getByLabel("Bản giao việc");
  await expect(brief).toContainText("Một bản thử nhỏ");
  await detail.getByRole("button", { name: "Sao chép" }).click();
  await expect(detail.getByText("Đã sao chép. Pertune chưa gửi đi đâu.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(await brief.textContent());
  // Words of the article must not reach an agent as if the user had said them.
  expect(copied).not.toContain(await title.innerText());
  await page.keyboard.press("Escape");

  await open(page, "Kho");
  const followed = page.getByRole("region", { name: "Đang theo dõi" });
  await expect(followed.getByRole("listitem")).toHaveCount(1);
  await followed.getByRole("link").click();
  await expect(detail).toBeVisible();
  // The address of an open piece of news works by itself.
  await page.reload();
  await expect(detail).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/giao 1 việc/)).toBeVisible();

  await open(page, "Settings");
  await page.getByRole("button", { name: "Xoá hết" }).click();
  await page.getByRole("button", { name: "Xoá, không lấy lại được" }).click();
  await expect(page.getByRole("link", { name: "Bắt đầu làm quen" })).toBeVisible();
  await open(page, "Hôm nay");
  await expect(page.getByRole("link", { name: "Bắt đầu" })).toBeVisible();
  expect(outside).toEqual([]);
});

const connectOllama = async (page: Page) => {
  await page.getByRole("list", { name: "Thêm hãng" }).getByRole("link", { name: "Ollama" }).click();
  await page.getByRole("button", { name: "Kết nối" }).click();
  await expect(page.getByRole("list", { name: "Model" })).toBeVisible();
  await page.getByRole("navigation", { name: "Các mục Settings" }).getByRole("link", { name: "AI" }).click();
};

async function introduce(page: Page, url: string) {
  await page.goto(`${url}/#/welcome`);
  await page.getByLabel(/^Cập nhật/).check();
  await page.getByRole("button", { name: "Tiếp" }).click();
  await page.getByRole("button", { name: "Tiếp" }).click();
  await page.getByRole("button", { name: "Bỏ qua bước này" }).click();
  await page.getByRole("button", { name: "Đúng rồi, chọn tin cho tôi" }).click();
}

test("AI writes cards only after it is graded and turned on", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await open(page, "Tin mới");
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();
  const parts = page.getByRole("navigation", { name: "Các mục Settings" });
  await open(page, "Settings");
  await parts.getByRole("link", { name: "AI" }).click();
  await connectOllama(page);

  const job = page.getByRole("group", { name: "Viết bản tin", exact: true });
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

  await introduce(page, pertune.url);
  await expect(page.getByText("Hết tin hôm nay.")).toBeVisible();

  // The first news and the AI may have crossed each other, so ask for one more round.
  await open(page, "Settings");
  await parts.getByRole("link", { name: "Nguồn tin" }).click();
  await page.getByRole("link", { name: "Xem, bật tắt và chạy lại" }).click();
  await page
    .getByRole("region", { name: "Viết bằng AI" })
    .getByRole("button", { name: "Chạy lại" })
    .click();
  await open(page, "Hôm nay");
  const box = page.getByRole("main").getByRole("listitem").first();
  await expect(box.getByRole("heading")).toContainText("Bản tiếng Việt");
  await box.getByRole("link").click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByRole("heading", { name: "Ý chính" })).toBeVisible();
  // The important words are marked, and the marks themselves are not shown.
  await expect(detail.locator("mark").first()).toBeVisible();
  await expect(detail).not.toContainText("**");
  await detail.getByText(/^AI viết từ bài gốc, có thể sai/).click();
  await expect(detail.getByText("Model: local:4b")).toBeVisible();
});

test("the Claude Code of this machine writes the news, once the user turned it on", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await open(page, "Tin mới");
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();
  await introduce(page, pertune.url);
  await page.getByRole("link", { name: "Chọn AI viết bản tin" }).click();

  const claude = page.getByRole("region", { name: "Tài khoản Claude của bạn" });
  await expect(claude).toContainText("có thể việc này không được phép");
  await expect(page.getByRole("region", { name: "Không dùng AI" })).toContainText("Đang dùng");
  await claude.getByRole("button", { name: "Kết nối Claude Code" }).click();
  await expect(claude.getByText("Đã thấy Claude Code trên máy này, đã đăng nhập.")).toBeVisible();
  await expect(claude.getByLabel("Model")).toHaveValue("sonnet");
  await claude.getByRole("button", { name: "Dùng Claude viết bản tin" }).click();
  await expect(claude.getByText(/Model này chưa được chấm/)).toBeVisible();
  await expect(claude).not.toContainText("Đang dùng");
  await claude.getByRole("button", { name: "Vẫn bật" }).click();
  await expect(claude).toContainText("Đang dùng");

  await open(page, "Hôm nay");
  const box = page.getByRole("main").getByRole("listitem").first();
  await expect(box.getByRole("heading")).toContainText("Bản tiếng Việt", { timeout: 15_000 });
  await box.getByRole("link").click();
  await page.getByRole("dialog").getByText(/^AI viết từ bài gốc/).click();
  await expect(page.getByRole("dialog").getByText("Model: sonnet")).toBeVisible();
  // Nothing about the account is shown or kept.
  expect(await page.content()).not.toContain("CANARY");

  await page.goto(`${pertune.url}/#/usage`);
  await expect(page.getByText(/Claude Code tính vào gói Claude của bạn/)).toBeVisible();
  await page.goto(`${pertune.url}/#/settings/ai`);
  await page.getByRole("button", { name: "Tắt AI viết bản tin" }).click();
  await expect(page.getByRole("region", { name: "Không dùng AI" })).toContainText("Đang dùng");
});
