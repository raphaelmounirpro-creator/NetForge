import { describe, expect, it } from "vitest";
import { natScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * NAT et horaires du pare-feu (phase 10, tranche 3) sur le scénario natScenario :
 * PC1 192.168.1.10 (LAN), SRV 10.0.0.10 (DMZ), FW1 203.0.113.2/29 côté WAN,
 * R1 203.0.113.1 sans route vers les réseaux privés, EXT 198.51.100.10.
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

describe("NAT source", () => {
  it.each(["NG-100", "EDGE-FW-5G", "EDGE-FW-10P"] as const)("%s traduit la source vers l'adresse WAN et détraduit la réponse", (firewallModel) => {
    const sim = start(natScenario({ firewallModel }));
    const view = connect(sim, "pc1", "198.51.100.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected", closed: true });
    const [session] = firewall(sim).sessions;
    expect(session).toMatchObject({ source: "192.168.1.10", natSource: "203.0.113.2", destination: "198.51.100.10", natDestination: "198.51.100.10", destinationPort: 80, natDestinationPort: 80 });
    expect(session?.natSourcePort).toBe(session?.sourcePort);
    // EXT ne voit que l'adresse publique du pare-feu.
    expect(find(trace, "app.syn-received", "ext").map((entry) => entry.params["source"])).toEqual(["203.0.113.2"]);
    expect(find(trace, "fw.snat", "fw1").map((entry) => [entry.params["natSource"], entry.params["pool"]])).toEqual([["203.0.113.2", "interface"]]);
    // Retour : adressé au pare-feu, rattaché à la session, puis remis à PC1 (aucune remise locale).
    expect(find(trace, "fw.session", "fw1").filter((entry) => entry.params["direction"] === "reply").every((entry) => entry.params["translated"] === true)).toBe(true);
    expect(find(trace, "fw.local-denied", "fw1")).toEqual([]);
  });

  it("sans NAT, la réponse ne revient pas : R1 n'a aucune route vers le réseau privé", () => {
    const sim = start(natScenario({ sourceNat: false }));
    const view = connect(sim, "pc1", "198.51.100.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "timeout" });
    expect(find(trace, "ip.no-route", "r1").map((entry) => entry.params["destination"])).toContain("192.168.1.10");
  });

  it("traduit par une plage : première adresse libre, réponse par l'ARP mandataire du pare-feu", () => {
    const sim = start(natScenario());
    const view = connect(sim, "srv", "198.51.100.10", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected" });
    expect(firewall(sim).sessions[0]).toMatchObject({ source: "10.0.0.10", natSource: "203.0.113.5", policyId: 40 });
    expect(find(trace, "app.syn-received", "ext").map((entry) => entry.params["source"])).toEqual(["203.0.113.5"]);
    expect(find(trace, "fw.proxy-arp", "fw1").map((entry) => entry.params["address"])).toEqual(["203.0.113.5"]);
  });

  it("détraduit l'erreur ICMP liée : PC1 reçoit le « port inaccessible » d'EXT avec ses propres ports cités", () => {
    const sim = start(natScenario());
    const view = connect(sim, "pc1", "198.51.100.10", 123, "udp");
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "refused", errorCode: 3, from: "198.51.100.10" });
    const related = find(trace, "fw.related", "fw1");
    expect(related.map((entry) => entry.params["translated"])).toEqual([true]);
    // L'erreur reçue par PC1 cite son propre port source, pas celui du pare-feu.
    const received = find(trace, "icmp.error-received", "pc1")[0]?.pdu;
    const quoted = received?.kind === "ipv4" && received.payload.kind === "icmp" && "original" in received.payload ? received.payload.original : null;
    expect(quoted && [quoted.source, quoted.header.kind === "udp" ? quoted.header.sourcePort : null]).toEqual(["192.168.1.10", view()?.localPort]);
  });

  it("traduit l'identifiant des échos ICMP : le ping sortant revient", () => {
    const sim = start(natScenario());
    const outbound = ping(sim, "pc1", "198.51.100.10", 2);
    settle(sim);
    expect(outbound()?.attempts.map((attempt) => attempt.status)).toEqual(["reply", "reply"]);
  });
});

describe("NAT de destination (publication)", () => {
  it("redirige le port 80 de l'adresse WAN vers SRV ; la politique voit la destination traduite ; SRV voit le client réel", () => {
    const sim = start(natScenario());
    const view = connect(sim, "ext", "203.0.113.2", 80);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected", from: "203.0.113.2" });
    expect(find(trace, "fw.dnat", "fw1").map((entry) => [entry.params["vip"], entry.params["mapped"], entry.params["mappedPort"]])).toEqual([["WEB", "10.0.0.10", 80]]);
    expect(find(trace, "fw.accept", "fw1").map((entry) => [entry.params["policyId"], entry.params["destination"]])).toEqual([[20, "10.0.0.10"]]);
    expect(find(trace, "app.syn-received", "srv").map((entry) => entry.params["source"])).toEqual(["198.51.100.10"]);
  });

  it("un autre port de l'adresse WAN reste au pare-feu : accès d'administration refusé", () => {
    const sim = start(natScenario());
    const view = connect(sim, "ext", "203.0.113.2", 22);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "timeout" });
    expect(find(trace, "fw.local-denied", "fw1").length).toBe(3);
  });

  it("publie une adresse entière par ARP mandataire, aux heures de bureau seulement (lundi 9 h 00)", () => {
    const sim = start(natScenario());
    const view = connect(sim, "ext", "203.0.113.4", 443);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected" });
    expect(find(trace, "fw.proxy-arp", "fw1").map((entry) => entry.params["address"])).toEqual(["203.0.113.4"]);
    expect(firewall(sim).wallClock).toEqual({ day: "mon", minutes: 540 });
  });
});

describe("horaires", () => {
  it("le samedi, la politique 30 est écartée par son horaire : refus implicite, cause expliquée", () => {
    const sim = start(natScenario({ clock: ["sat", 600] }));
    const view = connect(sim, "ext", "203.0.113.4", 443);
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "timeout" });
    expect(find(trace, "fw.deny", "fw1").map((entry) => [entry.params["reason"], entry.params["outOfSchedule"]])[0]).toEqual(["implicit", 30]);
  });

  it("vendredi 17 h 59 : accepté ; deux minutes plus tard, l'horaire est fini et un nouveau flux est refusé", () => {
    const sim = start(natScenario({ clock: ["fri", 17 * 60 + 59] }));
    const before = connect(sim, "ext", "203.0.113.4", 443);
    settle(sim);
    expect(before()).toMatchObject({ status: "connected" });
    sim.run({ until: fromSeconds(120), maxEvents: 100_000 });
    expect(firewall(sim).wallClock).toEqual({ day: "fri", minutes: 18 * 60 + 1 });
    const after = connect(sim, "ext", "203.0.113.4", 443);
    settle(sim);
    expect(after()).toMatchObject({ status: "timeout" });
  });

  it("le dimanche à minuit passe au lundi : l'horloge fait le tour de la semaine", () => {
    const sim = start(natScenario({ clock: ["sun", 23 * 60 + 59] }));
    sim.run({ until: fromSeconds(60), maxEvents: 100_000 });
    expect(firewall(sim).wallClock).toEqual({ day: "mon", minutes: 0 });
  });
});
