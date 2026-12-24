import { defineConfig, devices } from "@playwright/test";

// Not the default port, so tests never touch a Pertune the user has open.
const PORT = 4757;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: true,
  use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: "uv run --no-sync pertune",
    cwd: "../backend",
    env: { PERTUNE_PORT: String(PORT), PERTUNE_NO_BROWSER: "1" },
    url: `http://127.0.0.1:${PORT}/api/status`,
    reuseExistingServer: false,
  },
});
