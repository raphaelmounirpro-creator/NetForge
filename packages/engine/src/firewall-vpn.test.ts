import { describe, expect, it } from "vitest";
import { vpnScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";
import type { TraceEntry } from "./trace.js";

/*
 * VPN IPsec site à site (phase 10, tranche 5b) sur le scénario vpnScenario :
 * PC1 192.168.1.10 — FW1 (203.0.113.2) — R1 « Internet » — FW2 (198.51.100.2) — PC2 192.168.2.10.
 * FW2, d'adresse la plus petite, négocie. Contrôles toutes les 5 s, pair mort après 3 contrôles sans réponse.
 * Câble l3 : R1–FW2.
 */
const tunnelOf = (sim: Simulation, deviceId: string) => {
  const view = sim.snapshot().devices.find((device) => device.deviceId === deviceId)?.firewall?.tunnels[0];
  if (!view) throw new Error("tunnel attendu");
  return view;
};

/** Adresses IPv4 vues par R1 : jamais celles des réseaux privés. */
const privateSeenBy = (trace: readonly TraceEntry[], deviceId: string) =>
  trace.filter((entry) => entry.deviceId === deviceId).flatMap((entry) => Object.values(entry.params).filter((value) => typeof value === "string" && value.startsWith("192.168.")));

describe("VPN site à site : négociation", () => {
  it("FW2 négocie, FW1 accepte : SPI croisés hors des valeurs réservées, routes VPN actives", () => {
    const sim = start(vpnScenario());
    const trace = settle(sim);
    expect(find(trace, "vpn.ike-sent").map((entry) => [entry.deviceId, entry.params["type"]])).toEqual([
      ["fw2", "init"],
      ["fw1", "accept"],
    ]);
    expect(find(trace, "vpn.tunnel-up").map((entry) => [entry.deviceId, entry.params["role"]])).toEqual([
      ["fw1", "responder"],
      ["fw2", "initiator"],
    ]);
    const a = tunnelOf(sim, "fw1");
    const b = tunnelOf(sim, "fw2");
    expect([a.status, b.status, a.initiator, b.initiator]).toEqual(["up", "up", false, true]);
    expect(a.inboundSpi).toBe(b.outboundSpi);
    expect(b.inboundSpi).toBe(a.outboundSpi);
    for (const spi of [a.inboundSpi, b.inboundSpi]) expect(spi).toBeGreaterThanOrEqual(256);
    const routes = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.routes ?? [];
    expect(routes.filter((route) => route.kind === "vpn").map((route) => [route.destination, route.prefixLength, route.nextHop, route.portId, route.active])).toEqual([["192.168.2.0", 24, "198.51.100.2", "ge2", true]]);
  });

  it("identifiant de clé différent : refus d'authentification, nouvelles tentatives, aucun trafic en clair", () => {
    const sim = start(vpnScenario({ keyMismatch: true }));
    const trace = settle(sim);
    expect(find(trace, "vpn.refused", "fw1").map((entry) => entry.params["reason"])).toEqual(["auth"]);
    expect(find(trace, "vpn.rejected", "fw2").map((entry) => entry.params["reason"])).toEqual(["auth"]);
    expect([tunnelOf(sim, "fw1").status, tunnelOf(sim, "fw2").status, tunnelOf(sim, "fw2").reason]).toEqual(["failed", "failed", "auth"]);
    const retries = advanceTo(sim, fromSeconds(11));
    expect(find(retries, "vpn.ike-sent", "fw2").map((entry) => [entry.params["type"], entry.time])).toEqual([
      ["init", fromSeconds(5)],
      ["init", fromSeconds(10)],
    ]);
    const result = ping(sim, "pc1", "192.168.2.10");
    const blocked = settle(sim);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
    expect(find(blocked, "vpn.no-tunnel", "fw1").map((entry) => [entry.params["tunnel"], entry.params["status"]])).toEqual([["SITE-B", "failed"]]);
    expect(privateSeenBy(blocked, "r1")).toEqual([]);
  });

  it("sélecteurs de trafic différents : refus TS_UNACCEPTABLE", () => {
    const sim = start(vpnScenario({ selectorMismatch: true }));
    const trace = settle(sim);
    expect(find(trace, "vpn.refused", "fw1").map((entry) => entry.params["reason"])).toEqual(["selectors"]);
    expect(tunnelOf(sim, "fw2").reason).toBe("selectors");
  });
});

describe("VPN site à site : trafic et coupure", () => {
  it("le ping traverse le tunnel : politiques LAN → VPN puis VPN → LAN, R1 ne voit que des paquets ESP entre adresses publiques", () => {
    const sim = start(vpnScenario());
    settle(sim);
    const result = ping(sim, "pc1", "192.168.2.10");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "fw.accept", "fw1").map((entry) => [entry.params["fromZone"], entry.params["toZone"], entry.params["policyId"]])).toEqual([["lan", "vpn", 10]]);
    expect(find(trace, "fw.accept", "fw2").map((entry) => [entry.params["fromZone"], entry.params["toZone"], entry.params["policyId"]])).toEqual([["vpn", "lan", 20]]);
    expect(find(trace, "vpn.encapsulated").map((entry) => [entry.deviceId, entry.params["sequence"], entry.params["source"]])).toEqual([
      ["fw1", 1, "192.168.1.10"],
      ["fw2", 1, "192.168.2.10"],
    ]);
    expect(find(trace, "vpn.decapsulated").map((entry) => entry.deviceId)).toEqual(["fw2", "fw1"]);
    // Aucune traduction : PC2 voit l'adresse privée de PC1.
    expect(find(trace, "icmp.echo-request", "pc2").map((entry) => entry.params["source"])).toEqual(["192.168.1.10"]);
    expect(find(trace, "fw.snat")).toEqual([]);
    expect(privateSeenBy(trace, "r1")).toEqual([]);
    expect(find(trace, "ip.forward", "r1").map((entry) => entry.params["destination"]).sort()).toEqual(["198.51.100.2", "203.0.113.2"]);
    expect([tunnelOf(sim, "fw1").packetsOut, tunnelOf(sim, "fw1").packetsIn]).toEqual([1, 1]);
  });

  it("une connexion TCP ouverte depuis le site A et le trafic vers Internet restent séparés", () => {
    const sim = start(vpnScenario());
    settle(sim);
    const id = command(sim, { type: "connect", deviceId: "pc1", destination: "192.168.2.10", port: 80, protocol: "tcp" });
    settle(sim);
    expect(sim.snapshot().connections.find((view) => view.id === id)).toMatchObject({ status: "connected" });
    expect(tunnelOf(sim, "fw1").packetsOut).toBeGreaterThanOrEqual(3);
  });

  it("coupure au-delà de FW1 : 3 contrôles sans réponse, tunnel tombé et trafic refusé ; renégocié au rétablissement", () => {
    const sim = start(vpnScenario());
    settle(sim);
    advanceTo(sim, fromSeconds(2));
    command(sim, { type: "set-link", linkId: "l3", up: false });
    const outage = advanceTo(sim, fromSeconds(21));
    expect(find(outage, "vpn.dpd-missed", "fw1").map((entry) => [entry.params["misses"], entry.time])).toEqual([
      [1, fromSeconds(10)],
      [2, fromSeconds(15)],
      [3, fromSeconds(20)],
    ]);
    expect(find(outage, "vpn.tunnel-down").map((entry) => [entry.deviceId, entry.params["reason"], entry.time])).toEqual([
      ["fw1", "dpd", fromSeconds(20)],
      ["fw2", "dpd", fromSeconds(20)],
    ]);
    const routes = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.routes ?? [];
    expect(routes.filter((route) => route.kind === "vpn").map((route) => [route.active, route.reason])).toEqual([[false, "tunnel-down"]]);
    const during = ping(sim, "pc1", "192.168.2.10");
    const refused = settle(sim);
    expect(during()?.attempts[0]?.status).not.toBe("reply");
    expect(find(refused, "vpn.no-tunnel", "fw1").map((entry) => entry.params["status"])).toEqual(["down"]);
    expect(privateSeenBy(refused, "r1")).toEqual([]);

    // Le ping sans réponse a mené l'horloge à 25 s : câble rétabli après la tentative de 25 s, renégociation à 30 s.
    command(sim, { type: "set-link", linkId: "l3", up: true });
    const recovery = advanceTo(sim, fromSeconds(31));
    expect(find(recovery, "vpn.tunnel-up").map((entry) => [entry.deviceId, Math.floor(entry.time / fromSeconds(1))])).toEqual([
      ["fw1", 30],
      ["fw2", 30],
    ]);
    const after = ping(sim, "pc1", "192.168.2.10");
    settle(sim);
    expect(after()?.attempts[0]?.status).toBe("reply");
  });

  it("réseau absent du tunnel : FW1 encapsule (politique DMZ → VPN), FW2 rejette le paquet hors des réseaux négociés", () => {
    const sim = start(vpnScenario({ outsider: true }));
    settle(sim);
    const result = ping(sim, "srv", "192.168.2.10");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
    expect(find(trace, "fw.accept", "fw1").map((entry) => [entry.params["fromZone"], entry.params["toZone"], entry.params["policyId"]])).toEqual([["dmz", "vpn", 15]]);
    expect(find(trace, "vpn.esp-dropped", "fw2").map((entry) => [entry.params["reason"], entry.params["source"]])).toEqual([["selectors", "10.0.0.10"]]);
    expect(find(trace, "icmp.echo-request", "pc2")).toEqual([]);
  });

  it("déterministe : même document, même suite de décisions", () => {
    const run = () => {
      const sim = start(vpnScenario());
      settle(sim);
      ping(sim, "pc1", "192.168.2.10");
      settle(sim);
      command(sim, { type: "set-link", linkId: "l3", up: false });
      return advanceTo(sim, fromSeconds(22)).map((entry) => [entry.time, entry.code, entry.deviceId]);
    };
    expect(run()).toEqual(run());
  });
});
