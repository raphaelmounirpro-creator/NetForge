import { generatePractice, PRACTICE_VERSION, practiceRequestSchema, type PracticeRequest } from "@netforge/engine";
import { openDB, type DBSchema } from "idb";
import { z } from "zod";

const MAX_SAVED = 100;
const format = "netforge-practice-library";
const backupSchema = z.strictObject({
  format: z.literal(format), version: z.literal(PRACTICE_VERSION), requests: z.array(practiceRequestSchema).max(MAX_SAVED),
});

interface PracticeDb extends DBSchema {
  subjects: { key: string; value: { id: string; request: PracticeRequest } };
}

export const practiceKey = (request: PracticeRequest): string => JSON.stringify(practiceRequestSchema.parse(request));

function db() {
  return openDB<PracticeDb>("netforge-practice", 1, { upgrade(database) { database.createObjectStore("subjects", { keyPath: "id" }); } });
}

export function exportPracticeLibrary(requests: readonly PracticeRequest[]): string {
  return JSON.stringify({ format, version: PRACTICE_VERSION, requests }, null, 2);
}

export function parsePracticeLibrary(text: string): PracticeRequest[] | null {
  try {
    const parsed = backupSchema.safeParse(JSON.parse(text));
    return parsed.success && parsed.data.requests.every((request) => generatePractice(request).ok) ? parsed.data.requests : null;
  } catch {
    return null;
  }
}

export async function listPractice(): Promise<PracticeRequest[]> {
  const database = await db();
  try {
    const rows = await database.getAll("subjects");
    return rows.flatMap(({ request }) => {
      const parsed = practiceRequestSchema.safeParse(request);
      return parsed.success ? [parsed.data] : [];
    });
  } finally {
    database.close();
  }
}

export async function savePractice(requests: readonly PracticeRequest[]): Promise<boolean> {
  const database = await db();
  try {
    const tx = database.transaction("subjects", "readwrite");
    const rows = requests.map((request) => ({ id: practiceKey(request), request }));
    const keys = new Set([...(await tx.store.getAllKeys()), ...rows.map(({ id }) => id)]);
    if (keys.size > MAX_SAVED) {
      await tx.done;
      return false;
    }
    await Promise.all(rows.map((entry) => tx.store.put(entry)));
    await tx.done;
    return true;
  } finally {
    database.close();
  }
}

export async function removePractice(request: PracticeRequest): Promise<void> {
  const database = await db();
  try {
    await database.delete("subjects", practiceKey(request));
  } finally {
    database.close();
  }
}
