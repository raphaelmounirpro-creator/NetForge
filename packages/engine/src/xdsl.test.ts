import { describe, expect, it } from "vitest";
import { ADSL2_PLUS_DOWNSTREAM, adsl2PlusDownstream, estimateSync } from "./dsl.js";
import { dslScenario, ScenarioBuilder } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { find, ping, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * Accès xDSL (phase 13, tranche 1) sur dslScenario :
 * SRV — l1 — DSLAM1 dsl1 — l2 (ligne) — dsl0 BOX1 lan1 — l3 — PC1.
 * Affaiblissement : 15 dB/km en 4/10 mm, 10,5 dB/km en 6/10 mm (page Wikipédia « ADSL »).
 */
const phyOf = (sim: Simulation, linkId: string) => sim.snapshot().links.find((link) => link.linkId === linkId)?.phy;
const transmitsOn = (trace: readonly TraceEntry[], linkId: string) => find(trace, "eth.transmit").filter((entry) => entry.params["linkId"] === linkId);
/** Durée de sérialisation attendue d'une trame (octets + préambule et intervalle, 20 octets) au débit donné, en ns. */
const serialization = (bytes: number, speedMbps: number) => Math.ceil(((bytes + 20) * 8 * 1000) / speedMbps);

describe("xDSL : estimation du débit", () => {
  it("ADSL2+ : points du tableau source retrouvés, interpolation entre eux, plateau sous 4,1 dB, aucune synchronisation au-delà de 60,8 dB", () => {
    for (const [attenuation, rate] of ADSL2_PLUS_DOWNSTREAM) expect(adsl2PlusDownstream(attenuation)).toBeCloseTo(rate, 10);
    // Entre 12,5 dB (18,2) et 15,5 dB (16,6) : 14 dB → 18,2 − 1,6 × 1,5/3 = 17,4 Mbit/s.
    expect(adsl2PlusDownstream(14)).toBeCloseTo(17.4, 10);
    expect([adsl2PlusDownstream(1), adsl2PlusDownstream(61)]).toEqual([19.4, null]);
    // Montant : 1,024 Mbit/s au meilleur débit, réduit en proportion, jamais sous 128 kbit/s.
    expect(estimateSync("adsl2+", 4.1)).toMatchObject({ downMbps: 19.4, upMbps: 1.02 });
    expect(estimateSync("adsl2+", 60.8)?.upMbps).toBeCloseTo((1.024 * 3) / 19.4, 2);
  });

  it("VDSL2 17a : 100 Mbit/s jusqu'à 500 m, 30 Mbit/s à 1 km, comme l'ADSL2+ à partir de 2 km ; montant au cinquième", () => {
    expect(estimateSync("vdsl2", 4.5)).toMatchObject({ downMbps: 100, upMbps: 20 });
    expect(estimateSync("vdsl2", 15)).toMatchObject({ downMbps: 30, upMbps: 6 });
    expect(estimateSync("vdsl2", 37.5)).toEqual({ ...estimateSync("adsl2+", 37.5), technology: "vdsl2" });
    // Débit toujours décroissant avec l'affaiblissement.
    const rates = [2, 6, 10, 14, 20, 28, 31, 45, 60].map((db) => estimateSync("vdsl2", db)?.downMbps ?? 0);
    expect([...rates].sort((a, b) => b - a)).toEqual(rates);
  });
});

describe("xDSL : ligne simulée", () => {
  it("VDSL2 sur 1 km en 4/10 : synchronisation expliquée à 0 s ; ping de bout en bout, chaque sens sérialisé à son débit", () => {
    const sim = start(dslScenario());
    const initial = settle(sim);
    expect(phyOf(sim, "l2")).toMatchObject({ status: "ok", rates: { fromEnd0: 30, fromEnd1: 6 }, dsl: { technology: "vdsl2", attenuationDb: 15, downMbps: 30, upMbps: 6 } });
    expect(find(initial, "dsl.sync").map((entry) => [entry.time, entry.deviceId, entry.params["technology"], entry.params["downMbps"], entry.params["upMbps"]])).toEqual([[0, "dslam1", "vdsl2", 30, 6]]);
    const view = ping(sim, "srv", "10.0.0.2");
    const trace = settle(sim);
    expect(view()?.attempts[0]?.status).toBe("reply");
    const frames = transmitsOn(trace, "l2");
    const down = frames.filter((entry) => entry.deviceId === "dslam1");
    const up = frames.filter((entry) => entry.deviceId === "box1");
    expect([down.length > 0, up.length > 0]).toEqual([true, true]);
    for (const entry of down) expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), 30) + 500);
    for (const entry of up) expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), 6) + 500);
  });

  it("ADSL2+ sur une ligne mixte 4/10 et 6/10 : affaiblissement des deux tronçons ; débit décroissant avec la longueur", () => {
    const mixed = start(dslScenario({ dslam: "DSLAM-A24", line: { length04: 698, length06: 340 } }));
    settle(mixed);
    // 0,698 × 15 + 0,340 × 10,5 = 14,04 dB.
    expect(phyOf(mixed, "l2")?.dsl?.attenuationDb).toBeCloseTo(14.04, 6);
    expect(phyOf(mixed, "l2")?.dsl?.technology).toBe("adsl2+");
    const downAt = (length04: number) => {
      const sim = start(dslScenario({ dslam: "DSLAM-A24", line: { length04 } }));
      settle(sim);
      return phyOf(sim, "l2")?.dsl?.downMbps ?? 0;
    };
    const rates = [300, 1000, 2000, 3000, 4000].map(downAt);
    expect([...rates].sort((a, b) => b - a)).toEqual(rates);
    expect(new Set(rates).size).toBe(rates.length);
  });

  it("ligne coupée, ligne trop longue, deux modems face à face : aucune synchronisation, cause expliquée ; ping en échec", () => {
    const cut = start(dslScenario({ cutAtM: 400 }));
    const trace = settle(cut);
    expect(phyOf(cut, "l2")).toMatchObject({ status: "no-link", reason: "line-cut" });
    expect(find(trace, "phy.no-link").map((entry) => [entry.params["reason"], entry.params["positionM"]])).toEqual([["line-cut", 400]]);
    const view = ping(cut, "srv", "10.0.0.2");
    settle(cut);
    expect(view()?.attempts[0]?.status).not.toBe("reply");
    const far = start(dslScenario({ line: { length04: 5000 } }));
    settle(far);
    expect(phyOf(far, "l2")).toMatchObject({ status: "no-link", reason: "line-attenuation" });
    const modems = start(new ScenarioBuilder("modems", "Deux modems").device("box1", "BOX-DSL", 0, 0).device("box2", "BOX-DSL", 200, 0).link("box1", "dsl0", "box2", "dsl0").build());
    settle(modems);
    expect(phyOf(modems, "l1")).toMatchObject({ status: "no-link", reason: "dsl-ends" });
  });
});
