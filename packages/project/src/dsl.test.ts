import { describe, expect, it } from "vitest";
import { getModel } from "./catalog.js";
import { addFault, connectDevices, connectPorts, setLine } from "./commands.js";
import { DEFAULT_LINE, dslTechnologyOf, lineAttenuationDb, lineLength } from "./dsl.js";
import { parseNfgValue } from "./io.js";
import type { CommandResult, NfgDocument } from "./index.js";
import { expectOk, projectWith } from "./test-helpers.js";
import { validateDocument } from "./validation.js";

/* Lignes téléphoniques et xDSL (phase 13, tranche 1, format v39, catalogue 14). */
const codes = (result: CommandResult) => (result.ok ? [] : result.errors.map((issue) => issue.code));

/** DSLAM1 dsl1 — l1 (ligne) — dsl0 BOX1 ; PC1 sur BOX1 lan1 (l2). */
function access(): NfgDocument {
  let doc = projectWith(["dslam1", "DSLAM-V24"], ["box1", "BOX-DSL"], ["pc1", "PC"]);
  doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "dslam1", bDeviceId: "box1" }));
  return expectOk(connectDevices(doc, { linkId: "l2", aDeviceId: "box1", bDeviceId: "pc1" }));
}

describe("Lignes téléphoniques", () => {
  it("DSLAM ADSL2+ et VDSL2, modem en pont : prises de ligne RJ11, technologies du catalogue", () => {
    expect(getModel("DSLAM-V24").ports.filter((port) => port.medium === "rj11")).toHaveLength(24);
    expect([dslTechnologyOf("DSLAM-A24"), dslTechnologyOf("DSLAM-V24"), dslTechnologyOf("BOX-DSL"), dslTechnologyOf("PC")]).toEqual(["adsl2+", "vdsl2", "vdsl2", null]);
    expect(getModel("BOX-DSL").ports.map((port) => `${port.id}:${port.medium}`)).toEqual(["dsl0:rj11", "lan1:rj45", "lan2:rj45", "lan3:rj45", "lan4:rj45"]);
  });

  it("raccordement : ligne de 1 km en 4/10 mm par défaut, entre deux prises RJ11 seulement ; longueurs modifiables, refus expliqués", () => {
    let doc = access();
    expect(doc.topology.links.map((link) => [link.id, link.endpoints.map((end) => `${end.deviceId}/${end.portId}`).join(" ↔ "), link.line, link.copper === null])).toEqual([
      ["l1", "dslam1/dsl1 ↔ box1/dsl0", DEFAULT_LINE, true],
      ["l2", "box1/lan1 ↔ pc1/eth0", null, false],
    ]);
    expect(validateDocument(doc)).toEqual([]);
    doc = expectOk(setLine(doc, { linkId: "l1", line: { length04: 698, length06: 340 } }));
    const line = doc.topology.links[0]?.line;
    expect(line && [lineLength(line), lineAttenuationDb(line)]).toEqual([1038, (698 * 15 + 340 * 10.5) / 1000]);
    expect(codes(setLine(doc, { linkId: "l1", line: { length04: 0, length06: 0 } }))).toEqual(["link.invalid-line"]);
    expect(codes(setLine(doc, { linkId: "l1", line: { length04: 9000, length06: 0 } }))).toEqual(["link.invalid-line"]);
    expect(codes(setLine(doc, { linkId: "l2", line: DEFAULT_LINE }))).toEqual(["link.line-unexpected"]);
    expect(codes(connectPorts(doc, { linkId: "l3", a: { deviceId: "dslam1", portId: "dsl2" }, b: { deviceId: "box1", portId: "lan2" } }))).toEqual(["link.incompatible-media"]);
  });

  it("ligne coupée : position obligatoire et dans la longueur de la ligne, seulement sur une ligne", () => {
    const doc = access();
    const onLine = { kind: "link", linkId: "l1" } as const;
    expect(expectOk(addFault(doc, { id: "d1", kind: "line-cut", target: onLine, extraLoss: null, positionM: 400 })).faults).toHaveLength(1);
    expect(codes(addFault(doc, { id: "d1", kind: "line-cut", target: onLine, extraLoss: null }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "line-cut", target: onLine, extraLoss: null, positionM: 1500 }))).toEqual(["fault.position-out-of-range"]);
    expect(codes(addFault(doc, { id: "d1", kind: "line-cut", target: { kind: "link", linkId: "l2" }, extraLoss: null, positionM: 1 }))).toEqual(["fault.invalid-target"]);
  });

  it("import : prise RJ11 sans ligne refusée ; migration v38 → v39 sans ligne, catalogue 14", () => {
    const doc = access();
    const broken = parseNfgValue({ ...doc, topology: { ...doc.topology, links: doc.topology.links.map((link) => (link.id === "l1" ? { ...link, line: null } : link)) } });
    expect(broken.ok ? [] : broken.errors.map((issue) => issue.code)).toEqual(["link.line-missing"]);
    const plain = projectWith(["sw1", "S-24"], ["pc1", "PC"]);
    const linked = expectOk(connectDevices(plain, { linkId: "l1", aDeviceId: "sw1", bDeviceId: "pc1" }));
    const old = { ...linked, schemaVersion: 38, models: { catalog: 13 }, topology: { ...linked.topology, links: linked.topology.links.map(({ line: _line, ...link }) => link) } };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(linked);
  });
});
