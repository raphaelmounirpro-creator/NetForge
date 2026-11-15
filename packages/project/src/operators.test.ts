import { describe, expect, it } from "vitest";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { cloudCanEdit } from "./cloud.js";
import { setCloudController, setCloudOperator, setCloudOrganization } from "./commands.js";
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
  const doc = expectOk(setCloudOrganization(projectWith(["cloud", "CLOUD-1"]), { name: "Lycée Pasteur" }));
  return expectOk(setCloudController(doc, { deviceId: "cloud" }));
}

describe("Cloud Manager : opérateurs et rôles", () => {
  it("sans opérateur, tout le monde administre ; ensuite seul un administrateur déclaré peut modifier", () => {
    let doc = base();
    expect(cloudCanEdit(doc.cloud, null)).toBe(true);
    doc = expectOk(setCloudOperator(doc, { name: "mme.martin", role: "admin" }));
    doc = expectOk(setCloudOperator(doc, { name: "stagiaire", role: "read-only" }));
    expect(doc.cloud?.operators).toEqual([
      { name: "mme.martin", role: "admin" },
      { name: "stagiaire", role: "read-only" },
    ]);
    expect([cloudCanEdit(doc.cloud, "mme.martin"), cloudCanEdit(doc.cloud, "stagiaire"), cloudCanEdit(doc.cloud, null), cloudCanEdit(doc.cloud, "inconnu")]).toEqual([true, false, false, false]);
    expect(validateDocument(doc)).toEqual([]);
  });

  it("garde toujours un administrateur ; refuse un nom invalide, un rôle inconnu, le retrait d'un opérateur absent", () => {
    const doc = base();
    expect(codes(setCloudOperator(doc, { name: "stagiaire", role: "read-only" }))).toEqual(["operator.last-admin"]);
    const admin = expectOk(setCloudOperator(doc, { name: "mme.martin", role: "admin" }));
    const both = expectOk(setCloudOperator(admin, { name: "stagiaire", role: "read-only" }));
    expect(codes(setCloudOperator(both, { name: "mme.martin", role: "read-only" }))).toEqual(["operator.last-admin"]);
    expect(codes(setCloudOperator(both, { name: "mme.martin", role: null }))).toEqual(["operator.last-admin"]);
    // Le dernier opérateur peut partir : on revient à « tout le monde administre ».
    expect(expectOk(setCloudOperator(admin, { name: "mme.martin", role: null })).cloud?.operators).toEqual([]);
    expect(codes(setCloudOperator(doc, { name: "1abc", role: "admin" }))).toEqual(["operator.invalid"]);
    expect(codes(setCloudOperator(doc, { name: "bob", role: "superviseur" }))).toEqual(["operator.invalid"]);
    expect(codes(setCloudOperator(doc, { name: "bob", role: null }))).toEqual(["operator.unknown"]);
  });

  it("console : même document que les formulaires, configuration rejouable ; migration v30 → v31", () => {
    const byConsole = session(base(), "cloud", ["configure", "operator mme.martin admin", "operator stagiaire read-only", "end"]);
    let byForms = expectOk(setCloudOperator(base(), { name: "mme.martin", role: "admin" }));
    byForms = expectOk(setCloudOperator(byForms, { name: "stagiaire", role: "read-only" }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    const replayed = session(projectWith(["cloud", "CLOUD-1"]), "cloud", configurationCommands(byConsole, "cloud"));
    expect(replayed.cloud).toEqual(byConsole.cloud);
    const legacy = projectWith(["pc1", "PC"]);
    const old = { ...legacy, schemaVersion: 30, models: { catalog: 8 }, cloud: { organization: "Lycée", controller: null, sites: [], users: [], policies: [], firmware: {}, inventory: [] } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document.cloud?.operators).toEqual([]);
  });
});

describe("Console : diagnostic", () => {
  it("ping accepté sur un switch géré, un point d'accès et le contrôleur (le moteur refuse un switch non géré)", () => {
    const doc = projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"], ["ap1", "AP-1"]);
    for (const deviceId of ["sw1", "ap1", "cloud"]) {
      const result = interpret(doc, deviceId, OPERATION_MODE, "ping 192.168.10.1 -n 2");
      expect(result.ok && result.request).toEqual({ kind: "ping", destination: "192.168.10.1", count: 2 });
    }
  });
});
