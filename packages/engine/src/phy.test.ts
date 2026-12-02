import { connectPorts, DEFAULT_COPPER, setCopper, setStp, type CommandResult, type Copper, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { copperScenario, lanScenario, ScenarioBuilder } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * Couche physique des câbles cuivre (phase 12, tranche 1) sur copperScenario :
 * l3 = SW1 fe8 ↔ SW2 fe8 (S-8 : 10/100, MDI-X, sans croisement automatique) ;
 * l6 = X1 te1 ↔ X2 te1 (S-24X : 10GBASE-T), catégorie 6 de 70 m par défaut.
 */
const linkOf = (sim: Simulation, linkId: string) => sim.snapshot().links.find((link) => link.linkId === linkId);
const portUp = (sim: Simulation, deviceId: string, portId: string) =>
  sim.snapshot().devices.find((device) => device.deviceId === deviceId)?.interfaces.find((item) => item.portId === portId)?.up ?? null;

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

/** Durée de sérialisation attendue d'une trame (octets + préambule et intervalle, 20 octets) au débit donné, en ns. */
const serialization = (bytes: number, speedMbps: number) => Math.ceil(((bytes + 20) * 8 * 1000) / speedMbps);

function transmitsOn(trace: readonly TraceEntry[], linkId: string): TraceEntry[] {
  return find(trace, "eth.transmit").filter((entry) => entry.params["linkId"] === linkId);
}

/** PC (MDI, croisement automatique) relié à un switch S-24 par le câble donné. */
function pcOnSwitch(copper: Partial<Copper>, models: { pc?: "PC" | "PC-100"; sw?: "S-24" | "S-8" } = {}): NfgDocument {
  const doc = new ScenarioBuilder("cable", "Câble")
    .device("pc1", models.pc ?? "PC", 100, 100)
    .device("sw1", models.sw ?? "S-24", 300, 100)
    .device("pc2", "PC", 500, 100)
    .link("pc1", "eth0", "sw1", models.sw === "S-8" ? "fe1" : "ge1")
    .copper(copper)
    .link("pc2", "eth0", "sw1", models.sw === "S-8" ? "fe2" : "ge2")
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("pc2", "eth0", "192.168.1.11/24")
    .build();
  return doc;
}

describe("Couche physique : projets existants", () => {
  it("câble par défaut entre ports à croisement automatique : lien établi au plus haut débit commun, aucune trace nouvelle", () => {
    const sim = start(lanScenario());
    const trace = settle(sim);
    expect(sim.snapshot().links.map((link) => [link.linkId, link.phy.status, link.phy.speedMbps])).toEqual([
      ["l1", "ok", 1000],
      ["l2", "ok", 1000],
    ]);
    expect(trace.filter((entry) => entry.code.startsWith("phy."))).toEqual([]);
    expect(ping(sim, "pc1", "192.168.1.11")).toBeTypeOf("function");
  });
});

describe("Couche physique : ports Campus multigigabit", () => {
  it("distingue les ports gigabit et multigigabit des deux Campus compacts 8UXG", () => {
    const doc = new ScenarioBuilder("campus-compact", "Campus compacts 8UXG")
      .device("sw1", "CAMPUS-CX-8UXG-2X", 0, 0)
      .device("sw2", "CAMPUS-CX-8UXG-2XH", 200, 0)
      .link("sw1", "ge5", "sw2", "ge5")
      .copper({ category: "6A", length: 100 })
      .link("sw1", "ge4", "sw2", "ge4")
      .build();
    const sim = start(doc);
    expect(linkOf(sim, "l1")?.phy.speedMbps).toBe(10000);
    expect(linkOf(sim, "l2")?.phy.speedMbps).toBe(1000);
  });

  it.each([
    ["6A", 100, 10000],
    ["6", 55, 10000],
    ["6", 100, 5000],
    ["5e", 100, 2500],
  ] as const)("négocie le débit de deux ports multigigabit sur Cat %s de %s m", (category, length, speedMbps) => {
    const doc = new ScenarioBuilder("campus-pxg", "Liaison multigigabit")
      .device("sw1", "CAMPUS-24PXG-4X", 0, 0)
      .device("sw2", "CAMPUS-48PXG-4X", 200, 0)
      .link("sw1", "ge17", "sw2", "ge37")
      .copper({ category, length })
      .link("sw1", "ge16", "sw2", "ge36")
      .build();
    const sim = start(doc);
    expect(linkOf(sim, "l1")?.phy.speedMbps).toBe(speedMbps);
    expect(linkOf(sim, "l2")?.phy.speedMbps).toBe(1000);
  });
});

describe("Couche physique : croisement", () => {
  it("câble droit entre deux ports MDI-X sans croisement automatique : aucun lien, expliqué à 0 s ; trames non émises, ping en échec", () => {
    const sim = start(copperScenario());
    const initial = settle(sim);
    expect(find(initial, "phy.no-link").map((entry) => [entry.time, entry.deviceId, entry.params["linkId"], entry.params["reason"], entry.params["crossover"]])).toEqual([
      [0, "sw1", "l3", "crossing", false],
    ]);
    expect(linkOf(sim, "l3")).toMatchObject({ up: true, phy: { status: "no-link", speedMbps: null, maxSpeedMbps: 100, reason: "crossing", autoMdix: false } });
    expect([portUp(sim, "sw1", "fe8"), portUp(sim, "sw2", "fe8")]).toEqual([false, false]);
    const view = ping(sim, "pc1", "192.168.10.2");
    const trace = settle(sim);
    expect(view()?.attempts[0]?.status).toBe("failed");
    // Le switch ne diffuse pas vers un port sans lien : rien ne part sur l3.
    expect(transmitsOn(trace, "l3")).toEqual([]);
  });

  it("câble croisé : lien établi à 100 Mb/s, ping réussi ; poste 10/100 relié en direct à un autre par un câble croisé", () => {
    const sim = start(copperScenario({ uplinkCrossover: true }));
    const initial = settle(sim);
    expect(find(initial, "phy.no-link")).toEqual([]);
    expect(linkOf(sim, "l3")?.phy).toMatchObject({ status: "ok", speedMbps: 100, crossover: true });
    const view = ping(sim, "pc1", "192.168.10.2");
    const trace = settle(sim);
    expect(view()?.attempts[0]?.status).toBe("reply");
    // Débit établi : 100 Mb/s sur l3 (sérialisation mesurée sur la trace).
    for (const entry of transmitsOn(trace, "l3")) {
      const bytes = Number(entry.params["bytes"]);
      expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(bytes, 100) + 500);
    }
    const direct = new ScenarioBuilder("direct", "Direct")
      .device("pc1", "PC-100", 100, 100)
      .device("pc2", "PC-100", 300, 100)
      .link("pc1", "eth0", "pc2", "eth0")
      .ip("pc1", "eth0", "192.168.1.10/24")
      .ip("pc2", "eth0", "192.168.1.11/24")
      .build();
    // Choix automatique : câble croisé entre deux postes 10/100.
    expect(direct.topology.links[0]?.copper?.ends).toEqual(["T568A", "T568B"]);
    const directSim = start(direct);
    const directPing = ping(directSim, "pc1", "192.168.1.11");
    settle(directSim);
    expect(directPing()?.attempts[0]?.status).toBe("reply");
    const straight = start(ok(setCopper(direct, { linkId: "l1", copper: DEFAULT_COPPER })));
    expect(linkOf(straight, "l1")?.phy).toMatchObject({ status: "no-link", reason: "crossing" });
    const failed = ping(straight, "pc1", "192.168.1.11");
    const straightTrace = settle(straight);
    expect(failed()?.attempts[0]?.status).toBe("failed");
    // Sans lien physique, l'interface du poste est inactive : aucune route, rien n'est émis.
    expect(find(straightTrace, "ip.no-route", "pc1").map((entry) => entry.params["reason"])).toEqual(["interfaces-down"]);
    expect(transmitsOn(straightTrace, "l1")).toEqual([]);
  });

  it("un seul port à croisement automatique suffit : poste 10/100 sur un switch gigabit, câble droit ou croisé, lien à 100 Mb/s", () => {
    for (const ends of [["T568B", "T568B"], ["T568A", "T568B"]] as const) {
      const sim = start(pcOnSwitch({ ends: [...ends] }, { pc: "PC-100" }));
      expect(linkOf(sim, "l1")?.phy).toMatchObject({ status: "ok", speedMbps: 100, maxSpeedMbps: 100, autoMdix: true });
    }
  });
});

describe("Couche physique : catégorie et longueur", () => {
  it("10GBASE-T : catégorie 6 de 70 m, lien limité à 1 Gb/s ; 6 de 55 m ou 6A de 100 m, 10 Gb/s ; 5e, 1 Gb/s ; débits mesurés", () => {
    const limited = start(copperScenario());
    const initial = settle(limited);
    expect(find(initial, "phy.limited").map((entry) => [entry.deviceId, entry.params["linkId"], entry.params["speedMbps"], entry.params["maxSpeedMbps"], entry.params["reason"]])).toEqual([
      ["x1", "l6", 1000, 10000, "cable"],
    ]);
    const cases: Array<[Partial<Copper>, string, number]> = [
      [{ category: "6", length: 55 }, "ok", 10000],
      [{ category: "6A", length: 100 }, "ok", 10000],
      [{ category: "7A", shielding: "S/FTP", length: 90 }, "ok", 10000],
      [{ category: "5e", length: 5 }, "limited", 1000],
      [{ category: "6", length: 70 }, "limited", 1000],
    ];
    for (const [trunk, status, speed] of cases) {
      const sim = start(copperScenario({ trunk }));
      expect([trunk, linkOf(sim, "l6")?.phy.status, linkOf(sim, "l6")?.phy.speedMbps]).toEqual([trunk, status, speed]);
    }
    for (const [trunk, speed] of [[{}, 1000], [{ category: "6A" as const }, 10000]] as const) {
      const sim = start(copperScenario({ trunk }));
      const view = ping(sim, "pc3", "192.168.20.4");
      const trace = settle(sim);
      expect(view()?.attempts[0]?.status).toBe("reply");
      const frames = transmitsOn(trace, "l6");
      expect(frames.length).toBeGreaterThan(0);
      for (const entry of frames) {
        expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), speed) + 500);
      }
    }
  });

  it("au-delà de 100 m : poste gigabit, lien à 10 Mb/s signalé hors spécification ; matériel 10/100, aucun lien (profil) ; jamais de hasard", () => {
    const tolerant = start(pcOnSwitch({ length: 150 }));
    const initial = settle(tolerant);
    expect(find(initial, "phy.out-of-spec").map((entry) => [entry.params["linkId"], entry.params["speedMbps"], entry.params["maxSpeedMbps"]])).toEqual([["l1", 10, 1000]]);
    const view = ping(tolerant, "pc1", "192.168.1.11");
    const trace = settle(tolerant);
    expect(view()?.attempts[0]?.status).toBe("reply");
    for (const entry of transmitsOn(trace, "l1")) {
      expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), 10) + 500);
    }
    const strict = start(pcOnSwitch({ length: 150 }, { pc: "PC-100", sw: "S-8" }));
    expect(linkOf(strict, "l1")?.phy).toMatchObject({ status: "no-link", reason: "cable", maxSpeedMbps: 100 });
    // Profils différents : le port strict refuse le lien.
    const mixed = start(pcOnSwitch({ length: 150 }, { pc: "PC-100" }));
    expect(linkOf(mixed, "l1")?.phy).toMatchObject({ status: "no-link", reason: "cable" });
    // 100 m pile : dans les conditions.
    expect(linkOf(start(pcOnSwitch({ length: 100 }, { pc: "PC-100", sw: "S-8" })), "l1")?.phy).toMatchObject({ status: "ok", speedMbps: 100 });
    // Même câble, mêmes graines différentes : même résultat.
    for (const seed of [1, 2, 99]) {
      expect(start(pcOnSwitch({ length: 150 }), { seed }).snapshot().links.find((link) => link.linkId === "l1")?.phy.speedMbps).toBe(10);
    }
  });

  it("STP : le coût d'un port suit le débit établi ; un lien limité à 1 Gb/s (coût 4) perd le rôle de port racine au profit d'un lien à 10 Gb/s (coût 2)", () => {
    const build = (trunk: Partial<Copper>) => {
      let doc = copperScenario({ trunk });
      doc = ok(connectPorts(doc, { linkId: "l9", a: { deviceId: "x1", portId: "te2" }, b: { deviceId: "x2", portId: "te2" } }));
      doc = ok(setStp(doc, { deviceId: "x1", enabled: true, priority: 4096 }));
      return ok(setStp(doc, { deviceId: "x2", enabled: true, priority: 32768 }));
    };
    const stpOf = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "x2")?.stp;
    const fast = start(build({ category: "6A" }));
    const slow = start(build({ category: "6" }));
    expect([linkOf(fast, "l6")?.phy.speedMbps, linkOf(fast, "l9")?.phy.speedMbps, linkOf(slow, "l6")?.phy.speedMbps, linkOf(slow, "l9")?.phy.speedMbps]).toEqual([10000, 10000, 1000, 10000]);
    // Coûts égaux : te1 (plus petit identifiant de port) ; te1 limité : te2.
    expect([stpOf(fast)?.rootPort, stpOf(fast)?.rootCost]).toEqual(["te1", 2]);
    expect([stpOf(slow)?.rootPort, stpOf(slow)?.rootCost]).toEqual(["te2", 2]);
    expect(stpOf(slow)?.ports.find((port) => port.portId === "te1")).toMatchObject({ cost: 4, role: "alternate" });
  });
});

describe("Couche physique : coupure", () => {
  it("couper puis rebrancher un câble sans lien physique ne change rien au réseau (aucune purge de table MAC)", () => {
    const sim = start(copperScenario());
    settle(sim);
    command(sim, { type: "set-link", linkId: "l3", up: false });
    const cut = settle(sim);
    expect(find(cut, "command.link-down").map((entry) => entry.params["changed"])).toEqual([true]);
    expect(find(cut, "switch.flush")).toEqual([]);
    expect(linkOf(sim, "l3")).toMatchObject({ up: false, phy: { status: "no-link" } });
    command(sim, { type: "set-link", linkId: "l3", up: true });
    expect(find(settle(sim), "switch.flush")).toEqual([]);
    // Un câble qui porte un lien, coupé : purge habituelle.
    command(sim, { type: "set-link", linkId: "l1", up: false });
    expect(find(settle(sim), "switch.flush").map((entry) => entry.deviceId)).toEqual(["sw1"]);
  });
});
