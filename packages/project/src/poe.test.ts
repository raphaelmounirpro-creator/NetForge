import { describe, expect, it } from "vitest";
import { CATALOG_VERSION, getModel, POE_CLASS_PSE_W, poeDemandW } from "./catalog.js";
import { configurationCommands, interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { claimCloudDevice, setCloudController, setCloudOrganization, setCloudPortState, setCloudSite } from "./commands.js";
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

/** Contrôleur, switch géré SW1 (NFS-0000-0001) et point d'accès AP1 (NFS-0000-0002), tous deux revendiqués dans Lyon. */
function base(): NfgDocument {
  let doc = projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"], ["ap1", "AP-1"]);
  doc = expectOk(setCloudOrganization(doc, { name: "Lycée Pasteur" }));
  doc = expectOk(setCloudController(doc, { deviceId: "cloud" }));
  doc = expectOk(setCloudSite(doc, { name: "Lyon", present: true }));
  doc = expectOk(claimCloudDevice(doc, { serial: "NFS-0000-0001", site: "Lyon" }));
  return expectOk(claimCloudDevice(doc, { serial: "NFS-0000-0002", site: "Lyon" }));
}

describe("PoE : modèles", () => {
  it("le switch géré est une source de 60 W, le point d'accès un équipement de classe 4 (30 W réservés à la source)", () => {
    expect(getModel("SC-24P").poeBudgetW).toBe(60);
    expect([poeDemandW("AP-1"), poeDemandW("PC"), poeDemandW("S-24")]).toEqual([30, null, null]);
    // Valeurs de la table 33-9 (classes 0 à 4) : puissance maximale réservée par la source.
    expect(POE_CLASS_PSE_W).toEqual({ 0: 15.4, 1: 4, 2: 7, 3: 15.4, 4: 30 });
  });
});

describe("Cloud Manager : état des ports", () => {
  it("désactive et réactive un port, coupe le PoE ; listes dans l'ordre des ports, sans doublon", () => {
    let doc = expectOk(setCloudPortState(base(), { serial: "NFS-0000-0001", portId: "ge5", enabled: false }));
    doc = expectOk(setCloudPortState(doc, { serial: "NFS-0000-0001", portId: "ge2", enabled: false }));
    doc = expectOk(setCloudPortState(doc, { serial: "NFS-0000-0001", portId: "ge2", enabled: false }));
    doc = expectOk(setCloudPortState(doc, { serial: "nfs-0000-0001", portId: "ge10", poe: false }));
    expect(doc.cloud?.inventory[0]).toMatchObject({ disabledPorts: ["ge2", "ge5"], poeOff: ["ge10"] });
    doc = expectOk(setCloudPortState(doc, { serial: "NFS-0000-0001", portId: "ge2", enabled: true, poe: false }));
    expect(doc.cloud?.inventory[0]).toMatchObject({ disabledPorts: ["ge5"], poeOff: ["ge2", "ge10"] });
    expect(validateDocument(doc)).toEqual([]);
  });

  it("refuse : PoE sur un équipement qui n'en fournit pas, port inconnu, équipement non revendiqué", () => {
    const doc = base();
    expect(codes(setCloudPortState(doc, { serial: "NFS-0000-0002", portId: "eth0", poe: false }))).toEqual(["poe.not-supported"]);
    expect(codes(setCloudPortState(doc, { serial: "NFS-0000-0001", portId: "ge99", enabled: false }))).toEqual(["config.unknown-port"]);
    expect(codes(setCloudPortState(doc, { serial: "NFS-0000-0009", portId: "ge1", enabled: false }))).toEqual(["cloud.not-claimed"]);
    // Le port du point d'accès peut être désactivé.
    expect(setCloudPortState(doc, { serial: "NFS-0000-0002", portId: "eth0", enabled: false }).ok).toBe(true);
  });

  it("console : même document que les formulaires, configuration rejouable ; migration v27 → v28", () => {
    const lines = ["configure", "cloud-port NFS-0000-0001 ge5 disable", "cloud-port NFS-0000-0001 ge2 poe off", "end"];
    const byConsole = session(base(), "cloud", lines);
    let byForms = expectOk(setCloudPortState(base(), { serial: "NFS-0000-0001", portId: "ge5", enabled: false }));
    byForms = expectOk(setCloudPortState(byForms, { serial: "NFS-0000-0001", portId: "ge2", poe: false }));
    expect(byConsole.cloud).toEqual(byForms.cloud);
    expect(configurationCommands(byConsole, "cloud")).toEqual(expect.arrayContaining(["cloud-port NFS-0000-0001 ge5 disable", "cloud-port NFS-0000-0001 ge2 poe off"]));
    const replayed = session(projectWith(["cloud", "CLOUD-1"], ["sw1", "SC-24P"], ["ap1", "AP-1"]), "cloud", configurationCommands(byConsole, "cloud"));
    expect(replayed.cloud).toEqual(byConsole.cloud);
    const refused = interpret(byConsole, "cloud", { kind: "config" }, "cloud-port NFS-0000-0001 ge2 poe peut-être");
    expect(refused.ok).toBe(false);
    for (const deviceId of ["sw1", "ap1"]) {
      const show = interpret(byConsole, deviceId, OPERATION_MODE, "show poe");
      expect(show.ok && show.request).toEqual({ kind: "show-poe" });
    }
    const legacy = projectWith(["pc1", "PC"]);
    const old = {
      ...legacy,
      schemaVersion: 27,
      models: { catalog: 6 },
      cloud: { organization: "Lycée", controller: null, sites: [{ name: "Lyon", ssids: [] }], users: [], inventory: [{ serial: "NFS-0000-0001", site: "Lyon", ports: {} }] },
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && [migrated.document.cloud?.inventory, migrated.document.models.catalog]).toEqual([[{ serial: "NFS-0000-0001", site: "Lyon", ports: {}, disabledPorts: [], poeOff: [] }], CATALOG_VERSION]);
  });
});
