import { expect, test } from "@playwright/test";

test("opens, shows the version, and stays on this machine", async ({ page, baseURL }) => {
  const requests: string[] = [];
  const problems: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));

  await page.goto("/");
  await expect(page.getByText("Đang chạy")).toBeVisible();
  await expect(page.getByText(/phiên bản \d+\.\d+\.\d+/)).toBeVisible();
  // Proves the stylesheet was applied, not just served.
  await expect(page.locator("main")).toHaveCSS("max-width", "576px");

  expect(requests.filter((url) => new URL(url).origin !== baseURL)).toEqual([]);
  expect(problems).toEqual([]);
});

test("reports a lost connection and recovers from the keyboard", async ({ page }) => {
  await page.route("**/api/status", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("Mất kết nối")).toBeVisible();
  await expect(page.getByText("Đang chạy")).toBeHidden();

  await page.unroute("**/api/status");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Thử lại" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Đang chạy")).toBeVisible();
});
