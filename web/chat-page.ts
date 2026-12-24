// Packs the interface into one file for skills/pertune: no server, no other files, no requests.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

const HERE = import.meta.dirname;
export const PAGE = join(HERE, "../skills/pertune/assets/page.html");

/** Changes when the page would. A test compares it with the page in the skill. */
export function sourceHash(): string {
  const files = readdirSync(join(HERE, "src"), { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile() && /\.(tsx?|css)$/.test(file.name) && !/\.test\.|\.d\.ts$/.test(file.name))
    .map((file) => join(file.parentPath, file.name).slice(HERE.length + 1));
  const hash = createHash("sha256");
  for (const file of [...files, "index.html", "package-lock.json", "chat-page.ts"].sort()) {
    hash.update(`${file}\n`).update(readFileSync(join(HERE, file)));
  }
  return hash.digest("hex").slice(0, 16);
}

export function onePage(): Plugin {
  return {
    name: "one-page",
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        let [style, script] = ["", ""];
        const files = Object.entries(bundle);
        for (const [name, file] of files) {
          if (file.type === "chunk") script += file.code;
          else if (name.endsWith(".css")) style += file.source;
        }
        for (const [name] of files) Reflect.deleteProperty(bundle, name);
        // Every browser that can run this reads woff2.
        style = style.replace(/,\s*url\([^)]*\)\s*format\(["']?woff["']?\)/g, "");
        script = script.replaceAll("</script", "<\\/script").replaceAll("<!--", "\\x3c!--");
        this.emitFile({
          type: "asset",
          fileName: "page.html",
          source: `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="pertune-source" content="${sourceHash()}">
<title>Pertune</title>
<style>${style}</style>
</head>
<body>
<div id="root"></div>
<script type="application/json" id="data">__DATA__</script>
<script type="module">${script}</script>
</body>
</html>
`,
        });
      },
    },
  };
}
