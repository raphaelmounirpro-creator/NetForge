import { describe, expect, it } from "vitest";
import { sdwanScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * SD-WAN du pare-feu (phase 10, tranche 5) sur le scénario sdwanScenario :
 * PC1 192.168.1.10 (LAN) ; FW1 ge2 203.0.113.2 → R1 (priorité 1), ge3 192.0.2.2 → R2 (priorité 2) ;
 * R1 et R2 rejoignent R3, qui dessert EXT 198.51.100.10. Câbles : l2 FW1–R1, l4 R1–R3, l5 R2–R3.
 * Sondes toutes les 2 s (0, 2, 4…) ; une sonde est perdue à l'émission de la suivante ;
 * 3 pertes de suite mettent un membre hors service, 2 réponses de suite le rétablissent.
 */
const sdwan = (sim: Simulation) => {
  const view = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.firewall?.sdwan;
  if (!view) throw new Error("SD-WAN attendu");
  return view;
};

const natSources = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.firewall?.sessions.map((session) => session.natSource) ?? [];

describe("SD-WAN : sondes et membre actif", () => {
  it("sonde chaque lien par son interface ; le trafic sort par le membre de meilleure priorité, avec son adresse en NAT source", () => {
    const sim = start(sdwanScenario());
    const trace = advanceTo(sim, fromSeconds(1));
    expect(find(trace, "sdwan.probe-sent", "fw1").map((entry) => [entry.portId, entry.params["target"], entry.params["sequence"]])).toEqual([
      ["ge2", "198.51.100.10", 1],
      ["ge3", "198.51.100.10", 1],
    ]);
    expect(find(trace, "sdwan.probe-reply", "fw1").map((entry) => entry.params["interface"]).sort()).toEqual(["ge2", "ge3"]);
    // EXT voit chaque sonde avec l'adresse de son lien : ge3 n'emprunte pas la route du membre actif.
    expect(find(trace, "icmp.echo-request", "ext").map((entry) => entry.params["source"]).sort()).toEqual(["192.0.2.2", "203.0.113.2"]);
    const view = sdwan(sim);
    expect(view.active).toBe("ge2");
    expect(view.members.map((member) => [member.interface, member.state, member.failures, member.successes])).toEqual([
      ["ge2", "up", 0, 1],
      ["ge3", "up", 0, 1],
    ]);
    expect(view.members.every((member) => typeof member.lastRtt === "number" && member.lastRtt > 0)).toBe(true);

    const result = ping(sim, "pc1", "198.51.100.10");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(natSources(sim)).toEqual(["203.0.113.2"]);
    const routes = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.routes ?? [];
    expect(routes.filter((route) => route.kind === "sdwan").map((route) => [route.destination, route.prefixLength, route.nextHop, route.portId])).toEqual([["0.0.0.0", 0, "203.0.113.1", "ge2"]]);
  });

  it("panne au-delà du premier routeur : 3 sondes perdues, bascule vers ge3 et sessions de l'ancien lien supprimées ; retour sur ge2 après 2 réponses", () => {
    const sim = start(sdwanScenario());
    advanceTo(sim, fromSeconds(1));
    ping(sim, "pc1", "198.51.100.10");
    settle(sim);
    expect(natSources(sim)).toEqual(["203.0.113.2"]);
    command(sim, { type: "set-link", linkId: "l4", up: false });
    const outage = advanceTo(sim, fromSeconds(9));
    // Sondes de 2, 4 et 6 s perdues, constatées à 4, 6 et 8 s.
    expect(find(outage, "sdwan.probe-lost", "fw1").map((entry) => [entry.params["interface"], entry.params["failures"], entry.time])).toEqual([
      ["ge2", 1, fromSeconds(4)],
      ["ge2", 2, fromSeconds(6)],
      ["ge2", 3, fromSeconds(8)],
    ]);
    expect(find(outage, "sdwan.member-down", "fw1").map((entry) => [entry.params["interface"], entry.time])).toEqual([["ge2", fromSeconds(8)]]);
    expect(find(outage, "sdwan.switch", "fw1").map((entry) => [entry.params["from"], entry.params["to"], entry.params["flushed"]])).toEqual([["ge2", "ge3", 1]]);
    expect(sdwan(sim).active).toBe("ge3");
    expect(natSources(sim)).toEqual([]);

    const during = ping(sim, "pc1", "198.51.100.10");
    const trace = settle(sim);
    expect(during()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "fw.snat", "fw1").map((entry) => entry.params["natSource"])).toEqual(["192.0.2.2"]);

    command(sim, { type: "set-link", linkId: "l4", up: true });
    const recovery = advanceTo(sim, fromSeconds(15));
    expect(find(recovery, "sdwan.member-up", "fw1").map((entry) => [entry.params["interface"], entry.params["successes"]])).toEqual([["ge2", 2]]);
    expect(find(recovery, "sdwan.switch", "fw1").map((entry) => [entry.params["from"], entry.params["to"]])).toEqual([["ge3", "ge2"]]);
    expect(sdwan(sim).active).toBe("ge2");
    const after = ping(sim, "pc1", "198.51.100.10");
    const back = settle(sim);
    expect(after()?.attempts[0]?.status).toBe("reply");
    expect(find(back, "fw.snat", "fw1").map((entry) => entry.params["natSource"])).toEqual(["203.0.113.2"]);
  });

  it("câble du lien coupé : aucune sonde ne part sur ge2, bascule après 3 intervalles ; plus aucun lien : route SD-WAN retirée", () => {
    const sim = start(sdwanScenario());
    advanceTo(sim, fromSeconds(1));
    command(sim, { type: "set-link", linkId: "l2", up: false });
    const trace = advanceTo(sim, fromSeconds(9));
    expect(find(trace, "sdwan.probe-sent", "fw1").map((entry) => entry.portId)).not.toContain("ge2");
    expect(find(trace, "sdwan.switch", "fw1").map((entry) => [entry.params["to"], entry.time])).toEqual([["ge3", fromSeconds(8)]]);
    command(sim, { type: "set-link", linkId: "l3", up: false });
    const none = advanceTo(sim, fromSeconds(17));
    expect(find(none, "sdwan.switch", "fw1").map((entry) => [entry.params["from"], entry.params["to"]])).toEqual([["ge3", null]]);
    const routes = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.routes ?? [];
    expect(routes.filter((route) => route.kind === "sdwan")).toEqual([]);
    const result = ping(sim, "pc1", "198.51.100.10");
    settle(sim);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
  });

  it("sondes vers la passerelle : une panne au-delà du premier routeur passe inaperçue, le trafic est perdu", () => {
    const sim = start(sdwanScenario({ probeGateway: true }));
    advanceTo(sim, fromSeconds(1));
    command(sim, { type: "set-link", linkId: "l4", up: false });
    const trace = advanceTo(sim, fromSeconds(9));
    expect(find(trace, "sdwan.probe-sent", "fw1").filter((entry) => entry.portId === "ge2").every((entry) => entry.params["target"] === "203.0.113.1")).toBe(true);
    expect(find(trace, "sdwan.probe-lost", "fw1")).toEqual([]);
    expect(sdwan(sim).active).toBe("ge2");
    const result = ping(sim, "pc1", "198.51.100.10");
    settle(sim);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
  });

  it("déterministe : même document, même suite de décisions", () => {
    const run = () => {
      const sim = start(sdwanScenario());
      advanceTo(sim, fromSeconds(1));
      command(sim, { type: "set-link", linkId: "l4", up: false });
      return advanceTo(sim, fromSeconds(10)).map((entry) => [entry.time, entry.code, entry.deviceId]);
    };
    expect(run()).toEqual(run());
  });
});
