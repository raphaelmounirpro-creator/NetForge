// Pile isolée pour les parcours navigateur des comptes (pnpm test:e2e:accounts).
// PostgreSQL embarqué (54330), boîte de courrier (SMTP 1026, HTTP 8026) et API (3100).

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { startTestDatabase } from "../src/test-support/test-database.ts";
import { startMailCapture } from "./local-mail.mjs";

const apiRoot = join(import.meta.dirname, "..");
export const E2E_PORTS = { postgres: 54_330, smtp: 1026, mail: 8026, api: 3100, web: 4174 };

async function waitForApi(url, child) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`L’API de test s’est arrêtée (code ou signal ${String(child.exitCode ?? child.signalCode)}).`);
    }
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // L’API n’est pas encore prête.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("L’API de test n’est pas prête après 20 secondes.");
}

/** Démarre la pile et renvoie la fonction d’arrêt. */
export async function startE2eStack() {
  const entry = join(apiRoot, "dist", "main.js");
  if (!existsSync(entry)) throw new Error("API non construite : pnpm build:packages puis pnpm --filter @netforge/api build.");
  const database = await startTestDatabase(apiRoot, E2E_PORTS.postgres, "netforge_e2e");
  let stopMail;
  let stopApi;
  const stop = async () => {
    try {
      await stopApi?.();
    } finally {
      try {
        await stopMail?.();
      } finally {
        await database.stop();
      }
    }
  };

  try {
    stopMail = await startMailCapture({ smtpPort: E2E_PORTS.smtp, httpPort: E2E_PORTS.mail, log: () => {} });
    const api = spawn(process.execPath, [entry], {
      cwd: join(apiRoot, "dist"),
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(E2E_PORTS.api),
        DATABASE_URL: database.url,
        APP_ORIGIN: `http://localhost:${String(E2E_PORTS.web)}`,
        CSRF_SECRET: "e2e-".repeat(12),
        MFA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
        SMTP_URL: `smtp://localhost:${String(E2E_PORTS.smtp)}`,
        MAIL_FROM: "NetForge (essais) <netforge@localhost>",
        TRUST_PROXY: "loopback",
      },
      stdio: "ignore",
    });
    const closed = new Promise((resolve) => api.once("close", resolve));
    stopApi = async () => {
      api.kill();
      await closed;
    };
    const spawnFailed = new Promise((_, reject) => api.once("error", reject));
    await Promise.race([waitForApi(`http://localhost:${String(E2E_PORTS.api)}/api/health/ready`, api), spawnFailed]);
    return stop;
  } catch (error) {
    try {
      await stop();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], "Échec du démarrage et de l’arrêt de la pile de test", { cause: cleanupError });
    }
    throw error;
  }
}
