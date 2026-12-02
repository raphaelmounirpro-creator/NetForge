import { setListeningPort } from "@netforge/project";
import { describe, expect, it } from "vitest";
import type { TcpSegment, UdpDatagram } from "./pdu.js";
import { appsScenario, dnsScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, codes, command, find, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Applications de test (phase 10, tranche 1) : PC1 (192.168.1.10) → R1 →
 * SRV (10.0.0.10), qui écoute TCP 80 et 443 et UDP 123. Les attentes suivent
 * RFC 9293 (poignée de main, RST), RFC 1122 (port inaccessible) et les
 * temporisations documentées (1 s, doublée ; abandon après trois émissions).
 */
function connect(sim: Simulation, destination: string, port: number, protocol: "tcp" | "udp" = "tcp") {
  const id = command(sim, { type: "connect", deviceId: "pc1", destination, port, protocol });
  return () => sim.snapshot().connections.find((view) => view.id === id);
}

const segments = (trace: ReturnType<typeof settle>, deviceId: string) =>
  find(trace, "eth.transmit", deviceId).flatMap((entry) => {
    const pdu = entry.pdu;
    return pdu?.kind === "ethernet" && pdu.payload.kind === "ipv4" && pdu.payload.payload.kind === "tcp" ? [pdu.payload.payload] : [];
  });

const flags = (segment: TcpSegment) =>
  (["syn", "fin", "rst", "ack"] as const)
    .filter((flag) => segment.flags[flag])
    .join(",")
    .toUpperCase();

describe("test de connexion TCP", () => {
  it("vers un port en écoute : SYN, SYN,ACK, ACK, puis fermeture active ; numéros de séquence et d'acquittement cohérents", () => {
    const sim = start(appsScenario());
    const view = connect(sim, "10.0.0.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected", done: true, attempts: 1, closed: true, from: "10.0.0.10", address: "10.0.0.10", port: 80 });
    expect(codes(trace).filter((code) => code.startsWith("app.") || code === "command.connect")).toEqual([
      "command.connect",
      "app.sent",
      "app.syn-received",
      "app.connected",
      "app.accepted",
      "app.closing",
      "app.closed",
    ]);
    const client = segments(trace, "pc1");
    const server = segments(trace, "srv");
    expect(client.map(flags)).toEqual(["SYN", "ACK", "FIN,ACK", "ACK"]);
    expect(server.map(flags)).toEqual(["SYN,ACK", "FIN,ACK"]);
    const [syn, ack, fin, last] = client;
    const [synAck, finAck] = server;
    if (!syn || !ack || !fin || !last || !synAck || !finAck) throw new Error("segments manquants");
    // RFC 9293 §3.5 : chaque SYN et chaque FIN consomme un numéro de séquence.
    expect(synAck.acknowledgment).toBe((syn.sequence + 1) >>> 0);
    expect([ack.sequence, ack.acknowledgment]).toEqual([(syn.sequence + 1) >>> 0, (synAck.sequence + 1) >>> 0]);
    expect(fin.sequence).toBe((syn.sequence + 1) >>> 0);
    expect([finAck.sequence, finAck.acknowledgment]).toEqual([(synAck.sequence + 1) >>> 0, (syn.sequence + 2) >>> 0]);
    expect([last.sequence, last.acknowledgment]).toEqual([(syn.sequence + 2) >>> 0, (synAck.sequence + 2) >>> 0]);
    expect([syn.sourcePort >= 49152, syn.destinationPort, synAck.sourcePort, synAck.destinationPort]).toEqual([true, 80, 80, syn.sourcePort]);
    // Plus aucune connexion ouverte : SRV n'a que ses ports en écoute, PC1 aucune socket.
    const devices = sim.snapshot().devices;
    expect(devices.find((device) => device.deviceId === "srv")?.sockets).toEqual([
      { protocol: "tcp", localPort: 80, remoteAddress: null, remotePort: null, state: "listen" },
      { protocol: "tcp", localPort: 443, remoteAddress: null, remotePort: null, state: "listen" },
      { protocol: "udp", localPort: 123, remoteAddress: null, remotePort: null, state: null },
    ]);
    expect(devices.find((device) => device.deviceId === "pc1")?.sockets).toEqual([]);
  });

  it("montre la connexion acceptée dans les sockets du serveur tant qu'elle est ouverte", () => {
    const sim = start(appsScenario());
    connect(sim, "10.0.0.10", 443);
    let accepted = false;
    while (!accepted && sim.nextEventTime() !== null) accepted = sim.step().trace.some((entry) => entry.code === "app.accepted");
    const srv = sim.snapshot().devices.find((device) => device.deviceId === "srv");
    const open = srv?.sockets.filter((socket) => socket.remoteAddress !== null);
    expect(open).toEqual([{ protocol: "tcp", localPort: 443, remoteAddress: "192.168.1.10", remotePort: open?.[0]?.remotePort ?? -1, state: "established" }]);
    expect(sim.snapshot().devices.find((device) => device.deviceId === "pc1")?.sockets.map((socket) => socket.state)).toEqual(["fin-wait"]);
  });

  it("vers un port fermé : RST du serveur, refus immédiat sans retransmission", () => {
    const sim = start(appsScenario());
    const view = connect(sim, "10.0.0.10", 22);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "refused", attempts: 1, from: "10.0.0.10", closed: false });
    expect(find(trace, "tcp.reset", "srv").map((entry) => entry.params["reason"])).toEqual(["no-listener"]);
    expect(segments(trace, "srv").map(flags)).toEqual(["RST,ACK"]);
    expect(find(trace, "app.refused", "pc1").map((entry) => entry.params["by"])).toEqual(["rst"]);
  });

  it("vers le port d'un routeur sans service : RST du routeur", () => {
    const sim = start(appsScenario());
    const view = connect(sim, "10.0.0.1", 22);
    settle(sim);
    expect(view()).toMatchObject({ status: "refused", from: "10.0.0.1" });
  });

  it("sans réponse : SYN à 0, 1 et 3 s, abandon 7 s après le premier", () => {
    const sim = start(appsScenario({ serverGateway: false }));
    const view = connect(sim, "10.0.0.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "timeout", attempts: 3, from: null });
    const sent = find(trace, "app.sent", "pc1").map((entry) => entry.time);
    const [first = 0] = sent;
    expect(sent.map((time) => time - first)).toEqual([0, fromSeconds(1), fromSeconds(3)]);
    expect(find(trace, "app.timeout", "pc1").map((entry) => entry.time - first)).toEqual([fromSeconds(7)]);
    // Le serveur reçoit chaque SYN mais ne peut pas répondre hors de son réseau.
    expect(find(trace, "app.syn-received", "srv")).toHaveLength(1);
    expect(find(trace, "ip.no-route", "srv").length).toBeGreaterThanOrEqual(3);
    // Connexion à moitié ouverte abandonnée par le serveur.
    expect(sim.snapshot().devices.find((device) => device.deviceId === "srv")?.sockets.some((socket) => socket.remoteAddress !== null)).toBe(true);
    sim.run({ until: first + fromSeconds(30), maxEvents: 100_000 });
    expect(sim.snapshot().devices.find((device) => device.deviceId === "srv")?.sockets.some((socket) => socket.remoteAddress !== null)).toBe(false);
  });

  it("vers une adresse sans hôte : erreur ICMP « hôte inaccessible » du routeur, test abandonné", () => {
    const sim = start(appsScenario());
    const view = connect(sim, "10.0.0.99", 80);
    settle(sim);
    expect(view()).toMatchObject({ status: "unreachable", from: "192.168.1.1", errorType: "destination-unreachable", errorCode: 1 });
  });

  it("par nom : résolution DNS puis connexion ; nom inexistant non résolu", () => {
    const sim = start(appsScenario());
    const named = connect(sim, "WWW.lab", 80);
    const unknown = connect(sim, "nobody.lab", 80);
    const trace = settle(sim);
    expect(named()).toMatchObject({ destination: "www.lab", address: "10.0.0.10", resolution: "resolved", status: "connected" });
    expect(unknown()).toMatchObject({ address: null, resolution: "name-error", status: "unresolved", attempts: 0 });
    expect(find(trace, "app.unresolved", "pc1").map((entry) => entry.params["reason"])).toEqual(["name-error"]);
    // Les résolutions d'un test ne sont pas des nslookup.
    expect(sim.snapshot().lookups).toEqual([]);
  });

  it("sans passerelle : échec immédiat, aucune émission", () => {
    const sim = start(appsScenario({ serverGateway: false }));
    command(sim, { type: "connect", deviceId: "srv", destination: "8.8.8.8", port: 53, protocol: "udp" });
    const trace = settle(sim);
    expect(find(trace, "app.failed", "srv").map((entry) => entry.params["reason"])).toEqual(["no-route"]);
    expect(find(trace, "eth.transmit", "srv")).toEqual([]);
  });
});

describe("test de connexion UDP", () => {
  it("lit sysUpTime.0 sur UDP 161 en centièmes de seconde, si l’agent écoute", () => {
    const doc = appsScenario();
    const closed = start(doc);
    const refused = connect(closed, "10.0.0.10", 161, "udp");
    expect(find(settle(closed), "snmp.read")).toHaveLength(0);
    expect(refused()?.status).toBe("refused");

    const configured = setListeningPort(doc, { deviceId: "srv", protocol: "udp", port: 161, listening: true });
    if (!configured.ok) throw new Error("Agent SNMP indisponible");
    const sim = start(configured.document);
    advanceTo(sim, fromSeconds(2.345));
    const view = connect(sim, "10.0.0.10", 161, "udp");
    const trace = settle(sim);
    expect(view()?.status).toBe("connected");
    expect(find(trace, "snmp.read", "pc1").map((entry) => entry.params)).toEqual([
      { address: "10.0.0.10", oid: "1.3.6.1.2.1.1.3.0", uptimeTicks: 234 },
    ]);
  });

  it("sur UDP 123, mesure le délai et l'écart NTP à partir de la réponse", () => {
    const sim = start(appsScenario());
    const view = connect(sim, "10.0.0.10", 123, "udp");
    const trace = settle(sim);
    expect(view()).toMatchObject({ protocol: "udp", status: "connected", attempts: 1, from: "10.0.0.10" });
    const request = find(trace, "app.request-received", "srv")[0]?.pdu as UdpDatagram | undefined;
    expect([request?.destinationPort, request?.payload.kind]).toEqual([123, "app"]);
    const sample = find(trace, "ntp.sample", "pc1")[0];
    expect(sample?.params).toMatchObject({ address: "10.0.0.10", delayNs: view()?.rtt });
    const response = sample?.pdu;
    if (response?.kind !== "udp" || response.payload.kind !== "app" || !response.payload.ntp || !sample) throw new Error("Mesure NTP absente");
    const { origin, receive, transmit } = response.payload.ntp;
    expect(receive).toBe(transmit);
    expect(sample.params["offsetNs"]).toBe(Math.round((Number(receive) + Number(transmit) - (origin + sample.time)) / 2));
    expect(response.payload.dataLength).toBe(48);
  });

  it("vers un port fermé : ICMP « port inaccessible » du serveur, refus (RFC 1122 §4.1.3.1)", () => {
    const sim = start(appsScenario());
    const view = connect(sim, "10.0.0.10", 9, "udp");
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "refused", from: "10.0.0.10", errorType: "destination-unreachable", errorCode: 3, attempts: 1 });
    expect(find(trace, "ntp.sample")).toHaveLength(0);
    expect(find(trace, "icmp.error-sent", "srv").map((entry) => entry.params["code"])).toEqual([3]);
  });

  it("une question DNS sans service reçoit désormais un port inaccessible ; la résolution attend toujours sa fin de délai", () => {
    const sim = start(dnsScenario({ serviceDisabled: true }));
    const id = command(sim, { type: "nslookup", deviceId: "pc1", name: "srv.lab" });
    const trace = settle(sim);
    expect(find(trace, "icmp.error-sent", "r1").map((entry) => [entry.params["type"], entry.params["code"]])).toEqual([
      ["destination-unreachable", 3],
      ["destination-unreachable", 3],
    ]);
    expect(sim.snapshot().lookups.find((lookup) => lookup.id === id)?.status).toBe("timeout");
  });
});

describe("commandes et déterminisme", () => {
  it("refuse un port invalide, un équipement qui n'est pas un PC et plus de 16 tests simultanés", () => {
    const sim = start(appsScenario());
    expect(sim.enqueue({ type: "connect", deviceId: "pc1", destination: "10.0.0.10", port: 0, protocol: "tcp" })).toMatchObject({ ok: false, code: "command.invalid-port" });
    expect(sim.enqueue({ type: "connect", deviceId: "r1", destination: "10.0.0.10", port: 80, protocol: "tcp" })).toMatchObject({ ok: false, code: "command.not-a-pc" });
    expect(sim.enqueue({ type: "connect", deviceId: "pc1", destination: "255.255.255.255", port: 80, protocol: "tcp" })).toMatchObject({ ok: false, code: "command.invalid-destination" });
    // Caches ARP remplis d’abord : sinon la file d’attente ARP (3 paquets) refuserait les SYN suivants.
    connect(sim, "10.0.0.10", 80);
    settle(sim);
    for (let index = 0; index < 16; index += 1) connect(sim, "10.0.0.10", 80);
    expect(sim.enqueue({ type: "connect", deviceId: "pc1", destination: "10.0.0.10", port: 80, protocol: "tcp" })).toMatchObject({ ok: false, code: "command.too-many-connections" });
    settle(sim);
    expect(sim.snapshot().connections.every((view) => view.status === "connected" && view.closed)).toBe(true);
    // Ports éphémères distincts pour des tests simultanés.
    expect(new Set(sim.snapshot().connections.slice(1).map((view) => view.localPort)).size).toBe(16);
  });

  it("même graine : mêmes ports, mêmes numéros de séquence, même trace", () => {
    const run = () => {
      const sim = start(appsScenario(), { seed: 42 });
      connect(sim, "www.lab", 80);
      connect(sim, "10.0.0.10", 123, "udp");
      return settle(sim).map((entry) => [entry.time, entry.deviceId, entry.code, JSON.stringify(entry.params)]);
    };
    expect(run()).toEqual(run());
  });
});
