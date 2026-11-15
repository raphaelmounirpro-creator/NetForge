import { setListeningPort } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMETERS } from "./parameters.js";
import { firewallScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Pare-feu NG-100 (phase 10, tranche 2) sur le scénario de référence :
 * PC1 (LAN 192.168.1.10), SRV (DMZ 10.0.0.10 : TCP 80, 443, UDP 123),
 * EXT (198.51.100.10 derrière R1, côté WAN : TCP 80, UDP 53). Politiques :
 * 10 LAN→WAN (HTTP, HTTPS, DNS, PING), 20 LAN→DMZ vers SRV (WEB), 30 WAN→DMZ
 * vers SRV (HTTP), 40 LAN→DMZ rejet, 50 LAN→WAN HTTP (masquée par 10).
 */
function connect(sim: Simulation, from: string, destination: string, port: number, protocol: "tcp" | "udp" = "tcp") {
  const id = command(sim, { type: "connect", deviceId: from, destination, port, protocol });
  return () => sim.snapshot().connections.find((view) => view.id === id);
}

const firewall = (sim: Simulation) => {
  const view = sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.firewall;
  if (!view) throw new Error("pare-feu attendu");
  return view;
};
const hits = (sim: Simulation): Record<string, number> => Object.fromEntries<number>([...firewall(sim).policies.map((policy) => [String(policy.id), policy.hits] as const), ["implicit", firewall(sim).implicitHits] as const]);

describe("pare-feu : décisions et ordre de traitement", () => {
  it("LAN → DMZ HTTP : accepté par la politique 20, puis tout l'échange passe par la session (aller et retour)", () => {
    const sim = start(firewallScenario());
    const view = connect(sim, "pc1", "10.0.0.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected", closed: true });
    expect(find(trace, "fw.accept", "fw1").map((entry) => [entry.params["policyId"], entry.params["fromZone"], entry.params["toZone"]])).toEqual([[20, "lan", "dmz"]]);
    // SYN,ACK, ACK, FIN,ACK du client, FIN,ACK du serveur, dernier ACK : aucune nouvelle décision de politique.
    const followed = find(trace, "fw.session", "fw1");
    expect(followed.map((entry) => entry.params["direction"])).toEqual(["reply", "original", "original", "reply", "original"]);
    expect(followed.map((entry) => entry.params["state"])).toEqual(["syn-recv", "established", "fin-wait", "last-ack", "time-wait"]);
    const [session] = firewall(sim).sessions;
    expect(session).toMatchObject({ protocol: "tcp", source: "192.168.1.10", destination: "10.0.0.10", destinationPort: 80, fromZone: "lan", toZone: "dmz", policyId: 20, state: "time-wait", packets: 6 });
    // Durée de vie en TIME_WAIT : 120 s après le dernier paquet (netfilter).
    expect((session?.expiresAt ?? 0) - (followed.at(-1)?.time ?? 0)).toBe(fromSeconds(120));
    expect(hits(sim)).toEqual({ 10: 0, 20: 1, 30: 0, 40: 0, 50: 0, implicit: 0 });
  });

  it("LAN → DMZ SSH : rejeté par la politique 40, ICMP « communication interdite » (code 13), journalisé, sans session", () => {
    const sim = start(firewallScenario());
    const view = connect(sim, "pc1", "10.0.0.10", 22);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "unreachable", errorType: "destination-unreachable", errorCode: 13, from: "192.168.1.1", attempts: 1 });
    expect(find(trace, "fw.reject", "fw1").map((entry) => entry.params["policyId"])).toEqual([40]);
    expect(firewall(sim).sessions).toEqual([]);
    expect(firewall(sim).log).toEqual([{ time: expect.any(Number) as number, event: "traffic", detail: null, policyId: 40, action: "reject", protocol: "tcp", source: "192.168.1.10", destination: "10.0.0.10", port: 22, fromZone: "lan", toZone: "dmz", domain: "root" }]);
  });

  it("l'ordre décide : la politique 40 placée avant la 20 rejette aussi le HTTP", () => {
    const sim = start(firewallScenario({ rejectFirst: true }));
    const view = connect(sim, "pc1", "10.0.0.10", 80);
    settle(sim);
    expect(view()).toMatchObject({ status: "unreachable", errorCode: 13 });
    expect(hits(sim)).toEqual({ 10: 0, 40: 1, 20: 0, 30: 0, 50: 0, implicit: 0 });
  });

  it("WAN → DMZ : HTTP accepté par la politique 30 ; HTTPS refusé implicitement, en silence, à chaque SYN", () => {
    const sim = start(firewallScenario());
    const web = connect(sim, "ext", "10.0.0.10", 80);
    const secure = connect(sim, "ext", "10.0.0.10", 443);
    const trace = settle(sim);
    expect(web()).toMatchObject({ status: "connected" });
    expect(secure()).toMatchObject({ status: "timeout", attempts: 3 });
    expect(find(trace, "fw.deny", "fw1").map((entry) => [entry.params["policyId"], entry.params["reason"], entry.params["port"]])).toEqual([
      [0, "implicit", 443],
      [0, "implicit", 443],
      [0, "implicit", 443],
    ]);
    expect(hits(sim)).toEqual({ 10: 0, 20: 0, 30: 1, 40: 0, 50: 0, implicit: 3 });
    // Journal : la politique 30 (journalisée) puis les trois refus implicites.
    expect(firewall(sim).log.map((entry) => [entry.policyId, entry.action, entry.port])).toEqual([
      [30, "accept", 80],
      [0, "deny", 443],
      [0, "deny", 443],
      [0, "deny", 443],
    ]);
  });

  it("ICMP : LAN → WAN accepté (PING), réponse par la session ; WAN → LAN refusé implicitement", () => {
    const sim = start(firewallScenario());
    const outbound = ping(sim, "pc1", "198.51.100.10", 1);
    const inbound = ping(sim, "ext", "192.168.1.10", 1);
    settle(sim);
    expect(outbound()?.attempts.map((attempt) => attempt.status)).toEqual(["reply"]);
    expect(inbound()?.attempts.map((attempt) => attempt.status)).toEqual(["timeout"]);
    const [session] = firewall(sim).sessions;
    expect(session).toMatchObject({ protocol: "icmp", policyId: 10, state: "active", packets: 2 });
  });

  it("accès d'administration : le pare-feu répond au ping côté LAN (autorisé), pas côté WAN", () => {
    const sim = start(firewallScenario());
    const lan = ping(sim, "pc1", "192.168.1.1", 1);
    const wan = ping(sim, "ext", "203.0.113.2", 1);
    const trace = settle(sim);
    expect(lan()?.attempts.map((attempt) => attempt.status)).toEqual(["reply"]);
    expect(wan()?.attempts.map((attempt) => attempt.status)).toEqual(["timeout"]);
    expect(find(trace, "fw.local-denied", "fw1").map((entry) => [entry.params["source"], entry.params["interface"]])).toEqual([["198.51.100.10", "ge2"]]);
  });

  it("UDP : session « répondue » après la réponse ; une erreur ICMP liée à la session est relayée", () => {
    const sim = start(firewallScenario());
    const dns = connect(sim, "pc1", "198.51.100.10", 53, "udp");
    settle(sim);
    expect(dns()).toMatchObject({ status: "connected" });
    expect(firewall(sim).sessions.map((session) => [session.protocol, session.state])).toEqual([["udp", "replied"]]);

    const doc = setListeningPort(firewallScenario(), { deviceId: "ext", protocol: "udp", port: 53, listening: false });
    if (!doc.ok) throw new Error("document attendu");
    const silent = start(doc.document);
    const refused = connect(silent, "pc1", "198.51.100.10", 53, "udp");
    const trace = settle(silent);
    expect(refused()).toMatchObject({ status: "refused", errorCode: 3, from: "198.51.100.10" });
    expect(find(trace, "fw.related", "fw1").map((entry) => [entry.params["type"], entry.params["code"]])).toEqual([["destination-unreachable", 3]]);
    expect(firewall(silent).sessions.map((session) => session.state)).toEqual(["unreplied"]);
  });

  it("refuse un segment TCP sans session (session expirée avant l'ACK) : seul un SYN ouvre un flux", () => {
    const sim = start(firewallScenario(), { parameters: { firewallTimeouts: { ...DEFAULT_PARAMETERS.firewallTimeouts, tcpSynRecv: 1 } } });
    const view = connect(sim, "pc1", "10.0.0.10", 80);
    const trace = settle(sim);
    // Le client a reçu le SYN,ACK : connexion établie de son point de vue, mais son ACK et son FIN sont refusés.
    expect(view()).toMatchObject({ status: "connected", closed: false });
    expect(find(trace, "fw.session-expired", "fw1").map((entry) => entry.params["state"])).toEqual(["syn-recv"]);
    expect(find(trace, "fw.no-session", "fw1").map((entry) => entry.params["reason"])).toEqual(["not-syn", "not-syn"]);
  });

  it("interface sans zone : refus implicite, cause « no-zone »", () => {
    const sim = start(firewallScenario({ dmzZone: false }));
    const view = connect(sim, "pc1", "10.0.0.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "timeout" });
    expect(find(trace, "fw.deny", "fw1").map((entry) => [entry.params["reason"], entry.params["interface"]])[0]).toEqual(["no-zone", "ge1"]);
  });

  it("la politique masquée 50 ne s'applique jamais : le HTTP vers le WAN est décidé par la 10", () => {
    const sim = start(firewallScenario());
    const view = connect(sim, "pc1", "198.51.100.10", 80);
    settle(sim);
    expect(view()).toMatchObject({ status: "connected" });
    expect(hits(sim)).toMatchObject({ 10: 1, 50: 0 });
  });

  it("expire les sessions selon les durées de netfilter : TCP fermée 120 s, UDP sans réponse 30 s", () => {
    expect(DEFAULT_PARAMETERS.firewallTimeouts).toEqual({
      tcpSynSent: fromSeconds(120),
      tcpSynRecv: fromSeconds(60),
      tcpEstablished: fromSeconds(432_000),
      tcpFinWait: fromSeconds(120),
      tcpLastAck: fromSeconds(30),
      tcpTimeWait: fromSeconds(120),
      tcpClose: fromSeconds(10),
      udpUnreplied: fromSeconds(30),
      udpReplied: fromSeconds(120),
      icmp: fromSeconds(30),
    });
    const sim = start(firewallScenario());
    connect(sim, "pc1", "10.0.0.10", 80);
    settle(sim);
    const expiresAt = firewall(sim).sessions[0]?.expiresAt ?? 0;
    sim.run({ until: expiresAt - 1, maxEvents: 100_000 });
    expect(firewall(sim).sessions).toHaveLength(1);
    const trace = sim.run({ until: expiresAt, maxEvents: 100_000 }).trace;
    expect(firewall(sim).sessions).toEqual([]);
    expect(find(trace, "fw.session-expired", "fw1").map((entry) => entry.params["state"])).toEqual(["time-wait"]);
  });
});
