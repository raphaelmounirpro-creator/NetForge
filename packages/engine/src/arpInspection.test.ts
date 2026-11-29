import { setArpBindings } from "@netforge/project";
import { expect, it } from "vitest";
import { lanScenario } from "./scenarios.js";
import { find, ping, settle, start } from "./test-support/helpers.js";

it.each(["conforme", "incompatible", "autre VLAN"])("contrôle une association ARP %s", (state) => {
  const doc = lanScenario();
  const mac = start(doc).snapshot().devices.find((device) => device.deviceId === "pc2")?.interfaces[0]?.mac;
  if (!mac) throw new Error("MAC du PC2 attendue");
  const vlan = state === "autre VLAN" ? 2 : 1;
  const expectedMac = state === "conforme" ? mac : "02:aa:bb:cc:dd:ee";
  const configured = setArpBindings(doc, { deviceId: "sw1", bindings: [`${String(vlan)}/192.168.1.11=${expectedMac}`] });
  if (!configured.ok) throw new Error("Association refusée");
  const sim = start(configured.document);
  const result = ping(sim, "pc1", "192.168.1.11");
  const refusals = find(settle(sim), "switch.arp-binding", "sw1");
  if (state === "incompatible") {
    expect(refusals[0]?.params).toMatchObject({ ip: "192.168.1.11", mac, vlan: 1, linkId: "l2" });
    expect(result()?.attempts[0]?.status).not.toBe("reply");
  } else {
    expect(refusals).toEqual([]);
    expect(result()?.attempts[0]?.status).toBe("reply");
  }
});
