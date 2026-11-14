import { describe, expect, it } from "vitest";
import { remoteAccessScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";
import type { TraceEntry } from "./trace.js";

/*
 * VPN d'accès distant (phase 10, tranche 5c) sur le scénario remoteAccessScenario :
 * PC1 192.168.1.10 — FW1 (203.0.113.2, plage 10.8.0.10-10.8.0.11) — R1 « Internet » — SW1 — NOM1 192.0.2.10, NOM2 192.0.2.11.
 * Contrôles de vivacité toutes les 5 s, poste ou passerelle déclaré mort après 3 contrôles manqués. Câble l4 : SW1–NOM1.
 */
const clientOf = (sim: Simulation, deviceId: string) => sim.snapshot().devices.find((device) => device.deviceId === deviceId)?.vpnClient ?? null;
const remoteClients = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.firewall?.remoteClients ?? [];
const fwRoutes = (sim: Simulation) => (sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.routes ?? []).filter((route) => route.kind === "vpn");

/** Adresses privées (LAN et plage) vues par R1 : aucune tant que le trafic passe par le tunnel. */
const privateSeenBy = (trace: readonly TraceEntry[], deviceId: string) =>
  trace.filter((entry) => entry.deviceId === deviceId).flatMap((entry) => Object.values(entry.params).filter((value) => typeof value === "string" && (value.startsWith("192.168.") || value.startsWith("10.8."))));

function connected(options: Parameters<typeof remoteAccessScenario>[0] = {}) {
  const sim = start(remoteAccessScenario(options));
  command(sim, { type: "vpn-connect", deviceId: "nom1", gateway: "203.0.113.2", keyId: "NOMADE" });
  const trace = settle(sim);
  return { sim, trace };
}

describe("VPN d'accès distant : connexion", () => {
  it("le poste obtient la première adresse de la plage et les réseaux accessibles ; le pare-feu crée une route /32 vers lui", () => {
    const { sim, trace } = connected();
    expect(find(trace, "vpn.ike-sent", "nom1").map((entry) => entry.params["type"])).toEqual(["init"]);
    expect(find(trace, "vpn.client-assigned", "fw1").map((entry) => [entry.params["address"], entry.params["peer"]])).toEqual([["10.8.0.10", "192.0.2.10"]]);
    expect(clientOf(sim, "nom1")).toMatchObject({ gateway: "203.0.113.2", status: "up", address: "10.8.0.10", networks: ["192.168.1.0/24"] });
    const client = clientOf(sim, "nom1");
    const [record] = remoteClients(sim);
    expect(record).toMatchObject({ address: "10.8.0.10", peer: "192.0.2.10" });
    expect(record?.inboundSpi).toBe(client?.outboundSpi);
    expect(record?.outboundSpi).toBe(client?.inboundSpi);
    expect(fwRoutes(sim).map((route) => [route.destination, route.prefixLength, route.nextHop, route.portId])).toEqual([["10.8.0.10", 32, "192.0.2.10", "ge2"]]);
    const pcRoutes = (sim.snapshot().devices.find((device) => device.deviceId === "nom1")?.routes ?? []).filter((route) => route.kind === "vpn");
    expect(pcRoutes.map((route) => [route.destination, route.prefixLength, route.nextHop])).toEqual([["192.168.1.0", 24, "203.0.113.2"]]);
  });

  it("le ping du poste nomade passe par le tunnel avec l'adresse attribuée ; R1 ne voit que des adresses publiques", () => {
    const { sim } = connected();
    const result = ping(sim, "nom1", "192.168.1.10");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "icmp.echo-request", "pc1").map((entry) => entry.params["source"])).toEqual(["10.8.0.10"]);
    expect(find(trace, "fw.accept", "fw1").map((entry) => [entry.params["fromZone"], entry.params["toZone"], entry.params["policyId"]])).toEqual([["vpn", "lan", 10]]);
    expect(find(trace, "vpn.encapsulated").map((entry) => [entry.deviceId, entry.params["source"], entry.params["destination"]])).toEqual([
      ["nom1", "10.8.0.10", "192.168.1.10"],
      ["fw1", "192.168.1.10", "10.8.0.10"],
    ]);
    expect(find(trace, "vpn.decapsulated").map((entry) => entry.deviceId)).toEqual(["fw1", "nom1"]);
    expect(privateSeenBy(trace, "r1")).toEqual([]);
    const id = command(sim, { type: "connect", deviceId: "nom1", destination: "192.168.1.10", port: 80, protocol: "tcp" });
    settle(sim);
    expect(sim.snapshot().connections.find((view) => view.id === id)).toMatchObject({ status: "connected" });
  });

  it("deux postes reçoivent deux adresses ; plage épuisée : refus INTERNAL_ADDRESS_FAILURE ; identifiant faux : refus d'authentification", () => {
    const { sim } = connected();
    command(sim, { type: "vpn-connect", deviceId: "nom2", gateway: "203.0.113.2", keyId: "NOMADE" });
    settle(sim);
    expect(remoteClients(sim).map((item) => [item.address, item.peer])).toEqual([
      ["10.8.0.10", "192.0.2.10"],
      ["10.8.0.11", "192.0.2.11"],
    ]);
    const single = connected({ singleAddress: true }).sim;
    command(single, { type: "vpn-connect", deviceId: "nom2", gateway: "203.0.113.2", keyId: "NOMADE" });
    const refused = settle(single);
    expect(find(refused, "vpn.refused", "fw1").map((entry) => entry.params["reason"])).toEqual(["no-address"]);
    expect(clientOf(single, "nom2")).toMatchObject({ status: "failed", reason: "no-address" });
    const wrong = start(remoteAccessScenario());
    command(wrong, { type: "vpn-connect", deviceId: "nom1", gateway: "203.0.113.2", keyId: "AUTRE" });
    const denied = settle(wrong);
    expect(find(denied, "vpn.client-rejected", "nom1").map((entry) => entry.params["reason"])).toEqual(["auth"]);
    expect(remoteClients(wrong)).toEqual([]);
  });

  it("refuse les commandes invalides : passerelle qui n'est pas une adresse, identifiant invalide, déconnexion sans client, équipement qui n'est pas un PC", () => {
    const sim = start(remoteAccessScenario());
    expect(sim.enqueue({ type: "vpn-connect", deviceId: "nom1", gateway: "passerelle", keyId: "NOMADE" })).toMatchObject({ ok: false, code: "command.invalid-destination" });
    expect(sim.enqueue({ type: "vpn-connect", deviceId: "nom1", gateway: "203.0.113.2", keyId: "clé secrète" })).toMatchObject({ ok: false, code: "command.invalid-key" });
    expect(sim.enqueue({ type: "vpn-disconnect", deviceId: "nom1" })).toMatchObject({ ok: false, code: "command.no-vpn-client" });
    expect(sim.enqueue({ type: "vpn-connect", deviceId: "r1", gateway: "203.0.113.2", keyId: "NOMADE" })).toMatchObject({ ok: false, code: "command.not-a-pc" });
  });
});

describe("VPN d'accès distant : déconnexion et pertes", () => {
  it("déconnexion : suppression annoncée, adresse libérée ; le trafic du LAN vers l'adresse libérée est refusé", () => {
    const { sim } = connected();
    command(sim, { type: "vpn-disconnect", deviceId: "nom1" });
    const trace = settle(sim);
    expect(find(trace, "vpn.ike-sent", "nom1").map((entry) => entry.params["type"])).toEqual(["delete"]);
    expect(find(trace, "vpn.client-removed", "fw1").map((entry) => [entry.params["address"], entry.params["reason"]])).toEqual([["10.8.0.10", "delete"]]);
    expect(clientOf(sim, "nom1")).toMatchObject({ status: "down", reason: "local", address: null });
    expect(fwRoutes(sim)).toEqual([]);
    ping(sim, "pc1", "10.8.0.10");
    const refused = settle(sim);
    expect(find(refused, "vpn.no-tunnel", "fw1").map((entry) => [entry.params["destination"], entry.params["remote"]])).toEqual([["10.8.0.10", true]]);
  });

  it("câble du poste coupé : les deux extrémités constatent 3 contrôles manqués et suppriment la connexion à 20 s", () => {
    const { sim } = connected();
    advanceTo(sim, fromSeconds(1));
    command(sim, { type: "set-link", linkId: "l4", up: false });
    const trace = advanceTo(sim, fromSeconds(21));
    expect(find(trace, "vpn.client-removed", "fw1").map((entry) => [entry.params["reason"], entry.time])).toEqual([["dpd", fromSeconds(20)]]);
    expect(find(trace, "vpn.client-down", "nom1").map((entry) => [entry.params["reason"], Math.floor(entry.time / fromSeconds(1))])).toEqual([["dpd", 20]]);
    expect(remoteClients(sim)).toEqual([]);
  });

  it("déterministe : même document, mêmes actions, même suite de décisions", () => {
    const run = () => {
      const { sim, trace } = connected();
      ping(sim, "nom1", "192.168.1.10");
      return [...trace, ...settle(sim), ...advanceTo(sim, fromSeconds(11))].map((entry) => [entry.time, entry.code, entry.deviceId]);
    };
    expect(run()).toEqual(run());
  });
});
