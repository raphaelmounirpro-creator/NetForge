import { setSwitchport } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { aggregationScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";

const view = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);

describe("agrégation statique Ethernet", () => {
  it("répartit plusieurs flux sans répliquer une diffusion ni bloquer le deuxième membre par STP", () => {
    const sim = start(aggregationScenario());
    const transmissions = new Set<string>();
    for (const client of ["pc1", "pc2"]) {
      for (const destination of ["192.0.2.13", "192.0.2.14"]) {
        const reply = ping(sim, client, destination);
        const trace = settle(sim);
        expect(reply()?.attempts[0]?.status).toBe("reply");
        const requests = find(trace, "eth.transmit", "sw1").filter(({ pdu }) =>
          pdu?.kind === "ethernet" && pdu.payload.kind === "ipv4" && pdu.payload.destination === destination && pdu.payload.payload.kind === "icmp");
        expect(requests).toHaveLength(1);
        transmissions.add(String(requests[0]?.params["linkId"]));
        const broadcasts = find(trace, "switch.flood-broadcast", "sw1");
        for (const entry of broadcasts) expect(String(entry.params["outPorts"])).not.toContain("ge24");
      }
    }
    expect([...transmissions].sort()).toEqual(["l5", "l6"]);
    expect(view(sim, "sw2")?.stp?.ports.filter((port) => port.portId === "ge23" || port.portId === "ge24")
      .map((port) => [port.portId, port.state])).toEqual([["ge23", "forwarding"]]);
    expect(view(sim, "sw1")?.linkAggregation?.[0]?.capacityMbps).toBe(2000);
  });

  it("transmet par le membre restant quand le port représentant le groupe est coupé", () => {
    const sim = start(aggregationScenario());
    const initial = ping(sim, "pc1", "192.0.2.13");
    settle(sim);
    expect(initial()?.attempts[0]?.status).toBe("reply");
    command(sim, { type: "set-link", linkId: "l5", up: false });
    const later = ping(sim, "pc1", "192.0.2.13");
    const trace = settle(sim);
    expect(later()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "lag.member", "sw1").map(({ params }) => params["portId"])).toEqual(["ge24"]);
    expect(find(trace, "stp.topology-change")).toHaveLength(0);
    expect(view(sim, "sw1")?.linkAggregation).toEqual([
      { group: 1, capacityMbps: 1000, members: [{ portId: "ge23", status: "down" }, { portId: "ge24", status: "active" }] },
    ]);
  });

  it("suspend les liens configurés d’un seul côté ou dont les VLAN diffèrent", () => {
    const mismatched = setSwitchport(aggregationScenario(), { deviceId: "sw2", portId: "ge24", switchport: { mode: "access", vlan: 2 } });
    if (!mismatched.ok) throw new Error("Configuration de test refusée");
    for (const project of [aggregationScenario({ peerConfigured: false }), mismatched.document]) {
      const sim = start(project);
      const reply = ping(sim, "pc1", "192.0.2.13");
      settle(sim);
      expect(reply()?.attempts[0]?.status).not.toBe("reply");
      expect(view(sim, "sw1")?.linkAggregation?.[0]?.members.map((port) => port.status)).toEqual(["suspended", "suspended"]);
    }
  });
});
