import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

// Claude Code is a pretend program here, which behaves as the file "claude-mode" says.
const NOTE =
  "Số tồn lệch 12 thùng. Đã chốt kiểm kê lại kệ B vào thứ 5. In phiếu kiểm trước chiều mai. " +
  "Sửa mẫu biên bản cho chị Hà, chắc 1 tiếng rưỡi. Chưa biết ai ký biên bản. Chào mọi người.";

const behave = (dir: string, mode: string) => writeFile(join(dir, "claude-mode"), mode);
const answer = (dir: string, lines: string[]) => writeFile(join(dir, "claude-mode.answer"), lines.join("\n"));
/** Everything the program was started with. */
async function calls(dir: string): Promise<{ text: string; pid: number; key: string | null }[]> {
  const seen = await readFile(join(dir, "claude-mode.seen"), "utf8").catch(() => "");
  return seen
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { text: string; pid: number; key: string | null });
}
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function switchOn(page: Page, url: string) {
  await page.goto(`${url}/#/settings/claude-code`);
  await page.getByLabel("Cho Pertune gọi Claude Code").click();
  await expect(page.getByText("Sẵn sàng.")).toBeVisible();
}

async function write(page: Page, text: string, button: string | RegExp) {
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("textbox", { name: "Bạn đang vướng gì?" })).toBeFocused();
  await page.keyboard.insertText(text);
  await page.getByRole("dialog").getByRole("button", { name: button }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test.describe("at ten past nine", () => {
  test.use({ now: "2027-01-05T09:10" });

  test("a note is split, stopped for real, goes on after a reload, and becomes tasks", async ({ page, pertune }) => {
    const { dataDir, url } = pertune;
    await page.goto(pertune.launchUrl);
    await switchOn(page, url);
    // Being switched on is not enough to send anything.
    expect(await calls(dataDir)).toEqual([]);

    await behave(dataDir, "slow");
    await page.keyboard.press("Control+k");
    await page.keyboard.insertText(NOTE);
    await expect(page.getByText(/^Gửi đúng \d+ chữ ở trên tới Claude, khoảng [\d.]+ token\.$/)).toBeVisible();
    expect(await calls(dataDir)).toEqual([]);
    await page.getByRole("button", { name: /^Tách thành việc/ }).click();

    const side = page.getByRole("region", { name: "Việc từ ghi chú này" });
    await expect(side).toContainText("câu 3 trên 6");
    // It goes on elsewhere, and after a reload.
    await page.goto(`${url}/#/`);
    await expect(page.getByRole("link", { name: /^Tách ghi chú/ })).toBeVisible();
    await page.reload();
    await page.getByRole("link", { name: /^Tách ghi chú/ }).click();

    const [first] = await calls(dataDir);
    if (!first) throw new Error("Claude was not called");
    expect(alive(first.pid)).toBe(true);
    await side.getByRole("button", { name: "Dừng", exact: true }).click();
    await expect(side).toContainText("Đã dừng. Giữ 2 câu đã xong.");
    expect(alive(first.pid)).toBe(false);

    await behave(dataDir, "");
    await expect(side).toContainText("Gửi tiếp từ câu 3 trên 6");
    await side.getByRole("button", { name: "Chạy tiếp" }).click();
    await expect(side.getByText(/^Xong trong/)).toBeVisible();
    const [, second] = await calls(dataDir);
    expect(second?.text).not.toMatch(/^1\. /m);

    // Nothing is a task before the user says so.
    await page.goto(`${url}/#/tasks`);
    await expect(page.getByText("In phiếu kiểm")).toHaveCount(0);
    await page.goBack();
    await side.getByRole("button", { name: /^Sửa “In phiếu/ }).click();
    await side.getByLabel("Tên việc").fill("In phiếu kiểm kệ B");
    await side.getByRole("button", { name: "Nhận", exact: true }).click();
    await expect(page.getByText("Đã tạo việc. Đề xuất hôm nay lúc 9:15")).toBeVisible();
    await expect(side.getByRole("button", { name: "In phiếu kiểm kệ B" })).toBeVisible();
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await expect(side.getByRole("button", { name: "Nhận cả 2 việc" })).toBeVisible();
    await side.getByRole("button", { name: "Nhận cả 2 việc" }).click();
    await side.getByRole("button", { name: "Nhận giờ" }).click();
    await expect(page.getByText("Đã nhận 2 giờ")).toBeVisible();
    // What Claude made nothing of is still there.
    await expect(side.getByRole("button", { name: "Thành việc: Chào mọi người." })).toBeVisible();

    await page.goto(`${url}/#/settings/claude-code`);
    const history = page.getByRole("region", { name: "Đã gửi những gì" });
    await expect(history.getByRole("listitem")).toHaveCount(2);
    await history.locator("summary").first().click();
    await expect(history.locator("pre").first()).toContainText("In phiếu kiểm trước chiều mai");
    await history.getByRole("button", { name: "Xoá hết lịch sử gửi" }).click();
    await history.getByRole("button", { name: "Xoá hết", exact: true }).click();
    await expect(history).toContainText("Chưa gửi lần nào.");
  });

  test("when Claude fails, the note stays and the user goes on by hand", async ({ page, pertune }) => {
    const { dataDir, url } = pertune;
    await page.goto(pertune.launchUrl);
    await switchOn(page, url);
    await behave(dataDir, "plan-limit");
    await write(page, NOTE, /^Tách thành việc/);
    const side = page.getByRole("region", { name: "Việc từ ghi chú này" });
    await expect(side.getByRole("alert")).toContainText("gói của bạn đã hết lượt");
    await side.getByRole("button", { name: "Tự tách bằng tay" }).click();
    await side.getByRole("button", { name: /^Thành việc: In phiếu/ }).click();
    await expect(page.getByText("Đã tạo việc", { exact: true })).toBeVisible();

    // Signed out: it says so, and quick notes work as without Claude.
    await behave(dataDir, "signed-out");
    await page.goto(`${url}/#/settings/claude-code`);
    await page.getByRole("button", { name: "Kiểm tra lại" }).click();
    await expect(page.getByText("Claude Code chưa đăng nhập.")).toBeVisible();
    await write(page, "Một câu. Hai câu.\nBa câu.", /^Chọn việc/);
    await expect(page.getByRole("button", { name: /^Thành việc: / })).toHaveCount(3);
    expect(await calls(dataDir)).toHaveLength(1);
  });

  test("a task gets ways to solve it, and only what stays ticked is sent", async ({ page, pertune }) => {
    const { dataDir, url } = pertune;
    await page.goto(pertune.launchUrl);
    await switchOn(page, url);
    await write(page, "mai tìm cách khớp số tồn kệ B, 1 tiếng, anh Tuấn bảo do nhập tay", /^Tạo việc/);
    await page.goto(`${url}/#/tasks`);
    await page.locator(".row .open").click();
    await page.getByRole("button", { name: "Tìm hướng giải quyết" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Gửi tới Claude" })).toBeFocused();
    await dialog.getByRole("checkbox", { name: /^Lời gốc/ }).uncheck();
    await dialog.getByLabel("Nói thêm, nếu cần").fill("Đã đếm lại một lần");
    await answer(dataDir, ["hỏi | Lệch ở một mã hay nhiều mã?"]);
    await dialog.getByRole("button", { name: "Gửi tới Claude" }).click();

    await dialog.getByLabel("Lệch ở một mã hay nhiều mã?").fill("Chỉ một mã");
    await answer(dataDir, [
      "hướng | Dò lại phiếu nhập tay | Lỗi gõ nằm ở vài phiếu. | Lọc phiếu tuần trước | Đừng sửa số vội.",
      "hướng | Đếm lại mã bị lệch | Nhanh hơn kiểm cả kệ. | Lấy danh sách mã | Tạm dừng xuất nhập.",
      "tìm | Tuấn inventory discrepancy",
    ]);
    await dialog.getByRole("button", { name: "Gửi câu trả lời" }).click();
    await expect(dialog).toContainText("Theo hiểu biết của Claude, chưa có nguồn.");
    const sent = await calls(dataDir);
    expect(sent).toHaveLength(2);
    expect(sent.map(({ text }) => text).join()).not.toContain("Lời gốc");
    expect(sent[1]?.text).toContain("Chỉ một mã");
    expect(sent[1]?.text).toContain("Đã đếm lại một lần");

    await dialog.getByRole("button", { name: "Thêm bước này vào việc con" }).first().click();
    await expect(dialog.getByText("Đã thêm vào việc con").first()).toBeVisible();
    // Names were taken out of the words to search with. A page of the user's own can be added.
    await expect(dialog.getByLabel(/^Câu tìm/)).toHaveValue("inventory discrepancy");
    const link = dialog.getByLabel("Đã có sẵn trang? Dán link vào đây");
    await link.fill("javascript:alert(1)");
    await dialog.getByRole("button", { name: "Gắn", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("https://");
    await link.fill("https://stock.example/count");
    await dialog.getByRole("button", { name: "Gắn", exact: true }).click();
    await dialog.getByRole("button", { name: "Về việc này" }).click();
    await expect(dialog.getByRole("region", { name: "Việc con" })).toContainText("Lọc phiếu tuần trước");
    await expect(dialog.getByRole("link", { name: "https://stock.example/count" })).toBeVisible();
  });
});

test("the news helps with a task, and says where that comes from", async ({ page, pertune }) => {
  const { dataDir, url } = pertune;
  await page.goto(pertune.launchUrl);
  await page.goto(`${url}/#/news`);
  await expect(page.getByText("Claude Code đang tắt.")).toBeVisible();
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.locator(".nw")).toHaveCount(5);
  await switchOn(page, url);
  await write(page, "Viết bài về model mới", /^Tạo việc/);
  await write(page, "Mua quà sinh nhật bí mật", /^Tạo việc/);

  await page.goto(`${url}/#/news`);
  await page.getByRole("button", { name: "Đọc giúp tôi" }).click();
  const dialog = page.getByRole("dialog", { name: "Gửi tới Claude" });
  await dialog.getByRole("checkbox", { name: "Mua quà sinh nhật bí mật" }).uncheck();
  await dialog.getByRole("button", { name: "Gửi", exact: true }).click();

  const side = page.getByRole("region", { name: "Ghép với việc" });
  await expect(side).toContainText("Dùng được cho đúng việc này.");
  await expect(side).toContainText("1 việc chưa được ghép với bản tin hôm nay.");
  const [sent] = await calls(dataDir);
  expect(sent?.text).toContain("Viết bài về model mới");
  expect(sent?.text).not.toContain("bí mật");

  // The words of Claude never hide the original.
  const translated = page.locator(".nw").filter({ hasText: "Tiêu đề tiếng Việt của" }).first();
  await translated.getByRole("button").first().click();
  await expect(translated).toContainText("Tên gốc: ");

  await page.goto(`${url}/#/tasks`);
  await page.getByRole("button", { name: "Có gợi ý từ bản tin" }).click();
  await expect(page.getByRole("dialog")).toContainText("Chưa kiểm chứng.");
  await page.getByRole("dialog").getByRole("button", { name: "Thêm vào việc" }).click();
  await expect(page.getByRole("button", { name: "Có gợi ý từ bản tin" })).toBeHidden();
  await page.locator(".row .open").filter({ hasText: "Viết bài" }).click();
  await expect(page.getByRole("region", { name: "Việc con" })).toContainText("Claude viết từ");
});
