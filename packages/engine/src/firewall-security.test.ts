import { describe, expect, it } from "vitest";
import { securityScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, settle, start } from "./test-support/helpers.js";

/*
 * Profils de sécurité simulés (phase 10, tranche 4) sur securityScenario :
 * PC1 → FW1 (NAT, profil STRICT : jeux et sites malveillants, vidéo, IPS,
 * antivirus) → R1 (DNS des sites fictifs) → WEB (TCP 80 et 443).
 */
function web(sim: Simulation, url: string) {
  const id = command(sim, { type: "web", deviceId: "pc1", url });
  return () => sim.snapshot().connections.find((view) => view.id === id);
}

const log = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "fw1")?.firewall?.log ?? [];
const blocks = (sim: Simulation) => log(sim).filter((entry) => entry.event !== "traffic").map((entry) => [entry.event, entry.detail]);

describe("requête web simulée", () => {
  it("site autorisé : résolution, connexion, requête, réponse 200 avec le fichier demandé, fermeture", () => {
    const sim = start(securityScenario());
    const view = web(sim, "http://actu.example/index.html");
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "connected", closed: true, request: { host: "actu.example", path: "/index.html", encrypted: false }, response: { status: 200, file: "index.html", block: null } });
    expect(find(trace, "web.request-received", "web").map((entry) => [entry.params["host"], entry.params["path"]])).toEqual([["actu.example", "/index.html"]]);
    expect(find(trace, "fw.inspected", "fw1").map((entry) => [entry.params["category"], entry.params["application"], entry.params["path"]])).toEqual([["news", "web", "/index.html"]]);
    expect(blocks(sim)).toEqual([]);
  });

  it("refuse une URL invalide", () => {
    const sim = start(securityScenario());
    expect(sim.enqueue({ type: "web", deviceId: "pc1", url: "ftp://actu.example/" })).toMatchObject({ ok: false, code: "command.invalid-url" });
  });
});

describe("catégories web et contrôle applicatif", () => {
  it("catégorie bloquée en HTTP : page de blocage 403 envoyée par le pare-feu, serveur réinitialisé, journalisé", () => {
    const sim = start(securityScenario());
    const view = web(sim, "http://www.jeu.example/");
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "blocked", response: { status: 403, block: { device: "FW1", reason: "category", detail: "games" } } });
    expect(find(trace, "web.request-received", "web")).toEqual([]);
    expect(find(trace, "fw.blocked", "fw1").map((entry) => [entry.params["reason"], entry.params["action"]])).toEqual([["category", "page"]]);
    expect(blocks(sim)).toEqual([["category", "games"]]);
  });

  it("catégorie bloquée en HTTPS sans inspection : le nom d'hôte suffit, mais pas de page lisible, la connexion est réinitialisée", () => {
    const sim = start(securityScenario());
    const view = web(sim, "https://www.jeu.example/");
    const trace = settle(sim);
    expect(view()).toMatchObject({ status: "reset", response: null });
    expect(find(trace, "fw.blocked", "fw1").map((entry) => [entry.params["reason"], entry.params["action"], entry.params["encrypted"]])).toEqual([["category", "reset", true]]);
  });

  it("application bloquée (vidéo en ligne) ; un site inconnu reste autorisé (non classé, navigation web)", () => {
    const sim = start(securityScenario());
    const video = web(sim, "http://video.example/clip");
    const unknown = web(sim, "http://198.51.100.10/");
    settle(sim);
    expect(video()).toMatchObject({ status: "blocked", response: { block: { reason: "application", detail: "video" } } });
    expect(unknown()).toMatchObject({ status: "connected", response: { status: 200 } });
  });
});

describe("IPS, antivirus et inspection TLS", () => {
  it("IPS : la signature fictive NF-1001 est détectée dans un chemin en clair", () => {
    const sim = start(securityScenario());
    const view = web(sim, "http://actu.example/../../etc/passwd");
    settle(sim);
    expect(view()).toMatchObject({ status: "blocked", response: { block: { reason: "ips", detail: "NF-1001" } } });
  });

  it("IPS en HTTPS : chemin invisible sans inspection TLS (requête livrée), détecté avec l'inspection", () => {
    const blind = start(securityScenario());
    const passed = web(blind, "https://actu.example/../../etc/passwd");
    const trace = settle(blind);
    expect(passed()).toMatchObject({ status: "connected", response: { status: 200 } });
    expect(find(trace, "fw.inspected", "fw1").map((entry) => [entry.params["path"], entry.params["decrypted"]])).toEqual([[null, false]]);
    const inspecting = start(securityScenario({ tlsInspection: true }));
    const caught = web(inspecting, "https://actu.example/../../etc/passwd");
    settle(inspecting);
    expect(caught()).toMatchObject({ status: "blocked", response: { encrypted: true, block: { reason: "ips" } } });
  });

  it("antivirus : le fichier de test de l'EICAR est arrêté dans la réponse (68 octets annoncés par le serveur)", () => {
    const sim = start(securityScenario());
    const view = web(sim, "http://stockage.example/docs/eicar.com");
    const trace = settle(sim);
    // Le serveur a bien répondu : c'est la réponse qui est remplacée par la page de blocage.
    expect(find(trace, "web.request-received", "web").map((entry) => entry.params["file"])).toEqual(["eicar.com"]);
    expect(view()).toMatchObject({ status: "blocked", response: { status: 403, block: { reason: "antivirus", detail: "eicar.com" } } });
    expect(blocks(sim)).toEqual([["antivirus", "eicar.com"]]);
  });

  it("antivirus en HTTPS : fichier livré sans inspection TLS, arrêté avec", () => {
    const blind = start(securityScenario());
    const delivered = web(blind, "https://stockage.example/eicar.com");
    settle(blind);
    expect(delivered()).toMatchObject({ status: "connected", response: { status: 200, file: "eicar.com", bytes: 68 } });
    const inspecting = start(securityScenario({ tlsInspection: true }));
    const stopped = web(inspecting, "https://stockage.example/eicar.com");
    settle(inspecting);
    expect(stopped()).toMatchObject({ status: "blocked", response: { block: { reason: "antivirus" } } });
  });
});
