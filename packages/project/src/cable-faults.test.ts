import { describe, expect, it } from "vitest";
import { interpret, OPERATION_MODE } from "./cli.js";
import { addFault, connectDevices, connectPorts, disconnect, replaceCopperCable, setCopper } from "./commands.js";
import { COPPER_FAULT_PARAMETERS, DEFAULT_COPPER, faultParametersValid } from "./copper.js";
import { parseNfgValue } from "./io.js";
import { COPPER_FAULT_KINDS, type NfgDocument } from "./schema.js";
import { expectOk, projectWith } from "./test-helpers.js";

/*
 * Défauts de paires des câbles cuivre (phase 12, tranche 2, format v35) :
 * l1 = PC1 eth0 ↔ SW1 ge1 (cuivre, 2 m par défaut), f1 = OLT pon1 ↔ ODF f1 (fibre).
 */
function base(): NfgDocument {
  let doc = projectWith(["pc1", "PC"], ["sw1", "S-24"], ["olt", "OLT-16"], ["odf", "ODF-12"]);
  doc = expectOk(connectDevices(doc, { linkId: "l1", aDeviceId: "pc1", bDeviceId: "sw1" }));
  doc = expectOk(connectPorts(doc, { linkId: "f1", a: { deviceId: "olt", portId: "pon1" }, b: { deviceId: "odf", portId: "f1" } }));
  return expectOk(setCopper(doc, { linkId: "l1", copper: { ...DEFAULT_COPPER, length: 20 } }));
}

const onL1 = { kind: "link", linkId: "l1" } as const;
const codes = (result: ReturnType<typeof addFault>) => (result.ok ? [] : result.errors.map((issue) => issue.code));

describe("Défauts de paires : format v35", () => {
  it("chaque type de défaut cuivre prend ses paramètres (paire, seconde paire, extrémité, position) ; enregistrés tels quels", () => {
    expect(COPPER_FAULT_KINDS).toEqual(["pair-open", "pair-short", "pair-reversed", "pairs-crossed", "split-pair", "crushed"]);
    let doc = base();
    doc = expectOk(addFault(doc, { id: "d1", kind: "pair-open", target: onL1, extraLoss: null, pair: "brown", positionM: 12 }));
    doc = expectOk(addFault(doc, { id: "d2", kind: "pair-short", target: onL1, extraLoss: null, pair: "blue", positionM: 5 }));
    doc = expectOk(addFault(doc, { id: "d3", kind: "pair-short", target: onL1, extraLoss: null, pair: "orange", otherPair: "green", positionM: 5 }));
    doc = expectOk(addFault(doc, { id: "d4", kind: "pair-reversed", target: onL1, extraLoss: null, pair: "orange", end: 1 }));
    doc = expectOk(addFault(doc, { id: "d5", kind: "pairs-crossed", target: onL1, extraLoss: null, pair: "blue", otherPair: "brown", end: 0 }));
    doc = expectOk(addFault(doc, { id: "d6", kind: "split-pair", target: onL1, extraLoss: null, end: 0 }));
    doc = expectOk(addFault(doc, { id: "d7", kind: "crushed", target: onL1, extraLoss: null, positionM: 20 }));
    expect(doc.faults.map((fault) => [fault.id, fault.pair, fault.otherPair, fault.end, fault.positionM])).toEqual([
      ["d1", "brown", null, null, 12],
      ["d2", "blue", null, null, 5],
      ["d3", "orange", "green", null, 5],
      ["d4", "orange", null, 1, null],
      ["d5", "blue", "brown", 0, null],
      ["d6", null, null, 0, null],
      ["d7", null, null, null, 20],
    ]);
    // Le retrait du câble emporte ses défauts.
    expect(expectOk(disconnect(doc, { linkId: "l1" })).faults).toEqual([]);
  });

  it("refuse des paramètres incohérents, une cible qui n'est pas un câble cuivre, une position au-delà du câble, une perte chiffrée", () => {
    const doc = base();
    expect(codes(addFault(doc, { id: "d1", kind: "pair-open", target: onL1, extraLoss: null, pair: "brown" }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "pair-open", target: onL1, extraLoss: null, pair: "brown", positionM: 3, end: 0 }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "pairs-crossed", target: onL1, extraLoss: null, pair: "blue", end: 0 }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "pairs-crossed", target: onL1, extraLoss: null, pair: "blue", otherPair: "blue", end: 0 }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "split-pair", target: onL1, extraLoss: null, pair: "green", end: 0 }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "cut", target: { kind: "link", linkId: "f1" }, extraLoss: null, pair: "blue" }))).toEqual(["fault.invalid-parameters"]);
    expect(codes(addFault(doc, { id: "d1", kind: "pair-open", target: { kind: "link", linkId: "f1" }, extraLoss: null, pair: "blue", positionM: 1 }))).toEqual(["fault.invalid-target"]);
    expect(codes(addFault(doc, { id: "d1", kind: "pair-reversed", target: { kind: "port", deviceId: "sw1", portId: "ge1" }, extraLoss: null, pair: "blue", end: 0 }))).toEqual(["fault.invalid-target"]);
    expect(codes(addFault(doc, { id: "d1", kind: "crushed", target: onL1, extraLoss: null, positionM: 25 }))).toEqual(["fault.position-out-of-range"]);
    expect(codes(addFault(doc, { id: "d1", kind: "crushed", target: onL1, extraLoss: 3, positionM: 5 }))).toEqual(["fault.invalid-loss"]);
    // Raccourcir le câble sous un défaut le rend incohérent.
    const faulty = expectOk(addFault(doc, { id: "d1", kind: "crushed", target: onL1, extraLoss: null, positionM: 15 }));
    const shorter = setCopper(faulty, { linkId: "l1", copper: { ...DEFAULT_COPPER, length: 10 } });
    expect(shorter.ok ? [] : shorter.errors.map((issue) => [issue.code, issue.params["length"]])).toEqual([["fault.position-out-of-range", 10]]);
  });

  it("doublons : même défaut sur les mêmes paires et la même extrémité, quel que soit l'ordre des paires ; plusieurs paires ouvertes admises", () => {
    let doc = base();
    doc = expectOk(addFault(doc, { id: "d1", kind: "pairs-crossed", target: onL1, extraLoss: null, pair: "blue", otherPair: "brown", end: 0 }));
    expect(codes(addFault(doc, { id: "d2", kind: "pairs-crossed", target: onL1, extraLoss: null, pair: "brown", otherPair: "blue", end: 0 }))).toEqual(["fault.duplicate"]);
    doc = expectOk(addFault(doc, { id: "d2", kind: "pairs-crossed", target: onL1, extraLoss: null, pair: "brown", otherPair: "blue", end: 1 }));
    doc = expectOk(addFault(doc, { id: "d3", kind: "pair-open", target: onL1, extraLoss: null, pair: "blue", positionM: 3 }));
    doc = expectOk(addFault(doc, { id: "d4", kind: "pair-open", target: onL1, extraLoss: null, pair: "brown", positionM: 3 }));
    expect(codes(addFault(doc, { id: "d5", kind: "pair-open", target: onL1, extraLoss: null, pair: "brown", positionM: 9 }))).toEqual(["fault.duplicate"]);
  });

  it("remplace uniquement le câble cuivre visé en conservant ses raccordements", () => {
    let doc = base();
    doc = expectOk(addFault(doc, { id: "d1", kind: "pair-open", target: onL1, extraLoss: null, pair: "blue", positionM: 4 }));
    doc = expectOk(addFault(doc, { id: "fautefibre", kind: "cut", target: { kind: "link", linkId: "f1" }, extraLoss: null }));
    const fixed = expectOk(replaceCopperCable(doc, { linkId: "l1" }));
    expect(fixed.topology).toEqual(doc.topology);
    expect(fixed.faults.map((fault) => fault.id)).toEqual(["fautefibre"]);
    expect(codes(replaceCopperCable(fixed, { linkId: "l1" }))).toEqual(["repair.copper-no-change"]);
    expect(codes(replaceCopperCable(fixed, { linkId: "f1" }))).toEqual(["link.copper-unexpected"]);
  });

  it("table des paramètres conforme au contrôle", () => {
    for (const kind of COPPER_FAULT_KINDS) {
      const spec = COPPER_FAULT_PARAMETERS[kind];
      const fault = {
        kind,
        pair: spec.pair ? ("blue" as const) : null,
        otherPair: spec.otherPair === "required" ? ("brown" as const) : null,
        end: spec.end ? (0 as const) : null,
        positionM: spec.position ? 1 : null,
      };
      expect(faultParametersValid(fault), kind).toBe(true);
      expect(faultParametersValid({ ...fault, end: spec.end ? null : 1 }), kind).toBe(false);
    }
  });

  it("migration v34 → v35 : chaque panne optique reçoit des paramètres cuivre vides, catalogue 10 ; un défaut sans ses champs est refusé", () => {
    let doc = base();
    doc = expectOk(addFault(doc, { id: "p1", kind: "cut", target: { kind: "link", linkId: "f1" }, extraLoss: null }));
    const old = {
      ...doc,
      schemaVersion: 34,
      models: { catalog: 9 },
      faults: doc.faults.map(({ pair: _pair, otherPair: _other, end: _end, ...fault }) => fault),
    };
    const migrated = parseNfgValue(old);
    expect(migrated.ok && migrated.document).toEqual(doc);
    const missing = parseNfgValue({ ...doc, faults: old.faults });
    expect(missing.ok ? [] : missing.errors.map((issue) => issue.code)).toEqual(["import.schema", "import.schema", "import.schema"]);
  });
});

describe("Défauts de paires : commande cable-test", () => {
  it("demande le diagnostic du port RJ45 en exécution ; port inconnu ou optique refusé ; absente d'un poste", () => {
    const doc = base();
    expect(interpret(doc, "sw1", OPERATION_MODE, "cable-test GE1")).toMatchObject({ ok: true, request: { kind: "cable-test", portId: "ge1" } });
    expect(interpret(doc, "sw1", { kind: "config" }, "cable-test ge2")).toMatchObject({ ok: true, request: { kind: "cable-test", portId: "ge2" } });
    expect(interpret(doc, "sw1", OPERATION_MODE, "cable-test fe1")).toMatchObject({ ok: false, error: { code: "cli.unknown-port" } });
    expect(interpret(doc, "pc1", OPERATION_MODE, "cable-test eth0").ok).toBe(false);
  });
});
