import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

export function offlineShell(): Plugin {
  const worker = readFileSync(new URL("./service-worker.js", import.meta.url), "utf8");
  const publicFiles = ["favicon.svg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "parcours/schemas-acces-hfc-xdsl-ftth.pdf",
    "docs/Serveurs_stockage_DAS_NAS_SAN.pdf", "docs/Fiche_simplifiee_stockage_Canva.pdf"];
  return {
    name: "netforge-offline-shell",
    apply: "build",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entries = Object.entries(bundle).filter(([name]) => name === "index.html" || name.startsWith("assets/"));
        entries.sort(([a], [b]) => a.localeCompare(b));
        if (!bundle["index.html"]) this.error("index.html est absent du build hors ligne");
        const files = new Set<string>();
        const cache = (name: string) => {
          const entry = bundle[name];
          if (!entry || files.has(name)) return;
          files.add(name);
          if (entry.type === "chunk") {
            entry.imports.forEach(cache);
            entry.viteMetadata?.importedCss.forEach(cache);
            entry.viteMetadata?.importedAssets.forEach(cache);
          }
        };
        // L’entrée couvre /projets. Les pages publiques chargées à la demande
        // et leurs dépendances statiques sont nécessaires après déconnexion.
        const offlinePages = ["LabPage.tsx", "ParcoursPage.tsx", "LessonPage.tsx", "PracticePage.tsx"].map((page) => {
          const output = entries.find(([, entry]) => entry.type === "chunk" &&
            entry.facadeModuleId?.replaceAll("\\", "/").endsWith(`/src/pages/${page}`));
          if (!output) this.error(`${page} est absente du build hors ligne`);
          return output[0];
        });
        cache("index.html");
        for (const [name, entry] of entries) {
          if ((entry.type === "chunk" && entry.isEntry) || name.startsWith("assets/simulation.worker-")) cache(name);
        }
        offlinePages.forEach(cache);
        const manifest = [...files].sort().concat(publicFiles).map((name) => "/" + name);
        const version = createHash("sha256").update(worker).update(JSON.stringify(manifest));
        for (const [file, entry] of entries) {
          version.update(file).update(entry.type === "asset" ? entry.source : entry.code);
        }
        for (const file of publicFiles) version.update(readFileSync(new URL(`../public/${file}`, import.meta.url)));
        const digest = version.digest("hex").slice(0, 16);
        this.emitFile({
          type: "asset",
          fileName: "service-worker.js",
          source: `${worker}\ninstallOfflineShell(${JSON.stringify(digest)}, ${JSON.stringify(manifest)});\n`,
        });
      },
    },
  };
}
