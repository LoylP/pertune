import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { App } from "./App";

function answer(response: () => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(response));
}

const running = async () => Response.json({ name: "Pertune", version: "9.8.7" });
const stopped = async () => {
  throw new TypeError("Failed to fetch");
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("shows the version reported by the backend", async () => {
  answer(running);
  render(<App />);
  expect(await screen.findByText("Đang chạy")).toBeTruthy();
  expect(screen.getByText(/phiên bản 9\.8\.7/)).toBeTruthy();
  expect(screen.getByText(/chưa có tính năng nào/)).toBeTruthy();
});

test.each([
  ["is stopped", stopped],
  ["returns an error", async () => Response.json({ detail: "boom" }, { status: 500 })],
])("says so when the backend %s", async (_, response) => {
  answer(response);
  render(<App />);
  expect(await screen.findByText("Mất kết nối")).toBeTruthy();
  expect(screen.getByText("make app")).toBeTruthy();
  expect(screen.queryByText("Đang chạy")).toBeNull();
});

test("recovers when the user tries again", async () => {
  answer(stopped);
  render(<App />);
  const retry = await screen.findByRole("button", { name: "Thử lại" });
  answer(running);
  fireEvent.click(retry);
  expect(await screen.findByText("Đang chạy")).toBeTruthy();
});
