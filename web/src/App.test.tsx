import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { currentToken, startSession } from "./api/session";
import { App } from "./App";

type Answers = Record<string, () => Response>;

const EMPTY_DAY = {
  today: "2027-01-05",
  minute: 550,
  spaces: [{ id: 1, name: "Công việc" }],
  tasks: [],
  blocks: [],
  meetings: [],
  hours: { days: [[480, 1020], [480, 1020], [480, 1020], [480, 1020], [480, 1020], null, null] },
  free: 465,
  overload: null,
  leftovers: [],
};
const running: Answers = {
  "/api/status": () => Response.json({ name: "Pertune", version: "9.8.7" }),
  "/api/work": () => Response.json(EMPTY_DAY),
};
const HOME = { name: /Thứ 3, tháng 1$/, level: 1 } as const;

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
    "/api/hours": () => Response.json(EMPTY_DAY.hours),
    "/api/fixed": () => Response.json([]),
    "/api/backups": () => Response.json({ today: true, items: [] }),
    "/api/system": () => Response.json({ data_dir: "/home/demo/pertune", disk_encryption }),
  };
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("an empty day invites the user to write something down", async () => {
  answer(running);
  render(<App />);
  expect(await screen.findByRole("heading", HOME)).toBeTruthy();
  expect(screen.getByText("Trống 7 giờ 45 đến 17:00.")).toBeTruthy();
  expect(screen.getByText("Hôm nay chưa có việc nào")).toBeTruthy();
});

test("what the user is typing stays when the backend stops", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  answer({ ...running, "/api/draft": () => Response.json({ text: "" }), "/api/people": () => Response.json([]) });
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: /^Ghi nhanh/ }));
  const box = screen.getByRole("textbox", { name: "Bạn đang vướng gì?", hidden: true });
  fireEvent.change(box, { target: { value: "gọi chị Hà" } });

  answer({});
  await vi.advanceTimersByTimeAsync(6000);
  expect(await screen.findByText(/^Đang mất kết nối/)).toBeTruthy();
  expect((box as HTMLTextAreaElement).value).toBe("gọi chị Hà");
  expect(box.isConnected).toBe(true);
});

test("Settings shows that Pertune runs, and its version", async () => {
  window.location.hash = "#/settings";
  answer(system("on"));
  render(<App />);
  expect(await screen.findByText("Pertune đang chạy, phiên bản 9.8.7")).toBeTruthy();
});

test.each<[string, Answers]>([
  ["is stopped", {}],
  ["returns an error", { "/api/status": () => new Response("{}", { status: 500 }) }],
])("says so when the backend %s", async (_, answers) => {
  answer(answers);
  render(<App />);
  expect(await screen.findByText("Mất kết nối")).toBeTruthy();
  expect(screen.getByText("make app")).toBeTruthy();
  expect(screen.queryByRole("heading", HOME)).toBeNull();
});

test("recovers when the user tries again", async () => {
  answer({});
  render(<App />);
  const retry = await screen.findByRole("button", { name: "Thử lại" });
  answer(running);
  fireEvent.click(retry);
  expect(await screen.findByRole("heading", HOME)).toBeTruthy();
});

test.each([
  ["on", /đã được mã hoá/],
  ["off", /Bật FileVault/],
  ["unknown", /không kiểm tra được/],
])("Settings reports disk encryption: %s", async (state, text) => {
  window.location.hash = "#/settings/data";
  answer(system(state));
  render(<App />);
  expect(await screen.findByText(text)).toBeTruthy();
  expect(screen.getByText("/home/demo/pertune")).toBeTruthy();
});

test("Settings drops old data once the session has ended", async () => {
  window.location.hash = "#/settings/data";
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
