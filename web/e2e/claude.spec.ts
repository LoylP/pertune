import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

import type { Page } from "@playwright/test";

import { expect, test } from "./pertune";

/** Runs the command shown on the page the way Claude does, and asks for news once. */
async function askForNews(command: string): Promise<string> {
  const server = spawn("sh", ["-c", `exec ${command.split(" -- ")[1]}`], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  const send = (message: object) =>
    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  try {
    send({
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    });
    for await (const line of createInterface(server.stdout)) {
      const { id } = JSON.parse(line) as { id?: number };
      if (id === 1) {
        send({ method: "notifications/initialized" });
        send({ id: 2, method: "tools/call", params: { name: "search_news", arguments: {} } });
      }
      if (id === 2) return line;
    }
    throw new Error("The server stopped without an answer");
  } finally {
    server.kill();
  }
}

const collect = async (page: Page) => {
  const pages = page.getByRole("navigation", { name: "Các trang" });
  await pages.getByRole("link", { name: "Bản tin" }).click();
  await page.getByRole("button", { name: "Lấy tin ngay" }).click();
  await expect(page.getByText(/^Xong một phần/)).toBeVisible();
};

test("the shown command lets Claude read public news until it is turned off", async ({
  page,
  pertune,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: pertune.url });
  await page.goto(pertune.launchUrl);
  await collect(page);
  await page.goto(`${pertune.url}/#/settings/claude`);
  const section = page.getByRole("region", { name: "Claude" });
  const allow = section.getByLabel("Cho Claude hỏi Pertune");
  await expect(allow).not.toBeChecked();
  await expect(section.getByLabel("Lệnh kết nối")).toBeHidden();
  const file = join(pertune.dataDir, "public", "public.db");
  expect(existsSync(file)).toBe(false);

  await allow.click();
  await expect(section).toContainText("Hiện có 5 tin và 0 bảng.");
  await section.getByRole("button", { name: "Sao chép lệnh" }).click();
  await expect(section.getByRole("status")).toHaveText("Đã sao chép.");
  const command = await page.evaluate(() => navigator.clipboard.readText());
  expect(await section.getByLabel("Lệnh kết nối").textContent()).toBe(command);
  expect(await askForNews(command)).toContain("Sao Mai 2");

  await allow.click();
  await expect(section.getByLabel("Lệnh kết nối")).toBeHidden();
  expect(existsSync(file)).toBe(false);
  expect(await askForNews(command)).toContain("Pertune đang tắt chia sẻ");
});
