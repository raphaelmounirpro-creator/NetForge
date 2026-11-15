import { describe, expect, it } from "vitest";
import { wifiScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Wi-Fi pédagogique (phase 11, tranche 2) sur wifiScenario : CLOUD derrière R2, R1 routeur du site
 * (VLAN 1 gestion, ge0.20 et ge0.30 avec DHCP .100 à .150), SW1 géré, AP1 (gestion 192.168.10.3),
 * PC1 filaire en VLAN 20 (192.168.20.10), portables LAP1 et LAP2 en DHCP.
 * SSID : Eleves (WPA2, VLAN 20), Invites (ouvert, VLAN 30, portail captif), Profs (802.1X, VLAN 20).
 * Câble l1 : CLOUD–R2.
 */
const viewOf = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);
const wifiOf = (sim: Simulation, id: string) => viewOf(sim, id)?.wifi ?? null;
const addressOf = (sim: Simulation, id: string) => viewOf(sim, id)?.interfaces.find((item) => item.portId === "wlan0")?.ipv4 ?? null;
const macOf = (sim: Simulation, id: string) => viewOf(sim, id)?.interfaces.find((item) => item.portId === "wlan0")?.mac ?? "";

function connect(sim: Simulation, deviceId: string, ssid: string, credentials: { passphrase?: string; identity?: string; password?: string } = {}) {
  command(sim, { type: "wifi-connect", deviceId, ssid, passphrase: credentials.passphrase ?? null, identity: credentials.identity ?? null, password: credentials.password ?? null });
  return settle(sim);
}

/** Simulation démarrée, équipements gérés adoptés (SSID appliqués par AP1). */
function adopted(options: Parameters<typeof wifiScenario>[0] = {}) {
  const sim = start(wifiScenario(options));
  const trace = settle(sim);
  return { sim, trace };
}

describe("Wi-Fi : diffusion des SSID", () => {
  it("AP1 reçoit les SSID de son site avec la configuration ; le portable reste hors ligne et ne demande aucune adresse avant d'être associé", () => {
    const { sim, trace } = adopted();
    expect(find(trace, "cloud.config-applied", "ap1").map((entry) => entry.params["ssids"])).toEqual([3]);
    expect(viewOf(sim, "ap1")?.accessPoint?.ssids.map((ssid) => [ssid.name, ssid.security, ssid.vlan, ssid.captivePortal, ssid.portId, ssid.clients])).toEqual([
      ["Eleves", "wpa2-psk", 20, false, "ssid1", 0],
      ["Invites", "open", 30, true, "ssid2", 0],
      ["Profs", "wpa2-enterprise", 20, false, "ssid3", 0],
    ]);
    // Le port interne d'un SSID non diffusé reste inactif.
    expect(viewOf(sim, "ap1")?.interfaces.filter((item) => item.portId.startsWith("ssid")).map((item) => item.up)).toEqual([true, true, true, false]);
    expect(wifiOf(sim, "lap1")).toMatchObject({ status: "idle", ssid: null });
    expect(viewOf(sim, "lap1")?.interfaces.find((item) => item.portId === "wlan0")?.up).toBe(false);
    expect(find(trace, "dhcp.discover-sent", "lap1")).toEqual([]);
    // Aucune phrase dans la configuration transmise : seulement une empreinte.
    const config = find(trace, "cloud.config-sent", "cloud").map((entry) => JSON.stringify(entry.pdu));
    expect(config.some((text) => text.includes("phrase-eleves"))).toBe(false);
  });

  it("non revendiqué, AP1 ne diffuse aucun SSID : le portable ne trouve pas le réseau", () => {
    const { sim } = adopted({ claimed: false });
    const trace = connect(sim, "lap1", "Eleves", { passphrase: "phrase-eleves" });
    expect(find(trace, "wifi.not-found", "lap1").map((entry) => entry.params["ssid"])).toEqual(["Eleves"]);
    expect(wifiOf(sim, "lap1")).toMatchObject({ status: "failed", reason: "not-found" });
  });
});

describe("Wi-Fi : SSID personnel (WPA2)", () => {
  it("bonne phrase : association, bail DHCP dans le VLAN du SSID, ping du poste filaire du même VLAN ; le point d'accès signale aussitôt le client et son adresse au contrôleur", () => {
    const { sim } = adopted();
    const trace = connect(sim, "lap1", "Eleves", { passphrase: "phrase-eleves" });
    expect(find(trace, "wifi.association-request", "lap1").map((entry) => [entry.params["ap"], entry.params["security"]])).toEqual([["AP1", "wpa2-psk"]]);
    expect(find(trace, "wifi.key-checked", "ap1").map((entry) => entry.params["ok"])).toEqual([true]);
    expect(find(trace, "wifi.associated", "ap1").map((entry) => [entry.params["ssid"], entry.params["vlan"]])).toEqual([["Eleves", 20]]);
    expect(find(trace, "dhcp.bound", "lap1").map((entry) => entry.params["address"])).toEqual(["192.168.20.100"]);
    expect(wifiOf(sim, "lap1")).toMatchObject({ status: "associated", ssid: "Eleves", apName: "AP1", security: "wpa2-psk", vlan: 20, portal: "none" });
    expect(wifiOf(sim, "lap1")?.bssid).toBe(viewOf(sim, "ap1")?.interfaces.find((item) => item.portId === "ssid1")?.mac);
    const result = ping(sim, "lap1", "192.168.20.10");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(viewOf(sim, "ap1")?.accessPoint?.clients).toEqual([
      { deviceId: "lap1", deviceName: "LAP1", mac: macOf(sim, "lap1"), address: "192.168.20.100", ssid: "Eleves", identity: null, portal: "none", since: expect.any(Number) as number, policy: "Lycee", rateLimitMbps: 10, traffic: expect.any(Array) as unknown[] },
    ]);
    expect(viewOf(sim, "cloud")?.controller?.clients).toEqual([{ serial: "NFS-0000-0002", mac: macOf(sim, "lap1"), address: "192.168.20.100", ssid: "Eleves", identity: null, portal: "none", traffic: expect.any(Array) as unknown[] }]);
  });

  it("mauvaise phrase ou phrase absente : association refusée, aucun bail", () => {
    const { sim } = adopted();
    const trace = connect(sim, "lap1", "Eleves", { passphrase: "mauvaise-phrase" });
    expect(find(trace, "wifi.key-checked", "ap1").map((entry) => entry.params["ok"])).toEqual([false]);
    expect(find(trace, "wifi.rejected", "ap1").map((entry) => entry.params["reason"])).toEqual(["passphrase"]);
    expect(find(trace, "wifi.failed", "lap1").map((entry) => entry.params["reason"])).toEqual(["passphrase"]);
    expect(find(trace, "dhcp.discover-sent", "lap1")).toEqual([]);
    expect(connect(sim, "lap2", "Eleves").filter((entry) => entry.code === "wifi.rejected").map((entry) => entry.params["reason"])).toEqual(["passphrase"]);
    expect([wifiOf(sim, "lap1")?.status, addressOf(sim, "lap1")]).toEqual(["failed", null]);
  });

  it("deux portables du même SSID communiquent par le point d'accès (relais dans l'air)", () => {
    const { sim } = adopted();
    connect(sim, "lap1", "Eleves", { passphrase: "phrase-eleves" });
    connect(sim, "lap2", "Eleves", { passphrase: "phrase-eleves" });
    expect(addressOf(sim, "lap2")).toBe("192.168.20.101/24");
    const result = ping(sim, "lap1", "192.168.20.101");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "switch.forward", "ap1").some((entry) => entry.params["outPort"] === "ssid1")).toBe(true);
  });
});

describe("Wi-Fi : 802.1X pédagogique", () => {
  it("compte valide : le point d'accès fait vérifier l'identité par le contrôleur, puis associe le portable dans le VLAN du SSID", () => {
    const { sim } = adopted();
    const trace = connect(sim, "lap1", "Profs", { identity: "alice", password: "Prof-2026" });
    expect(find(trace, "wifi.auth-request", "ap1").map((entry) => [entry.params["identity"], entry.params["controller"]])).toEqual([["alice", "198.51.100.10"]]);
    expect(find(trace, "wifi.auth-checked", "cloud").map((entry) => [entry.params["identity"], entry.params["accepted"]])).toEqual([["alice", true]]);
    expect(find(trace, "wifi.associated", "ap1").map((entry) => entry.params["identity"])).toEqual(["alice"]);
    expect(wifiOf(sim, "lap1")).toMatchObject({ status: "associated", ssid: "Profs", identity: "alice", vlan: 20 });
    expect(addressOf(sim, "lap1")).toBe("192.168.20.100/24");
    // Le mot de passe ne circule jamais : ni dans la demande, ni dans la réponse.
    expect(trace.some((entry) => JSON.stringify(entry.pdu ?? {}).includes("Prof-2026"))).toBe(false);
  });

  it("mot de passe faux ou identité inconnue : refus du contrôleur ; contrôleur injoignable : échec après 5 s", () => {
    const { sim } = adopted();
    const wrong = connect(sim, "lap1", "Profs", { identity: "alice", password: "faux" });
    expect(find(wrong, "wifi.auth-checked", "cloud").map((entry) => [entry.params["accepted"], entry.params["reason"]])).toEqual([[false, "password"]]);
    expect(find(wrong, "wifi.failed", "lap1").map((entry) => entry.params["reason"])).toEqual(["credentials"]);
    const unknown = connect(sim, "lap1", "Profs", { identity: "bob", password: "Prof-2026" });
    expect(find(unknown, "wifi.auth-checked", "cloud").map((entry) => entry.params["reason"])).toEqual(["unknown-user"]);
    expect(connect(sim, "lap2", "Profs").filter((entry) => entry.code === "wifi.rejected").map((entry) => entry.params["reason"])).toEqual(["credentials"]);
    command(sim, { type: "set-link", linkId: "l1", up: false });
    settle(sim);
    const timeout = connect(sim, "lap1", "Profs", { identity: "alice", password: "Prof-2026" });
    const asked = find(timeout, "wifi.auth-request", "ap1")[0]?.time ?? 0;
    expect(find(timeout, "wifi.auth-timeout", "ap1").map((entry) => entry.time - asked)).toEqual([fromSeconds(5)]);
    expect(wifiOf(sim, "lap1")).toMatchObject({ status: "failed", reason: "timeout" });
  });
});

describe("Wi-Fi : SSID invité et portail captif", () => {
  it("avant acceptation, seuls ARP, DHCP et DNS passent ; « wifi accept » ouvre l'accès", () => {
    const { sim } = adopted();
    connect(sim, "lap1", "Invites");
    expect(wifiOf(sim, "lap1")).toMatchObject({ status: "associated", security: "open", vlan: 30, portal: "pending" });
    expect(addressOf(sim, "lap1")).toBe("192.168.30.100/24");
    const blocked = ping(sim, "lap1", "192.168.30.1");
    const trace = settle(sim);
    expect(blocked()?.attempts[0]?.status).toBe("timeout");
    expect(find(trace, "wifi.portal-blocked", "ap1").map((entry) => entry.params["destination"])).toEqual(["192.168.30.1"]);
    command(sim, { type: "wifi-accept", deviceId: "lap1" });
    expect(find(settle(sim), "wifi.portal-accepted", "ap1")).toHaveLength(1);
    expect(wifiOf(sim, "lap1")?.portal).toBe("accepted");
    const open = ping(sim, "lap1", "192.168.30.1");
    settle(sim);
    expect(open()?.attempts[0]?.status).toBe("reply");
    // VLAN 30 séparé du VLAN 20 : le poste invité n'atteint pas PC1 directement sans le routeur, mais R1 route entre eux.
    expect(viewOf(sim, "ap1")?.accessPoint?.clients.map((client) => [client.ssid, client.portal])).toEqual([["Invites", "accepted"]]);
  });
});

describe("Wi-Fi : commandes et dissociation", () => {
  it("refus : poste filaire, SSID invalide, aucune association, aucun portail en attente", () => {
    const { sim } = adopted();
    const outcome = (value: Parameters<Simulation["enqueue"]>[0]) => {
      const result = sim.enqueue(value);
      return result.ok ? "ok" : result.code;
    };
    expect(outcome({ type: "wifi-connect", deviceId: "pc1", ssid: "Eleves", passphrase: null, identity: null, password: null })).toBe("command.not-wireless");
    expect(outcome({ type: "wifi-connect", deviceId: "lap1", ssid: "Wi Fi", passphrase: null, identity: null, password: null })).toBe("command.invalid-ssid");
    expect(outcome({ type: "wifi-disconnect", deviceId: "lap1" })).toBe("command.no-wifi");
    expect(outcome({ type: "wifi-accept", deviceId: "lap1" })).toBe("command.no-portal");
    expect(outcome({ type: "wifi-accept", deviceId: "r1" })).toBe("command.not-a-pc");
  });

  it("dissociation : le point d'accès oublie le client, le portable perd son bail et ne peut plus émettre", () => {
    const { sim } = adopted();
    connect(sim, "lap1", "Eleves", { passphrase: "phrase-eleves" });
    command(sim, { type: "wifi-disconnect", deviceId: "lap1" });
    const trace = settle(sim);
    expect(find(trace, "wifi.disassociated", "ap1").map((entry) => entry.params["reason"])).toEqual(["client"]);
    expect([wifiOf(sim, "lap1")?.status, addressOf(sim, "lap1"), viewOf(sim, "ap1")?.accessPoint?.clients]).toEqual(["disconnected", null, []]);
    expect(viewOf(sim, "ap1")?.macTable.some((entry) => entry.mac === macOf(sim, "lap1"))).toBe(false);
  });

  it("deux points d'accès diffusent le même SSID : chaque portable rejoint le plus proche sur le canevas", () => {
    const { sim } = adopted({ secondAp: true });
    connect(sim, "lap1", "Eleves", { passphrase: "phrase-eleves" });
    connect(sim, "lap2", "Eleves", { passphrase: "phrase-eleves" });
    expect([wifiOf(sim, "lap1")?.apName, wifiOf(sim, "lap2")?.apName]).toEqual(["AP1", "AP2"]);
    const result = ping(sim, "lap1", addressOf(sim, "lap2")?.split("/")[0] ?? "");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
  });
});
