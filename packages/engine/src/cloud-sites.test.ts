import { claimCloudDevice, setCloudSite, setCloudSiteTemplate, setCloudSsid, setCloudTemplate, type CommandResult, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { multiSiteScenario, wifiScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, ping, settle, start } from "./test-support/helpers.js";

/*
 * Plusieurs sites (phase 11, tranche 5a) : wifiScenario avec AP2, déplacé dans un site Paris.
 * Un modèle « Commun » (SSID « Campus », ouvert, VLAN 20) est lié à Lyon et à Paris.
 * VPN intersites (tranche 5b) : multiSiteScenario, FW1 (Lyon) et FW2 (Paris) dans le maillage automatique.
 */
const viewOf = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map((issue) => issue.code).join(", "));
  return result.document;
}

function twoSites(bound: boolean): NfgDocument {
  let doc = wifiScenario({ secondAp: true });
  doc = ok(setCloudSite(doc, { name: "Paris", present: true }));
  doc = ok(claimCloudDevice(doc, { serial: "NFS-0000-0003", site: "Paris" }));
  doc = ok(setCloudTemplate(doc, { name: "Commun", present: true }));
  doc = ok(setCloudSsid(doc, { site: "Commun", name: "Campus", value: { security: "open", passphrase: null, vlan: 20, captivePortal: false } }));
  if (bound) {
    doc = ok(setCloudSiteTemplate(doc, { site: "Lyon", template: "Commun" }));
    doc = ok(setCloudSiteTemplate(doc, { site: "Paris", template: "Commun" }));
  }
  return doc;
}

describe("Modèle de configuration appliqué à deux sites", () => {
  it("lié au modèle, chaque site fait diffuser les SSID du modèle par ses points d'accès (les siens sont ignorés)", () => {
    const sim = start(twoSites(true));
    settle(sim);
    const ssidsOf = (id: string) => viewOf(sim, id)?.accessPoint?.ssids.map((ssid) => ssid.name);
    expect([ssidsOf("ap1"), ssidsOf("ap2")]).toEqual([["Campus"], ["Campus"]]);
    expect([viewOf(sim, "ap1")?.managed?.site, viewOf(sim, "ap2")?.managed?.site]).toEqual(["Lyon", "Paris"]);
    command(sim, { type: "wifi-connect", deviceId: "lap2", ssid: "Campus", passphrase: null, identity: null, password: null });
    settle(sim);
    expect(viewOf(sim, "lap2")?.wifi).toMatchObject({ status: "associated", apName: "AP2" });
  });

  it("sans liaison, Lyon garde ses SSID et Paris (sans SSID propre) n'en diffuse aucun", () => {
    const sim = start(twoSites(false));
    settle(sim);
    expect(viewOf(sim, "ap1")?.accessPoint?.ssids.map((ssid) => ssid.name)).toEqual(["Eleves", "Invites", "Profs"]);
    expect(viewOf(sim, "ap2")?.accessPoint?.ssids).toEqual([]);
  });
});

describe("VPN intersites automatique", () => {
  const tunnelsOf = (sim: Simulation, id: string) => viewOf(sim, id)?.firewall?.tunnels.map((tunnel) => [tunnel.name, tunnel.peer, tunnel.status]) ?? [];

  it("les pare-feux de Lyon et Paris établissent seuls leur tunnel ; PC1 joint PC2 par le tunnel (ESP), sans NAT", () => {
    const sim = start(multiSiteScenario());
    settle(sim);
    expect(tunnelsOf(sim, "fw1")).toEqual([["AUTO-Paris", "198.51.100.2", "up"]]);
    expect(tunnelsOf(sim, "fw2")).toEqual([["AUTO-Lyon", "203.0.113.2", "up"]]);
    const result = ping(sim, "pc1", "192.168.20.10");
    const trace = settle(sim);
    expect(result()?.attempts[0]?.status).toBe("reply");
    expect(find(trace, "vpn.encapsulated", "fw1").map((entry) => entry.params["tunnel"])).toContain("AUTO-Paris");
    expect(find(trace, "fw.snat", "fw1")).toEqual([]);
    // Les politiques du maillage passent avant les politiques saisies.
    expect(viewOf(sim, "fw1")?.firewall?.policies.slice(0, 2).map((policy) => [policy.id, policy.name, policy.hits])).toEqual([
      [9001, "VPN-AUTO", 1],
      [9002, "VPN-AUTO", 0],
    ]);
    // Les switches des deux sites sont adoptés à travers le NAT de leur pare-feu.
    expect([viewOf(sim, "sw1")?.managed?.status, viewOf(sim, "sw2")?.managed?.status]).toEqual(["adopted", "adopted"]);
  });

  it("hors du maillage : aucun tunnel, et PC2 reste injoignable depuis PC1 (adresses privées non routées)", () => {
    const sim = start(multiSiteScenario({ vpn: false }));
    settle(sim);
    expect(tunnelsOf(sim, "fw1")).toEqual([]);
    const result = ping(sim, "pc1", "192.168.20.10");
    settle(sim);
    expect(result()?.attempts[0]?.status).not.toBe("reply");
  });
});
