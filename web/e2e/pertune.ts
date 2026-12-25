import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { test as base } from "@playwright/test";

type Pertune = { url: string; launchUrl: string; dataDir: string; fakeProvider: string; fakeSite: string };

/** A real Pertune with pretend AI providers and news sites, its own port and empty data folder, never the user's. */
export const test = base.extend<{ pertune: Pertune; now: string }>({
  /** Local time, such as "2027-01-05T09:10", for Pertune and the page. Empty: the real one. */
  now: ["", { option: true }],
  pertune: async ({ now, page }, provide, testInfo) => {
    if (now) await page.clock.install({ time: new Date(now) });
    const port = 4757 + testInfo.parallelIndex;
    const dataDir = await mkdtemp(join(tmpdir(), "pertune-e2e-"));
    const app = spawn("../backend/.venv/bin/python", ["../backend/tests/demo_app.py"], {
      env: {
        ...process.env,
        PERTUNE_PORT: String(port),
        PERTUNE_NO_BROWSER: "1",
        PERTUNE_NO_AUTORUN: "1",
        PERTUNE_DATA_DIR: dataDir,
        PERTUNE_DEMO_NOW: now,
      },
    });
    const stopped = once(app, "exit");
    try {
      let output = "";
      const launchUrl = await new Promise<string>((resolve, reject) => {
        const read = (chunk: Buffer) => {
          output += chunk.toString();
          const link = /^http\S+#code=\S+$/m.exec(output);
          if (link) resolve(link[0]);
        };
        app.stdout.on("data", read);
        app.stderr.on("data", read);
        app.on("error", reject);
        app.on("exit", () => reject(new Error(`Pertune stopped early:\n${output}`)));
      });
      const fakeProvider = /^fake provider: (\S+)$/m.exec(output)?.[1] ?? "";
      const fakeSite = /^fake site: (\S+)$/m.exec(output)?.[1] ?? "";
      await provide({ url: `http://127.0.0.1:${port}`, launchUrl, dataDir, fakeProvider, fakeSite });
    } finally {
      app.kill("SIGINT");
      await stopped;
      await rm(dataDir, { recursive: true });
    }
  },
});

export { expect } from "@playwright/test";
