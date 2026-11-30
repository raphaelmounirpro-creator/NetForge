import { resolve } from "node:path";
import type { TestProject } from "vitest/node";
import { startTestDatabase } from "./test-database.js";

/**
 * PostgreSQL réel pour les tests d’intégration de l’API. Une grappe temporaire
 * est initialisée et migrée pour chaque exécution.
 */
const apiRoot = resolve(import.meta.dirname, "../..");

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const database = await startTestDatabase(apiRoot, 54_329, "netforge_test");
  project.provide("testDatabaseUrl", database.url);
  return database.stop;
}
