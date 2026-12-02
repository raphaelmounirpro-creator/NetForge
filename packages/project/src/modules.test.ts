import { describe, expect, it } from "vitest";
import { devicePoeBudget, getModel } from "./catalog.js";
import { connectPorts, setCampusHardware, setFiber, setModule } from "./commands.js";
import { parseNfgValue } from "./io.js";
import { effectiveMedium, effectiveSpeed, hotSwappable, MODULES } from "./modules.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

/* Modules SFP et fibre Ethernet (phase 12, tranche 5, format v38, catalogue 13). */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));
const device = (doc: NfgDocument, id: string) => {
  const found = doc.topology.devices.find((item) => item.id === id);
  if (!found) throw new Error(`équipement ${id} absent`);
  return found;
};

describe("Modules : emplacements et support effectif", () => {
  it("valide la baie Campus, la compatibilité des transceivers et le budget choisi", () => {
    const doc = projectWith(["sw1", "CAMPUS-M-48PXG"], ["sw2", "CAMPUS-M-24T"]);
    expect(codes(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: "QSFP+-LR4" }))).toEqual(["module.not-a-cage"]);
    expect(codes(setCampusHardware(doc, { deviceId: "sw2", bay: "2Q", poeSupply: undefined }))).toEqual(["device.unsupported-bay"]);
    expect(codes(setCampusHardware(doc, { deviceId: "sw2", bay: "4G", poeSupply: "dc-2" }))).toEqual(["device.unsupported-power-supply"]);

    const equipped = expectOk(setCampusHardware(doc, { deviceId: "sw1", bay: "2Q", poeSupply: "dc-2" }));
    expect(devicePoeBudget(device(equipped, "sw1"))).toBe(970);
    expect(codes(setModule(equipped, { deviceId: "sw1", portId: "sfp3", module: "QSFP+-LR4" }))).toEqual(["module.not-a-cage"]);
    expect(codes(setModule(equipped, { deviceId: "sw1", portId: "sfp1", module: "SFP28-LR" }))).toEqual(["module.unsupported"]);

    const ready = expectOk(setModule(equipped, { deviceId: "sw1", portId: "sfp1", module: "QSFP+-LR4" }));
    expect(effectiveSpeed(device(ready, "sw1"), "sfp1")).toBe(40000);
    expect(codes(setCampusHardware(ready, { deviceId: "sw1", bay: "2Y", poeSupply: "dc-2" }))).toEqual(["module.unsupported"]);
    expect(parseNfgValue(ready)).toMatchObject({ ok: true, document: ready });
  });

  it("le Campus 2Y accepte les modules de 1, 10 et 25 Gb/s sur deux emplacements", () => {
    const doc = projectWith(["sw1", "CAMPUS-24PXG-2Y"], ["sw2", "CAMPUS-48PXG-4X"]);
    const first = expectOk(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: "SFP-SX" }));
    const second = expectOk(setModule(first, { deviceId: "sw1", portId: "sfp2", module: "SFP+-SR" }));
    const upgraded = expectOk(setModule(second, { deviceId: "sw1", portId: "sfp1", module: "SFP28-SR" }));
    expect(effectiveSpeed(device(upgraded, "sw1"), "sfp1")).toBe(25000);
    expect(effectiveSpeed(device(upgraded, "sw1"), "sfp2")).toBe(10000);
    expect(codes(setModule(doc, { deviceId: "sw1", portId: "sfp3", module: "SFP-SX" }))).toEqual(["module.not-a-cage"]);
    expect(codes(setModule(doc, { deviceId: "sw2", portId: "sfp1", module: "SFP28-SR" }))).toEqual(["module.unsupported"]);
  });

  it("S-24S à quatre emplacements remplaçables à chaud, R-300 à deux emplacements qui ne le sont pas ; support et débit du module inséré", () => {
    expect(getModel("S-24S").ports.filter((port) => port.medium === "sfp").map((port) => port.id)).toEqual(["sfp1", "sfp2", "sfp3", "sfp4"]);
    let doc = projectWith(["sw1", "S-24S"], ["r1", "R-300"]);
    expect([hotSwappable(device(doc, "sw1")), hotSwappable(device(doc, "r1"))]).toEqual([true, false]);
    expect([effectiveMedium(device(doc, "sw1"), "sfp1"), effectiveSpeed(device(doc, "sw1"), "sfp1")]).toEqual([null, 0]);
    doc = expectOk(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: "SFP+-SR" }));
    doc = expectOk(setModule(doc, { deviceId: "sw1", portId: "sfp2", module: "SFP-T" }));
    expect([effectiveMedium(device(doc, "sw1"), "sfp1"), effectiveSpeed(device(doc, "sw1"), "sfp1")]).toEqual(["fiber", 10000]);
    expect([effectiveMedium(device(doc, "sw1"), "sfp2"), effectiveSpeed(device(doc, "sw1"), "sfp2")]).toEqual(["rj45", 1000]);
    expect(MODULES["SFP-T"].kind === "copper" && MODULES["SFP-T"].copper.speeds).toEqual([1000]);
    expect(codes(setModule(doc, { deviceId: "sw1", portId: "ge1", module: "SFP-T" }))).toEqual(["module.not-a-cage"]);
  });

  it("le Campus 4G accepte un SFP gigabit et refuse un SFP+ 10 Gb/s", () => {
    const doc = projectWith(["sw1", "CAMPUS-24P-4G"]);
    const configured = expectOk(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: "SFP-SX" }));
    expect(effectiveSpeed(device(configured, "sw1"), "sfp1")).toBe(1000);
    expect(codes(setModule(configured, { deviceId: "sw1", portId: "sfp1", module: "SFP+-SR" }))).toEqual(["module.unsupported"]);
  });

  it("raccordement : fibre multimode OM3 entre deux modules multimodes, fibre monomode par défaut sinon, câble cuivre sur un module SFP-T ; emplacement vide refusé", () => {
    let doc = projectWith(["sw1", "S-24S"], ["sw2", "S-24S"], ["pc1", "PC"]);
    expect(codes(connectPorts(doc, { linkId: "l1", a: { deviceId: "sw1", portId: "sfp1" }, b: { deviceId: "sw2", portId: "sfp1" } }))).toEqual(["module.missing"]);
    for (const id of ["sw1", "sw2"]) doc = expectOk(setModule(doc, { deviceId: id, portId: "sfp1", module: "SFP-SX" }));
    for (const id of ["sw1", "sw2"]) doc = expectOk(setModule(doc, { deviceId: id, portId: "sfp2", module: "SFP-LX" }));
    doc = expectOk(setModule(doc, { deviceId: "sw1", portId: "sfp3", module: "SFP-T" }));
    doc = expectOk(connectPorts(doc, { linkId: "l1", a: { deviceId: "sw1", portId: "sfp1" }, b: { deviceId: "sw2", portId: "sfp1" } }));
    doc = expectOk(connectPorts(doc, { linkId: "l2", a: { deviceId: "sw1", portId: "sfp2" }, b: { deviceId: "sw2", portId: "sfp2" } }));
    doc = expectOk(connectPorts(doc, { linkId: "l3", a: { deviceId: "sw1", portId: "sfp3" }, b: { deviceId: "pc1", portId: "eth0" } }));
    expect(doc.topology.links.map((link) => [link.id, link.fiber?.type ?? null, link.copper ? "cuivre" : null])).toEqual([
      ["l1", "OM3", null],
      ["l2", "G.657.A2", null],
      ["l3", null, "cuivre"],
    ]);
    expect(validateDocument(doc)).toEqual([]);
    // Le câble branché doit rester compatible : un module cuivre à la place d'un module optique est refusé.
    expect(codes(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: "SFP-T" }))).toEqual(["link.incompatible-media"]);
    expect(codes(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: null }))).toEqual(["module.missing"]);
    // Un autre module optique se met à la place (l'incompatibilité éventuelle relève de la couche physique).
    expect(expectOk(setModule(doc, { deviceId: "sw1", portId: "sfp1", module: "SFP+-SR" })).topology.devices[0]?.modules["sfp1"]).toBe("SFP+-SR");
  });

  it("fibre multimode réservée aux liens Ethernet optiques : refusée dans le réseau FTTH", () => {
    let doc = projectWith(["olt1", "OLT-16"], ["odf1", "ODF-12"]);
    doc = expectOk(connectPorts(doc, { linkId: "f1", a: { deviceId: "olt1", portId: "pon1" }, b: { deviceId: "odf1", portId: "f1" } }));
    expect(codes(setFiber(doc, { linkId: "f1", fiber: { length: 20, type: "OM3", cable: "short" } }))).toEqual(["link.multimode-ftth"]);
  });

  it("migration v37 → v38 : aucun module inséré, catalogue 13", () => {
    const doc = projectWith(["sw1", "S-24"]);
    const old = { ...doc, schemaVersion: 37, models: { catalog: 12 }, topology: { ...doc.topology, devices: doc.topology.devices.map(({ modules: _modules, ...item }) => item) } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
  });
});
