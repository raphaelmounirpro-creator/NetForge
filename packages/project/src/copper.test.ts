import { describe, expect, it } from "vitest";
import { CATALOG_VERSION, copperProfileOf, getModel } from "./catalog.js";
import { interpret, OPERATION_MODE, type CliMode } from "./cli.js";
import { connectDevices, connectPorts, setCopper } from "./commands.js";
import { cableSupports, crossingResolved, DEFAULT_COPPER, isCrossover, shieldingAllowed } from "./copper.js";
import { parseNfgValue } from "./io.js";
import type { Copper, NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

const codes = (result: { ok: boolean; errors?: Array<{ code: string }> }) => result.errors?.map((issue) => issue.code);
const importCodes = (value: unknown) => {
  const result = parseNfgValue(value);
  return result.ok ? [] : result.errors.map((issue) => issue.code);
};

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

const cable = (overrides: Partial<Copper>): Copper => ({ ...DEFAULT_COPPER, ...overrides });

describe("Câblage cuivre : profils des ports", () => {
  it("chaque port RJ45 a un profil ; switches en MDI-X, autres équipements en MDI ; matériel 10/100 sans croisement automatique", () => {
    for (const modelId of ["PC", "CLOUD-1", "S-24", "SC-24P", "AP-1", "R-200", "NG-100", "PC-100", "S-8", "S-24X"] as const) {
      for (const port of getModel(modelId).ports) {
        expect(port.medium === "rj45" ? port.copper : null, `${modelId} ${port.id}`).not.toBeUndefined();
        if (port.copper) expect(port.speedMbps).toBe(Math.max(...port.copper.speeds));
      }
    }
    expect(copperProfileOf("PC", "eth0")).toMatchObject({ mdi: "mdi", autoMdix: true, speeds: [10, 100, 1000] });
    expect(copperProfileOf("S-24", "ge1")).toMatchObject({ mdi: "mdi-x", autoMdix: true });
    expect(copperProfileOf("PC-100", "eth0")).toMatchObject({ mdi: "mdi", autoMdix: false, speeds: [10, 100], outOfSpec: "no-link" });
    expect(copperProfileOf("S-8", "fe8")).toMatchObject({ mdi: "mdi-x", autoMdix: false, speeds: [10, 100] });
    expect(copperProfileOf("S-24X", "te4")).toMatchObject({ mdi: "mdi-x", autoMdix: true, speeds: [100, 1000, 10000] });
    expect(copperProfileOf("S-24X", "ge24")?.speeds).toEqual([10, 100, 1000]);
    expect(copperProfileOf("OLT-16", "pon1")).toBeNull();
    expect(CATALOG_VERSION).toBeGreaterThanOrEqual(9);
  });

  it("règles du câble : croisement, catégories et longueurs exigées par chaque débit, blindage des catégories 7 et 7A", () => {
    expect([isCrossover(cable({ ends: ["T568A", "T568B"] })), isCrossover(cable({ ends: ["T568A", "T568A"] }))]).toEqual([true, false]);
    // 10GBASE-T : catégorie 6 jusqu'à 55 m, 6A jusqu'à 100 m, jamais en 5e.
    expect([55, 56].map((length) => cableSupports(cable({ category: "6", length }), 10000))).toEqual([true, false]);
    expect([100, 101].map((length) => cableSupports(cable({ category: "6A", length }), 10000))).toEqual([true, false]);
    expect(cableSupports(cable({ category: "5e", length: 1 }), 10000)).toBe(false);
    // 10, 100 et 1000 Mb/s : 100 m sur toutes les catégories modélisées.
    expect([100, 100.5].map((length) => cableSupports(cable({ category: "5e", length }), 1000))).toEqual([true, false]);
    expect(cableSupports(cable({ category: "5e", length: 100 }), 10)).toBe(true);
    expect([shieldingAllowed("7", "S/FTP"), shieldingAllowed("7A", "U/FTP"), shieldingAllowed("7", "U/UTP"), shieldingAllowed("6A", "U/UTP")]).toEqual([true, false, false, true]);
  });

  it("sans croisement automatique, il faut un nombre impair de croisements (câble croisé ou port MDI-X)", () => {
    const pc100 = copperProfileOf("PC-100", "eth0");
    const s8 = copperProfileOf("S-8", "fe1");
    const pc = copperProfileOf("PC", "eth0");
    if (!pc100 || !s8 || !pc) throw new Error("profil absent");
    const straight = cable({ ends: ["T568B", "T568B"] });
    const crossed = cable({ ends: ["T568A", "T568B"] });
    expect([crossingResolved(straight, pc100, s8), crossingResolved(crossed, pc100, s8)]).toEqual([true, false]);
    expect([crossingResolved(straight, pc100, pc100), crossingResolved(crossed, pc100, pc100)]).toEqual([false, true]);
    expect([crossingResolved(straight, s8, s8), crossingResolved(crossed, s8, s8)]).toEqual([false, true]);
    // Un port à croisement automatique s'adapte aux deux câbles.
    expect([crossingResolved(straight, pc100, pc), crossingResolved(crossed, pc100, pc)]).toEqual([true, true]);
  });
});

describe("Câblage cuivre : commandes", () => {
  it("choix automatique à la création : câble croisé entre deux ports identiques sans croisement automatique, 6A pour 10GBASE-T, rien sur une fibre", () => {
    let doc = projectWith(["pc1", "PC"], ["sw1", "S-24"], ["old1", "PC-100"], ["old2", "PC-100"], ["old3", "PC-100"], ["x1", "S-24X"], ["x2", "S-24X"], ["fe1", "S-8"], ["fe2", "S-8"]);
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "pc1", bDeviceId: "sw1" }));
    doc = expectOk(connectDevices(doc, { linkId: "l2", aDeviceId: "old1", bDeviceId: "old2" }));
    doc = expectOk(connectPorts(doc, { linkId: "l3", a: { deviceId: "x1", portId: "te1" }, b: { deviceId: "x2", portId: "te1" } }));
    doc = expectOk(connectPorts(doc, { linkId: "l4", a: { deviceId: "x1", portId: "te2" }, b: { deviceId: "sw1", portId: "ge2" } }));
    doc = expectOk(connectDevices(doc, { linkId: "l5", aDeviceId: "fe1", bDeviceId: "fe2" }));
    doc = expectOk(connectDevices(doc, { linkId: "l6", aDeviceId: "old3", bDeviceId: "fe1" }));
    const copper = Object.fromEntries(doc.topology.links.map((link) => [link.id, link.copper]));
    expect(copper).toEqual({
      l1: DEFAULT_COPPER,
      l2: cable({ ends: ["T568A", "T568B"] }),
      l3: cable({ category: "6A" }),
      l4: DEFAULT_COPPER,
      l5: cable({ ends: ["T568A", "T568B"] }),
      l6: DEFAULT_COPPER,
    });
    expect(validateDocument(doc)).toEqual([]);
    let optical = projectWith(["olt", "OLT-16"], ["odf", "ODF-12"]);
    optical = expectOk(connectPorts(optical, { linkId: "f1", a: { deviceId: "olt", portId: "pon1" }, b: { deviceId: "odf", portId: "f1" } }));
    expect(optical.topology.links[0]?.copper).toBeNull();
  });

  it("modifie un câble ; refuse une longueur hors bornes, un blindage inexistant, une fibre, un lien inconnu", () => {
    let doc = projectWith(["pc1", "PC"], ["sw1", "S-24"]);
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "pc1", bDeviceId: "sw1" }));
    const changed = expectOk(setCopper(doc, { linkId: "l1", copper: { category: "7", shielding: "S/FTP", ends: ["T568A", "T568B"], length: 120 } }));
    expect(changed.topology.links[0]?.copper).toEqual({ category: "7", shielding: "S/FTP", ends: ["T568A", "T568B"], length: 120 });
    expect(validateDocument(changed)).toEqual([]);
    expect(codes(setCopper(doc, { linkId: "l1", copper: cable({ length: 0.4 }) }))).toEqual(["link.invalid-copper-length"]);
    expect(codes(setCopper(doc, { linkId: "l1", copper: cable({ length: 301 }) }))).toEqual(["link.invalid-copper-length"]);
    expect(codes(setCopper(doc, { linkId: "l1", copper: cable({ category: "7A", shielding: "F/UTP" }) }))).toEqual(["link.copper-shielding"]);
    expect(codes(setCopper(doc, { linkId: "l9", copper: DEFAULT_COPPER }))).toEqual(["link.not-found"]);
    let optical = projectWith(["olt", "OLT-16"], ["odf", "ODF-12"]);
    optical = expectOk(connectPorts(optical, { linkId: "f1", a: { deviceId: "olt", portId: "pon1" }, b: { deviceId: "odf", portId: "f1" } }));
    expect(codes(setCopper(optical, { linkId: "f1", copper: DEFAULT_COPPER }))).toEqual(["link.copper-unexpected"]);
  });

  it("console : même document que le formulaire, brochage local appliqué à l'extrémité de l'équipement ; refus expliqués", () => {
    let base = projectWith(["pc1", "PC"], ["sw1", "S-24"], ["r1", "R-200"]);
    base = expectOk(connectDevices(base, { linkId: "l1", aDeviceId: "pc1", bDeviceId: "sw1" }));
    // Depuis SW1 (seconde extrémité de l1) : le brochage local T568A va à l'extrémité de SW1.
    const byConsole = session(base, "sw1", ["configure", "cable ge1 6a s/ftp T568A t568b 42,5", "end"]);
    const byForm = expectOk(setCopper(base, { linkId: "l1", copper: { category: "6A", shielding: "S/FTP", ends: ["T568B", "T568A"], length: 42.5 } }));
    expect(byConsole).toEqual(byForm);
    const config = { kind: "config" } as const;
    const refused = (line: string) => {
      const result = interpret(base, "sw1", config, line);
      return result.ok ? null : (result.error?.code ?? result.issues.map((issue) => issue.code).join(","));
    };
    expect(refused("cable ge1 8 U/UTP T568B T568B 2")).toBe("cli.unexpected-argument");
    expect(refused("cable ge1 6 UTP T568B T568B 2")).toBe("cli.unexpected-argument");
    expect(refused("cable ge1 6 U/UTP 568B T568B 2")).toBe("cli.unexpected-argument");
    expect(refused("cable ge1 6 U/UTP T568B T568B deux")).toBe("link.invalid-copper-length");
    expect(refused("cable ge99 6 U/UTP T568B T568B 2")).toBe("cli.unknown-port");
    expect(refused("cable ge1 6")).toBe("cli.missing-argument");
    const uncabled = interpret(base, "sw1", config, "cable ge2 6 U/UTP T568B T568B 2");
    expect(uncabled.ok && uncabled.edit ? codes(uncabled.edit(base)) : null).toEqual(["link.port-not-cabled"]);
    // Le routeur se configure aussi à la console ; un poste se règle par le formulaire ou l'autre extrémité.
    expect(interpret(base, "r1", OPERATION_MODE, "configure").ok).toBe(true);
    expect(interpret(base, "pc1", config, "cable eth0 6 U/UTP T568B T568B 2").ok).toBe(false);
  });
});

describe("Câblage cuivre : format v34", () => {
  it("migration v33 → v34 : câble par défaut sur chaque lien cuivre, rien sur une fibre, catalogue 9", () => {
    let doc = projectWith(["pc1", "PC"], ["sw1", "S-24"], ["olt", "OLT-16"], ["odf", "ODF-12"]);
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "pc1", bDeviceId: "sw1" }));
    doc = expectOk(connectPorts(doc, { linkId: "f1", a: { deviceId: "olt", portId: "pon1" }, b: { deviceId: "odf", portId: "f1" } }));
    const old = {
      ...doc,
      schemaVersion: 33,
      models: { catalog: 8 },
      topology: { ...doc.topology, links: doc.topology.links.map(({ copper: _copper, ...link }) => link) },
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
    expect(DEFAULT_COPPER).toEqual({ category: "6", shielding: "U/UTP", ends: ["T568B", "T568B"], length: 2 });
  });

  it("import : câble absent, câble sur une fibre ou blindage inexistant refusés", () => {
    let doc = projectWith(["pc1", "PC"], ["sw1", "S-24"], ["olt", "OLT-16"], ["odf", "ODF-12"]);
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "pc1", bDeviceId: "sw1" }));
    doc = expectOk(connectPorts(doc, { linkId: "f1", a: { deviceId: "olt", portId: "pon1" }, b: { deviceId: "odf", portId: "f1" } }));
    const withLink = (id: string, copper: Copper | null) => ({
      ...doc,
      topology: { ...doc.topology, links: doc.topology.links.map((link) => (link.id === id ? { ...link, copper } : link)) },
    });
    expect(importCodes(withLink("l1", null))).toEqual(["link.copper-missing"]);
    expect(importCodes(withLink("f1", DEFAULT_COPPER))).toEqual(["link.copper-unexpected"]);
    expect(importCodes(withLink("l1", cable({ category: "7", shielding: "U/UTP" })))).toEqual(["link.copper-shielding"]);
    expect(importCodes(withLink("l1", cable({ length: 1000 })))).toEqual(["import.schema"]);
  });
});
