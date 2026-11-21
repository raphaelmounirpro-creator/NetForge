import { describe, expect, it } from "vitest";
import { CATALOG_VERSION, getModel, isPassiveCopper, passThroughPort } from "./catalog.js";
import { connectDevices, connectPorts, setLinkLabel, setPortLabel, setStp } from "./commands.js";
import { copperChain, DEFAULT_COPPER } from "./copper.js";
import { parseNfgValue } from "./io.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

/*
 * Brassage (phase 12, tranche 3, format v36, catalogue 11) : panneau de
 * brassage PP-24, prise murale PM-2, étiquettes des câbles et des ports.
 */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));

/** SW1 ge1 — PP1 p1/r1 — PM1 r1/p1 — PC1, raccordés automatiquement. */
function installation(): NfgDocument {
  let doc = projectWith(["sw1", "S-24"], ["pp1", "PP-24"], ["pm1", "PM-2"], ["pc1", "PC"]);
  doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "sw1", bDeviceId: "pp1" }));
  doc = expectOk(connectDevices(doc, { linkId: "l2", aDeviceId: "pp1", bDeviceId: "pm1" }));
  return expectOk(connectDevices(doc, { linkId: "l3", aDeviceId: "pm1", bDeviceId: "pc1" }));
}

describe("Brassage : panneau et prise", () => {
  it("prises avant RJ45 et raccordements arrière autodénudants, reliés broche à broche ; équipements passifs", () => {
    expect(CATALOG_VERSION).toBeGreaterThanOrEqual(11);
    const panel = getModel("PP-24");
    expect([panel.kind, panel.ports.length, panel.ports.filter((port) => port.medium === "rj45").length, panel.ports.filter((port) => port.medium === "idc").length]).toEqual(["patch-panel", 48, 24, 24]);
    expect(getModel("PM-2").ports.map((port) => `${port.id}:${port.medium}`)).toEqual(["p1:rj45", "p2:rj45", "r1:idc", "r2:idc"]);
    expect([passThroughPort("PP-24", "p12"), passThroughPort("PP-24", "r12"), passThroughPort("PM-2", "p2"), passThroughPort("S-24", "ge1")]).toEqual(["r12", "p12", "r2", null]);
    expect([isPassiveCopper("patch-panel"), isPassiveCopper("outlet"), isPassiveCopper("odf"), isPassiveCopper("switch")]).toEqual([true, true, false, false]);
  });

  it("raccordement automatique : cordon en façade, lien permanent à l'arrière dans le prolongement, câble cuivre sur chacun ; cordon refusé sur un raccordement arrière", () => {
    const doc = installation();
    expect(doc.topology.links.map((link) => [link.id, link.endpoints.map((end) => `${end.deviceId}/${end.portId}`).join(" ↔ "), link.copper?.length, link.label])).toEqual([
      ["l1", "sw1/ge1 ↔ pp1/p1", DEFAULT_COPPER.length, null],
      ["l2", "pp1/r1 ↔ pm1/r1", DEFAULT_COPPER.length, null],
      ["l3", "pm1/p1 ↔ pc1/eth0", DEFAULT_COPPER.length, null],
    ]);
    expect(validateDocument(doc)).toEqual([]);
    let other = projectWith(["pc1", "PC"], ["pp1", "PP-24"]);
    expect(codes(connectPorts(other, { linkId: "l1", a: { deviceId: "pc1", portId: "eth0" }, b: { deviceId: "pp1", portId: "r1" } }))).toEqual(["link.incompatible-media"]);
    other = expectOk(connectPorts(other, { linkId: "l1", a: { deviceId: "pc1", portId: "eth0" }, b: { deviceId: "pp1", portId: "p1" } }));
    expect(other.topology.links[0]?.copper).not.toBeNull();
  });

  it("chaîne d'un câble : prolongée à travers panneau et prise, tronçons dans l'ordre et ports extrêmes, quel que soit le câble choisi", () => {
    const doc = installation();
    for (const linkId of ["l1", "l2", "l3"]) {
      const chain = copperChain(doc, linkId);
      expect(chain?.segments.map((segment) => [segment.link.id, segment.reversed]), linkId).toEqual([
        ["l1", false],
        ["l2", false],
        ["l3", false],
      ]);
      expect(chain?.ends).toEqual([
        { deviceId: "sw1", portId: "ge1" },
        { deviceId: "pc1", portId: "eth0" },
      ]);
    }
  });

  it("boucle de switches à travers un panneau : signalée comme une boucle directe", () => {
    let doc = projectWith(["sw1", "S-24"], ["pp1", "PP-24"], ["pm1", "PM-2"], ["sw2", "S-24"]);
    for (const id of ["sw1", "sw2"]) doc = expectOk(setStp(doc, { deviceId: id, enabled: false, priority: 32768 }));
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "sw1", bDeviceId: "pp1" }));
    doc = expectOk(connectDevices(doc, { linkId: "l2", aDeviceId: "pp1", bDeviceId: "pm1" }));
    doc = expectOk(connectDevices(doc, { linkId: "l3", aDeviceId: "pm1", bDeviceId: "sw2" }));
    expect(validateDocument(doc)).toEqual([]);
    doc = expectOk(connectDevices(doc, { linkId: "l4", aDeviceId: "sw1", bDeviceId: "sw2" }));
    expect(validateDocument(doc).map((issue) => issue.code)).toEqual(["topology.switch-loop"]);
  });
});

describe("Brassage : étiquettes (format v36)", () => {
  it("étiquette d'un câble et des ports : enregistrées sans espaces superflus, retirées si vides ; refus expliqués", () => {
    let doc = installation();
    doc = expectOk(setLinkLabel(doc, { linkId: "l2", label: "  B1-12  " }));
    doc = expectOk(setPortLabel(doc, { deviceId: "pp1", portId: "p1", label: "B1-12" }));
    doc = expectOk(setPortLabel(doc, { deviceId: "pm1", portId: "p1", label: "Bureau 12 / A" }));
    expect([doc.topology.links[1]?.label, doc.topology.devices.find((device) => device.id === "pp1")?.portLabels]).toEqual(["B1-12", { p1: "B1-12" }]);
    doc = expectOk(setPortLabel(doc, { deviceId: "pp1", portId: "p1", label: " " }));
    expect(doc.topology.devices.find((device) => device.id === "pp1")?.portLabels).toEqual({});
    expect(codes(setLinkLabel(doc, { linkId: "l2", label: "x".repeat(25) }))).toEqual(["label.invalid"]);
    expect(codes(setLinkLabel(doc, { linkId: "l2", label: "B1\u000712" }))).toEqual(["label.invalid"]);
    expect(codes(setPortLabel(doc, { deviceId: "pp1", portId: "p99", label: "X" }))).toEqual(["label.unknown-port"]);
    expect(codes(setLinkLabel(doc, { linkId: "l9", label: "X" }))).toEqual(["link.not-found"]);
    // À l'import : étiquette d'un port inexistant refusée.
    const broken = { ...doc, topology: { ...doc.topology, devices: doc.topology.devices.map((device) => (device.id === "pp1" ? { ...device, portLabels: { p99: "X" } } : device)) } };
    const imported = parseNfgValue(broken);
    expect(imported.ok ? [] : imported.errors.map((issue) => issue.code)).toEqual(["label.unknown-port"]);
  });

  it("migration v35 → v36 : aucune étiquette, catalogue 11", () => {
    let doc = projectWith(["sw1", "S-24"], ["pc1", "PC"]);
    doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "sw1", bDeviceId: "pc1" }));
    const old = {
      ...doc,
      schemaVersion: 35,
      models: { catalog: 10 },
      topology: {
        devices: doc.topology.devices.map(({ portLabels: _labels, ...device }) => device),
        links: doc.topology.links.map(({ label: _label, ...link }) => link),
      },
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
  });
});
