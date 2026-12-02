import { getModel } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { ScenarioBuilder } from "./scenarios.js";
import { ping, settle, start } from "./test-support/helpers.js";

describe("profils Cisco, Meraki et Fortinet", () => {
  it("utilise le dernier port d’accès et le quatrième SFP+ d’un switch 48 ports", () => {
    const doc = new ScenarioBuilder("acces-10g", "Accès gigabit et liaison montante 10 Gbit/s")
      .device("pc1", "PC", 80, 90).device("sw1", "ACCESS-48FP-4X", 300, 90)
      .device("sw2", "EDGE-SW-48FP-4X", 520, 90).device("pc2", "PC", 740, 90)
      .module("sw1", "sfp4", "SFP+-SR").module("sw2", "sfp4", "SFP+-SR")
      .link("pc1", "eth0", "sw1", "ge48").link("sw1", "sfp4", "sw2", "sfp4").fiber(20, "OM3")
      .link("sw2", "ge48", "pc2", "eth0").ip("pc1", "eth0", "192.0.2.10/24").ip("pc2", "eth0", "192.0.2.11/24").build();
    const sim = start(doc);
    const result = ping(sim, "pc1", "192.0.2.11");
    settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(sim.snapshot().links.find((link) => link.linkId === "l2")?.phy.speedMbps).toBe(10000);
    expect(getModel("ACCESS-48FP-4X").poeBudgetW).toBe(740);
    expect(getModel("ACCESS-FE-24P-4G").ports.find((port) => port.id === "ge24")?.speedMbps).toBe(100);
    expect(getModel("ACCESS-FE-24P-4G").poeBudgetW).toBe(195);
  });

  it("alimente le point d’accès sur le douzième port PoE et pas sur le treizième, et négocie à 2,5 Gbit/s sur un port adapté", () => {
    const doc = new ScenarioBuilder("poe-profils", "PoE des profils d’accès")
      .device("sw1", "EDGE-SW-24P-4X", 100, 100).device("sw2", "CAMPUS-24PXG-4X", 700, 100)
      .device("ap1", "CLOUD-AP-2G5", 100, 260).device("ap2", "CLOUD-AP-2G5", 330, 260).device("ap3", "CLOUD-AP-2G5", 700, 260)
      .link("sw1", "ge12", "ap1", "eth0").link("sw1", "ge13", "ap2", "eth0").link("sw2", "ge24", "ap3", "eth0").build();
    const sim = start(doc);
    settle(sim);
    const view = sim.snapshot();
    expect(view.devices.find((device) => device.deviceId === "ap1")?.poe).toMatchObject({ powered: true, source: { portId: "ge12" } });
    expect(view.devices.find((device) => device.deviceId === "ap2")?.poe).toMatchObject({ powered: false, reason: "no-pse" });
    expect(view.links.find((link) => link.linkId === "l3")?.phy.speedMbps).toBe(2500);
  });
});
