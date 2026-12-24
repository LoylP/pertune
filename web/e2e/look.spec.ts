import { expect, test } from "./pertune";

const PAGES = [
  "",
  "welcome",
  "fields",
  "fields/construction",
  "fields/earning/ai-in-your-trade",
  "fields/add",
  "library",
  "library/stories",
  "news",
  "models",
  "usage",
  "settings/profile",
  "settings/chat",
  "settings/language",
  "settings/ai",
  "settings/add/openrouter",
  "settings/sources",
  "settings/pipelines",
  "settings/claude",
  "settings/data",
];

test("a phone 360 points wide shows every page without scrolling sideways", async ({
  page,
  pertune,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(pertune.launchUrl);
  const pages = page.getByRole("navigation", { name: "Các trang" });
  await pages.getByRole("link", { name: "Tin mới" }).click();
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();

  for (const name of PAGES) {
    await page.goto(`${pertune.url}/#/${name}`);
    await expect(page.getByRole("heading").first(), name).toBeVisible();
    await expect(page.getByText("Đang tải…")).toBeHidden();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(wide, name).toBeLessThanOrEqual(0);
  }
  // Today with news: large boxes one below the other, small ones in pairs.
  await page.goto(`${pertune.url}/#/welcome`);
  await page.getByLabel(/^Cập nhật/).check();
  for (const name of ["Tiếp", "Tiếp", "Bỏ qua bước này", "Đúng rồi, chọn tin cho tôi"]) {
    await page.getByRole("button", { name }).click();
  }
  await expect(page.getByText("Hết tin hôm nay.")).toBeVisible();
  await page.getByRole("main").getByRole("listitem").first().getByRole("link").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const detail = await page.getByRole("dialog").evaluate((box) => box.scrollWidth - box.clientWidth);
  expect(detail).toBeLessThanOrEqual(0);
  await page.keyboard.press("Escape");

  // Nothing was ever asked of an AI here; that page once went blank because of it.
  await page.goto(`${pertune.url}/#/usage`);
  await expect(page.getByText("Tháng này chưa gọi AI lần nào.")).toBeVisible();

  // The navigation stays at the bottom, within reach.
  const box = await pages.boundingBox();
  expect(box && box.y + box.height).toBe(740);
});

test("a wide screen shows five large boxes in a row and ten small ones", async ({ page, pertune }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  const news = Array.from({ length: 25 }, (_, n) => ({
    id: n + 1,
    day: "2026-01-02",
    link: "https://lab.example/a",
    title: `Tin số ${n + 1}`,
    text: "Mô tả ngắn",
    written_by: "demo",
    original_title: "News",
    original_text: "Words",
    sources: ["Demo Lab"],
    published_at: 1767312000,
    dated: true,
    need: "update",
    why: "need",
    detail: "update",
    language: "vi",
    other: { language: "en", title: "News number one", text: "A short line", value: "", points: [] },
    briefed: false,
    kind: "tool",
    large: n < 5,
    picture: null,
    short: "",
    hook: "9 tỉ",
    hook_note: "",
    value: "",
    points: [],
    facts: [],
    keywords: [],
    opened: false,
    skipped: false,
    followed: false,
  }));
  await page.route("**/api/today*", (route) =>
    route.fulfill({
      json: { state: "ready", news_at: 1767312000, cards: news, progress: null, can_renew: false },
    }),
  );
  await page.goto(pertune.launchUrl);
  await expect(page.getByText("Hết tin hôm nay.")).toBeVisible();
  const tops = await page
    .getByRole("main")
    .getByRole("listitem")
    .evaluateAll((boxes) => boxes.map((box) => Math.round(box.getBoundingClientRect().top)));
  const rows = [...Map.groupBy(tops, (top) => top).values()].map((row) => row.length);
  expect(rows).toEqual([5, 10, 10]);
});
