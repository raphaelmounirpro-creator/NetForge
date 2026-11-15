import { describe, expect, it } from "vitest";
import { haScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Haute disponibilité actif/passif (phase 10, tranche 6a) sur le scénario haScenario :
 * FW1 (priorité 200) et FW2 (100), battements chaque seconde sur l9, pair perdu après 3 s ;
 * interfaces surveillées ge0 et ge2 ; adresses virtuelles 192.168.1.1 et 203.0.113.4 (NAT source).
 * Câbles : l3 SW1–FW1 ge0, l9 battements.
 */
const haOf = (sim: Simulation, deviceId: string) => {
  const view = sim.snapshot().devices.find((device) => device.deviceId === deviceId)?.firewall?.ha;
  if (!view) throw new Error("HA attendue");
  return view;
};
const roles = (sim: Simulation) => [haOf(sim, "fw1").role, haOf(sim, "fw2").role];

describe("Haute disponibilité : élection et adresses virtuelles", () => {
  it("FW1, de plus haute priorité, devient actif dès les premiers battements et annonce ses adresses virtuelles", () => {
    const sim = start(haScenario());
    const trace = settle(sim);
    expect(find(trace, "ha.role").map((entry) => [entry.deviceId, entry.params["from"], entry.params["to"], entry.params["reason"]])).toEqual([
      ["fw2", "init", "passive", "lower"],
      ["fw1", "init", "active", "higher"],
    ]);
    expect(find(trace, "ha.gratuitous-arp", "fw1").map((entry) => [entry.params["address"], entry.params["mac"]])).toEqual([
      ["192.168.1.1", "02:4e:46:01:01:01"],
      ["203.0.113.4", "02:4e:46:01:71:04"],
    ]);
    expect(roles(sim)).toEqual(["active", "passive"]);
    expect(haOf(sim, "fw2").peer).toMatchObject({ priority: 200, role: "init" });
  });

  it("le trafic passe par l'actif, joint par la MAC virtuelle ; le passif ne relaie rien et reçoit les sessions par les battements", () => {
    const sim = start(haScenario());
    settle(sim);
    const result = ping(sim, "pc1", "198.51.100.10");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "ha.arp-reply", "fw1").map((entry) => [entry.params["address"], entry.params["to"]])).toEqual([
      ["192.168.1.1", "192.168.1.10"],
      ["203.0.113.4", "203.0.113.1"],
    ]);
    expect(find(trace, "fw.snat", "fw1").map((entry) => entry.params["natSource"])).toEqual(["203.0.113.4"]);
    expect(sim.snapshot().devices.find((device) => device.deviceId === "pc1")?.arpCache.map((entry) => [entry.ip, entry.mac])).toContainEqual(["192.168.1.1", "02:4e:46:01:01:01"]);
    const sync = advanceTo(sim, fromSeconds(2));
    expect(find(sync, "ha.heartbeat-received", "fw2").map((entry) => entry.params["sessions"])).toContain(1);
    expect(haOf(sim, "fw2").syncedSessions).toBe(1);
    const viaPassive = ping(sim, "pc2", "198.51.100.10");
    const dropped = settle(sim);
    expect(viaPassive()?.attempts[0]?.status).not.toBe("reply");
    expect(find(dropped, "ha.standby-dropped", "fw2").map((entry) => entry.params["source"])).toContain("192.168.1.11");
  });
});

describe("Haute disponibilité : bascule", () => {
  it("interface surveillée tombée : priorité 0, FW2 devient actif, le ping en cours continue par la session recopiée ; FW1 reprend la main au rétablissement", () => {
    const sim = start(haScenario());
    advanceTo(sim, fromSeconds(1));
    const result = ping(sim, "pc1", "198.51.100.10", 8);
    advanceTo(sim, fromSeconds(3.5));
    command(sim, { type: "set-link", linkId: "l3", up: false });
    const trace = advanceTo(sim, fromSeconds(9.5));
    expect(find(trace, "ha.priority", "fw1").map((entry) => [entry.params["effective"], entry.params["interface"], entry.time])).toEqual([[0, "ge0", fromSeconds(4)]]);
    expect(find(trace, "ha.role").map((entry) => [entry.deviceId, entry.params["to"], entry.params["reason"]])).toEqual([
      ["fw1", "passive", "lower"],
      ["fw2", "active", "higher"],
    ]);
    // Écho suivant la bascule : rattaché à la session recopiée, sans nouvelle décision de politique.
    expect(find(trace, "fw.accept", "fw2")).toEqual([]);
    expect(find(trace, "fw.session", "fw2").length).toBeGreaterThan(0);
    const attempts = result()?.attempts ?? [];
    expect(attempts.slice(-4).map((attempt) => attempt.status)).toEqual(["reply", "reply", "reply", "reply"]);
    expect(roles(sim)).toEqual(["passive", "active"]);

    command(sim, { type: "set-link", linkId: "l3", up: true });
    const back = advanceTo(sim, fromSeconds(12));
    expect(find(back, "ha.role").map((entry) => [entry.deviceId, entry.params["to"]])).toEqual([
      ["fw1", "active"],
      ["fw2", "passive"],
    ]);
    expect(roles(sim)).toEqual(["active", "passive"]);
  });

  it("session ouverte juste avant la bascule : le membre qui perd la main la transmet dans son dernier battement", () => {
    const sim = start(haScenario());
    settle(sim);
    ping(sim, "pc1", "198.51.100.10");
    settle(sim);
    command(sim, { type: "set-link", linkId: "l3", up: false });
    const trace = advanceTo(sim, fromSeconds(1.5));
    const last = find(trace, "ha.heartbeat-sent", "fw1").at(-1);
    expect([last?.params["role"], last?.params["sessions"]]).toEqual(["passive", 1]);
    expect(roles(sim)).toEqual(["passive", "active"]);
    expect(sim.snapshot().devices.find((device) => device.deviceId === "fw2")?.firewall?.sessions.map((session) => session.natSource)).toEqual(["203.0.113.4"]);
  });

  it("lien de battement coupé : chaque membre perd l'autre après 3 s et se déclare actif (deux actifs)", () => {
    const sim = start(haScenario());
    advanceTo(sim, fromSeconds(1.5));
    command(sim, { type: "set-link", linkId: "l9", up: false });
    const trace = advanceTo(sim, fromSeconds(6));
    expect(find(trace, "ha.peer-lost").map((entry) => [entry.deviceId, entry.time])).toEqual([
      ["fw1", fromSeconds(5)],
      ["fw2", fromSeconds(5)],
    ]);
    expect(find(trace, "ha.role", "fw2").map((entry) => [entry.params["to"], entry.params["reason"]])).toEqual([["active", "peer-lost"]]);
    expect(roles(sim)).toEqual(["active", "active"]);
  });

  it("déterministe : même document, mêmes actions, même suite de décisions", () => {
    const run = () => {
      const sim = start(haScenario());
      advanceTo(sim, fromSeconds(1));
      ping(sim, "pc1", "198.51.100.10", 4);
      advanceTo(sim, fromSeconds(2.5));
      command(sim, { type: "set-link", linkId: "l3", up: false });
      return advanceTo(sim, fromSeconds(7)).map((entry) => [entry.time, entry.code, entry.deviceId]);
    };
    expect(run()).toEqual(run());
  });
});
