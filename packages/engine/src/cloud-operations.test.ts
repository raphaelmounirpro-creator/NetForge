import { describe, expect, it } from "vitest";
import { wifiScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Exploitation du Cloud Manager (phase 11, tranche 4a) sur wifiScenario : SW1 (NFS-0000-0001) alimente
 * AP1 (NFS-0000-0002) en PoE ; PC1 filaire en VLAN 20. Micrologiciels fictifs : 1.0.0 d'usine ;
 * téléchargement 10 s puis redémarrage 45 s ; hors ligne pour le contrôleur après 30 s sans rendez-vous.
 * Câble l4 : SW1–AP1.
 */
const viewOf = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);
const managedOf = (sim: Simulation, id: string) => viewOf(sim, id)?.managed ?? null;
const controllerOf = (sim: Simulation) => viewOf(sim, "cloud")?.controller ?? null;
const eventsOf = (sim: Simulation, serial: string) => controllerOf(sim)?.events.filter((event) => event.serial === serial).map((event) => [event.kind, event.detail]) ?? [];

describe("Micrologiciel fictif : mise à jour ordonnée par le contrôleur", () => {
  it("AP1 télécharge (en service, encore sans configuration), redémarre hors service, puis revient en 1.1.0 et reçoit sa configuration", () => {
    const sim = start(wifiScenario({ firmware: { "AP-1": "1.1.0" } }));
    const first = advanceTo(sim, fromSeconds(1));
    expect(find(first, "cloud.update-ordered", "cloud").map((entry) => [entry.params["serial"], entry.params["from"], entry.params["to"]])).toEqual([["NFS-0000-0002", "1.0.0", "1.1.0"]]);
    const downloaded = find(first, "cloud.update-download", "ap1")[0]?.time ?? 0;
    expect(downloaded).toBeGreaterThan(0);
    expect(managedOf(sim, "ap1")).toMatchObject({ status: "adopted", firmware: "1.0.0", update: { version: "1.1.0", phase: "download" } });
    // Pas de configuration avant la mise à jour : aucun SSID diffusé.
    expect(viewOf(sim, "ap1")?.accessPoint?.ssids).toEqual([]);
    const reboot = advanceTo(sim, fromSeconds(20));
    expect(find(reboot, "cloud.update-reboot", "ap1").map((entry) => entry.time)).toEqual([downloaded + fromSeconds(10)]);
    expect(managedOf(sim, "ap1")).toMatchObject({ status: "rebooting", update: { phase: "reboot", until: downloaded + fromSeconds(55) } });
    expect(viewOf(sim, "ap1")?.interfaces.find((item) => item.portId === "eth0")?.up).toBe(false);
    const end = settle(sim);
    expect(find(end, "cloud.update-done", "ap1").map((entry) => [entry.time, entry.params["version"]])).toEqual([[downloaded + fromSeconds(55), "1.1.0"]]);
    expect(managedOf(sim, "ap1")).toMatchObject({ status: "adopted", firmware: "1.1.0", update: null });
    expect(viewOf(sim, "ap1")?.accessPoint?.ssids.map((ssid) => ssid.name)).toEqual(["Eleves", "Invites", "Profs"]);
    // Le contrôleur l'a vu hors ligne pendant le redémarrage, puis de nouveau en ligne avec la nouvelle version.
    expect(eventsOf(sim, "NFS-0000-0002").map(([kind]) => kind)).toEqual(["online", "update-ordered", "offline", "online", "updated", "config"]);
    expect(controllerOf(sim)?.devices.find((device) => device.serial === "NFS-0000-0002")).toMatchObject({ firmware: "1.1.0", targetFirmware: "1.1.0", status: "online" });
  });

  it("SW1 en redémarrage coupe le réseau et le courant d'AP1 ; tout revient après, AP1 réalimenté", () => {
    const sim = start(wifiScenario({ firmware: { "SC-24P": "1.2.0" } }));
    const down = advanceTo(sim, fromSeconds(20));
    expect(managedOf(sim, "sw1")?.status).toBe("rebooting");
    expect(find(down, "poe.power-lost", "ap1").map((entry) => entry.params["reason"])).toEqual(["pse-off"]);
    const lost = ping(sim, "pc1", "192.168.20.1");
    advanceTo(sim, fromSeconds(30));
    expect(lost()?.attempts[0]?.status).not.toBe("reply");
    expect(controllerOf(sim)?.alerts).toEqual([]);
    advanceTo(sim, fromSeconds(50));
    // Plus de 30 s sans rendez-vous : alertes « hors ligne » pour SW1 et AP1.
    expect(controllerOf(sim)?.alerts.map((alert) => [alert.serial, alert.kind])).toEqual([
      ["NFS-0000-0001", "offline"],
      ["NFS-0000-0002", "offline"],
    ]);
    const back = settle(sim);
    expect(find(back, "poe.powered", "ap1")).toHaveLength(1);
    expect([managedOf(sim, "sw1")?.firmware, managedOf(sim, "sw1")?.status, managedOf(sim, "ap1")?.status]).toEqual(["1.2.0", "adopted", "adopted"]);
    expect(controllerOf(sim)?.alerts).toEqual([]);
    const result = ping(sim, "pc1", "192.168.20.1");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
  });
});

describe("Alertes et journal du contrôleur", () => {
  it("perte d'un équipement : alerte « hors ligne » 30 s après le dernier rendez-vous, levée à son retour", () => {
    const sim = start(wifiScenario());
    settle(sim);
    command(sim, { type: "set-link", linkId: "l4", up: false });
    settle(sim);
    advanceTo(sim, fromSeconds(45));
    expect(controllerOf(sim)?.alerts).toEqual([{ serial: "NFS-0000-0002", kind: "offline", since: fromSeconds(40) }]);
    command(sim, { type: "set-link", linkId: "l4", up: true });
    settle(sim);
    expect(controllerOf(sim)?.alerts).toEqual([]);
    expect(eventsOf(sim, "NFS-0000-0002").map(([kind]) => kind)).toEqual(["online", "config", "offline", "online", "config"]);
  });
});

describe("Diagnostic à distance", () => {
  it("ping depuis l'interface de gestion de SW1 et depuis le contrôleur ; un routeur ne peut pas lancer ce diagnostic", () => {
    const sim = start(wifiScenario());
    settle(sim);
    const fromSwitch = ping(sim, "sw1", "192.168.20.10");
    const fromController = ping(sim, "cloud", "192.168.10.3");
    settle(sim);
    expect([fromSwitch()?.attempts[0]?.status, fromController()?.attempts[0]?.status]).toEqual(["reply", "reply"]);
    expect(sim.enqueue({ type: "ping", deviceId: "r1", destination: "192.168.10.2", count: 1 })).toMatchObject({ ok: false, code: "command.not-a-pc" });
  });

  it("les ports actifs sont rapportés à chaque rendez-vous : un port désactivé n'y figure plus", () => {
    const sim = start(wifiScenario({ disabled: ["ge3"] }));
    settle(sim);
    advanceTo(sim, sim.snapshot().time + fromSeconds(11));
    const reported = controllerOf(sim)?.devices.find((device) => device.serial === "NFS-0000-0001")?.portsUp;
    expect(reported).toEqual(["ge1", "ge2"]);
  });
});
