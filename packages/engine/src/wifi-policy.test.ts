import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMETERS } from "./parameters.js";
import { wifiScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Politiques de groupe (phase 11, tranche 3b) sur wifiScenario : SSID Eleves sous la politique
 * « Lycee » (jeux et réseaux sociaux bloqués, 10 Mb/s par client) ; Invites (ouvert, portail
 * captif) sans politique. SRV (192.0.2.10) sert le web ; R1 résout actu.example, jeu.example et
 * social.example vers SRV.
 */
const viewOf = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);

function associated(ssid: "Eleves" | "Invites") {
  const sim = start(wifiScenario());
  settle(sim);
  command(sim, { type: "wifi-connect", deviceId: "lap1", ssid, passphrase: ssid === "Eleves" ? "phrase-eleves" : null, identity: null, password: null });
  settle(sim);
  if (ssid === "Invites") {
    command(sim, { type: "wifi-accept", deviceId: "lap1" });
    settle(sim);
  }
  return sim;
}

function web(sim: Simulation, url: string) {
  const id = command(sim, { type: "web", deviceId: "lap1", url });
  return () => sim.snapshot().connections.find((view) => view.id === id);
}

describe("Politique de groupe : catégories bloquées", () => {
  it("jeux bloqués sur Eleves : page 403 du point d'accès, serveur jamais atteint ; un site d'actualités passe", () => {
    const sim = associated("Eleves");
    const games = web(sim, "http://jeu.example/");
    const trace = settle(sim);
    expect(games()).toMatchObject({ status: "blocked", response: { status: 403, block: { device: "AP1", reason: "category", detail: "games" } } });
    expect(find(trace, "wifi.policy-blocked", "ap1").map((entry) => [entry.params["policy"], entry.params["category"], entry.params["action"]])).toEqual([["Lycee", "games", "page"]]);
    expect(find(trace, "web.request-received", "srv")).toEqual([]);
    const news = web(sim, "http://actu.example/index.html");
    settle(sim);
    expect(news()).toMatchObject({ status: "connected", response: { status: 200, file: "index.html" } });
  });

  it("HTTPS : le nom d'hôte suffit au blocage, mais sans page lisible la connexion est réinitialisée ; sans politique (Invites), tout passe", () => {
    const sim = associated("Eleves");
    const social = web(sim, "https://social.example/");
    const trace = settle(sim);
    expect(social()).toMatchObject({ status: "reset", response: null });
    expect(find(trace, "wifi.policy-blocked", "ap1").map((entry) => [entry.params["action"], entry.params["encrypted"]])).toEqual([["reset", true]]);
    const guest = associated("Invites");
    const games = web(guest, "http://jeu.example/");
    settle(guest);
    expect(games()).toMatchObject({ status: "connected", response: { status: 200 } });
  });
});

describe("Politique de groupe : limite de débit et trafic par client", () => {
  it("10 Mb/s sur Eleves : chaque trame dans l'air est sérialisée à 10 Mb/s, contre 300 Mb/s sans politique", () => {
    const serialization = (sim: Simulation) => {
      const trace = settle(sim);
      const sent = find(trace, "wifi.transmit", "lap1")[0];
      if (!sent) throw new Error("trame attendue");
      const { bytes, departure, arrival, limitMbps } = sent.params as { bytes: number; departure: number; arrival: number; limitMbps: number | null };
      return { bytes, duration: arrival - departure - DEFAULT_PARAMETERS.propagationDelay, limitMbps };
    };
    const limited = associated("Eleves");
    command(limited, { type: "ping", deviceId: "lap1", destination: "192.168.20.1", count: 1 });
    const slow = serialization(limited);
    expect(slow.limitMbps).toBe(10);
    expect(slow.duration).toBe(Math.ceil(((slow.bytes + 20) * 8 * 1000) / 10));
    const free = associated("Invites");
    command(free, { type: "ping", deviceId: "lap1", destination: "192.168.30.1", count: 1 });
    const fast = serialization(free);
    expect(fast.limitMbps).toBeNull();
    expect(fast.duration).toBe(Math.ceil(((fast.bytes + 20) * 8 * 1000) / 300));
  });

  it("trafic classé par catégorie (DHCP, DNS, ICMP, catégories web apprises des réponses DNS) ; le contrôleur le reçoit au rendez-vous suivant", () => {
    const sim = associated("Eleves");
    web(sim, "http://actu.example/");
    web(sim, "http://jeu.example/");
    command(sim, { type: "ping", deviceId: "lap1", destination: "192.168.20.1", count: 1 });
    settle(sim);
    const client = viewOf(sim, "ap1")?.accessPoint?.clients[0];
    expect(client).toMatchObject({ policy: "Lycee", rateLimitMbps: 10 });
    const categories = new Map(client?.traffic.map((item) => [item.category, item.bytes]));
    expect([...categories.keys()].sort()).toEqual(["dhcp", "dns", "games", "icmp", "news", "other"]);
    // Le trafic web vers SRV est classé d'après le nom résolu : la page d'actualités pèse plus que la requête bloquée.
    expect(categories.get("news") ?? 0).toBeGreaterThan(categories.get("games") ?? 0);
    expect(client?.traffic.map((item) => item.bytes)).toEqual([...(client?.traffic.map((item) => item.bytes) ?? [])].sort((a, b) => b - a));
    expect(viewOf(sim, "lap1")?.wifi).toMatchObject({ policy: "Lycee", rateLimitMbps: 10 });
    advanceTo(sim, sim.snapshot().time + fromSeconds(11));
    expect(viewOf(sim, "cloud")?.controller?.clients[0]?.traffic).toEqual(viewOf(sim, "ap1")?.accessPoint?.clients[0]?.traffic);
  });
});
