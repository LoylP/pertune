import { expect, test } from "./pertune";

test("the launch link opens Settings from the keyboard, all on this machine", async ({
  page,
  pertune,
}) => {
  const requests: string[] = [];
  const problems: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto(pertune.launchUrl);
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
  // Proves the stylesheet and the font were applied, not just served.
  await expect(page.getByRole("main")).toHaveCSS("padding-left", "56px");
  const letters = await page.evaluate(
    async () => (await document.fonts.load('800 16px "Be Vietnam Pro"', "Hôm nay ẫ")).length,
  );
  expect(letters).toBeGreaterThan(0);
  expect(page.url()).not.toContain("code");

  for (let link = 0; link < 6; link++) await page.keyboard.press("Tab");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Settings" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByText(/đang chạy, phiên bản \d+\.\d+\.\d+/)).toBeVisible();
  const parts = page.getByRole("navigation", { name: "Các mục Settings" });
  await parts.getByRole("link", { name: "Dữ liệu" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(pertune.dataDir)).toBeVisible();

  // The same part is still open.
  await page.reload();
  await expect(page.getByText(pertune.dataDir)).toBeVisible();

  const code = pertune.launchUrl.split("#code=")[1] ?? "";
  expect(requests.filter((url) => new URL(url).origin !== pertune.url)).toEqual([]);
  expect(requests.filter((url) => new URL(url).search || new URL(url).pathname.includes(code))).toEqual([]);
  expect(problems).toEqual([]);
});

test("a browser without a session, or with a used link, sees no data", async ({
  page,
  browser,
  pertune,
}) => {
  await page.goto(pertune.launchUrl);
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  for (const address of [pertune.url, pertune.launchUrl]) {
    await other.goto(address);
    await other.getByRole("navigation").getByRole("link", { name: "Settings" }).click();
    await expect(other.getByText("Trình duyệt này chưa được Pertune mở.")).toBeVisible();
    await expect(other.getByText(pertune.dataDir)).toBeHidden();
  }
});

test("reports a lost connection and recovers from the keyboard", async ({ page, pertune }) => {
  await page.route("**/api/status", (route) => route.abort());
  await page.goto(pertune.url);
  await expect(page.getByText("Mất kết nối")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeHidden();

  await page.unroute("**/api/status");
  const retry = page.getByRole("button", { name: "Thử lại" });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Hôm nay" })).toBeVisible();
});
