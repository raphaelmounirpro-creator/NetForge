import { describe, expect, it } from "vitest";
import { portCableDiagnostics, testCable } from "./cable-test.js";
import { patchingScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * Brassage (phase 12, tranche 3) sur patchingScenario :
 * SW1 ge1 — l1 (cordon 2 m) — PP1 p1/r1 — l2 (lien permanent, 85 m par défaut) — PM1 r1/p1 — l3 (cordon 3 m) — PC1 ;
 * PC2 sur SW1 ge2 (l4) ; PC3 sur PM1 p2, dont l'arrière r2 n'est raccordé à rien (l5).
 */
const linksOf = (sim: Simulation) => sim.snapshot().links.map((link) => [link.linkId, link.up, link.phy.status, link.phy.speedMbps, link.phy.reason]);
const portUp = (sim: Simulation, deviceId: string, portId: string) =>
  sim.snapshot().devices.find((device) => device.deviceId === deviceId)?.interfaces.find((item) => item.portId === portId)?.up ?? null;
const transmitsOn = (trace: readonly TraceEntry[], linkId: string) => find(trace, "eth.transmit").filter((entry) => entry.params["linkId"] === linkId);
/** Durée de sérialisation attendue d'une trame (octets + préambule et intervalle, 20 octets) au débit donné, en ns. */
const serialization = (bytes: number, speedMbps: number) => Math.ceil(((bytes + 20) * 8 * 1000) / speedMbps);

function report(...args: Parameters<typeof testCable>) {
  const result = testCable(...args);
  if (!result) throw new Error("aucun rapport");
  return result;
}

describe("Brassage : canal de bout en bout", () => {
  it("cordon, panneau, lien permanent, prise et cordon forment un seul lien à 1 Gb/s ; ping de bout en bout ; panneau et prise ne sont pas simulés", () => {
    const sim = start(patchingScenario());
    const initial = settle(sim);
    expect(sim.snapshot().devices.map((device) => device.deviceId)).toEqual(["pc1", "pc2", "pc3", "sw1"]);
    // Chaque câble du document montre l'état du canal qu'il forme ; la prise non raccordée de PC3 n'a aucun lien.
    expect(linksOf(sim)).toEqual([
      ["l1", true, "ok", 1000, null],
      ["l2", true, "ok", 1000, null],
      ["l3", true, "ok", 1000, null],
      ["l4", true, "ok", 1000, null],
      ["l5", true, "no-link", null, "incomplete"],
    ]);
    expect(find(initial, "phy.no-link").map((entry) => [entry.deviceId, entry.params["linkId"], entry.params["reason"], entry.params["otherDeviceName"], entry.params["otherPortId"]])).toEqual([
      ["pc3", "l5", "incomplete", "PM1", "p2"],
    ]);
    expect([portUp(sim, "pc1", "eth0"), portUp(sim, "sw1", "ge1"), portUp(sim, "pc3", "eth0")]).toEqual([true, true, false]);
    const view = ping(sim, "pc2", "192.168.40.1");
    const trace = settle(sim);
    expect(view()?.attempts[0]?.status).toBe("reply");
    // Le lien d'exécution porte le nom de son premier câble ; sérialisation au débit établi.
    const frames = transmitsOn(trace, "l1");
    expect(frames.length).toBeGreaterThan(0);
    for (const entry of frames) expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), 1000) + 500);
    expect([...transmitsOn(trace, "l2"), ...transmitsOn(trace, "l3")]).toEqual([]);
  });

  it("couper le lien permanent coupe le canal ; le rebrancher le rétablit ; chaque câble garde son propre état", () => {
    const sim = start(patchingScenario());
    settle(sim);
    command(sim, { type: "set-link", linkId: "l2", up: false });
    settle(sim);
    expect(linksOf(sim).slice(0, 3).map(([id, up]) => [id, up])).toEqual([
      ["l1", true],
      ["l2", false],
      ["l3", true],
    ]);
    expect(portUp(sim, "pc1", "eth0")).toBe(false);
    const lost = ping(sim, "pc2", "192.168.40.1");
    settle(sim);
    expect(lost()?.attempts[0]?.status).toBe("failed");
    // Un cordon coupé en plus : le canal reste coupé tant que les deux ne sont pas rebranchés.
    command(sim, { type: "set-link", linkId: "l3", up: false });
    command(sim, { type: "set-link", linkId: "l2", up: true });
    settle(sim);
    expect(portUp(sim, "pc1", "eth0")).toBe(false);
    command(sim, { type: "set-link", linkId: "l3", up: true });
    settle(sim);
    expect(portUp(sim, "pc1", "eth0")).toBe(true);
    const back = ping(sim, "pc2", "192.168.40.1");
    settle(sim);
    expect(back()?.attempts[0]?.status).toBe("reply");
    // Le câble de la prise non raccordée se coupe aussi, sans effet.
    command(sim, { type: "set-link", linkId: "l5", up: false });
    settle(sim);
    expect(linksOf(sim)[4]?.[1]).toBe(false);
  });

  it("longueur du canal : 95 m de lien permanent et 5 m de cordons tiennent dans 100 m ; un mètre de plus sort des conditions", () => {
    const start95 = start(patchingScenario({ permanentLength: 95 }));
    settle(start95);
    expect(linksOf(start95)[0]).toEqual(["l1", true, "ok", 1000, null]);
    const start96 = start(patchingScenario({ permanentLength: 96 }));
    settle(start96);
    expect(linksOf(start96)[0]).toEqual(["l1", true, "out-of-spec", 10, "cable"]);
  });

  it("un défaut du lien permanent agit sur le canal : paire marron ouverte, repli du poste à 100 Mb/s ; localisée depuis chaque port actif", () => {
    const doc = patchingScenario({ faults: [{ id: "d1", kind: "pair-open", linkId: "l2", pair: "brown", positionM: 30 }] });
    const sim = start(doc);
    settle(sim);
    expect(linksOf(sim)[0]).toEqual(["l1", true, "limited", 100, "four-pairs"]);
    // Depuis SW1 : cordon de 2 m puis 30 m de lien permanent ; depuis PC1 : 90 m − 32 m.
    expect(portCableDiagnostics(doc, "sw1", "ge1")?.pairs.map((pair) => [pair.pair, pair.status, pair.distanceM])).toEqual([
      ["1-2", "ok", 90],
      ["3-6", "ok", 90],
      ["4-5", "ok", 90],
      ["7-8", "open", 32],
    ]);
    expect(portCableDiagnostics(doc, "pc1", "eth0")?.pairs[3]).toMatchObject({ status: "open", distanceM: 58 });
    expect(portCableDiagnostics(doc, "sw1", "ge1")?.peer).toEqual({ deviceId: "pc1", portId: "eth0" });
  });

  it("lien permanent croisé (T568A côté prise) : le canal est croisé, les ports gigabit s'y adaptent ; schéma attendu croisé au testeur", () => {
    const doc = patchingScenario({ permanent: { ends: ["T568B", "T568A"] } });
    const sim = start(doc);
    settle(sim);
    expect(sim.snapshot().links[0]?.phy).toMatchObject({ status: "ok", speedMbps: 1000, crossover: true });
    const channel = report(doc, "l2", 0, "1000BASE-T", "channel");
    expect(channel.verdict).toBe("pass");
    expect(channel.wiremap.slice(0, 3).map((entry) => [entry.pin, entry.farPin, entry.expectedFarPin])).toEqual([
      [1, 3, 3],
      [2, 6, 6],
      [3, 1, 1],
    ]);
  });
});

describe("Brassage : mesure du lien permanent et du canal", () => {
  it("lien permanent : limite de 90 m ; canal : 100 m, extrémités et câbles traversés indiqués ; atténuation des tronçons additionnée", () => {
    const doc = patchingScenario({ permanentLength: 95 });
    const permanent = report(doc, "l2", 0, "1000BASE-T");
    expect([permanent.scope, permanent.verdict, permanent.segments]).toEqual(["permanent-link", "fail", ["l2"]]);
    expect(permanent.checks.find((check) => check.id === "length")).toMatchObject({ result: "fail", measured: 95, limit: 90 });
    const channel = report(doc, "l2", 1, "1000BASE-T", "channel");
    expect([channel.scope, channel.verdict, channel.segments, channel.ends]).toEqual([
      "channel",
      "pass",
      ["l1", "l2", "l3"],
      [
        { deviceId: "sw1", portId: "ge1" },
        { deviceId: "pc1", portId: "eth0" },
      ],
    ]);
    expect(channel.checks.find((check) => check.id === "length")).toMatchObject({ measured: 100, limit: 100 });
    // Catégorie 6 partout, 100 m à 100 MHz : 1,9 × 10 × 100/100 = 19 dB.
    expect(channel.checks.find((check) => check.id === "insertion-loss")?.measured).toBeCloseTo(19, 6);
    // Cordon seul : un câble, ni lien permanent ni canal.
    expect(report(doc, "l1", 0, "1000BASE-T").scope).toBe("cable");
  });

  it("canal mesuré depuis le poste : défaut du lien permanent localisé à sa distance dans le canal", () => {
    const doc = patchingScenario({ faults: [{ id: "d1", kind: "pair-short", linkId: "l2", pair: "green", positionM: 10 }] });
    const channel = report(doc, "l3", 1, "1000BASE-T", "channel");
    expect(channel.ends[1]).toEqual({ deviceId: "pc1", portId: "eth0" });
    expect(channel.findings).toEqual([{ kind: "short", pair: "3-6", distanceM: 78 }]);
    // Lien permanent seul, testeur côté panneau : à 10 m.
    expect(report(doc, "l2", 0, "1000BASE-T").findings).toEqual([{ kind: "short", pair: "3-6", distanceM: 10 }]);
  });
});
