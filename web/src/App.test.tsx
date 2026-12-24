import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { currentToken, startSession } from "./api/session";
import { App } from "./App";

type Answers = Record<string, () => Response>;

const running: Answers = {
  "/api/status": () => Response.json({ name: "Pertune", version: "9.8.7" }),
};

function answer(answers: Answers) {
  const fetch = vi.fn(async (input: Request | string) => {
    const url = typeof input === "string" ? input : new URL(input.url).pathname;
    const respond = answers[url];
    if (!respond) throw new TypeError("Failed to fetch");
    return respond();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function system(disk_encryption: string): Answers {
  return {
    ...running,
    "/api/ai": () =>
      Response.json({
        enabled: true,
        monthly_limit: 0,
        spent: 0,
        key_store_available: true,
        providers: [],
        catalog: [],
        default_model: null,
      }),
    "/api/ai/models": () =>
      Response.json({ providers: [], prices_at: null, prices_stale: false }),
    "/api/ai/calls": () => Response.json([]),
    "/api/sources": () => Response.json([]),
    "/api/pipelines": () => Response.json([]),
    "/api/system": () => Response.json({ data_dir: "/home/demo/pertune", disk_encryption }),
  };
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("shows the version and is honest about what is missing", async () => {
  answer(running);
  render(<App />);
  expect(await screen.findByText("Đang chạy")).toBeTruthy();
  expect(screen.getByText("Phiên bản 9.8.7")).toBeTruthy();
  expect(screen.getByText(/chưa có thẻ/)).toBeTruthy();
});

test.each<[string, Answers]>([
  ["is stopped", {}],
  ["returns an error", { "/api/status": () => new Response("{}", { status: 500 }) }],
])("says so when the backend %s", async (_, answers) => {
  answer(answers);
  render(<App />);
  expect(await screen.findByText("Mất kết nối")).toBeTruthy();
  expect(screen.getByText("make app")).toBeTruthy();
  expect(screen.queryByText("Đang chạy")).toBeNull();
});

test("recovers when the user tries again", async () => {
  answer({});
  render(<App />);
  const retry = await screen.findByRole("button", { name: "Thử lại" });
  answer(running);
  fireEvent.click(retry);
  expect(await screen.findByText("Đang chạy")).toBeTruthy();
});

test.each([
  ["on", /đã được mã hoá/],
  ["off", /Bật FileVault/],
  ["unknown", /không kiểm tra được/],
])("Settings reports disk encryption: %s", async (state, text) => {
  window.location.hash = "#/settings";
  answer(system(state));
  render(<App />);
  expect(await screen.findByText(text)).toBeTruthy();
  expect(screen.getByText("/home/demo/pertune")).toBeTruthy();
});

test("Settings drops old data once the session has ended", async () => {
  window.location.hash = "#/settings";
  answer(system("on"));
  render(<App />);
  await screen.findByText("/home/demo/pertune");

  answer({ ...running, "/api/system": () => new Response("{}", { status: 401 }) });
  fireEvent.focus(window);

  expect(await screen.findByText(/chưa được Pertune mở/)).toBeTruthy();
  expect(screen.queryByText("/home/demo/pertune")).toBeNull();
});

test("the launch code becomes a token and leaves the address", async () => {
  window.location.hash = "#code=one-time";
  const fetch = answer({ "/api/session": () => Response.json({ token: "fresh" }) });
  await startSession();
  expect(fetch).toHaveBeenCalledOnce();
  expect(currentToken()).toBe("fresh");
  expect(window.location.href).not.toContain("one-time");
});

test("a used code keeps the session that still works", async () => {
  localStorage.setItem("pertune-session", "still-good");
  window.location.hash = "#code=used";
  answer({ "/api/session": () => new Response("{}", { status: 403 }) });
  await startSession();
  expect(currentToken()).toBe("still-good");
});
