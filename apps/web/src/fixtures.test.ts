import { docsisScenario, aggregationScenario, appsScenario, iotScenario, bgpScenario, dhcpScenario, dhcpRelayScenario, firewallScenario, natScenario, securityScenario, sdwanScenario, vpnScenario, remoteAccessScenario, haScenario, domainsScenario, cloudScenario, wifiScenario, multiSiteScenario, dnsScenario, ftthScenario, xgsPonScenario, ospfAreasScenario, ospfLanScenario, ospfScenario, performanceScenario, ripScenario, vrrpScenario, routedScenario, serialScenario, stpTriangleScenario, switchLoopScenario, twoRoutersScenario, vlanScenario, copperScenario, cableFaultScenario, patchingScenario, moduleScenario, dslScenario, phoneScenario, sipScenario, voiceQosScenario } from "@netforge/engine";
import { parseNfgText, serializeNfg, type NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";

/** Projets de référence des parcours navigateur (e2e/fixtures), générés depuis les scénarios du moteur. */
const files = import.meta.glob<string>("../e2e/fixtures/*.nfg.json", { eager: true, query: "?raw", import: "default" });

const expected: Record<string, NfgDocument> = {
  "routed.nfg.json": routedScenario(),
  "dhcp.nfg.json": dhcpScenario(),
  "dhcp-relay.nfg.json": dhcpRelayScenario({ configured: false }),
  "dns.nfg.json": dnsScenario(),
  "rip.nfg.json": ripScenario(),
  "ospf.nfg.json": ospfScenario(),
  "ospf-lan.nfg.json": ospfLanScenario(),
  "ospf-zones.nfg.json": ospfAreasScenario(),
  "vrrp.nfg.json": vrrpScenario(),
  "bgp.nfg.json": bgpScenario(),
  "two-routers-no-return.nfg.json": twoRoutersScenario({ r2Route: false }),
  "perf-100.nfg.json": performanceScenario(),
  "switch-loop.nfg.json": switchLoopScenario(),
  "ftth.nfg.json": ftthScenario(),
  "xgs-pon.nfg.json": xgsPonScenario(),
  "vlan.nfg.json": vlanScenario(),
  "stp-triangle.nfg.json": stpTriangleScenario(),
  "aggregation.nfg.json": aggregationScenario({ configured: false }),
  "serial.nfg.json": serialScenario({ clockBps: 0 }),
  "docsis-refused.nfg.json": docsisScenario({ allowed: false }),
  "apps.nfg.json": appsScenario(),
  "iot.nfg.json": iotScenario(),
  "firewall.nfg.json": firewallScenario(),
  "nat.nfg.json": natScenario(),
  "security.nfg.json": securityScenario(),
  "sdwan.nfg.json": sdwanScenario(),
  "vpn.nfg.json": vpnScenario(),
  "remote-access.nfg.json": remoteAccessScenario(),
  "ha.nfg.json": haScenario(),
  "domains.nfg.json": domainsScenario(),
  "cloud.nfg.json": cloudScenario(),
  "wifi.nfg.json": wifiScenario(),
  "multi-site.nfg.json": multiSiteScenario(),
  "copper.nfg.json": copperScenario(),
  "patching.nfg.json": patchingScenario(),
  "modules.nfg.json": moduleScenario({ fiber: { type: "G.652.D" } }),
  "dsl.nfg.json": dslScenario(),
  "telephonie.nfg.json": phoneScenario(),
  "sip.nfg.json": sipScenario(),
  "voix-qos.nfg.json": voiceQosScenario(),
  "cable-faults.nfg.json": cableFaultScenario([
    { id: "defaut-1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 },
    { id: "defaut-2", kind: "pair-open", linkId: "l2", pair: "blue", positionM: 30 },
  ]),
};

describe("projets de référence des parcours navigateur", () => {
  for (const [name, doc] of Object.entries(expected)) {
    it(`${name} correspond au scénario du moteur (sinon : node e2e/fixtures/generate.mjs)`, () => {
      const text = files[`../e2e/fixtures/${name}`];
      expect(text).toBe(serializeNfg(doc));
      expect(parseNfgText(text ?? "").ok).toBe(true);
    });
  }

  it("le scénario de performance compte 100 équipements et 99 liens", () => {
    const doc = performanceScenario();
    expect(doc.topology.devices).toHaveLength(100);
    expect(doc.topology.links).toHaveLength(99);
  });
});
