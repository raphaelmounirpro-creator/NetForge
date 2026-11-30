import { defineConfig, devices } from "@playwright/test";

const channel = process.env["PLAYWRIGHT_CHANNEL"];
const port = 4180;
const baseURL = `http://localhost:${String(port)}`;

export default defineConfig({
  testDir: ".",
  outputDir: "../test-results/offline",
  testMatch: "offline.spec.ts",
  timeout: 45_000,
  use: { ...devices["Desktop Chrome"], baseURL, locale: "fr-FR", ...(channel ? { channel } : {}), trace: "retain-on-failure" },
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --port ${String(port)} --strictPort`,
    cwd: "..",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
