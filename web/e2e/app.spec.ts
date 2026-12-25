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
  await expect(page.getByRole("heading", { name: "Hôm nay chưa có việc nào" })).toBeVisible();
  // Proves the stylesheet and the font were applied, not just served.
  await expect(page.getByRole("main")).toHaveCSS("border-top-left-radius", "18px");
  const letters = await page.evaluate(
    async () => (await document.fonts.load('700 16px "Wix Madefor Text Variable"', "Hôm nay ẫ")).length,
  );
  expect(letters).toBeGreaterThan(0);
  expect(page.url()).not.toContain("code");

  // Quick capture, then the pages.
  for (let link = 0; link < 7; link++) await page.keyboard.press("Tab");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Settings" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByText(/đang chạy, phiên bản \d+\.\d+\.\d+/)).toBeVisible();
  const parts = page.getByRole("navigation", { name: "Các mục Settings" });
  await parts.getByRole("link", { name: "Dữ liệu", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(pertune.dataDir)).toBeVisible();

  // The same part is still open.
  await page.reload();
  await expect(page.getByText(pertune.dataDir)).toBeVisible();

  const code = pertune.launchUrl.split("#code=")[1] ?? "";
  expect(requests.filter((url) => new URL(url).origin !== pertune.url)).toEqual([]);
  expect(requests.filter((url) => url.includes(code))).toEqual([]);
  // The only thing asked with a query is which days to show.
  const asked = requests.map((url) => new URL(url)).filter((url) => url.search);
  expect(asked.filter((url) => !/^\/api\/work\?first=[\d-]+&days=\d+$/.test(url.pathname + url.search))).toEqual([]);
  expect(problems).toEqual([]);
});

test("a browser without a session, or with a used link, sees no data", async ({
  page,
  browser,
  pertune,
}) => {
  await page.goto(pertune.launchUrl);
  await expect(page.getByRole("heading", { name: "Hôm nay chưa có việc nào" })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  for (const address of [pertune.url, pertune.launchUrl]) {
    await other.goto(address);
    await expect(other.getByText("Trình duyệt này chưa được Pertune mở.")).toBeVisible();
    await expect(other.getByText(pertune.dataDir)).toBeHidden();
  }
});

test("reports a lost connection and recovers from the keyboard", async ({ page, pertune }) => {
  await page.route("**/api/status", (route) => route.abort());
  await page.goto(pertune.launchUrl);
  await expect(page.getByText("Mất kết nối")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hôm nay chưa có việc nào" })).toBeHidden();

  await page.unroute("**/api/status");
  const retry = page.getByRole("button", { name: "Thử lại" });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Hôm nay chưa có việc nào" })).toBeVisible();
});
