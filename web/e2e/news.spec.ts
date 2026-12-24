import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

const open = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Các trang" }).getByRole("link", { name }).click();

test("news arrives although one source fails, and can be searched", async ({ page, pertune }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== pertune.url) outside.push(request.url());
  });
  await page.goto(pertune.launchUrl);
  await open(page, "Tin mới");
  await expect(page.getByText("Chưa tải lần nào.")).toBeVisible();
  await expect(page.getByText(/Chưa có tin nào/)).toBeVisible();

  const collect = page.getByRole("button", { name: "Lấy tin ngay" });
  await collect.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Xong một phần, thêm 5 tin, lỗi 1 trên 20 nguồn/)).toBeVisible();
  await expect(collect).toBeFocused();

  // One article from two sources, with its address cleaned.
  const shared = page.getByRole("listitem").filter({ hasText: "ra mắt model Sao Mai 2" });
  await expect(shared).toHaveCount(1);
  await expect(shared).toContainText("OpenAI");
  await expect(shared).toContainText("Simon Willison");
  // Which of the two arrives first is not fixed.
  await expect(shared.getByRole("button")).toHaveAttribute("data-link", /lab\.example\/sao-mai-2\/?$/);

  await page.getByLabel("Tìm trong tin").fill("TIẾNG việt");
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Thử Sao Mai 2 trong một buổi chiều");
  // Any news opens inside the app, with everything a card can do.
  await rows.getByRole("button").click();
  const detail = page.getByRole("dialog");
  await detail.getByRole("button", { name: "Theo dõi" }).click();
  await expect(detail.getByRole("button", { name: "Đang theo dõi" })).toBeVisible();
  await detail.getByRole("button", { name: "Đóng" }).click();
  await expect(detail).toBeHidden();
  await expect(rows.getByRole("button")).toBeFocused();
  await page.getByLabel("Tìm trong tin").fill("");
  await page.getByRole("button", { name: "Hacker News, từ 100 điểm" }).click();
  await expect(page.getByText("240 điểm, 31 bình luận trên Hacker News.")).toBeVisible();
  await expect(page.getByText("A history of paper maps")).toBeHidden();

  await page.getByRole("link", { name: "Xem chỗ bị lỗi" }).click();
  await expect(page.getByText("The Verge, mục AI: Trang đang gặp lỗi.")).toBeVisible();
  // Pictures in the news were never asked for.
  expect(outside).toEqual([]);
});

test("a page address becomes a source, which can be limited and deleted", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await open(page, "Settings");
  await page.getByRole("link", { name: "Nguồn tin" }).click();

  const address = page.getByLabel(/Địa chỉ trang web/);
  await address.fill("https://192.168.1.1/");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/không được trỏ vào mạng nội bộ/)).toBeVisible();

  await address.fill(`${pertune.fakeSite}/site/page.html`);
  await page.keyboard.press("Enter");
  const preview = page.getByRole("region", { name: "Sổ tay của Lan Demo" });
  await expect(preview).toContainText("Thử Sao Mai 2 trong một buổi chiều");
  // This page points to a feed Pertune already has.
  await expect(preview).toContainText("Đã có trong danh sách.");

  await address.fill(`${pertune.fakeSite}/site/nasty.xml`);
  await page.keyboard.press("Enter");
  await page.getByLabel("Tên hiển thị").fill("Trang của tôi");
  await page.getByRole("button", { name: "Thêm nguồn này" }).click();
  const row = page.getByRole("list", { name: "Bạn đã thêm" }).getByRole("listitem");
  await expect(row).toContainText("Trang của tôi");

  // The new source is read at once.
  await open(page, "Tin mới");
  await expect(page.getByRole("button", { name: "Tiêu đề có mã" })).toBeVisible();

  await page.goto(`${pertune.url}/#/settings/sources`);
  await row.getByRole("button", { name: "Từ khoá" }).click();
  await page.keyboard.type("agent, Sao Mai");
  await page.keyboard.press("Enter");
  await expect(row).toContainText("Chỉ lấy tin có: agent, Sao Mai");
  await row.getByRole("button", { name: "Xoá", exact: true }).click();
  await row.getByRole("button", { name: "Xoá nguồn" }).click();
  await expect(page.getByText("Trang của tôi")).toBeHidden();
  await open(page, "Tin mới");
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Tiêu đề có mã" })).toBeHidden();
});

test("rankings show their source and date, and a pipeline can be turned off", async ({ page, pertune }) => {
  await page.goto(pertune.launchUrl);
  await open(page, "Model mạnh");
  await page.getByRole("button", { name: "Tải lại bảng" }).click();
  await expect(page.getByRole("row", { name: "1 Sao Mai 2 Pro Demo Lab Dẫn đầu 150" })).toBeVisible();
  await expect(page.getByText(/Nguồn không ghi ngày công bố, lấy về ngày/)).toBeVisible();

  await page.getByRole("link", { name: /^Lập trình web/ }).click();
  await expect(page.getByRole("row", { name: "2 Trăng Non 4 demo-moon −12 1.498" })).toBeVisible();
  await expect(page.getByText(/giấy phép CC BY 4.0. Công bố ngày/)).toBeVisible();
  await page.getByRole("link", { name: /^Tìm kiếm trên mạng/ }).click();
  await expect(page.getByText(/đã hơn 30 ngày/)).toBeVisible();
  await page.getByRole("link", { name: /^Đọc tài liệu/ }).click();
  await expect(page.getByText(/Nội dung không đúng dạng/)).toBeVisible();

  await page.getByRole("link", { name: "Xem chỗ bị lỗi" }).click();
  const pipeline = page.getByRole("region", { name: "Bảng model" });
  await expect(pipeline).toContainText("lỗi 1 trên 7 bảng");
  await pipeline.getByLabel("Tự chạy mỗi 24 giờ").click();
  await expect(pipeline.getByRole("button", { name: "Chạy lại" })).toBeDisabled();
  await page.reload();
  await expect(pipeline.getByLabel("Tự chạy mỗi 24 giờ")).not.toBeChecked();
});
