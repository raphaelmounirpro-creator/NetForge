import { describe, expect, it } from "vitest";
import { CATALOG_VERSION, firmwareOf } from "./catalog.js";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { setCloudController, setCloudFirmware, setCloudOrganization } from "./commands.js";
import { parseNfgValue } from "./io.js";
import type { NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

const codes = (result: { ok: boolean; errors?: Array<{ code: string }> }) => result.errors?.map((issue) => issue.code);

function session(doc: NfgDocument, deviceId: string, lines: readonly string[]): NfgDocument {
  let mode: CliMode = OPERATION_MODE;
  let current = doc;
  for (const line of lines) {
    const result = interpret(current, deviceId, mode, line);
    mode = result.mode;
    if (!result.ok) throw new Error(`refus : ${line} ${JSON.stringify(result.error ?? result.issues)}`);
    if (result.edit) current = expectOk(result.edit(current));
  }
  return current;
}

function base(): NfgDocument {
  let doc = projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"]);
  doc = expectOk(setCloudOrganization(doc, { name: "Lycée Pasteur" }));
  return expectOk(setCloudController(doc, { deviceId: "cloud" }));
}

describe("Micrologiciels fictifs", () => {
  it("les modèles gérés ont un micrologiciel d'usine et des versions disponibles ; les autres n'en ont pas", () => {
    expect(firmwareOf("SC-24P")).toEqual({ factory: "1.0.0", available: ["1.0.0", "1.1.0", "1.2.0"] });
    expect(firmwareOf("AP-1")?.factory).toBe("1.0.0");
    expect([firmwareOf("S-24"), firmwareOf("PC"), firmwareOf("CLOUD-1")]).toEqual([null, null, null]);
  });

  it("fixe, remplace et retire la version cible d'un modèle ; refuse une version absente ou un modèle non géré", () => {
    let doc = expectOk(setCloudFirmware(base(), { model: "SC-24P", version: "1.1.0" }));
    doc = expectOk(setCloudFirmware(doc, { model: "SC-24P", version: "1.2.0" }));
    doc = expectOk(setCloudFirmware(doc, { model: "AP-1", version: "1.1.0" }));
    expect(doc.cloud?.firmware).toEqual({ "SC-24P": "1.2.0", "AP-1": "1.1.0" });
    expect(validateDocument(doc)).toEqual([]);
    expect(expectOk(setCloudFirmware(doc, { model: "SC-24P", version: null })).cloud?.firmware).toEqual({ "AP-1": "1.1.0" });
    expect(codes(setCloudFirmware(doc, { model: "SC-24P", version: "9.9.9" }))).toEqual(["firmware.invalid"]);
    expect(codes(setCloudFirmware(doc, { model: "S-24", version: "1.0.0" }))).toEqual(["firmware.invalid"]);
    expect(codes(setCloudFirmware(doc, { model: "INCONNU", version: "1.0.0" }))).toEqual(["firmware.invalid"]);
  });

  it("console : même document que les formulaires, configuration rejouable ; migration v29 → v30", () => {
    const byConsole = session(base(), "cloud", ["configure", "firmware sc-24p 1.2.0", "firmware AP-1 1.1.0", "firmware AP-1 default", "end"]);
    const byForms = expectOk(setCloudFirmware(base(), { model: "SC-24P", version: "1.2.0" }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    expect(configurationCommands(byConsole, "cloud")).toContain("firmware SC-24P 1.2.0");
    const replayed = session(projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"]), "cloud", configurationCommands(byConsole, "cloud"));
    expect(replayed.cloud).toEqual(byConsole.cloud);
    const legacy = projectWith(["pc1", "PC"]);
    const old = { ...legacy, schemaVersion: 29, models: { catalog: 7 }, cloud: { organization: "Lycée", controller: null, sites: [], users: [], policies: [], inventory: [] } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && [migrated.document.cloud?.firmware, migrated.document.models.catalog]).toEqual([{}, CATALOG_VERSION]);
  });
});
