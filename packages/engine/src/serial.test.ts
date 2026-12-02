import { configurationCommands, consoleConnection, parseNfgText, serializeNfg, setSerialClock } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { serialScenario } from "./scenarios.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";

describe("liaisons série et console", () => {
  it("transporte IPv4 sans ARP sur la série, et réduit le délai lorsque l’horloge est plus rapide", () => {
    const roundTrips = [64000, 128000].map((clockBps) => {
      const doc = serialScenario({ clockBps });
      expect(configurationCommands(doc, "r1")).toContain("clock rate " + String(clockBps));
      expect(configurationCommands(doc, "r2").some((line) => line.startsWith("clock rate"))).toBe(false);
      expect(parseNfgText(serializeNfg(doc))).toMatchObject({ ok: true, document: doc });
      const sim = start(doc);
      const result = ping(sim, "pc1", "198.51.100.10");
      const trace = settle(sim);
      expect(result()?.attempts[0]?.status).toBe("reply");
      expect(find(trace, "serial.transmit").map(({ params }) => [params["linkId"], params["clockBps"]])).toEqual([["l2", clockBps], ["l2", clockBps]]);
      expect(trace.filter((entry) => entry.code.startsWith("arp.") && entry.portId === "serial0")).toEqual([]);
      return result()?.attempts[0]?.rtt ?? 0;
    });
    expect(roundTrips[1]).toBeGreaterThan(0);
    expect(roundTrips[0]).toBeGreaterThan(roundTrips[1] ?? 0);
  });

  it("signale l’horloge manquante et refuse de la configurer côté DTE", () => {
    const doc = serialScenario({ clockBps: 0 });
    expect(setSerialClock(doc, { deviceId: "r2", portId: "serial0", clockBps: 64000 })).toMatchObject({
      ok: false, errors: [{ code: "serial.not-dce" }],
    });
    const sim = start(doc);
    const result = ping(sim, "pc1", "198.51.100.10");
    const trace = settle(sim);
    expect(find(trace, "serial.transmit")).toHaveLength(0);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
    expect(sim.snapshot().links.find((link) => link.linkId === "l2")?.phy).toMatchObject({ status: "no-link", reason: "serial-no-clock" });
  });

  it("garde un câble de console opérationnel indépendamment du WAN série et reflète sa coupure", () => {
    const doc = serialScenario({ clockBps: 0 });
    expect(consoleConnection(doc, "term1")).toEqual({ linkId: "l4", routerId: "r1" });
    const sim = start(doc);
    const consoleUp = () => sim.snapshot().links.find((link) => link.linkId === "l4")?.up;
    expect(consoleUp()).toBe(true);
    command(sim, { type: "set-link", linkId: "l4", up: false });
    settle(sim);
    expect(consoleUp()).toBe(false);
    expect(sim.snapshot().links.find((link) => link.linkId === "l2")?.phy.reason).toBe("serial-no-clock");
  });
});
