import { describe, expect, it } from "vitest";
import { domainsScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";

/*
 * Pare-feux logiques (phase 10, tranche 6b) sur le scénario domainsScenario :
 * CLIENT-A (ge0 LAN 10.1.0.0/24, ge2 sortie 203.0.113.2) et CLIENT-B (ge1 LAN 10.2.0.0/24, ge3 sortie 192.0.2.2)
 * sur FW1 ; politiques communes, dont 20 LAN → LAN tout accepté.
 */
const firewall = (sim: Simulation) => {
  const view = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.firewall;
  if (!view) throw new Error("pare-feu attendu");
  return view;
};

describe("Pare-feux logiques : routage et isolement", () => {
  it("chaque client sort par sa propre route par défaut, traduit en l'adresse de sa propre sortie", () => {
    const sim = start(domainsScenario());
    const a = ping(sim, "pca", "198.51.100.10");
    const b = ping(sim, "pcb", "198.51.100.10");
    const trace = settle(sim);
    expect([a()?.attempts[0]?.status, b()?.attempts[0]?.status]).toEqual(["reply", "reply"]);
    expect(find(trace, "fw.snat", "fw1").map((entry) => [entry.params["source"], entry.params["natSource"]])).toEqual([
      ["10.1.0.10", "203.0.113.2"],
      ["10.2.0.10", "192.0.2.2"],
    ]);
    expect(firewall(sim).sessions.map((session) => [session.source, session.domain])).toEqual([
      ["10.1.0.10", "CLIENT-A"],
      ["10.2.0.10", "CLIENT-B"],
    ]);
    expect(firewall(sim).domains).toEqual([
      { name: "root", interfaces: ["ge4", "ge5"], sessions: 0 },
      { name: "CLIENT-A", interfaces: ["ge0", "ge2"], sessions: 1 },
      { name: "CLIENT-B", interfaces: ["ge1", "ge3"], sessions: 1 },
    ]);
  });

  it("un client ne joint jamais l'autre, même avec une politique qui accepte tout entre LAN ; refus journalisé", () => {
    const sim = start(domainsScenario());
    const result = ping(sim, "pca", "10.2.0.10");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
    expect(find(trace, "fw.domain-isolated", "fw1").map((entry) => [entry.params["fromDomain"], entry.params["toDomain"]])).toEqual([["CLIENT-A", "CLIENT-B"]]);
    expect(find(trace, "fw.accept", "fw1")).toEqual([]);
    expect(find(trace, "icmp.echo-request", "pcb")).toEqual([]);
    expect(firewall(sim).log.map((entry) => [entry.event, entry.domain, entry.detail, entry.action])).toEqual([["isolation", "CLIENT-A", "CLIENT-B", "deny"]]);
  });

  it("l'adresse du pare-feu dans l'autre client est injoignable ; celle de son propre client répond si l'accès d'administration l'autorise", () => {
    const sim = start(domainsScenario());
    const other = ping(sim, "pca", "10.2.0.1");
    const trace = settle(sim);
    expect(other()?.attempts[0]?.status).not.toBe("reply");
    expect(find(trace, "fw.domain-isolated", "fw1").map((entry) => entry.params["destination"])).toEqual(["10.2.0.1"]);
    const own = ping(sim, "pca", "10.1.0.1");
    const local = settle(sim);
    expect(own()?.attempts[0]?.status).not.toBe("reply");
    expect(find(local, "fw.domain-isolated")).toEqual([]);
    expect(find(local, "fw.local-denied", "fw1")).toHaveLength(1);
  });

  it("une connexion TCP du client B vers EXT s'établit par sa sortie ; déterministe", () => {
    const run = () => {
      const sim = start(domainsScenario());
      const id = command(sim, { type: "connect", deviceId: "pcb", destination: "198.51.100.10", port: 80, protocol: "tcp" });
      const trace = settle(sim);
      return { status: sim.snapshot().connections.find((view) => view.id === id)?.status, trace: trace.map((entry) => [entry.time, entry.code, entry.deviceId]) };
    };
    const first = run();
    expect(first.status).toBe("connected");
    expect(run().trace).toEqual(first.trace);
  });
});
