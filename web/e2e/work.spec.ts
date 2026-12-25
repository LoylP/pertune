import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

// A Tuesday, ten past nine. No AI is connected in any of these.
test.use({ now: "2027-01-05T09:10" });

const pages = (page: Page) => page.getByRole("navigation", { name: "Các trang" });
const box = (page: Page) => page.getByRole("textbox", { name: "Bạn đang vướng gì?" });
const today = (page: Page) => page.getByRole("region", { name: "Việc hôm nay" });
const day = (page: Page, date: string) => page.locator(`[data-day="${date}"]`);

/** Shortcuts work once the page is there. */
async function start(page: Page, launchUrl: string) {
  await page.goto(launchUrl);
  await expect(today(page)).toBeVisible();
}

async function capture(page: Page, text: string) {
  await page.keyboard.press("Control+k");
  await expect(box(page)).toBeFocused();
  await page.keyboard.insertText(text);
  await page.getByRole("button", { name: "Tạo việc" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("something to do becomes a task with a time, gets done, and every step can be undone", async ({ page, pertune }) => {
  await start(page, pertune.launchUrl);
  await expect(page.getByText("Hôm nay chưa có việc nào")).toBeVisible();

  await page.keyboard.press("Control+k");
  await page.keyboard.type("hôm nay hỏi chị Hà vụ mẫu biên bản, 45p, gấp");
  const said = page.getByRole("dialog", { name: "Ghi nhanh" });
  await expect(said.getByLabel("Thời lượng")).toHaveValue("45");
  await expect(said.getByLabel("Ngày làm")).toHaveValue("2027-01-05");
  await expect(said.getByLabel("Mức gấp")).toHaveValue("1");
  await expect(said.getByLabel("Người liên quan")).toHaveValue("chị Hà");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Đã tạo việc. Đề xuất hôm nay lúc 9:15")).toBeVisible();
  // The rules say why, and nothing is fixed before the user says so.
  await page.getByRole("button", { name: "Lý do" }).click();
  await expect(page.getByRole("dialog")).toContainText("trống sớm nhất");
  await page.getByRole("dialog").getByRole("button", { name: "Nhận giờ này" }).click();
  await expect(page.getByRole("region", { name: "Việc kế tiếp" })).toContainText("Tiếp theo, sau 5 phút");

  await page.keyboard.press("Control+z");
  await expect(today(page)).toContainText("Có 1 giờ đề xuất trên lịch.");
  await page.getByRole("button", { name: "Nhận giờ này" }).click();

  const done = today(page).getByRole("checkbox");
  await done.click();
  await expect(done).toBeChecked();
  await expect(today(page)).toContainText("Xong hết việc hôm nay.");
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(done).not.toBeChecked();
});

test("a time moves with the mouse and with the arrow keys", async ({ page, pertune }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await start(page, pertune.launchUrl);
  await capture(page, "hôm nay soạn hướng dẫn, 1 tiếng");
  await pages(page).getByRole("link", { name: "Lịch" }).click();
  // Today shows the same hours, so wait for the week itself.
  await expect(page.getByRole("heading", { name: "Tháng 1, tuần này" })).toBeVisible();
  const block = page.locator("[data-block]").getByRole("button");
  await expect(day(page, "2027-01-05").getByRole("button")).toContainText("9:15 đến 10:15");

  const from = await block.boundingBox();
  const to = await day(page, "2027-01-07").boundingBox();
  if (!from || !to) throw new Error("Nothing to drag");
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  // Two hours down, two days to the right.
  await page.mouse.move(from.x + 60, from.y + 60, { steps: 4 });
  await page.mouse.move(to.x + 30, from.y + 10 + 2 * 54, { steps: 8 });
  await page.mouse.up();
  await expect(day(page, "2027-01-07").getByRole("button")).toContainText("11:15 đến 12:15");
  await expect(page.getByText("Đã dời sang thứ 5, 7/1 lúc 11:15")).toBeVisible();

  // Letting go of it with Escape leaves it where it was.
  const now = await block.boundingBox();
  if (!now) throw new Error("Nothing to drag");
  await page.mouse.move(now.x + 20, now.y + 10);
  await page.mouse.down();
  await page.mouse.move(now.x + 20, now.y + 150, { steps: 5 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(day(page, "2027-01-07").getByRole("button")).toContainText("11:15 đến 12:15");

  await block.focus();
  for (const key of ["ArrowLeft", "ArrowDown", "ArrowDown"]) await page.keyboard.press(key);
  await expect(page.getByText("Đã dời sang ngày mai lúc 11:45")).toBeVisible();
  await expect(day(page, "2027-01-06").getByRole("button")).toBeFocused();
  // Three presses were one change.
  await page.keyboard.press("Control+z");
  await expect(day(page, "2027-01-07").getByRole("button")).toContainText("11:15 đến 12:15");

  await page.reload();
  await expect(day(page, "2027-01-07").getByRole("button")).toContainText("11:15 đến 12:15");
});

test("sentences of a note become tasks, and the note keeps the user's words", async ({ page, pertune }) => {
  const text = "sáng nay họp với kho 📦\nphải in phiếu kiểm trước thứ 6\nchị Hà gửi mẫu mới";
  await start(page, pertune.launchUrl);
  await page.keyboard.press("Control+k");
  await page.keyboard.insertText(text);
  await page.keyboard.press("ControlOrMeta+Enter");
  const words = page.getByRole("region", { name: "Lời gốc của bạn" });
  await expect(words.locator(".raw")).toHaveText(text, { useInnerText: true });

  await page.getByRole("button", { name: "Thành việc: phải in phiếu kiểm trước thứ 6" }).click();
  await expect(page.getByText("Có giờ cho 1 việc")).toBeVisible();
  await page.getByRole("button", { name: "Nhận giờ", exact: true }).click();
  await expect(page.getByText("Có giờ cho 1 việc")).toBeHidden();
  await expect(words.locator(".raw")).toHaveText(text, { useInnerText: true });

  // From the task back to the sentence.
  await pages(page).getByRole("link", { name: "Việc", exact: true }).click();
  await page.getByRole("button", { name: /^In phiếu kiểm|^Phải in phiếu kiểm/i }).click();
  await page.getByRole("link", { name: "Xem câu gốc trong ghi chú" }).click();
  await expect(words.locator(".hit")).toHaveText("phải in phiếu kiểm trước thứ 6");
});

test("typed text survives a reload, a stopped Pertune and a half-written Vietnamese word", async ({ page, pertune }) => {
  await start(page, pertune.launchUrl);
  await page.keyboard.press("Control+k");
  const saved = page.waitForResponse((answer) => answer.request().postData()?.includes("gọi anh Nam") ?? false);
  await page.keyboard.type("gọi anh Nam");
  // Enter that finishes a word in an input method creates nothing.
  await box(page).evaluate((element) =>
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })),
  );
  await expect(box(page)).toHaveValue("gọi anh Nam");
  await saved;
  await page.reload();
  await page.getByRole("button", { name: "Ghi nhanh" }).click();
  await expect(box(page)).toHaveValue("gọi anh Nam");

  await page.route("**/api/**", (route) => route.abort());
  await page.clock.runFor(6000);
  await expect(page.getByText("Lời bạn gõ vẫn được giữ ở đây.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tạo việc" })).toBeDisabled();
  await expect(box(page)).toHaveValue("gọi anh Nam");
  await page.unroute("**/api/**");
  await page.clock.runFor(6000);
  await page.getByRole("button", { name: "Tạo việc" }).click();
  await expect(today(page).or(page.getByText(/^Đã tạo việc/)).first()).toBeVisible();
});

test("a day that is too full says which task can move", async ({ page, pertune }) => {
  await start(page, pertune.launchUrl);
  for (const text of ["hôm nay viết báo cáo, 4 tiếng, hạn hôm nay", "hôm nay soạn hướng dẫn, 3 tiếng, trước thứ 6", "hôm nay dọn thư mục ảnh, 3 tiếng"]) {
    await capture(page, text);
  }
  // The user wants none of the proposed times, so today has to hold all three.
  await today(page).getByRole("button", { name: "Bỏ", exact: true }).click();
  const warning = page.getByText(/^Hôm nay thiếu/);
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: /^Dời sang/ }).click();
  await expect(warning).toBeHidden();
});
