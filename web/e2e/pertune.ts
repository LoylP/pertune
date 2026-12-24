import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { test as base } from "@playwright/test";

type Pertune = { url: string; launchUrl: string; dataDir: string };

/** A real Pertune with its own port and empty data folder, never the user's. */
export const test = base.extend<{ pertune: Pertune }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires this form
  pertune: async ({}, provide, testInfo) => {
    const port = 4757 + testInfo.parallelIndex;
    const dataDir = await mkdtemp(join(tmpdir(), "pertune-e2e-"));
    const app = spawn("../backend/.venv/bin/pertune", {
      env: {
        ...process.env,
        PERTUNE_PORT: String(port),
        PERTUNE_NO_BROWSER: "1",
        PERTUNE_DATA_DIR: dataDir,
      },
    });
    const stopped = once(app, "exit");
    try {
      const launchUrl = await new Promise<string>((resolve, reject) => {
        let output = "";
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
      await provide({ url: `http://127.0.0.1:${port}`, launchUrl, dataDir });
    } finally {
      app.kill("SIGINT");
      await stopped;
      await rm(dataDir, { recursive: true });
    }
  },
});

export { expect } from "@playwright/test";
