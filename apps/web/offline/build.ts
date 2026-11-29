import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

export function offlineShell(): Plugin {
  const worker = readFileSync(new URL("./service-worker.js", import.meta.url), "utf8");
  const publicFiles = ["favicon.svg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "parcours/schemas-acces-hfc-xdsl-ftth.pdf"];
  return {
    name: "netforge-offline-shell",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entries = Object.entries(bundle).filter(([name]) => name === "index.html" || name.startsWith("assets/"));
        entries.sort(([a], [b]) => a.localeCompare(b));
        const files = entries.map(([name]) => name);
        if (!files.includes("index.html")) this.error("index.html est absent du build hors ligne");
        const version = createHash("sha256").update(worker);
        for (const [file, entry] of entries) {
          version.update(file).update(entry.type === "asset" ? entry.source : entry.code);
        }
        for (const file of publicFiles) version.update(readFileSync(new URL(`../public/${file}`, import.meta.url)));
        const digest = version.digest("hex").slice(0, 16);
        this.emitFile({
          type: "asset",
          fileName: "service-worker.js",
          source: `${worker}\ninstallOfflineShell(${JSON.stringify(digest)}, ${JSON.stringify([...files, ...publicFiles].map((name) => "/" + name))});\n`,
        });
      },
    },
  };
}
