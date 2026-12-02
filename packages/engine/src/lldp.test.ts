import { setLldp, type NfgDocument } from "@netforge/project";
import { expect, it } from "vitest";
import { ScenarioBuilder } from "./scenarios.js";
import { command, find, settle, start } from "./test-support/helpers.js";
import { fromSeconds } from "./time.js";

function enable(doc: NfgDocument, deviceId: string): NfgDocument {
  const result = setLldp(doc, { deviceId, enabled: true });
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

it("découvre les voisins directs, renouvelle leur délai et retire une entrée après une coupure", () => {
  let doc = new ScenarioBuilder("lldp", "Découverte des voisins")
    .device("sw1", "ACCESS-16T-2G", 0, 0)
    .device("sw2", "S-24", 100, 0)
    .device("r1", "R-200", 200, 0)
    .link("sw1", "ge1", "sw2", "ge2")
    .link("sw2", "ge3", "r1", "ge0")
    .build();
  for (const id of ["sw1", "sw2", "r1"]) doc = enable(doc, id);

  const sim = start(doc);
  const local = () => sim.snapshot().devices.find((device) => device.deviceId === "sw1")?.lldp;
  expect(find(settle(sim), "lldp.learned")).toHaveLength(4);
  expect(local()).toEqual([expect.objectContaining({ portId: "ge1", remoteDeviceId: "sw2", remotePortId: "ge2", expiresAt: fromSeconds(120) })]);
  expect(sim.hasActivity()).toBe(false);
  sim.run({ until: fromSeconds(31), maxEvents: 100 });
  expect(local()?.[0]?.expiresAt).toBe(fromSeconds(150));
  command(sim, { type: "set-link", linkId: "l1", up: false });
  sim.run({ until: fromSeconds(149), maxEvents: 100 });
  expect(local()).toHaveLength(1);
  const expired = sim.run({ until: fromSeconds(150), maxEvents: 100 });
  expect(find(expired.trace, "lldp.expired").map((entry) => entry.deviceId)).toEqual(["sw1", "sw2"]);
  expect(local()).toEqual([]);
  command(sim, { type: "set-link", linkId: "l1", up: true });
  expect(find(sim.run({ until: fromSeconds(180), maxEvents: 100 }).trace, "lldp.learned")).toHaveLength(2);
  expect(local()).toHaveLength(1);
});

it("ne découvre pas un équipement qui n'a pas activé LLDP", () => {
  const doc = new ScenarioBuilder("lldp-disabled", "Voisin silencieux")
    .device("sw1", "S-24", 0, 0)
    .device("r1", "R-200", 100, 0)
    .link("sw1", "ge1", "r1", "ge0")
    .build();
  const sim = start(enable(doc, "sw1"));
  expect(find(settle(sim), "lldp.learned")).toHaveLength(0);
  const { devices } = sim.snapshot();
  expect(devices.find((device) => device.deviceId === "sw1")?.lldp).toEqual([]);
  expect(devices.find((device) => device.deviceId === "r1")?.lldp).toBeUndefined();
});
