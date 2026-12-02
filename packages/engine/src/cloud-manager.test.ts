import { cloudConfigVersion } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { cloudScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { advanceTo, command, find, ping, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

/*
 * Cloud Manager, adoption (phase 11, tranche 1) sur le scénario cloudScenario :
 * CLOUD 198.51.100.10 — R2 « Internet » — FW1 (NAT 203.0.113.2) — SW1 géré (gestion 192.168.10.2) — PC1, PC2, PC3.
 * Rendez-vous toutes les 10 s, contrôleur perdu après 3 rendez-vous sans réponse ; hors ligne pour le contrôleur après 30 s.
 * Câble l1 : CLOUD–R2.
 */
const managedOf = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "sw1")?.managed ?? null;
const controllerOf = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "cloud")?.controller ?? null;
const expectedVersion = cloudConfigVersion({ site: "Lyon", ports: { ge4: { mode: "access", vlan: 20 } } });

describe("Cloud Manager : adoption par numéro de série", () => {
  it.each(["SC-24P", "CLOUD-8P-2G", "CLOUD-24P-4G"] as const)("%s joint le contrôleur par le réseau simulé et applique la configuration reçue", (switchModel) => {
    const sim = start(cloudScenario({ switchModel }));
    const trace = settle(sim);
    expect(find(trace, "cloud.checkin-sent", "sw1").map((entry) => [entry.params["serial"], entry.params["controller"]])).toEqual([["NFS-0000-0001", "198.51.100.10"]]);
    expect(find(trace, "cloud.checkin-received", "cloud").map((entry) => [entry.params["from"], entry.params["managementAddress"], entry.params["claimed"]])).toEqual([["203.0.113.2", "192.168.10.2", true]]);
    expect(find(trace, "fw.snat", "fw1").map((entry) => entry.params["natSource"])).toEqual(["203.0.113.2"]);
    expect(find(trace, "cloud.config-applied", "sw1").map((entry) => [entry.params["version"], entry.params["site"], entry.params["ports"]])).toEqual([[expectedVersion, "Lyon", 1]]);
    expect(managedOf(sim)).toMatchObject({ serial: "NFS-0000-0001", status: "adopted", site: "Lyon", appliedVersion: expectedVersion, controller: "198.51.100.10", missed: 0 });
    expect(controllerOf(sim)?.devices).toEqual([
      {
        serial: "NFS-0000-0001",
        status: "online",
        claimed: true,
        site: "Lyon",
        model: switchModel,
        lastSeen: expect.any(Number) as number,
        publicAddress: "203.0.113.2",
        managementAddress: "192.168.10.2",
        reportedVersion: null,
        expectedVersion,
        firmware: "1.0.0",
        targetFirmware: null,
        portsUp: ["ge1", "ge2", "ge3", "ge4"],
      },
    ]);
  });

  it("la configuration appliquée agit sur le plan de données : PC3 passe en VLAN 20, isolé de PC1 ; le rendez-vous suivant la confirme à jour", () => {
    const sim = start(cloudScenario());
    settle(sim);
    const isolated = ping(sim, "pc1", "192.168.10.13");
    const same = ping(sim, "pc1", "192.168.10.12");
    settle(sim);
    expect([isolated()?.attempts[0]?.status, same()?.attempts[0]?.status]).toEqual(["failed", "reply"]);
    const next = advanceTo(sim, fromSeconds(11));
    expect(find(next, "cloud.config-sent", "cloud")).toEqual([]);
    expect(find(next, "cloud.checkin-received", "cloud").map((entry) => entry.params["claimed"])).toEqual([true]);
    expect(controllerOf(sim)?.devices[0]?.reportedVersion).toBe(expectedVersion);
  });

  it("non revendiqué : le contrôleur le voit, mais il reste en attente avec sa configuration d'usine (tout en VLAN 1)", () => {
    const sim = start(cloudScenario({ claimed: false }));
    const trace = settle(sim);
    expect(find(trace, "cloud.unclaimed", "sw1")).toHaveLength(1);
    expect(managedOf(sim)).toMatchObject({ status: "unclaimed", site: null, appliedVersion: null });
    expect(controllerOf(sim)?.devices.map((device) => [device.serial, device.claimed, device.status])).toEqual([["NFS-0000-0001", false, "online"]]);
    const result = ping(sim, "pc1", "192.168.10.13");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
  });

  it("gestion en DHCP : l'adresse obtenue déclenche aussitôt le rendez-vous et l'adoption", () => {
    const sim = start(cloudScenario({ dhcp: true }));
    const trace = settle(sim);
    expect(find(trace, "dhcp.bound", "sw1").map((entry) => entry.params["address"])).toEqual(["192.168.10.100"]);
    expect(find(trace, "cloud.checkin-received", "cloud").map((entry) => [entry.params["from"], entry.params["managementAddress"]])).toEqual([["192.168.10.100", "192.168.10.100"]]);
    expect(managedOf(sim)?.status).toBe("adopted");
  });
});

describe("Cloud Manager : perte du contrôleur", () => {
  it("contrôleur injoignable : SW1 le déclare perdu au 3e rendez-vous sans réponse, le contrôleur le voit hors ligne ; le plan de données garde la configuration", () => {
    const sim = start(cloudScenario());
    settle(sim);
    advanceTo(sim, fromSeconds(1));
    command(sim, { type: "set-link", linkId: "l1", up: false });
    const trace = advanceTo(sim, fromSeconds(41));
    expect(find(trace, "cloud.controller-lost", "sw1").map((entry) => [entry.params["missed"], entry.time])).toEqual([[3, fromSeconds(40)]]);
    expect(find(trace, "cloud.device-offline", "cloud").map((entry) => [entry.params["serial"], entry.time])).toEqual([["NFS-0000-0001", fromSeconds(40)]]);
    expect(managedOf(sim)).toMatchObject({ status: "lost", appliedVersion: expectedVersion });
    const isolated = ping(sim, "pc1", "192.168.10.13");
    const same = ping(sim, "pc1", "192.168.10.12");
    settle(sim);
    expect([isolated()?.attempts[0]?.status, same()?.attempts[0]?.status]).toEqual(["failed", "reply"]);
    command(sim, { type: "set-link", linkId: "l1", up: true });
    const back = advanceTo(sim, fromSeconds(51));
    expect(find(back, "cloud.controller-reachable", "sw1")).toHaveLength(1);
    expect(find(back, "cloud.device-online", "cloud")).toHaveLength(1);
    expect(managedOf(sim)?.status).toBe("adopted");
  });

  it("le canal de gestion traverse les politiques du pare-feu : limité à HTTPS, il est refusé et SW1 n'est jamais adopté", () => {
    const sim = start(cloudScenario({ httpsOnly: true }));
    settle(sim);
    const trace = advanceTo(sim, fromSeconds(31));
    expect(find(trace, "fw.deny", "fw1").length).toBeGreaterThan(0);
    expect(find(trace, "cloud.checkin-received")).toEqual([]);
    expect(managedOf(sim)).toMatchObject({ status: "lost", appliedVersion: null });
  });

  it("déterministe : même document, mêmes actions, même suite de décisions", () => {
    const run = () => {
      const sim = start(cloudScenario());
      settle(sim);
      command(sim, { type: "set-link", linkId: "l1", up: false });
      return advanceTo(sim, fromSeconds(31)).map((entry) => [entry.time, entry.code, entry.deviceId]);
    };
    expect(run()).toEqual(run());
  });
});
