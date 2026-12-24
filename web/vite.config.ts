import { dirname, join } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import { onePage, PAGE } from "./chat-page.ts";

export default defineConfig(({ mode }) => {
  const plugins = [react(), tailwindcss()];
  if (mode === "chat") {
    return {
      plugins: [...plugins, onePage()],
      resolve: { alias: { "#host": join(import.meta.dirname, "src/host/chat.ts") } },
      build: {
        assetsInlineLimit: Infinity,
        outDir: dirname(PAGE),
        emptyOutDir: false,
        copyPublicDir: false,
      },
    };
  }
  return {
    plugins,
    // The page's security policy blocks data: URLs, so never inline assets.
    build: { assetsInlineLimit: 0 },
    test: { environment: "jsdom", include: ["src/**/*.test.tsx"] },
  };
});
