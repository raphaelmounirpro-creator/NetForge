import { addFault, type CommandResult, type Link, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { defaultTestProfile, portCableDiagnostics, testCable } from "./cable-test.js";
import { cableFaultScenario, copperScenario, wifiScenario, type CableFaultSpec } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { find, ping, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";
import { linkCableModel, tdr, wiremap, type CableModel } from "./wiring.js";

/*
 * Défauts de paires et testeur de câble (phase 12, tranche 2).
 * cableFaultScenario : PC1 (PC, repli) — l1 (20 m) — SW1 (S-24, sans repli) — l2 (40 m) — SW2 (S-24) — l3 (20 m) — PC2.
 * copperScenario : PC1 (PC-100) — l1 — SW1 (S-8) — l3 (15 m) — SW2 (S-8) — l2 — PC2 (PC-100) ; X1 te1 — l6 (cat 6, 70 m) — te1 X2.
 * Brochage T568B : paire orange sur 1-2, verte sur 3-6, bleue sur 4-5, marron sur 7-8.
 */

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

/** Ajoute des défauts cuivre à un document existant (même commande que le formulaire du formateur). */
function withFaults(doc: NfgDocument, faults: readonly CableFaultSpec[]): NfgDocument {
  return faults.reduce((current, { id, kind, linkId, ...params }) => ok(addFault(current, { id, kind, target: { kind: "link", linkId }, extraLoss: null, ...params })), doc);
}

function linkOf(doc: NfgDocument, linkId: string): Link {
  const link = doc.topology.links.find((item) => item.id === linkId);
  if (!link) throw new Error(`lien ${linkId} absent`);
  return link;
}

function modelOf(doc: NfgDocument, linkId: string): CableModel {
  const model = linkCableModel(doc, linkOf(doc, linkId));
  if (!model) throw new Error(`lien ${linkId} sans câble cuivre`);
  return model;
}

function phyOf(doc: NfgDocument, linkId: string) {
  const sim = start(doc);
  settle(sim);
  return sim.snapshot().links.find((link) => link.linkId === linkId)?.phy;
}

const reflections = (model: CableModel, end: 0 | 1) => tdr(model, end).map((pair) => [pair.pair, pair.status, pair.distanceM, pair.otherPair]);
const transmitsOn = (trace: readonly TraceEntry[], linkId: string) => find(trace, "eth.transmit").filter((entry) => entry.params["linkId"] === linkId);
/** Durée de sérialisation attendue d'une trame (octets + préambule et intervalle, 20 octets) au débit donné, en ns. */
const serialization = (bytes: number, speedMbps: number) => Math.ceil(((bytes + 20) * 8 * 1000) / speedMbps);
const viewOf = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);

function report(doc: NfgDocument, linkId: string, end: 0 | 1, profile: Parameters<typeof testCable>[3]) {
  const result = testCable(doc, linkId, end, profile);
  if (!result) throw new Error("aucun rapport");
  return result;
}
const failing = (result: ReturnType<typeof report>) => result.checks.filter((check) => check.result === "fail").map((check) => check.id);

describe("Défauts de paires : modèle du câble et réflectométrie", () => {
  it("paire marron ouverte à 12 m d'un câble de 20 m : ouverte à 12 m depuis le poste, à 8 m depuis le switch ; les autres paires mesurent 20 m", () => {
    const doc = cableFaultScenario([{ id: "d1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 }]);
    const model = modelOf(doc, "l1");
    expect(reflections(model, 0)).toEqual([
      ["1-2", "ok", 20, null],
      ["3-6", "ok", 20, null],
      ["4-5", "ok", 20, null],
      ["7-8", "open", 12, null],
    ]);
    expect(reflections(model, 1)[3]).toEqual(["7-8", "open", 8, null]);
    expect(wiremap(model, 0).map((entry) => [entry.pin, entry.status, entry.farPin])).toEqual([
      [1, "ok", 1],
      [2, "ok", 2],
      [3, "ok", 3],
      [4, "ok", 4],
      [5, "ok", 5],
      [6, "ok", 6],
      [7, "open", null],
      [8, "open", null],
    ]);
  });

  it("court-circuit dans la paire bleue à 5 m, entre les paires orange et verte à 15 m : distingués par la réflectométrie et le schéma de câblage", () => {
    const doc = cableFaultScenario([
      { id: "d1", kind: "pair-short", linkId: "l1", pair: "blue", positionM: 5 },
      { id: "d2", kind: "pair-short", linkId: "l1", pair: "orange", otherPair: "green", positionM: 15 },
    ]);
    const model = modelOf(doc, "l1");
    expect(reflections(model, 0)).toEqual([
      ["1-2", "cross-short", 15, "3-6"],
      ["3-6", "cross-short", 15, "1-2"],
      ["4-5", "short", 5, null],
      ["7-8", "ok", 20, null],
    ]);
    // Depuis le switch, le court-circuit de la paire bleue est à 15 m.
    expect(reflections(model, 1)[2]).toEqual(["4-5", "short", 15, null]);
    expect(wiremap(model, 0).map((entry) => [entry.pin, entry.status, entry.shortedWith])).toEqual([
      [1, "short", [3]],
      [2, "short", [6]],
      [3, "short", [1]],
      [4, "short", [5]],
      [5, "short", [4]],
      [6, "short", [2]],
      [7, "ok", []],
      [8, "ok", []],
    ]);
  });

  it("câble écrasé à 8 m : anomalie d'impédance à 8 m d'un côté, 12 m de l'autre, sans coupure", () => {
    const model = modelOf(cableFaultScenario([{ id: "d1", kind: "crushed", linkId: "l1", positionM: 8 }]), "l1");
    expect(tdr(model, 0).map((pair) => [pair.status, pair.anomaliesM])).toEqual(Array.from({ length: 4 }, () => ["ok", [8]]));
    expect(tdr(model, 1).map((pair) => pair.anomaliesM)).toEqual(Array.from({ length: 4 }, () => [12]));
  });
});

describe("Défauts de paires : effet sur le lien selon le profil", () => {
  it("paire marron ouverte : le poste se replie à 100 Mb/s (sérialisation mesurée) ; entre deux switches sans repli, aucun lien ; expliqué à 0 s", () => {
    const doc = cableFaultScenario([
      { id: "d1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 },
      { id: "d2", kind: "pair-open", linkId: "l2", pair: "blue", positionM: 30 },
    ]);
    const sim = start(doc);
    const initial = settle(sim);
    expect(sim.snapshot().links.map((link) => [link.linkId, link.phy.status, link.phy.speedMbps, link.phy.reason])).toEqual([
      ["l1", "limited", 100, "four-pairs"],
      ["l2", "no-link", null, "four-pairs"],
      ["l3", "ok", 1000, null],
    ]);
    expect([...find(initial, "phy.limited"), ...find(initial, "phy.no-link")].map((entry) => [entry.time, entry.params["linkId"], entry.params["reason"]])).toEqual([
      [0, "l1", "four-pairs"],
      [0, "l2", "four-pairs"],
    ]);
    const view = ping(sim, "pc1", "192.168.30.2");
    const trace = settle(sim);
    expect(view()?.attempts[0]?.status).toBe("failed");
    const frames = transmitsOn(trace, "l1");
    expect(frames.length).toBeGreaterThan(0);
    for (const entry of frames) expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), 100) + 500);
    expect(transmitsOn(trace, "l2")).toEqual([]);
  });

  it("matériel 10/100 : une paire marron ouverte ne change rien (deux paires utilisées) ; une paire orange ouverte coupe le lien de tout profil", () => {
    const fast = withFaults(copperScenario({ uplinkCrossover: true }), [{ id: "d1", kind: "pair-open", linkId: "l3", pair: "brown", positionM: 4 }]);
    expect(phyOf(fast, "l3")).toMatchObject({ status: "ok", speedMbps: 100 });
    const cut = withFaults(copperScenario({ uplinkCrossover: true }), [{ id: "d1", kind: "pair-open", linkId: "l3", pair: "orange", positionM: 4 }]);
    expect(phyOf(cut, "l3")).toMatchObject({ status: "no-link", reason: "pairs" });
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "pair-open", linkId: "l1", pair: "green", positionM: 4 }]), "l1")).toMatchObject({ status: "no-link", reason: "pairs" });
  });

  it("paire inversée : corrigée par les ports gigabit (lien à 1 Gb/s), pas par le matériel 10/100 (aucun lien)", () => {
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "pair-reversed", linkId: "l1", pair: "orange", end: 1 }]), "l1")).toMatchObject({ status: "ok", speedMbps: 1000 });
    const fast = withFaults(copperScenario(), [{ id: "d1", kind: "pair-reversed", linkId: "l1", pair: "green", end: 0 }]);
    expect(phyOf(fast, "l1")).toMatchObject({ status: "no-link", reason: "polarity" });
  });

  it("paires croisées : orange et verte croisées à un bout font un câble croisé ; bleue et marron, sans effet ; orange et bleue, aucun lien", () => {
    // Gigabit : croisement automatique ; l'ordre des paires est corrigé par le récepteur.
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "pairs-crossed", linkId: "l1", pair: "orange", otherPair: "green", end: 1 }]), "l1")).toMatchObject({ status: "ok", speedMbps: 1000, crossover: true });
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "pairs-crossed", linkId: "l1", pair: "blue", otherPair: "brown", end: 0 }]), "l1")).toMatchObject({ status: "ok", speedMbps: 1000, crossover: false });
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "pairs-crossed", linkId: "l1", pair: "orange", otherPair: "blue", end: 1 }]), "l1")).toMatchObject({ status: "no-link", reason: "wiring" });
    // 10/100 sans croisement automatique : le défaut croise un câble droit PC-100 ↔ S-8 (aucun lien)…
    expect(phyOf(withFaults(copperScenario(), [{ id: "d1", kind: "pairs-crossed", linkId: "l1", pair: "orange", otherPair: "green", end: 1 }]), "l1")).toMatchObject({ status: "no-link", reason: "crossing" });
    // … et rend utilisable le câble droit entre les deux S-8.
    expect(phyOf(withFaults(copperScenario(), [{ id: "d1", kind: "pairs-crossed", linkId: "l3", pair: "orange", otherPair: "green", end: 0 }]), "l3")).toMatchObject({ status: "ok", speedMbps: 100, crossover: true });
  });

  it("paire dédoublée aux deux bouts : continuité conforme broche à broche, mais NEXT hors limites : 10 Mb/s hors spécification en gigabit, aucun lien en 10/100 ; d'un seul bout : erreur de brochage", () => {
    const both: CableFaultSpec[] = [
      { id: "d1", kind: "split-pair", linkId: "l1", end: 0 },
      { id: "d2", kind: "split-pair", linkId: "l1", end: 1 },
    ];
    const doc = cableFaultScenario(both);
    expect(wiremap(modelOf(doc, "l1"), 0).every((entry) => entry.status === "ok" && entry.farPin === entry.pin)).toBe(true);
    expect(phyOf(doc, "l1")).toMatchObject({ status: "out-of-spec", speedMbps: 10, reason: "next" });
    expect(phyOf(withFaults(copperScenario(), both), "l1")).toMatchObject({ status: "no-link", reason: "next" });
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "split-pair", linkId: "l1", end: 0 }]), "l1")).toMatchObject({ status: "no-link", reason: "wiring" });
  });

  it("câble écrasé : return loss hors limites en 1000BASE-T, lien limité à 100 Mb/s même sans repli de débit ; sans effet sur le matériel 10/100", () => {
    expect(phyOf(cableFaultScenario([{ id: "d1", kind: "crushed", linkId: "l2", positionM: 10 }]), "l2")).toMatchObject({ status: "limited", speedMbps: 100, reason: "return-loss" });
    expect(phyOf(withFaults(copperScenario({ uplinkCrossover: true }), [{ id: "d1", kind: "crushed", linkId: "l3", positionM: 3 }]), "l3")).toMatchObject({ status: "ok", speedMbps: 100 });
  });

  it("PoE (paires 1-2 et 3-6 de la source) : coupé par une paire orange ouverte ou un court-circuit entre orange et verte ; pas par un court-circuit dans une paire ni par la paire bleue ouverte", () => {
    // l4 : SW1 ge2 (source PoE) ↔ AP1 eth0.
    const powered = (faults: CableFaultSpec[]) => {
      const sim = start(withFaults(wifiScenario(), faults));
      settle(sim);
      const poe = viewOf(sim, "ap1")?.poe;
      const phy = sim.snapshot().links.find((link) => link.linkId === "l4")?.phy;
      return [poe?.role === "pd" ? poe.powered : null, poe?.role === "pd" ? poe.reason : null, phy?.status, phy?.speedMbps];
    };
    expect(powered([{ id: "d1", kind: "pair-open", linkId: "l4", pair: "orange", positionM: 2 }])).toEqual([false, "pairs", "no-link", null]);
    expect(powered([{ id: "d1", kind: "pair-short", linkId: "l4", pair: "orange", otherPair: "green", positionM: 1 }])).toEqual([false, "pairs", "no-link", null]);
    // Court-circuit dans la paire : alimentation intacte (même potentiel), lien de données impossible.
    expect(powered([{ id: "d1", kind: "pair-short", linkId: "l4", pair: "orange", positionM: 1 }])).toEqual([true, null, "no-link", null]);
    // Paire bleue ouverte : alimentation intacte, le point d'accès se replie à 100 Mb/s.
    expect(powered([{ id: "d1", kind: "pair-open", linkId: "l4", pair: "blue", positionM: 1 }])).toEqual([true, null, "limited", 100]);
  });
});

describe("Testeur de câble", () => {
  it("câble sans défaut : profil proposé au plus haut débit commun, verdict réussi, valeurs du modèle NetForge", () => {
    const doc = cableFaultScenario();
    expect(defaultTestProfile(doc, "l1")).toBe("1000BASE-T");
    expect(defaultTestProfile(copperScenario(), "l3")).toBe("100BASE-TX");
    expect(defaultTestProfile(copperScenario(), "l6")).toBe("10GBASE-T");
    const result = report(doc, "l1", 0, "1000BASE-T");
    expect(result.verdict).toBe("pass");
    expect(result.findings).toEqual([]);
    // Catégorie 6, 20 m, 100 MHz : 1,9 × √100 × 20/100 = 3,8 dB ; NEXT 44 dB ; return loss 14 dB.
    expect(result.checks.map((check) => [check.id, check.result, check.measured === null ? null : Number(check.measured.toFixed(2)), check.limit])).toEqual([
      ["wiremap", "pass", null, null],
      ["category", "pass", null, null],
      ["length", "pass", 20, 100],
      ["insertion-loss", "pass", 3.8, 20.5],
      ["next", "pass", 44, 32],
      ["return-loss", "pass", 14, 9],
    ]);
  });

  it("10GBASE-T : catégorie 6 de 70 m en échec sur la longueur (55 m), réussi en 6A ; catégorie 5e refusée", () => {
    const cat6 = report(copperScenario(), "l6", 0, "10GBASE-T");
    expect([cat6.verdict, failing(cat6)]).toEqual(["fail", ["length"]]);
    expect(cat6.checks.find((check) => check.id === "length")).toMatchObject({ measured: 70, limit: 55 });
    // 1,9 × √500 × 70/100 ≈ 29,74 dB, sous la limite de 40,5 dB.
    expect(cat6.checks.find((check) => check.id === "insertion-loss")?.measured).toBeCloseTo(29.74, 2);
    expect(report(copperScenario({ trunk: { category: "6A" } }), "l6", 1, "10GBASE-T").verdict).toBe("pass");
    expect(failing(report(copperScenario({ trunk: { category: "5e", length: 30 } }), "l6", 0, "10GBASE-T"))).toEqual(["category", "next", "return-loss"]);
    expect(report(copperScenario(), "l6", 0, "1000BASE-T").verdict).toBe("pass");
  });

  it("chaque défaut est détecté avec sa position ; le verdict dépend des paires et des limites du profil", () => {
    const at = (faults: CableFaultSpec[], end: 0 | 1 = 0) => {
      const doc = cableFaultScenario(faults);
      return { strict: report(doc, "l1", end, "1000BASE-T"), two: report(doc, "l1", end, "100BASE-TX") };
    };
    const open = at([{ id: "d1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 }], 1);
    expect(open.strict.findings).toEqual([{ kind: "open", pair: "7-8", distanceM: 8 }]);
    expect([open.strict.verdict, failing(open.strict), open.two.verdict]).toEqual(["fail", ["wiremap"], "pass"]);

    const shorts = at([{ id: "d1", kind: "pair-short", linkId: "l1", pair: "blue", positionM: 5 }, { id: "d2", kind: "pair-short", linkId: "l1", pair: "orange", otherPair: "green", positionM: 15 }]);
    expect(shorts.strict.findings).toEqual([
      { kind: "cross-short", pair: "1-2", otherPair: "3-6", distanceM: 15 },
      { kind: "short", pair: "4-5", distanceM: 5 },
    ]);
    expect(shorts.two.verdict).toBe("fail");

    const reversed = at([{ id: "d1", kind: "pair-reversed", linkId: "l1", pair: "orange", end: 1 }]);
    expect(reversed.strict.findings).toEqual([{ kind: "reversed", pair: "1-2" }]);
    expect(reversed.strict.wiremap.slice(0, 2).map((entry) => [entry.pin, entry.farPin, entry.expectedFarPin])).toEqual([
      [1, 2, 1],
      [2, 1, 2],
    ]);
    expect([reversed.strict.verdict, reversed.two.verdict]).toEqual(["fail", "fail"]);

    const crossed = at([{ id: "d1", kind: "pairs-crossed", linkId: "l1", pair: "blue", otherPair: "brown", end: 0 }]);
    expect(crossed.strict.findings).toEqual([{ kind: "crossed", pair: "4-5", otherPair: "7-8" }]);
    expect([crossed.strict.verdict, crossed.two.verdict]).toEqual(["fail", "pass"]);

    const split = at([{ id: "d1", kind: "split-pair", linkId: "l1", end: 0 }, { id: "d2", kind: "split-pair", linkId: "l1", end: 1 }]);
    expect(split.strict.findings).toEqual([{ kind: "split", pairs: ["3-6", "4-5"] }]);
    expect([failing(split.strict), failing(split.two)]).toEqual([["next"], ["next"]]);
    // NEXT d'une paire dédoublée à 100 MHz : 20 dB.
    expect(split.two.checks.find((check) => check.id === "next")?.measured).toBe(20);

    const crushed = at([{ id: "d1", kind: "crushed", linkId: "l1", positionM: 8 }], 1);
    expect(crushed.strict.findings).toEqual([{ kind: "anomaly", distanceM: 12 }]);
    expect([failing(crushed.strict), crushed.two.verdict]).toEqual([["return-loss"], "pass"]);
    expect(crushed.two.checks.find((check) => check.id === "return-loss")).toMatchObject({ result: "not-required", measured: 7, limit: null });
  });

  it("câble croisé déclaré (T568A d'un côté) : schéma attendu croisé, verdict réussi ; défaut qui le rend droit : paires croisées", () => {
    const doc = withFaults(copperScenario({ uplinkCrossover: true }), []);
    const crossed = report(doc, "l3", 0, "100BASE-TX");
    expect(crossed.verdict).toBe("pass");
    expect(crossed.wiremap.slice(0, 3).map((entry) => [entry.pin, entry.farPin])).toEqual([
      [1, 3],
      [2, 6],
      [3, 1],
    ]);
    const undone = report(withFaults(doc, [{ id: "d1", kind: "pairs-crossed", linkId: "l3", pair: "orange", otherPair: "green", end: 1 }]), "l3", 0, "100BASE-TX");
    expect(undone.findings).toEqual([{ kind: "crossed", pair: "1-2", otherPair: "3-6" }]);
  });

  it("diagnostic du PHY (cable-test) : réflectométrie seule, depuis le port interrogé ; aucun câble cuivre : rien à mesurer", () => {
    const doc = cableFaultScenario([{ id: "d1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 }]);
    const diagnostics = portCableDiagnostics(doc, "sw1", "ge1");
    expect(diagnostics?.peer).toEqual({ deviceId: "pc1", portId: "eth0" });
    expect(diagnostics?.pairs.map((pair) => [pair.pair, pair.status, pair.distanceM])).toEqual([
      ["1-2", "ok", 20],
      ["3-6", "ok", 20],
      ["4-5", "ok", 20],
      ["7-8", "open", 8],
    ]);
    expect(portCableDiagnostics(doc, "sw1", "ge5")).toBeNull();
  });
});
