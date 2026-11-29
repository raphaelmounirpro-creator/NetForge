import { expect, it } from "vitest";
import { iotScenario } from "./scenarios.js";
import { command, find, settle, start } from "./test-support/helpers.js";

it.each([false, true])("transmet le relevé du capteur selon l’isolement VLAN (%s)", (isolated) => {
  const sim = start(iotScenario({ isolated }));
  const id = command(sim, { type: "web", deviceId: "sensor", url: "http://192.0.2.20/?temperature=21" });
  const trace = settle(sim);
  const result = sim.snapshot().connections.find((entry) => entry.id === id);
  const received = find(trace, "web.request-received", "collector");
  const blocked = find(trace, "vlan.not-allowed", "sw2");
  if (isolated) {
    expect(received).toEqual([]);
    expect(blocked[0]?.params).toMatchObject({ vlan: 30, tagged: true, linkId: "l3" });
    expect(result?.response).toBeNull();
  } else {
    expect(received[0]?.params).toMatchObject({ path: "/?temperature=21" });
    expect(result?.response?.status).toBe(200);
    expect(blocked).toEqual([]);
  }
});
