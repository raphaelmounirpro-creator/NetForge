import { z } from "zod";
import { setDefaultGateway, setInterfaceIpv4, setSwitchport, type CommandResult } from "./commands.js";
import type { Issue } from "./issues.js";
import { idSchema, ipv4InterfaceSchema, switchportSchema, type NfgDocument } from "./schema.js";

export const BATCH_MAX_CHARS = 32_768;
export const BATCH_MAX_CHANGES = 32;

const target = { deviceId: idSchema };
const port = { ...target, portId: z.string().min(1).max(20) };
const changeSchema = z.discriminatedUnion("operation", [
  z.strictObject({ ...port, operation: z.literal("ipv4"), ipv4: ipv4InterfaceSchema.nullable() }),
  z.strictObject({ ...target, operation: z.literal("gateway"), gateway: z.string().max(15).nullable() }),
  z.strictObject({ ...port, operation: z.literal("switchport"), switchport: switchportSchema.nullable() }),
]);

const batchSchema = z.strictObject({
  version: z.literal(1),
  changes: z.array(changeSchema).min(1).max(BATCH_MAX_CHANGES),
});

export type ConfigurationBatchResult =
  | { ok: true; document: NfgDocument; warnings: Issue[]; count: number }
  | { ok: false; reason: "size" | "json" | "shape" }
  | { ok: false; reason: "command"; index: number; errors: readonly Issue[] };

/** Applique une liste bornée au seul document du projet. Le candidat n’est renvoyé que si le lot entier réussit. */
export function applyConfigurationBatch(original: NfgDocument, text: string): ConfigurationBatchResult {
  if (text.length > BATCH_MAX_CHARS) return { ok: false, reason: "size" };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, reason: "json" };
  }
  const parsed = batchSchema.safeParse(value);
  if (!parsed.success) return { ok: false, reason: "shape" };
  let document = original;
  const warnings: Issue[] = [];
  for (const [index, change] of parsed.data.changes.entries()) {
    let result: CommandResult;
    switch (change.operation) {
      case "ipv4":
        result = setInterfaceIpv4(document, change);
        break;
      case "gateway":
        result = setDefaultGateway(document, change);
        break;
      case "switchport":
        result = setSwitchport(document, change);
        break;
    }
    if (!result.ok) return { ok: false, reason: "command", index: index + 1, errors: result.errors };
    document = result.document;
    warnings.push(...result.warnings);
  }
  return { ok: true, document, warnings, count: parsed.data.changes.length };
}
