import { describe, expect, it } from "vitest";
import { moduleScenario, ScenarioBuilder } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * Modules et fibre Ethernet (phase 12, tranche 5) sur moduleScenario :
 * PC1 — SW1 (S-24S) sfp1 — l2 (fibre) — sfp1 SW2 (S-24S) — PC2 ; R1 (R-300) sfp0 SFP-T — l4 — ge2 SW1 ;
 * PC3 (PC-100) — l5 — sfp1 R1 (SFP-T).
 */
const phyOf = (sim: Simulation, linkId: string) => sim.snapshot().links.find((link) => link.linkId === linkId)?.phy;
const transmitsOn = (trace: readonly TraceEntry[], linkId: string) => find(trace, "eth.transmit").filter((entry) => entry.params["linkId"] === linkId);
/** Durée de sérialisation attendue d'une trame (octets + préambule et intervalle, 20 octets) au débit donné, en ns. */
const serialization = (bytes: number, speedMbps: number) => Math.ceil(((bytes + 20) * 8 * 1000) / speedMbps);

function initial(options: Parameters<typeof moduleScenario>[0]) {
  const sim = start(moduleScenario(options));
  const trace = settle(sim);
  return { sim, trace };
}

describe("Modules : lien Ethernet optique", () => {
  it("établit un lien à 40 Gb/s entre deux baies 2Q et applique le budget de l’alimentation", () => {
    const doc = new ScenarioBuilder("campus-2q", "Liaison Campus 40 Gb/s")
      .device("sw1", "CAMPUS-M-24PXG", 0, 0)
      .device("sw2", "CAMPUS-M-48PXG", 200, 0)
      .campusHardware({ deviceId: "sw1", bay: "2Q", poeSupply: "ac-2" })
      .campusHardware({ deviceId: "sw2", bay: "2Q", poeSupply: "dc-2" })
      .module("sw1", "sfp2", "QSFP+-LR4")
      .module("sw2", "sfp2", "QSFP+-LR4")
      .link("sw1", "sfp2", "sw2", "sfp2")
      .fiber(10000)
      .build();
    const sim = start(doc);
    expect(phyOf(sim, "l1")).toMatchObject({ status: "ok", speedMbps: 40000 });
    expect(sim.snapshot().devices.map(({ bay, poe }) => ({ bay, poe }))).toMatchObject([
      { bay: "2Q", poe: { budgetW: 740 } },
      { bay: "2Q", poe: { budgetW: 970 } },
    ]);
  });

  it.each([
    ["SFP28-SR", "OM3", 70, "ok"],
    ["SFP28-SR", "OM3", 71, "fiber-reach"],
    ["SFP28-SR", "OM4", 100, "ok"],
    ["SFP28-SR", "G.652.D", 70, "fiber-mode"],
    ["SFP28-LR", "G.652.D", 10000, "ok"],
    ["SFP28-LR", "G.652.D", 10001, "fiber-reach"],
  ] as const)("Campus 2Y : %s sur %s à %s m donne %s", (module, type, length, result) => {
    const doc = new ScenarioBuilder("campus-25g", "Liaison Campus 25 Gb/s")
      .device("sw1", "CAMPUS-24PXG-2Y", 0, 0)
      .device("sw2", "CAMPUS-48PXG-2Y", 200, 0)
      .module("sw1", "sfp1", module)
      .module("sw2", "sfp1", module)
      .link("sw1", "sfp1", "sw2", "sfp1")
      .fiber(length, type)
      .build();
    const sim = start(doc);
    if (result === "ok") expect(phyOf(sim, "l1")).toMatchObject({ status: "ok", speedMbps: 25000 });
    else expect(phyOf(sim, "l1")).toMatchObject({ status: "no-link", maxSpeedMbps: 25000, reason: result });
  });

  it("1000BASE-SX aux deux bouts sur 300 m d'OM3 : lien à 1 Gb/s, ping de bout en bout, sérialisation mesurée", () => {
    const { sim } = initial({});
    expect(phyOf(sim, "l2")).toMatchObject({ status: "ok", speedMbps: 1000 });
    const view = ping(sim, "pc1", "192.168.50.2");
    const trace = settle(sim);
    expect(view()?.attempts[0]?.status).toBe("reply");
    const frames = transmitsOn(trace, "l2");
    expect(frames.length).toBeGreaterThan(0);
    for (const entry of frames) expect(Number(entry.params["arrival"]) - Number(entry.params["departure"])).toBe(serialization(Number(entry.params["bytes"]), 1000) + 500);
  });

  it("incompatibilités expliquées à 0 s : fibre monomode pour un module multimode, modules de types différents, fibre trop longue", () => {
    const mode = initial({ fiber: { type: "G.652.D" } });
    expect(phyOf(mode.sim, "l2")).toMatchObject({ status: "no-link", reason: "fiber-mode" });
    expect(find(mode.trace, "phy.no-link").filter((entry) => entry.params["linkId"] === "l2").map((entry) => [entry.time, entry.params["linkId"], entry.params["reason"], entry.params["module"], entry.params["fiberType"]])).toEqual([[0, "l2", "fiber-mode", "SFP-SX", "G.652.D"]]);
    expect(phyOf(initial({ moduleA: "SFP-SX", moduleB: "SFP-LX" }).sim, "l2")).toMatchObject({ status: "no-link", reason: "module-mismatch" });
    const far = initial({ moduleA: "SFP+-SR", fiber: { type: "OM2", length: 100 } });
    expect(phyOf(far.sim, "l2")).toMatchObject({ status: "no-link", reason: "fiber-reach", maxSpeedMbps: 10000 });
    expect(find(far.trace, "phy.no-link").find((entry) => entry.params["linkId"] === "l2")?.params["reachM"]).toBe(82);
  });

  it("portées par type de fibre : 10GBASE-SR à 400 m en OM4, 1000BASE-LX à 550 m en multimode et 5 km en monomode, 10GBASE-LR à 10 km", () => {
    expect(phyOf(initial({ moduleA: "SFP+-SR", fiber: { type: "OM4", length: 400 } }).sim, "l2")).toMatchObject({ status: "ok", speedMbps: 10000 });
    expect(phyOf(initial({ moduleA: "SFP-LX", fiber: { type: "OM2", length: 550 } }).sim, "l2")).toMatchObject({ status: "ok", speedMbps: 1000 });
    expect(phyOf(initial({ moduleA: "SFP-LX", fiber: { type: "OM2", length: 551 } }).sim, "l2")).toMatchObject({ status: "no-link", reason: "fiber-reach" });
    expect(phyOf(initial({ moduleA: "SFP-LX", fiber: { type: "G.652.D", length: 5000 } }).sim, "l2")).toMatchObject({ status: "ok" });
    expect(phyOf(initial({ moduleA: "SFP+-LR", fiber: { type: "G.652.D", length: 10000 } }).sim, "l2")).toMatchObject({ status: "ok", speedMbps: 10000 });
    expect(phyOf(initial({ moduleA: "SFP+-LR", fiber: { type: "OM4", length: 50 } }).sim, "l2")).toMatchObject({ status: "no-link", reason: "fiber-mode" });
  });

  it("module cuivre SFP-T : lien 1000BASE-T vers un switch ; aucun débit commun avec un poste 10/100", () => {
    const { sim } = initial({});
    expect(phyOf(sim, "l4")).toMatchObject({ status: "ok", speedMbps: 1000 });
    expect(phyOf(sim, "l5")).toMatchObject({ status: "no-link", reason: "no-common-speed" });
  });
});

describe("Modules : remplacement à chaud selon le profil", () => {
  it("Campus 4G : le moteur refuse un SFP+ et conserve la liaison gigabit", () => {
    const doc = moduleScenario({});
    doc.topology.devices = doc.topology.devices.map((device) =>
      device.id === "sw2" ? { ...device, model: "CAMPUS-24T-4G" } : device,
    );
    const sim = start(doc);
    settle(sim);
    expect(sim.enqueue({ type: "set-module", deviceId: "sw2", portId: "sfp1", module: "SFP+-SR" })).toMatchObject({
      ok: false, code: "command.unsupported-module",
    });
    expect(phyOf(sim, "l2")).toMatchObject({ status: "ok", speedMbps: 1000 });
  });

  it("un emplacement SFP+ refuse un SFP28 pendant la simulation", () => {
    const { sim } = initial({});
    expect(sim.enqueue({ type: "set-module", deviceId: "sw1", portId: "sfp1", module: "SFP28-SR" })).toMatchObject({
      ok: false, code: "command.unsupported-module",
    });
  });

  it("S-24S : module retiré puis remplacé pendant la simulation ; le lien tombe puis revient, le reste du switch continue", () => {
    const { sim } = initial({});
    command(sim, { type: "set-module", deviceId: "sw2", portId: "sfp1", module: null });
    const removed = settle(sim);
    expect(find(removed, "module.removed").map((entry) => [entry.deviceId, entry.params["portId"], entry.params["module"]])).toEqual([["sw2", "sfp1", "SFP-SX"]]);
    expect(phyOf(sim, "l2")).toMatchObject({ status: "no-link", reason: "no-module" });
    expect(sim.snapshot().devices.find((device) => device.deviceId === "sw2")?.modules).toEqual({});
    const lost = ping(sim, "pc1", "192.168.50.2");
    settle(sim);
    expect(lost()?.attempts[0]?.status).not.toBe("reply");
    // Un module d'un autre type : incompatible avec celui d'en face, expliqué.
    command(sim, { type: "set-module", deviceId: "sw2", portId: "sfp1", module: "SFP-LX" });
    const mismatch = settle(sim);
    expect(find(mismatch, "phy.no-link").map((entry) => entry.params["reason"])).toEqual(["module-mismatch"]);
    command(sim, { type: "set-module", deviceId: "sw2", portId: "sfp1", module: "SFP-SX" });
    const back = settle(sim);
    expect(find(back, "module.inserted").map((entry) => entry.params["module"])).toEqual(["SFP-SX"]);
    expect(phyOf(sim, "l2")).toMatchObject({ status: "ok", speedMbps: 1000 });
    const view = ping(sim, "pc1", "192.168.50.2");
    settle(sim);
    expect(view()?.attempts[0]?.status).toBe("reply");
  });

  it("R-300 : emplacements sans remplacement à chaud, remplacement refusé pendant la simulation ; un port ordinaire n'est pas un emplacement", () => {
    const { sim } = initial({});
    expect(sim.enqueue({ type: "set-module", deviceId: "r1", portId: "sfp0", module: null })).toMatchObject({ ok: false, code: "command.not-hot-swappable" });
    expect(sim.enqueue({ type: "set-module", deviceId: "sw1", portId: "ge1", module: "SFP-T" })).toMatchObject({ ok: false, code: "command.not-a-cage" });
    expect(phyOf(sim, "l4")).toMatchObject({ status: "ok" });
  });
});
