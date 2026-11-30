import { defineConfig, devices } from "@playwright/test";

/**
 * Parcours navigateur essentiels. En CI : Chromium installé par Playwright.
 * En local sans téléchargement de navigateur : PLAYWRIGHT_CHANNEL=msedge
 * (ou chrome) utilise le navigateur déjà installé.
 */
const channel = process.env["PLAYWRIGHT_CHANNEL"];
const isCi = Boolean(process.env["CI"]);
/**
 * Port de l'interface : 5173 par défaut. E2E_PORT (chiffres seulement) en choisit un autre quand
 * 5173 est déjà pris par un autre serveur local, que Playwright réutiliserait sinon.
 */
const port = /^\d{2,5}$/.test(process.env["E2E_PORT"] ?? "") ? (process.env["E2E_PORT"] ?? "5173") : "5173";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: ".",
  outputDir: "../test-results/general",
  timeout: 30_000,
  retries: isCi ? 1 : 0,
  reporter: isCi ? "github" : "list",
  use: {
    baseURL,
    locale: "fr-FR",
    trace: "retain-on-failure",
  },
  // Mesures de performance et parcours de compte : configurations dédiées (perf, accounts).
  testIgnore: ["**/perf.spec.ts", "**/accounts.spec.ts", "**/evaluations.spec.ts", "**/offline.spec.ts"],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...(channel ? { channel } : {}) },
    },
  ],
  webServer: {
    command: port === "5173" ? "pnpm dev" : `pnpm dev --port ${port}`,
    cwd: "..",
    url: baseURL,
    reuseExistingServer: !isCi,
    timeout: 60_000,
  },
});
