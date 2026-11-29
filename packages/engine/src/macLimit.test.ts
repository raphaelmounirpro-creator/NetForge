import { setMacLimit } from "@netforge/project";
import { expect, it } from "vitest";
import { ScenarioBuilder } from "./scenarios.js";
import { find, ping, settle, start } from "./test-support/helpers.js";

it("bloque une nouvelle source à la limite du port et laisse passer la source apprise", () => {
  const doc = new ScenarioBuilder("limite-mac", "Limite MAC")
    .device("sw1", "S-24", 0, 0).device("sw2", "S-24", 200, 0)
    .device("pc1", "PC", 0, 100).device("pc2", "PC", 0, 200).device("pc3", "PC", 200, 100)
    .link("pc1", "eth0", "sw1", "ge1").link("pc2", "eth0", "sw1", "ge2")
    .link("sw1", "ge24", "sw2", "ge24").link("sw2", "ge1", "pc3", "eth0")
    .ip("pc1", "eth0", "192.0.2.1/24").ip("pc2", "eth0", "192.0.2.2/24").ip("pc3", "eth0", "192.0.2.3/24")
    .build();
  const configured = setMacLimit(doc, { deviceId: "sw2", portId: "ge24", limit: 1 });
  if (!configured.ok) throw new Error("La configuration de la limite MAC a été refusée.");
  const sim = start(configured.document);
  const first = ping(sim, "pc1", "192.0.2.3");
  expect(find(settle(sim), "switch.mac-limit")).toHaveLength(0);
  expect(first()?.attempts[0]?.status).toBe("reply");
  const blocked = ping(sim, "pc2", "192.0.2.3");
  expect(find(settle(sim), "switch.mac-limit", "sw2")[0]?.params).toMatchObject({ limit: 1, linkId: "l3" });
  expect(blocked()?.attempts[0]?.status).not.toBe("reply");
  const repeat = ping(sim, "pc1", "192.0.2.3");
  settle(sim);
  expect(repeat()?.attempts[0]?.status).toBe("reply");
});
