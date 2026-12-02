import { addDevice, connectPorts, disconnect, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { ScenarioBuilder, wifiScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";

/*
 * PoE et état des ports (phase 11, tranche 3a) sur wifiScenario : SW1 (SC-24P, 60 W de budget PoE)
 * alimente AP1 (ge2), AP2 (ge4) et AP3 (ge5), chacun de classe 4 (30 W réservés). PC1 sur ge3.
 * Câble l4 : SW1–AP1.
 */
const viewOf = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);
const poeOf = (sim: Simulation, id: string) => viewOf(sim, id)?.poe ?? null;
const statusOf = (sim: Simulation, id: string) => viewOf(sim, id)?.managed?.status ?? null;
const portUp = (sim: Simulation, id: string, portId: string) => viewOf(sim, id)?.interfaces.find((item) => item.portId === portId)?.up ?? null;

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

describe("PoE : budget de la source", () => {
  it.each(["CAMPUS-CX-8UXG-2X", "CAMPUS-CX-8UXG-2XH"] as const)("%s alimente des points d’accès sur les deux types de ports", (model) => {
    const sim = start(new ScenarioBuilder("poe-8uxg", "PoE des compacts 8UXG")
      .device("sw1", model, 0, 0)
      .device("ap1", "AP-1", 0, 100)
      .device("ap2", "AP-1", 200, 100)
      .link("sw1", "ge1", "ap1", "eth0")
      .link("sw1", "ge8", "ap2", "eth0")
      .build());
    settle(sim);
    expect(poeOf(sim, "sw1")).toMatchObject({ budgetW: 240, usedW: 60 });
    expect(poeOf(sim, "ap1")).toMatchObject({ powered: true, source: { portId: "ge1" } });
    expect(poeOf(sim, "ap2")).toMatchObject({ powered: true, source: { portId: "ge8" } });
  });

  it("le Campus compact 12T transporte des données sur sa troisième liaison montante sans fournir de PoE", () => {
    const sim = start(new ScenarioBuilder("poe-12t", "Liaison montante Campus compact 12T")
      .device("sw1", "CAMPUS-CX-12T-2X2G", 0, 0)
      .device("ap1", "AP-1", 0, 100)
      .link("sw1", "up3", "ap1", "eth0")
      .build());
    settle(sim);
    expect(sim.snapshot().links.find((link) => link.linkId === "l1")?.phy.speedMbps).toBe(1000);
    expect(poeOf(sim, "ap1")).toMatchObject({ powered: false, reason: "no-pse" });
  });

  it.each([
    ["CAMPUS-CX-8P-2X2G", 8],
    ["CAMPUS-CX-12P-2X2G", 12],
    ["CAMPUS-CX-8P-2XGH", 8],
    ["CAMPUS-CX-12P-2XGH", 12],
  ] as const)("%s : le PoE est limité aux ports d’accès et à 240 W", (model, portCount) => {
    const scenario = new ScenarioBuilder("poe-compact", "PoE du Campus compact").device("sw1", model, 0, 0)
      .device("upstream", "AP-1", 0, 100).link("sw1", "up1", "upstream", "eth0");
    for (let index = 1; index <= portCount; index += 1) {
      const id = `ap${String(index)}`;
      scenario.device(id, "AP-1", index * 100, 100).link("sw1", `ge${String(index)}`, id, "eth0");
    }
    const sim = start(scenario.build());
    settle(sim);
    expect(sim.snapshot().links.find((link) => link.linkId === "l1")?.phy.speedMbps).toBe(1000);
    expect(poeOf(sim, "sw1")).toMatchObject({ budgetW: 240, usedW: 240 });
    expect(poeOf(sim, "ap8")).toMatchObject({ powered: true, source: { portId: "ge8" } });
    expect(poeOf(sim, "upstream")).toMatchObject({ powered: false, source: null, reason: "no-pse" });
    if (portCount === 12) expect(poeOf(sim, "ap9")).toMatchObject({ powered: false, reason: "budget" });
  });

  it.each(["CAMPUS-48PL-4G", "CAMPUS-48PL-4X"] as const)("%s : partage 370 W sur les 48 ports cuivre", (model) => {
    const scenario = new ScenarioBuilder("poe-campus", "Budget PoE Campus").device("sw1", model, 0, 0);
    for (let index = 0; index < 13; index += 1) {
      const id = `ap${String(index + 1)}`;
      scenario.device(id, "AP-1", index * 100, 100).link("sw1", `ge${String(36 + index)}`, id, "eth0");
    }
    scenario.module("sw1", "sfp1", "SFP-T").device("ap14", "AP-1", 1300, 100).link("sw1", "sfp1", "ap14", "eth0");
    const sim = start(scenario.build());
    settle(sim);
    expect(poeOf(sim, "sw1")).toMatchObject({ budgetW: 370, usedW: 360 });
    expect(poeOf(sim, "ap12")).toMatchObject({ powered: true, source: { portId: "ge47" } });
    expect(poeOf(sim, "ap13")).toMatchObject({ powered: false, reason: "budget" });
    expect(poeOf(sim, "ap14")).toMatchObject({ powered: false, source: null, reason: "no-pse" });
  });

  it("SW1 alimente AP1 et AP2 (60 W réservés sur 60) ; AP3, sans budget, reste éteint et invisible du contrôleur", () => {
    const sim = start(wifiScenario({ secondAp: true, thirdAp: true }));
    const trace = settle(sim);
    expect(find(trace, "poe.powered").map((entry) => [entry.deviceId, entry.params["toPortId"], entry.params["demandW"]])).toEqual([
      ["ap1", "ge2", 30],
      ["ap2", "ge4", 30],
    ]);
    expect(find(trace, "poe.denied").map((entry) => [entry.deviceId, entry.params["reason"], entry.params["usedW"], entry.params["budgetW"]])).toEqual([["ap3", "budget", 60, 60]]);
    expect(poeOf(sim, "sw1")).toEqual({
      role: "pse",
      budgetW: 60,
      usedW: 60,
      ports: [
        { portId: "ge2", poe: true, deviceId: "ap1", powerW: 30, status: "powered" },
        { portId: "ge4", poe: true, deviceId: "ap2", powerW: 30, status: "powered" },
        { portId: "ge5", poe: true, deviceId: "ap3", powerW: 0, status: "denied" },
      ],
    });
    expect(poeOf(sim, "ap3")).toEqual({ role: "pd", powered: false, demandW: 30, source: { deviceId: "sw1", portId: "ge5" }, reason: "budget" });
    expect([statusOf(sim, "ap1"), statusOf(sim, "ap3")]).toEqual(["adopted", "off"]);
    expect([portUp(sim, "ap3", "eth0"), portUp(sim, "sw1", "ge5")]).toEqual([false, false]);
    expect(find(trace, "cloud.checkin-sent", "ap3")).toEqual([]);
    expect(viewOf(sim, "cloud")?.controller?.devices.map((device) => device.serial)).toEqual(["NFS-0000-0001", "NFS-0000-0002", "NFS-0000-0003"]);
  });

  it("câble d'AP1 coupé : AP1 s'éteint et son client perd l'association ; le budget libéré démarre AP3, qui est adopté ; câble rétabli : plus de budget pour AP1", () => {
    const sim = start(wifiScenario({ secondAp: true, thirdAp: true }));
    settle(sim);
    command(sim, { type: "wifi-connect", deviceId: "lap1", ssid: "Eleves", passphrase: "phrase-eleves", identity: null, password: null });
    settle(sim);
    command(sim, { type: "set-link", linkId: "l4", up: false });
    const cut = settle(sim);
    expect(find(cut, "poe.power-lost").map((entry) => [entry.deviceId, entry.params["reason"]])).toEqual([["ap1", "link-down"]]);
    expect(find(cut, "wifi.ap-lost", "lap1").map((entry) => entry.params["ap"])).toEqual(["AP1"]);
    expect(viewOf(sim, "lap1")?.wifi).toMatchObject({ status: "disconnected", reason: "ap-lost" });
    expect(find(cut, "poe.powered").map((entry) => entry.deviceId)).toEqual(["ap3"]);
    expect(find(cut, "cloud.config-applied", "ap3").map((entry) => entry.params["ssids"])).toEqual([3]);
    expect([statusOf(sim, "ap1"), statusOf(sim, "ap3")]).toEqual(["off", "adopted"]);
    command(sim, { type: "set-link", linkId: "l4", up: true });
    const restored = settle(sim);
    expect(find(restored, "poe.denied").map((entry) => [entry.deviceId, entry.params["reason"]])).toEqual([["ap1", "budget"]]);
    expect(statusOf(sim, "ap1")).toBe("off");
  });
});

describe("PoE et ports configurés par le Cloud Manager", () => {
  it("PoE coupé sur ge2 : appliqué à l'adoption de SW1, AP1 s'éteint (oubliant sa configuration) et AP3 démarre", () => {
    const sim = start(wifiScenario({ secondAp: true, thirdAp: true, poeOff: ["ge2"] }));
    const trace = settle(sim);
    expect(find(trace, "poe.power-lost").map((entry) => [entry.deviceId, entry.params["reason"]])).toEqual([["ap1", "poe-off"]]);
    expect(poeOf(sim, "sw1")?.role === "pse" && poeOf(sim, "sw1")).toMatchObject({ usedW: 60, ports: [{ portId: "ge2", poe: false, powerW: 0, status: "off" }, { portId: "ge4", status: "powered" }, { portId: "ge5", status: "powered" }] });
    expect([statusOf(sim, "ap1"), statusOf(sim, "ap3")]).toEqual(["off", "adopted"]);
    expect(viewOf(sim, "ap1")?.accessPoint?.ssids).toEqual([]);
  });

  it("port désactivé : le poste filaire de ge3 perd son lien une fois SW1 adopté ; le port de son point d'accès désactivé l'éteint", () => {
    const sim = start(wifiScenario({ disabled: ["ge3"] }));
    const trace = settle(sim);
    expect(find(trace, "switch.port-disabled", "sw1").map((entry) => entry.portId)).toEqual(["ge3"]);
    expect(viewOf(sim, "sw1")?.interfaces.find((item) => item.portId === "ge3")).toMatchObject({ up: false, disabled: true });
    expect(portUp(sim, "pc1", "eth0")).toBe(false);
    command(sim, { type: "wifi-connect", deviceId: "lap1", ssid: "Eleves", passphrase: "phrase-eleves", identity: null, password: null });
    settle(sim);
    const result = ping(sim, "lap1", "192.168.20.10");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("failed");
    const ap = start(wifiScenario({ disabled: ["ge2"] }));
    const off = settle(ap);
    expect(find(off, "poe.power-lost").map((entry) => [entry.deviceId, entry.params["reason"]])).toEqual([["ap1", "port-disabled"]]);
  });

  it("point d'accès sur un switch sans PoE : il ne démarre pas", () => {
    let doc = wifiScenario();
    doc = ok(disconnect(doc, { linkId: "l4" }));
    doc = ok(addDevice(doc, { id: "s1", model: "S-24", position: { x: 220, y: 120 } }));
    doc = ok(connectPorts(doc, { linkId: "l9", a: { deviceId: "s1", portId: "ge1" }, b: { deviceId: "ap1", portId: "eth0" } }));
    const sim = start(doc);
    const trace = settle(sim);
    expect(find(trace, "poe.denied", "ap1").map((entry) => entry.params["reason"])).toEqual(["no-pse"]);
    expect(statusOf(sim, "ap1")).toBe("off");
  });
});
