// Régénère les projets de référence des parcours navigateur à partir des
// scénarios versionnés du moteur. Usage : pnpm build:packages, puis
// node apps/web/e2e/fixtures/generate.mjs (un test unitaire vérifie la synchronisation).
import { writeFileSync } from "node:fs";
import { docsisScenario, aggregationScenario, appsScenario, iotScenario, bgpScenario, dhcpScenario, dhcpRelayScenario, firewallScenario, natScenario, securityScenario, sdwanScenario, vpnScenario, remoteAccessScenario, haScenario, domainsScenario, cloudScenario, wifiScenario, multiSiteScenario, dnsScenario, ftthScenario, xgsPonScenario, ospfAreasScenario, ospfLanScenario, ospfScenario, performanceScenario, ripScenario, vrrpScenario, routedScenario, serialScenario, stpTriangleScenario, switchLoopScenario, twoRoutersScenario, vlanScenario, copperScenario, cableFaultScenario, patchingScenario, moduleScenario, dslScenario, phoneScenario, sipScenario, voiceQosScenario } from "@netforge/engine";
import { serializeNfg } from "@netforge/project";

const fixtures = {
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
  // Défauts de paires : paire marron ouverte à 12 m sur l1 (repli à 100 Mb/s du poste), paire bleue ouverte à 30 m sur l2 (aucun lien entre switches sans repli).
  // Brassage : cordon, panneau, lien permanent étiqueté, prise, cordon ; PC3 sur une prise non raccordée.
  "patching.nfg.json": patchingScenario(),
  // Modules : SFP-SX aux deux bouts d'une fibre monomode G.652.D (aucun lien : fibre non admise).
  "modules.nfg.json": moduleScenario({ fiber: { type: "G.652.D" } }),
  // Accès xDSL : DSLAM VDSL2, ligne de 1 km en 4/10 mm.
  "dsl.nfg.json": dslScenario(),
  // Téléphonie analogique : voix et VDSL2 sur la même paire grâce aux filtres, deux postes numérotés, une ligne sans poste.
  "telephonie.nfg.json": phoneScenario(),
  // SIP : SW1 (PoE), IPBX1 (201, 202, 203), TELIP1 (201) et TELIP2 (202).
  "sip.nfg.json": sipScenario(),
  // VLAN voix et QoS : site (VLAN 10 et 20) relié par une ligne VDSL2 de 6 Mbit/s montants ; priorité à la voix désactivée.
  "voix-qos.nfg.json": voiceQosScenario(),
  "cable-faults.nfg.json": cableFaultScenario([
    { id: "defaut-1", kind: "pair-open", linkId: "l1", pair: "brown", positionM: 12 },
    { id: "defaut-2", kind: "pair-open", linkId: "l2", pair: "blue", positionM: 30 },
  ]),
};

for (const [name, doc] of Object.entries(fixtures)) {
  writeFileSync(new URL(name, import.meta.url), serializeNfg(doc));
  console.log(`écrit : ${name}`);
}
