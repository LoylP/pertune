import { defineConfig, devices } from "@playwright/test";

// Each test starts its own Pertune; see e2e/pertune.ts.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: true,
  workers: 2,
  timeout: 20_000,
  expect: { timeout: 5000 },
  fullyParallel: true,
  use: { ...devices["Desktop Chrome"], actionTimeout: 5000 },
});
