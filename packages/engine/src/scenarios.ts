import {
  addDevice,
  addFault,
  addStaticRoute,
  connectPorts,
  createProject,
  setDefaultGateway,
  setDhcpPool,
  setDhcpRelay,
  setDhcpRelayPool,
  setDnsRecord,
  setDnsServer,
  setInterfaceDhcp,
  setFiber,
  setCopper,
  setLinkLabel,
  setPortLabel,
  setModule,
  setCampusHardware,
  setLine,
  setLineNumber,
  setPbxExtension,
  setVoicePriority,
  setSipAccount,
  type Line,
  type ModuleId,
  setInterfaceIpv4,
  setListeningPort,
  setFirewallAddress,
  setFirewallAddressGroup,
  setFirewallAdminPing,
  setFirewallPolicy,
  setFirewallService,
  setFirewallServiceGroup,
  setFirewallZone,
  setFirewallPool,
  setFirewallVirtualIp,
  setFirewallSchedule,
  setFirewallClock,
  setFirewallProfile,
  setSdwanMember,
  setSdwanProbe,
  setVpnTunnel,
  setVpnRemoteAccess,
  setFirewallHa,
  setHaVirtualAddress,
  setFirewallDomain,
  setCloudOrganization,
  setCloudController,
  setCloudSite,
  claimCloudDevice,
  setCloudPort,
  setCloudSsid,
  setCloudUser,
  setCloudPortState,
  setCloudPolicy,
  setCloudFirmware,
  setCloudSiteVpn,
  setCloudSiteMap,
  MANAGEMENT_INTERFACE,
  type SsidSecurity,
  type Switchport,
  type Application,
  type WebCategory,
  type WeekDay,
  type FirewallPolicy,
  type FirewallZone,
  setOspfInterface,
  setRipInterface,
  setStp,
  setVrrpGroup,
  setBgpAs,
  setBgpNeighbor,
  setBgpNetwork,
  setDeviceLocation,
  setOntSerial,
  setOntServices,
  setPonAuthorization,
  setPonService,
  setSwitchport,
  setSerialClock,
  setDocsisLink,
  addAnnotation,
  setLinkAggregation,
  type CommandResult,
  type DeviceModelId,
  type FaultKind,
  type FaultTarget,
  type CopperFaultKind,
  type CopperPair,
  type Copper,
  type Fiber,
  type NfgDocument,
  type OspfMode,
  type PonService,
  type RipMode,
} from "@netforge/project";

/**
 * Topologies de référence versionnées : utilisées par les tests du moteur,
 * la mesure de performance et les parcours navigateur. Elles sont
 * construites avec les commandes d'édition, donc toujours valides. Leurs
 * switches ont STP désactivé (scénarios antérieurs à STP, comportement
 * conservé, comme pour un projet migré) ; un scénario l'active explicitement.
 */

const CREATED_AT = "2026-11-11T08:00:00.000Z";

/** Deux clients automatiques, serveur sur R1 ; réseau distant pour vérifier la passerelle reçue. */
export function dhcpScenario(options: { singleAddress?: boolean; noServer?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("dhcp", "DHCP : attribution et baux")
    .device("pc1", "PC", 80, 100).device("pc2", "PC", 80, 280)
    .device("sw1", "S-24", 320, 180).device("r1", "R-200", 560, 180)
    .device("pc3", "PC", 800, 180)
    .link("pc1", "eth0", "sw1", "ge1").link("pc2", "eth0", "sw1", "ge2")
    .link("sw1", "ge3", "r1", "ge0").link("r1", "ge1", "pc3", "eth0")
    .ip("r1", "ge0", "192.168.1.1/24").ip("r1", "ge1", "10.0.0.1/24")
    .ip("pc3", "eth0", "10.0.0.2/24").gateway("pc3", "10.0.0.1")
    .dhcpClient("pc1").dhcpClient("pc2");
  if (!options.noServer) builder.dhcpPool("r1", "ge0", "192.168.1.100", options.singleAddress ? "192.168.1.100" : "192.168.1.101", "192.168.1.1");
  return builder.build();
}

/** Deux LAN clients du même relais, avec un serveur DHCP sur le réseau de transit. */
export function dhcpRelayScenario(options: { configured?: boolean; returnRoutes?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("dhcp-relay", "DHCP : deux réseaux derrière un relais")
    .device("pc1", "PC", 100, 100).device("pc2", "PC", 100, 320)
    .device("r1", "R-200", 400, 200).device("r2", "R-200", 700, 200)
    .link("pc1", "eth0", "r1", "ge0").link("pc2", "eth0", "r1", "ge2").link("r1", "ge1", "r2", "ge0")
    .ip("r1", "ge0", "192.168.10.1/24").ip("r1", "ge2", "192.168.20.1/24")
    .ip("r1", "ge1", "10.0.0.1/30").ip("r2", "ge0", "10.0.0.2/30")
    .dhcpClient("pc1").dhcpClient("pc2");
  if (options.returnRoutes !== false) {
    builder.route("r2", "192.168.10.0/24", "10.0.0.1").route("r2", "192.168.20.0/24", "10.0.0.1");
  }
  let doc = builder.build();
  if (options.configured === false) return doc;
  for (const [interfaceId, network] of [["ge0", "192.168.10"], ["ge2", "192.168.20"]] as const) {
    const relay = network + ".1";
    const relayConfig = setDhcpRelay(doc, { deviceId: "r1", interfaceId, server: "10.0.0.2" });
    if (!relayConfig.ok) throw new Error("Relais DHCP de référence invalide");
    const serverConfig = setDhcpRelayPool(relayConfig.document, {
      deviceId: "r2", relay, pool: { start: network + ".100", end: network + ".110", prefixLength: 24, gateway: relay, leaseSeconds: 120 },
    });
    if (!serverConfig.ok) throw new Error("Plage DHCP distante de référence invalide");
    doc = serverConfig.document;
  }
  return doc;
}

/**
 * Applications de test (v17) : PC1 (192.168.1.10) teste des connexions vers
 * SRV (10.0.0.10) à travers R1. SRV écoute TCP 80 et 443 et UDP 123 ; R1
 * publie www.lab (SRV) et ghost.lab (10.0.0.99, aucun hôte). Sans passerelle,
 * SRV ne peut pas répondre hors de son réseau.
 */
export function appsScenario(options: { serverGateway?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("apps", "Applications : tests de connexion")
    .device("pc1", "PC", 80, 180).device("sw1", "S-24", 320, 180)
    .device("r1", "R-200", 560, 180).device("srv", "PC", 800, 180)
    .link("pc1", "eth0", "sw1", "ge1").link("sw1", "ge2", "r1", "ge0").link("r1", "ge1", "srv", "eth0")
    .ip("r1", "ge0", "192.168.1.1/24").ip("r1", "ge1", "10.0.0.1/24")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1").dnsServer("pc1", "192.168.1.1")
    .ip("srv", "eth0", "10.0.0.10/24")
    .dnsRecord("r1", "www.lab", "10.0.0.10").dnsRecord("r1", "ghost.lab", "10.0.0.99")
    .listen("srv", "tcp", 80).listen("srv", "tcp", 443).listen("srv", "udp", 123);
  if (options.serverGateway !== false) builder.gateway("srv", "10.0.0.1");
  return builder.build();
}

export function iotScenario(options: { isolated?: boolean } = {}): NfgDocument {
  return new ScenarioBuilder("scenario-iot", "Capteur et collecteur IoT")
    .device("sensor", "IOT-1", 100, 320).device("collector", "PC", 640, 320)
    .device("sw1", "S-24", 100, 150).device("sw2", "S-24", 640, 150)
    .link("sensor", "eth0", "sw1", "ge1").link("collector", "eth0", "sw2", "ge1")
    .link("sw1", "ge24", "sw2", "ge24")
    .access("sw1", "ge1", 30).access("sw2", "ge1", 30)
    .trunk("sw1", "ge24", [30]).trunk("sw2", "ge24", options.isolated ? [40] : [30])
    .ip("sensor", "eth0", "192.0.2.10/24").ip("collector", "eth0", "192.0.2.20/24")
    .listen("collector", "tcp", 80).build();
}

/**
 * Pare-feu NG-100 (v18) : LAN 192.168.1.0/24 (PC1, admin ping sur ge0), DMZ
 * 10.0.0.0/24 (SRV : TCP 80 et 443, UDP 123), WAN 203.0.113.0/30 vers R1 et
 * Internet simulé 198.51.100.0/24 (EXT : TCP 80, UDP 53). Pas de NAT : R1
 * route les réseaux internes vers FW1. Politiques, dans l'ordre :
 * 10 LAN → WAN, LAN_NET vers tout, HTTP, HTTPS, DNS et PING, journalisée ;
 * 20 LAN → DMZ, LAN_NET vers SRV, groupe WEB (HTTP, HTTPS) ;
 * 30 WAN → DMZ, tout vers SRV, HTTP, journalisée ;
 * 40 LAN → DMZ, tout, rejet (ICMP code 13), journalisée ;
 * 50 LAN → WAN, LAN_NET, HTTP : masquée par 10.
 * Options : DMZ sans zone ; politique 40 placée avant 20.
 */
export function firewallScenario(options: { dmzZone?: boolean; rejectFirst?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("firewall", "Pare-feu : zones et politiques")
    .device("pc1", "PC", 80, 120).device("sw1", "S-24", 260, 120)
    .device("fw1", "NG-100", 460, 220).device("srv", "PC", 300, 400)
    .device("r1", "R-200", 680, 220).device("ext", "PC", 880, 220)
    .link("pc1", "eth0", "sw1", "ge1").link("sw1", "ge2", "fw1", "ge0")
    .link("fw1", "ge1", "srv", "eth0").link("fw1", "ge2", "r1", "ge0").link("r1", "ge1", "ext", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1")
    .ip("fw1", "ge0", "192.168.1.1/24").ip("fw1", "ge1", "10.0.0.1/24").ip("fw1", "ge2", "203.0.113.2/30")
    .route("fw1", "0.0.0.0/0", "203.0.113.1")
    .ip("srv", "eth0", "10.0.0.10/24").gateway("srv", "10.0.0.1")
    .listen("srv", "tcp", 80).listen("srv", "tcp", 443).listen("srv", "udp", 123)
    .ip("r1", "ge0", "203.0.113.1/30").ip("r1", "ge1", "198.51.100.1/24")
    .route("r1", "192.168.1.0/24", "203.0.113.2").route("r1", "10.0.0.0/24", "203.0.113.2")
    .ip("ext", "eth0", "198.51.100.10/24").gateway("ext", "198.51.100.1")
    .listen("ext", "tcp", 80).listen("ext", "udp", 53)
    .zone("fw1", "ge0", "lan", true).zone("fw1", "ge2", "wan")
    .fwAddress("fw1", "LAN_NET", "192.168.1.0/24").fwAddress("fw1", "SRV", "10.0.0.10/32")
    .fwGroup("fw1", "service", "WEB", ["HTTP", "HTTPS"]);
  if (options.dmzZone !== false) builder.zone("fw1", "ge1", "dmz");
  const allowDmz = () => builder.policy("fw1", 20, { from: ["lan"], to: ["dmz"], sources: ["LAN_NET"], destinations: ["SRV"], services: ["WEB"] });
  const rejectDmz = () => builder.policy("fw1", 40, { from: ["lan"], to: ["dmz"], action: "reject", log: true });
  builder.policy("fw1", 10, { from: ["lan"], to: ["wan"], sources: ["LAN_NET"], services: ["HTTP", "HTTPS", "DNS", "PING"], log: true });
  if (options.rejectFirst) rejectDmz();
  allowDmz();
  builder.policy("fw1", 30, { from: ["wan"], to: ["dmz"], destinations: ["SRV"], services: ["HTTP"], log: true });
  if (!options.rejectFirst) rejectDmz();
  builder.policy("fw1", 50, { from: ["lan"], to: ["wan"], sources: ["LAN_NET"], services: ["HTTP"] });
  return builder.build();
}

/**
 * NAT du pare-feu (v19) : LAN 192.168.1.0/24 (PC1), DMZ 10.0.0.0/24 (SRV :
 * TCP 80 et 443), WAN 203.0.113.0/29 (FW1 .2, R1 .1) ; Internet simulé
 * 198.51.100.0/24 (EXT : TCP 80, UDP 53). R1 ne connaît aucun réseau privé :
 * sans NAT, aucune réponse ne revient. Plage PUBLIC 203.0.113.5-6.
 * Adresses virtuelles : WEB (203.0.113.2, TCP 80 → SRV:80, sur l'adresse de
 * l'interface) ; SECURE (203.0.113.4 entière → SRV, ARP mandataire).
 * Horaire BUREAU : lundi à vendredi, 8 h - 18 h ; horloge réglable.
 * Politiques : 10 LAN → WAN (HTTP, DNS, NTP, PING), NAT sur l'interface,
 * journalisée ; 20 WAN → DMZ vers SRV, HTTP ; 30 WAN → DMZ vers SRV, HTTPS,
 * aux heures de bureau ; 40 DMZ → WAN depuis SRV, NAT par la plage PUBLIC.
 */
export function natScenario(options: { sourceNat?: boolean; clock?: readonly [WeekDay, number]; firewallModel?: "NG-100" | "EDGE-FW-5G" | "EDGE-FW-10P" } = {}): NfgDocument {
  const builder = new ScenarioBuilder("nat", "Pare-feu : NAT et publication")
    .device("pc1", "PC", 80, 120).device("sw1", "S-24", 260, 120)
    .device("fw1", options.firewallModel ?? "NG-100", 460, 220).device("srv", "PC", 300, 400)
    .device("r1", "R-200", 680, 220).device("ext", "PC", 880, 220)
    .link("pc1", "eth0", "sw1", "ge1").link("sw1", "ge2", "fw1", "ge0")
    .link("fw1", "ge1", "srv", "eth0").link("fw1", "ge2", "r1", "ge0").link("r1", "ge1", "ext", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1")
    .ip("fw1", "ge0", "192.168.1.1/24").ip("fw1", "ge1", "10.0.0.1/24").ip("fw1", "ge2", "203.0.113.2/29")
    .route("fw1", "0.0.0.0/0", "203.0.113.1")
    .ip("srv", "eth0", "10.0.0.10/24").gateway("srv", "10.0.0.1").listen("srv", "tcp", 80).listen("srv", "tcp", 443)
    .ip("r1", "ge0", "203.0.113.1/29").ip("r1", "ge1", "198.51.100.1/24")
    .ip("ext", "eth0", "198.51.100.10/24").gateway("ext", "198.51.100.1").listen("ext", "tcp", 80).listen("ext", "udp", 53)
    .zone("fw1", "ge0", "lan", true).zone("fw1", "ge1", "dmz").zone("fw1", "ge2", "wan")
    .fwAddress("fw1", "LAN_NET", "192.168.1.0/24").fwAddress("fw1", "SRV", "10.0.0.10/32")
    .fwPool("fw1", "PUBLIC", "203.0.113.5", "203.0.113.6")
    .vip("fw1", "WEB", "ge2", "203.0.113.2", "10.0.0.10", ["tcp", 80, 80])
    .vip("fw1", "SECURE", "ge2", "203.0.113.4", "10.0.0.10")
    .fwSchedule("fw1", "BUREAU", ["mon", "tue", "wed", "thu", "fri"], 8, 18);
  if (options.clock) builder.fwClock("fw1", options.clock[0], options.clock[1]);
  return builder
    .policy("fw1", 10, { from: ["lan"], to: ["wan"], sources: ["LAN_NET"], services: ["HTTP", "DNS", "NTP", "PING"], log: true, sourceNat: options.sourceNat === false ? null : "interface" })
    .policy("fw1", 20, { from: ["wan"], to: ["dmz"], destinations: ["SRV"], services: ["HTTP"] })
    .policy("fw1", 30, { from: ["wan"], to: ["dmz"], destinations: ["SRV"], services: ["HTTPS"], schedule: "BUREAU", log: true })
    .policy("fw1", 40, { from: ["dmz"], to: ["wan"], sources: ["SRV"], sourceNat: "PUBLIC" })
    .build();
}

/**
 * Profils de sécurité simulés (v20) : PC1 (LAN, 192.168.1.10) navigue vers
 * WEB (198.51.100.10 : TCP 80 et 443) à travers FW1 (NAT sur l'interface
 * WAN) et R1, dont le service DNS publie les sites fictifs actu.example,
 * www.jeu.example, video.example, stockage.example et danger.example (tous
 * sur WEB). Politiques : 10 LAN → WAN, DNS ; 20 LAN → WAN, HTTP et HTTPS,
 * profil STRICT (jeux et sites malveillants, vidéo, IPS, antivirus),
 * journalisée. Option : inspection TLS du profil.
 */
export function securityScenario(options: { tlsInspection?: boolean } = {}): NfgDocument {
  const sites = ["actu.example", "www.jeu.example", "video.example", "stockage.example", "danger.example"];
  const builder = new ScenarioBuilder("security", "Pare-feu : profils de sécurité")
    .device("pc1", "PC", 80, 180).device("fw1", "NG-100", 320, 180)
    .device("r1", "R-200", 560, 180).device("web", "PC", 800, 180)
    .link("pc1", "eth0", "fw1", "ge0").link("fw1", "ge2", "r1", "ge0").link("r1", "ge1", "web", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1").dnsServer("pc1", "198.51.100.1")
    .ip("fw1", "ge0", "192.168.1.1/24").ip("fw1", "ge2", "203.0.113.2/29").route("fw1", "0.0.0.0/0", "203.0.113.1")
    .ip("r1", "ge0", "203.0.113.1/29").ip("r1", "ge1", "198.51.100.1/24")
    .ip("web", "eth0", "198.51.100.10/24").gateway("web", "198.51.100.1").listen("web", "tcp", 80).listen("web", "tcp", 443)
    .zone("fw1", "ge0", "lan").zone("fw1", "ge2", "wan")
    .fwAddress("fw1", "LAN_NET", "192.168.1.0/24")
    .fwProfile("fw1", "STRICT", ["games", "malicious"], ["video"], { ips: true, antivirus: true, tlsInspection: options.tlsInspection === true })
    .policy("fw1", 10, { from: ["lan"], to: ["wan"], sources: ["LAN_NET"], services: ["DNS"], sourceNat: "interface" })
    .policy("fw1", 20, { from: ["lan"], to: ["wan"], sources: ["LAN_NET"], services: ["HTTP", "HTTPS"], sourceNat: "interface", profile: "STRICT", log: true });
  for (const site of sites) builder.dnsRecord("r1", site, "198.51.100.10");
  return builder.build();
}

/**
 * VPN IPsec site à site (v22) : site A (PC1 192.168.1.10, FW1 ge2
 * 203.0.113.2/30) et site B (PC2 192.168.2.10, FW2 ge2 198.51.100.2/30)
 * reliés par R1, un « Internet » sans aucune route vers les réseaux privés.
 * Tunnels SITE-B (sur FW1) et SITE-A (sur FW2), identifiant de clé CLE-AB ;
 * FW2, d'adresse la plus petite, négocie. Politiques de chaque pare-feu :
 * 10 LAN → VPN, 20 VPN → LAN (journalisées), 30 LAN → WAN avec NAT.
 * Câbles : l1 PC1–FW1, l2 FW1–R1, l3 R1–FW2, l4 FW2–PC2.
 * Options : identifiant de clé différent sur FW2, réseaux distants de FW2 erronés ;
 * « outsider » : SRV 10.0.0.10 en DMZ de FW1 (ge1, câble l5), réseau absent du
 * tunnel mais autorisé vers la zone VPN (politique 15) : FW2 rejette ses paquets.
 */
export function vpnScenario(options: { keyMismatch?: boolean; selectorMismatch?: boolean; outsider?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("vpn", "Pare-feu : VPN IPsec site à site")
    .device("pc1", "PC", 80, 220).device("fw1", "NG-100", 300, 220).device("r1", "R-200", 520, 220)
    .device("fw2", "NG-100", 740, 220).device("pc2", "PC", 960, 220)
    .link("pc1", "eth0", "fw1", "ge0").link("fw1", "ge2", "r1", "ge0").link("r1", "ge1", "fw2", "ge2").link("fw2", "ge0", "pc2", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1")
    .ip("pc2", "eth0", "192.168.2.10/24").gateway("pc2", "192.168.2.1").listen("pc2", "tcp", 80)
    .ip("fw1", "ge0", "192.168.1.1/24").ip("fw1", "ge2", "203.0.113.2/30").route("fw1", "0.0.0.0/0", "203.0.113.1")
    .ip("fw2", "ge0", "192.168.2.1/24").ip("fw2", "ge2", "198.51.100.2/30").route("fw2", "0.0.0.0/0", "198.51.100.1")
    .ip("r1", "ge0", "203.0.113.1/30").ip("r1", "ge1", "198.51.100.1/30");
  for (const [fw, own, other, tunnel, peer] of [["fw1", "192.168.1.0/24", "192.168.2.0/24", "SITE-B", "198.51.100.2"], ["fw2", "192.168.2.0/24", "192.168.1.0/24", "SITE-A", "203.0.113.2"]] as const) {
    const second = fw === "fw2";
    const remote = second && options.selectorMismatch === true ? "192.168.9.0/24" : other;
    const key = second && options.keyMismatch === true ? "CLE-FAUSSE" : "CLE-AB";
    builder
      .zone(fw, "ge0", "lan").zone(fw, "ge2", "wan")
      .fwAddress(fw, "ICI", own).fwAddress(fw, "DISTANT", other)
      .vpnTunnel(fw, tunnel, "ge2", peer, [own], [remote], key)
      .policy(fw, 10, { from: ["lan"], to: ["vpn"], sources: ["ICI"], destinations: ["DISTANT"], log: true })
      .policy(fw, 20, { from: ["vpn"], to: ["lan"], sources: ["DISTANT"], destinations: ["ICI"], log: true })
      .policy(fw, 30, { from: ["lan"], to: ["wan"], sources: ["ICI"], sourceNat: "interface" });
  }
  if (options.outsider === true) {
    builder.device("srv", "PC", 300, 400).link("fw1", "ge1", "srv", "eth0").ip("fw1", "ge1", "10.0.0.1/24").zone("fw1", "ge1", "dmz")
      .ip("srv", "eth0", "10.0.0.10/24").gateway("srv", "10.0.0.1")
      .policy("fw1", 15, { from: ["dmz"], to: ["vpn"], log: true });
  }
  return builder.build();
}

/**
 * Cloud Manager, adoption (v26) : CLOUD (contrôleur, 198.51.100.10) derrière
 * R2 (« Internet », 198.51.100.1 et 203.0.113.1) ; site Lyon : FW1 (NAT sur
 * 203.0.113.2, politique 10 LAN → WAN) puis SW1, switch géré SC-24P, gestion
 * en 192.168.10.2 (passerelle FW1). PC1, PC2, PC3 (192.168.10.11 à 13) sur
 * ge2, ge3, ge4. Inventaire : SW1 revendiqué dans « Lyon », ge4 en accès
 * VLAN 20 (PC3 isolé une fois la configuration appliquée).
 * Câbles : l1 CLOUD–R2, l2 R2–FW1, l3 FW1–SW1, l4 SW1–PC1, l5 SW1–PC2, l6 SW1–PC3.
 * Options : SW1 non revendiqué ; gestion en DHCP (R1 routeur et serveur DHCP
 * à la place de FW1, R2 avec une route de retour) ; politique de FW1 limitée
 * à HTTPS (canal de gestion bloqué).
 */
export function cloudScenario(options: { claimed?: boolean; dhcp?: boolean; httpsOnly?: boolean; switchModel?: "SC-24P" | "CLOUD-8P-2G" | "CLOUD-24P-4G" } = {}): NfgDocument {
  const dhcp = options.dhcp === true;
  const gateway = dhcp ? "r1" : "fw1";
  const builder = new ScenarioBuilder("cloud", "Cloud Manager : adoption d'un switch géré")
    .device("cloud", "CLOUD-1", 900, 220).device("r2", "R-200", 700, 220)
    .device(gateway, dhcp ? "R-200" : "NG-100", 500, 220).device("sw1", options.switchModel ?? "SC-24P", 300, 220)
    .device("pc1", "PC", 100, 100).device("pc2", "PC", 100, 220).device("pc3", "PC", 100, 340)
    .link("cloud", "eth0", "r2", "ge1").link("r2", "ge0", gateway, "ge2").link(gateway, "ge0", "sw1", "ge1")
    .link("sw1", "ge2", "pc1", "eth0").link("sw1", "ge3", "pc2", "eth0").link("sw1", "ge4", "pc3", "eth0")
    .ip("cloud", "eth0", "198.51.100.10/24").gateway("cloud", "198.51.100.1")
    .ip("r2", "ge0", "203.0.113.1/30").ip("r2", "ge1", "198.51.100.1/24")
    .ip(gateway, "ge0", "192.168.10.1/24").ip(gateway, "ge2", "203.0.113.2/30")
    .ip("pc1", "eth0", "192.168.10.11/24").gateway("pc1", "192.168.10.1")
    .ip("pc2", "eth0", "192.168.10.12/24").gateway("pc2", "192.168.10.1")
    .ip("pc3", "eth0", "192.168.10.13/24").gateway("pc3", "192.168.10.1");
  if (dhcp) {
    builder.route("r1", "0.0.0.0/0", "203.0.113.1").route("r2", "192.168.10.0/24", "203.0.113.2").dhcpPool("r1", "ge0", "192.168.10.100", "192.168.10.150", "192.168.10.1").management("sw1", "dhcp");
  } else {
    builder
      .route("fw1", "0.0.0.0/0", "203.0.113.1")
      .zone("fw1", "ge0", "lan").zone("fw1", "ge2", "wan")
      .policy("fw1", 10, { from: ["lan"], to: ["wan"], services: options.httpsOnly === true ? ["HTTPS"] : ["ALL"], sourceNat: "interface", log: true })
      .management("sw1", "192.168.10.2/24", "192.168.10.1");
  }
  builder.cloud("Lycée Pasteur", "cloud", ["Lyon", "Paris"]);
  if (options.claimed !== false) builder.claim("sw1", "Lyon", { ge4: { mode: "access", vlan: 20 } });
  return builder.build();
}

/**
 * Wi-Fi pédagogique (v27) : CLOUD (198.51.100.10) derrière R2 (« Internet »,
 * route de retour 192.168.0.0/16 par R1). Site Lyon : R1 (ge2 203.0.113.2/30 ;
 * ge0 192.168.10.1/24 pour la gestion, sous-interfaces ge0.20 192.168.20.1/24
 * et ge0.30 192.168.30.1/24, une plage DHCP .100 à .150 sur chacune) ; SW1
 * (SC-24P, gestion 192.168.10.2) : ge1 vers R1 et ge2 vers AP1 en trunk, ge3
 * en accès VLAN 20 vers PC1 (192.168.20.10). AP1 (AP-1, gestion 192.168.10.3)
 * et deux portables LAP1 (près d'AP1) et LAP2 en DHCP. SSID de Lyon : Eleves
 * (WPA2, « phrase-eleves », VLAN 20), Invites (ouvert, VLAN 30, portail
 * captif), Profs (802.1X, VLAN 20) ; compte alice / Prof-2026. Politique de
 * groupe « Lycee » sur Eleves : jeux et réseaux sociaux bloqués, 10 Mb/s par
 * client. Serveur web SRV (192.0.2.10, TCP 80 et 443) derrière R2 (ge2
 * 192.0.2.1) ; R1 sert le DNS (actu.example, jeu.example, social.example →
 * SRV) aux portables.
 * Câbles : l1 CLOUD–R2, l2 R2–R1, l3 R1–SW1, l4 SW1–AP1, l5 SW1–PC1, l6 R2–SRV.
 * Options : AP1 non revendiqué ; second point d'accès AP2 (gestion
 * 192.168.10.4, sur SW1 ge4 en trunk), plus proche de LAP2 ; troisième AP3
 * (gestion 192.168.10.5, sur SW1 ge5 en trunk). SW1 alimente ses points
 * d'accès en PoE (60 W, 30 W chacun) : AP3 n'a plus de budget avec AP1 et
 * AP2. Ports de SW1 au PoE coupé ou désactivés par le Cloud Manager ;
 * micrologiciel cible par modèle (mise à jour fictive au premier rendez-vous).
 */
export function wifiScenario(
  options: { claimed?: boolean; secondAp?: boolean; thirdAp?: boolean; poeOff?: readonly string[]; disabled?: readonly string[]; firmware?: Readonly<Record<string, string>> } = {},
): NfgDocument {
  const trunk: Switchport = { mode: "trunk", nativeVlan: 1, allowedVlans: "all" };
  const builder = new ScenarioBuilder("wifi", "Wi-Fi : SSID, 802.1X et portail captif")
    .device("cloud", "CLOUD-1", 900, 220).device("r2", "R-200", 700, 220).device("r1", "R-200", 500, 220)
    .device("sw1", "SC-24P", 300, 220).device("ap1", "AP-1", 140, 120).device("pc1", "PC", 300, 380)
    .device("lap1", "LAPTOP-1", 60, 60).device("lap2", "LAPTOP-1", 60, 380)
    .link("cloud", "eth0", "r2", "ge1").link("r2", "ge0", "r1", "ge2").link("r1", "ge0", "sw1", "ge1")
    .link("sw1", "ge2", "ap1", "eth0").link("sw1", "ge3", "pc1", "eth0")
    .device("srv", "PC", 700, 380).link("r2", "ge2", "srv", "eth0")
    .ip("r2", "ge2", "192.0.2.1/24").ip("srv", "eth0", "192.0.2.10/24").gateway("srv", "192.0.2.1").listen("srv", "tcp", 80).listen("srv", "tcp", 443)
    .dnsRecord("r1", "actu.example", "192.0.2.10").dnsRecord("r1", "jeu.example", "192.0.2.10").dnsRecord("r1", "social.example", "192.0.2.10")
    .ip("cloud", "eth0", "198.51.100.10/24").gateway("cloud", "198.51.100.1")
    .ip("r2", "ge0", "203.0.113.1/30").ip("r2", "ge1", "198.51.100.1/24").route("r2", "192.168.0.0/16", "203.0.113.2")
    .ip("r1", "ge2", "203.0.113.2/30").route("r1", "0.0.0.0/0", "203.0.113.1")
    .ip("r1", "ge0", "192.168.10.1/24").ip("r1", "ge0.20", "192.168.20.1/24").ip("r1", "ge0.30", "192.168.30.1/24")
    .dhcpPool("r1", "ge0", "192.168.10.100", "192.168.10.150", "192.168.10.1")
    .dhcpPool("r1", "ge0.20", "192.168.20.100", "192.168.20.150", "192.168.20.1")
    .dhcpPool("r1", "ge0.30", "192.168.30.100", "192.168.30.150", "192.168.30.1")
    .management("sw1", "192.168.10.2/24", "192.168.10.1").management("ap1", "192.168.10.3/24", "192.168.10.1")
    .ip("pc1", "eth0", "192.168.20.10/24").gateway("pc1", "192.168.20.1")
    .dhcpClient("lap1", "wlan0").dhcpClient("lap2", "wlan0").dnsServer("lap1", "192.168.20.1").dnsServer("lap2", "192.168.20.1");
  if (options.secondAp === true) builder.device("ap2", "AP-1", 140, 380).link("sw1", "ge4", "ap2", "eth0").management("ap2", "192.168.10.4/24", "192.168.10.1");
  if (options.thirdAp === true) builder.device("ap3", "AP-1", 300, 60).link("sw1", "ge5", "ap3", "eth0").management("ap3", "192.168.10.5/24", "192.168.10.1");
  builder
    .cloud("Lycée Pasteur", "cloud", ["Lyon"])
    .groupPolicy("Lycee", ["games", "social"], 10)
    .ssid("Lyon", "Eleves", "wpa2-psk", "phrase-eleves", 20, false, "Lycee")
    .ssid("Lyon", "Invites", "open", null, 30, true)
    .ssid("Lyon", "Profs", "wpa2-enterprise", null, 20)
    .wifiUser("alice", "Prof-2026")
    .claim("sw1", "Lyon", { ge1: trunk, ge2: trunk, ge3: { mode: "access", vlan: 20 }, ...(options.secondAp === true ? { ge4: trunk } : {}), ...(options.thirdAp === true ? { ge5: trunk } : {}) });
  for (const port of options.poeOff ?? []) builder.portState("sw1", port, { poe: false });
  for (const port of options.disabled ?? []) builder.portState("sw1", port, { enabled: false });
  for (const [model, version] of Object.entries(options.firmware ?? {})) builder.firmware(model, version);
  if (options.claimed !== false) builder.claim("ap1", "Lyon");
  if (options.secondAp === true) builder.claim("ap2", "Lyon");
  if (options.thirdAp === true) builder.claim("ap3", "Lyon");
  return builder.build();
}

/**
 * Plusieurs sites (v33) : INET (R-200) relie FW1 (Lyon, WAN ge2 203.0.113.2/30,
 * LAN ge0 192.168.10.1/24), FW2 (Paris, WAN ge2 198.51.100.2/30, LAN ge0
 * 192.168.20.1/24) et CLOUD (192.0.2.10, sur ge2 192.0.2.1/24). Chaque site :
 * un switch géré (SW1 et SW2, gestion .2) et un poste (PC1 192.168.10.10,
 * PC2 192.168.20.10, TCP 80 en écoute). Pare-feux : zones lan et wan, NAT des
 * réseaux internes vers le WAN (politique 30). Cloud Manager : sites Lyon et
 * Paris placés sur la carte, SW1 et SW2 revendiqués, et les deux sites dans le
 * maillage VPN automatique (sauf option).
 * Câbles : l1 INET–FW1, l2 INET–FW2, l3 INET–CLOUD, l4 FW1–SW1, l5 SW1–PC1, l6 FW2–SW2, l7 SW2–PC2.
 */
export function multiSiteScenario(options: { vpn?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("multi-site", "Cloud Manager : plusieurs sites et VPN intersites")
    .device("inet", "R-200", 500, 120).device("fw1", "NG-100", 300, 260).device("fw2", "NG-100", 700, 260).device("cloud", "CLOUD-1", 500, 20)
    .device("sw1", "SC-24P", 300, 380).device("pc1", "PC", 300, 500).device("sw2", "SC-24P", 700, 380).device("pc2", "PC", 700, 500)
    .link("inet", "ge0", "fw1", "ge2").link("inet", "ge1", "fw2", "ge2").link("inet", "ge2", "cloud", "eth0")
    .link("fw1", "ge0", "sw1", "ge1").link("sw1", "ge2", "pc1", "eth0").link("fw2", "ge0", "sw2", "ge1").link("sw2", "ge2", "pc2", "eth0")
    .ip("inet", "ge0", "203.0.113.1/30").ip("inet", "ge1", "198.51.100.1/30").ip("inet", "ge2", "192.0.2.1/24")
    .ip("cloud", "eth0", "192.0.2.10/24").gateway("cloud", "192.0.2.1");
  for (const [fw, sw, pc, wan, gateway, lan, net] of [
    ["fw1", "sw1", "pc1", "203.0.113.2/30", "203.0.113.1", "192.168.10", "192.168.10.0/24"],
    ["fw2", "sw2", "pc2", "198.51.100.2/30", "198.51.100.1", "192.168.20", "192.168.20.0/24"],
  ] as const) {
    builder
      .ip(fw, "ge0", `${lan}.1/24`).ip(fw, "ge2", wan).route(fw, "0.0.0.0/0", gateway)
      .zone(fw, "ge0", "lan").zone(fw, "ge2", "wan")
      .fwAddress(fw, "LAN", net)
      .policy(fw, 30, { from: ["lan"], to: ["wan"], sources: ["LAN"], sourceNat: "interface" })
      .management(sw, `${lan}.2/24`, `${lan}.1`)
      .ip(pc, "eth0", `${lan}.10/24`).gateway(pc, `${lan}.1`).listen(pc, "tcp", 80);
  }
  builder.cloud("Lycée Pasteur", "cloud", ["Lyon", "Paris"]).siteMap("Lyon", 30, 60).siteMap("Paris", 70, 30).claim("sw1", "Lyon").claim("sw2", "Paris");
  if (options.vpn !== false) builder.siteVpn("Lyon", "fw1", "ge2", ["192.168.10.0/24"]).siteVpn("Paris", "fw2", "ge2", ["192.168.20.0/24"]);
  return builder.build();
}

/**
 * Pare-feux logiques (v25) : FW1 héberge deux clients isolés. CLIENT-A :
 * ge0 (LAN 10.1.0.0/24, PCA 10.1.0.10) et ge2 (sortie 203.0.113.2/30 vers
 * R1) ; CLIENT-B : ge1 (LAN 10.2.0.0/24, PCB 10.2.0.10) et ge3 (sortie
 * 192.0.2.2/30 vers R1). Une route par défaut par client. R1 dessert EXT
 * (198.51.100.10, TCP 80). Politiques communes : 10 LAN → WAN avec NAT sur
 * l'interface (journalisée), 20 LAN → LAN tout accepté (journalisée) : même
 * elle ne laisse rien passer d'un client à l'autre.
 */
export function domainsScenario(): NfgDocument {
  return new ScenarioBuilder("domains", "Pare-feu : pare-feux logiques")
    .device("pca", "PC", 80, 120).device("pcb", "PC", 80, 320).device("fw1", "NG-100", 320, 220)
    .device("r1", "R-200", 560, 220).device("ext", "PC", 800, 220)
    .link("pca", "eth0", "fw1", "ge0").link("pcb", "eth0", "fw1", "ge1").link("fw1", "ge2", "r1", "ge0").link("fw1", "ge3", "r1", "ge1").link("r1", "ge2", "ext", "eth0")
    .ip("pca", "eth0", "10.1.0.10/24").gateway("pca", "10.1.0.1")
    .ip("pcb", "eth0", "10.2.0.10/24").gateway("pcb", "10.2.0.1")
    .ip("fw1", "ge0", "10.1.0.1/24").ip("fw1", "ge1", "10.2.0.1/24").ip("fw1", "ge2", "203.0.113.2/30").ip("fw1", "ge3", "192.0.2.2/30")
    .domain("fw1", "CLIENT-A", ["ge0", "ge2"]).domain("fw1", "CLIENT-B", ["ge1", "ge3"])
    .route("fw1", "0.0.0.0/0", "203.0.113.1").route("fw1", "0.0.0.0/0", "192.0.2.1")
    .ip("r1", "ge0", "203.0.113.1/30").ip("r1", "ge1", "192.0.2.1/30").ip("r1", "ge2", "198.51.100.1/24")
    .ip("ext", "eth0", "198.51.100.10/24").gateway("ext", "198.51.100.1").listen("ext", "tcp", 80)
    .zone("fw1", "ge0", "lan").zone("fw1", "ge1", "lan").zone("fw1", "ge2", "wan").zone("fw1", "ge3", "wan")
    .policy("fw1", 10, { from: ["lan"], to: ["wan"], sourceNat: "interface", log: true })
    .policy("fw1", 20, { from: ["lan"], to: ["lan"], log: true })
    .build();
}

/**
 * Haute disponibilité actif/passif (v24) : FW1 (priorité 200) et FW2 (100),
 * groupe 1, battements sur le câble dédié ge5–ge5, interfaces surveillées
 * ge0 et ge2. Adresses virtuelles : 192.168.1.1 (passerelle du LAN) et
 * 203.0.113.4 (NAT source, plage PUBLIC). LAN : PC1 192.168.1.10 (passerelle
 * virtuelle) et PC2 192.168.1.11 (passerelle 192.168.1.3, adresse propre de
 * FW2) par SW1 ; WAN : R1 203.0.113.1 par SW2, puis EXT 198.51.100.10 (TCP 80).
 * Câbles : l1 PC1–SW1, l2 PC2–SW1, l3 SW1–FW1 ge0, l4 SW1–FW2 ge0,
 * l5 FW1 ge2–SW2, l6 FW2 ge2–SW2, l7 SW2–R1, l8 R1–EXT, l9 FW1 ge5–FW2 ge5.
 */
export function haScenario(): NfgDocument {
  const builder = new ScenarioBuilder("ha", "Pare-feu : haute disponibilité actif/passif")
    .device("pc1", "PC", 80, 120).device("pc2", "PC", 80, 320).device("sw1", "S-24", 260, 220)
    .device("fw1", "NG-100", 460, 120).device("fw2", "NG-100", 460, 320).device("sw2", "S-24", 660, 220)
    .device("r1", "R-200", 840, 220).device("ext", "PC", 1020, 220)
    .link("pc1", "eth0", "sw1", "ge1").link("pc2", "eth0", "sw1", "ge2").link("sw1", "ge3", "fw1", "ge0").link("sw1", "ge4", "fw2", "ge0")
    .link("fw1", "ge2", "sw2", "ge1").link("fw2", "ge2", "sw2", "ge2").link("sw2", "ge3", "r1", "ge0").link("r1", "ge1", "ext", "eth0")
    .link("fw1", "ge5", "fw2", "ge5")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1")
    .ip("pc2", "eth0", "192.168.1.11/24").gateway("pc2", "192.168.1.3")
    .ip("r1", "ge0", "203.0.113.1/29").ip("r1", "ge1", "198.51.100.1/24")
    .ip("ext", "eth0", "198.51.100.10/24").gateway("ext", "198.51.100.1").listen("ext", "tcp", 80);
  for (const [fw, lan, wan, priority] of [["fw1", "192.168.1.2/24", "203.0.113.2/29", 200], ["fw2", "192.168.1.3/24", "203.0.113.3/29", 100]] as const) {
    builder
      .ip(fw, "ge0", lan).ip(fw, "ge2", wan).route(fw, "0.0.0.0/0", "203.0.113.1")
      .zone(fw, "ge0", "lan").zone(fw, "ge2", "wan")
      .fwAddress(fw, "LAN", "192.168.1.0/24").fwPool(fw, "PUBLIC", "203.0.113.4", "203.0.113.4")
      .policy(fw, 10, { from: ["lan"], to: ["wan"], sources: ["LAN"], sourceNat: "PUBLIC", log: true })
      .ha(fw, 1, priority, "ge5", ["ge0", "ge2"], [["ge0", "192.168.1.1"], ["ge2", "203.0.113.4"]]);
  }
  return builder.build();
}

/**
 * VPN d'accès distant (v23) : PC1 192.168.1.10 (LAN, TCP 80) derrière FW1
 * (ge2 203.0.113.2/30) ; R1 (« Internet », aucune route privée) dessert le
 * réseau 192.0.2.0/24 des postes nomades NOM1 (192.0.2.10) et NOM2
 * (192.0.2.11) par SW1. Accès distant de FW1 : plage 10.8.0.10-10.8.0.11
 * (une seule adresse avec « singleAddress »), réseau 192.168.1.0/24,
 * identifiant NOMADE. Politiques : 10 VPN → LAN depuis 10.8.0.0/24
 * (journalisée), 20 LAN → WAN avec NAT.
 * Câbles : l1 PC1–FW1, l2 FW1–R1, l3 R1–SW1, l4 SW1–NOM1, l5 SW1–NOM2.
 */
export function remoteAccessScenario(options: { singleAddress?: boolean } = {}): NfgDocument {
  return new ScenarioBuilder("remote-access", "Pare-feu : VPN d'accès distant")
    .device("pc1", "PC", 80, 220).device("fw1", "NG-100", 300, 220).device("r1", "R-200", 520, 220)
    .device("sw1", "S-24", 740, 220).device("nom1", "PC", 960, 140).device("nom2", "PC", 960, 300)
    .link("pc1", "eth0", "fw1", "ge0").link("fw1", "ge2", "r1", "ge0").link("r1", "ge1", "sw1", "ge1")
    .link("sw1", "ge2", "nom1", "eth0").link("sw1", "ge3", "nom2", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1").listen("pc1", "tcp", 80)
    .ip("fw1", "ge0", "192.168.1.1/24").ip("fw1", "ge2", "203.0.113.2/30").route("fw1", "0.0.0.0/0", "203.0.113.1")
    .ip("r1", "ge0", "203.0.113.1/30").ip("r1", "ge1", "192.0.2.1/24")
    .ip("nom1", "eth0", "192.0.2.10/24").gateway("nom1", "192.0.2.1")
    .ip("nom2", "eth0", "192.0.2.11/24").gateway("nom2", "192.0.2.1")
    .zone("fw1", "ge0", "lan").zone("fw1", "ge2", "wan")
    .fwAddress("fw1", "LAN", "192.168.1.0/24").fwAddress("fw1", "NOMADES", "10.8.0.0/24")
    .vpnRemoteAccess("fw1", "ge2", options.singleAddress === true ? "10.8.0.10-10.8.0.10" : "10.8.0.10-10.8.0.11", ["192.168.1.0/24"], "NOMADE")
    .policy("fw1", 10, { from: ["vpn"], to: ["lan"], sources: ["NOMADES"], destinations: ["LAN"], log: true })
    .policy("fw1", 20, { from: ["lan"], to: ["wan"], sources: ["LAN"], sourceNat: "interface" })
    .build();
}

/**
 * SD-WAN (v21) : FW1 a deux liens WAN, ge2 (203.0.113.2/30 → R1, priorité 1)
 * et ge3 (192.0.2.2/30 → R2, priorité 2), tous deux en zone WAN, sans route
 * statique par défaut. R1 et R2 rejoignent R3, qui dessert EXT
 * (198.51.100.10, TCP 80) et renvoie chaque réseau WAN vers son routeur.
 * Sondes vers EXT toutes les 2 s, 3 pertes pour la panne, 2 réponses pour
 * le rétablissement. Politique 10 : LAN → WAN, tout, NAT sur l'interface,
 * journalisée. Option : sondes vers la passerelle de chaque membre.
 */
export function sdwanScenario(options: { probeGateway?: boolean } = {}): NfgDocument {
  return new ScenarioBuilder("sdwan", "Pare-feu : SD-WAN à deux liens")
    .device("pc1", "PC", 80, 220).device("fw1", "NG-100", 300, 220)
    .device("r1", "R-200", 520, 120).device("r2", "R-200", 520, 320)
    .device("r3", "R-200", 740, 220).device("ext", "PC", 960, 220)
    .link("pc1", "eth0", "fw1", "ge0").link("fw1", "ge2", "r1", "ge0").link("fw1", "ge3", "r2", "ge0")
    .link("r1", "ge1", "r3", "ge0").link("r2", "ge1", "r3", "ge1").link("r3", "ge2", "ext", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1")
    .ip("fw1", "ge0", "192.168.1.1/24").ip("fw1", "ge2", "203.0.113.2/30").ip("fw1", "ge3", "192.0.2.2/30")
    .ip("r1", "ge0", "203.0.113.1/30").ip("r1", "ge1", "10.0.13.1/30").route("r1", "0.0.0.0/0", "10.0.13.2")
    .ip("r2", "ge0", "192.0.2.1/30").ip("r2", "ge1", "10.0.23.1/30").route("r2", "0.0.0.0/0", "10.0.23.2")
    .ip("r3", "ge0", "10.0.13.2/30").ip("r3", "ge1", "10.0.23.2/30").ip("r3", "ge2", "198.51.100.1/24")
    .route("r3", "203.0.113.0/30", "10.0.13.1").route("r3", "192.0.2.0/30", "10.0.23.1")
    .ip("ext", "eth0", "198.51.100.10/24").gateway("ext", "198.51.100.1").listen("ext", "tcp", 80)
    .zone("fw1", "ge0", "lan").zone("fw1", "ge2", "wan").zone("fw1", "ge3", "wan")
    .fwAddress("fw1", "LAN_NET", "192.168.1.0/24")
    .policy("fw1", 10, { from: ["lan"], to: ["wan"], sources: ["LAN_NET"], sourceNat: "interface", log: true })
    .sdwanMember("fw1", "ge2", "203.0.113.1", 1)
    .sdwanMember("fw1", "ge3", "192.0.2.1", 2)
    .sdwanProbe("fw1", options.probeGateway === true ? null : "198.51.100.10", 2, 3, 2)
    .build();
}

/**
 * Résolution de noms : service DNS sur R1 (srv.lab, pc1.lab), PC1 et SRV
 * l'interrogent (chacun par l'adresse de R1 sur son réseau), PC2 n'a pas de
 * serveur DNS. Sans service, R1 ne répond pas sur le port 53.
 */
export function dnsScenario(options: { serviceDisabled?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("dns", "DNS : résolution de noms")
    .device("pc1", "PC", 80, 100).device("pc2", "PC", 80, 280)
    .device("sw1", "S-24", 320, 180).device("r1", "R-200", 560, 180)
    .device("srv", "PC", 800, 180)
    .link("pc1", "eth0", "sw1", "ge1").link("pc2", "eth0", "sw1", "ge2")
    .link("sw1", "ge3", "r1", "ge0").link("r1", "ge1", "srv", "eth0")
    .ip("r1", "ge0", "192.168.1.1/24").ip("r1", "ge1", "10.0.0.1/24")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1").dnsServer("pc1", "192.168.1.1")
    .ip("pc2", "eth0", "192.168.1.11/24").gateway("pc2", "192.168.1.1")
    .ip("srv", "eth0", "10.0.0.10/24").gateway("srv", "10.0.0.1").dnsServer("srv", "10.0.0.1");
  if (!options.serviceDisabled) builder.dnsRecord("r1", "srv.lab", "10.0.0.10").dnsRecord("r1", "pc1.lab", "192.168.1.10");
  return builder.build();
}

/**
 * Trois routeurs en triangle, chacun avec son réseau de postes (interface
 * passive), sans route statique : RIP apprend tous les réseaux.
 * PC1 10.1.0.10 — R1 ge0 10.1.0.1/24 ; R2 ge0 10.2.0.1/24 — PC2 10.2.0.10 ; R3 ge0 10.3.0.1/24 — PC3 10.3.0.10
 * R1 ge1 10.12.0.1/30 — R2 ge1 10.12.0.2/30 (l4) ; R2 ge2 10.23.0.1/30 — R3 ge2 10.23.0.2/30 (l5) ;
 * R1 ge2 10.13.0.1/30 — R3 ge1 10.13.0.2/30 (l6, absent sans redondance).
 */
export function ripScenario(options: { redundant?: boolean; rip?: boolean } = {}): NfgDocument {
  const redundant = options.redundant ?? true;
  const builder = new ScenarioBuilder("rip", "RIP : routage dynamique")
    .device("pc1", "PC", 80, 300).device("r1", "R-200", 300, 300)
    .device("r2", "R-200", 620, 300).device("pc2", "PC", 840, 300)
    .device("r3", "R-200", 460, 130).device("pc3", "PC", 220, 130)
    .link("pc1", "eth0", "r1", "ge0").link("r2", "ge0", "pc2", "eth0").link("r3", "ge0", "pc3", "eth0")
    .link("r1", "ge1", "r2", "ge1").link("r2", "ge2", "r3", "ge2");
  if (redundant) builder.link("r1", "ge2", "r3", "ge1");
  builder
    .ip("r1", "ge0", "10.1.0.1/24").ip("r2", "ge0", "10.2.0.1/24").ip("r3", "ge0", "10.3.0.1/24")
    .ip("r1", "ge1", "10.12.0.1/30").ip("r2", "ge1", "10.12.0.2/30")
    .ip("r2", "ge2", "10.23.0.1/30").ip("r3", "ge2", "10.23.0.2/30")
    .ip("pc1", "eth0", "10.1.0.10/24").gateway("pc1", "10.1.0.1")
    .ip("pc2", "eth0", "10.2.0.10/24").gateway("pc2", "10.2.0.1")
    .ip("pc3", "eth0", "10.3.0.10/24").gateway("pc3", "10.3.0.1");
  if (redundant) builder.ip("r1", "ge2", "10.13.0.1/30").ip("r3", "ge1", "10.13.0.2/30");
  if (options.rip ?? true) {
    for (const router of ["r1", "r2", "r3"]) builder.rip(router, "ge0", "passive");
    builder.rip("r1", "ge1").rip("r2", "ge1").rip("r2", "ge2").rip("r3", "ge2");
    if (redundant) builder.rip("r1", "ge2").rip("r3", "ge1");
  }
  return builder.build();
}

/**
 * OSPF, triangle à coûts inégaux : R1–R2 et R2–R3 coûtent 10, le lien direct
 * R1–R3 coûte 30. Le chemin de R1 vers le réseau de PC3 passe par R2 (coût
 * 30) plutôt que par le lien direct (coût 40), à l'inverse de RIP. Réseaux
 * de postes en interfaces passives. Identifiants : R1 10.13.0.1, R2 10.23.0.1,
 * R3 10.23.0.2 (plus grande adresse).
 */
export function ospfScenario(options: { ospf?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("ospf", "OSPF : routage à état de liens")
    .device("pc1", "PC", 80, 320).device("r1", "R-200", 300, 320)
    .device("r2", "R-200", 460, 130).device("pc2", "PC", 220, 130)
    .device("r3", "R-200", 620, 320).device("pc3", "PC", 840, 320)
    .link("pc1", "eth0", "r1", "ge0").link("r2", "ge0", "pc2", "eth0").link("r3", "ge0", "pc3", "eth0")
    .link("r1", "ge1", "r2", "ge1").link("r2", "ge2", "r3", "ge2").link("r1", "ge2", "r3", "ge1")
    .ip("r1", "ge0", "10.1.0.1/24").ip("r2", "ge0", "10.2.0.1/24").ip("r3", "ge0", "10.3.0.1/24")
    .ip("r1", "ge1", "10.12.0.1/30").ip("r2", "ge1", "10.12.0.2/30")
    .ip("r2", "ge2", "10.23.0.1/30").ip("r3", "ge2", "10.23.0.2/30")
    .ip("r1", "ge2", "10.13.0.1/30").ip("r3", "ge1", "10.13.0.2/30")
    .ip("pc1", "eth0", "10.1.0.10/24").gateway("pc1", "10.1.0.1")
    .ip("pc2", "eth0", "10.2.0.10/24").gateway("pc2", "10.2.0.1")
    .ip("pc3", "eth0", "10.3.0.10/24").gateway("pc3", "10.3.0.1");
  if (options.ospf ?? true) {
    for (const router of ["r1", "r2", "r3"]) builder.ospf(router, "ge0", { mode: "passive" });
    builder.ospf("r1", "ge1").ospf("r2", "ge1").ospf("r2", "ge2").ospf("r3", "ge2");
    builder.ospf("r1", "ge2", { cost: 30 }).ospf("r3", "ge1", { cost: 30 });
  }
  return builder.build();
}

/**
 * OSPF sur un réseau à diffusion : quatre routeurs reliés par un switch
 * (10.0.0.0/24), chacun avec un réseau de postes passif (PC1 derrière R1, PC3
 * derrière R3). Priorités : R2 100
 * (DR), R3 0 (inéligible), R1 et R4 1 ; à priorité égale, R4 (10.4.0.1)
 * l'emporte sur R1 (10.1.0.1) pour le rôle de BDR.
 */
export function ospfLanScenario(): NfgDocument {
  const builder = new ScenarioBuilder("ospf-lan", "OSPF : élection du DR")
    .device("sw1", "S-24", 460, 260)
    .device("r1", "R-200", 220, 120).device("r2", "R-200", 700, 120)
    .device("r3", "R-200", 220, 400).device("r4", "R-200", 700, 400);
  ["r1", "r2", "r3", "r4"].forEach((router, index) => {
    const n = String(index + 1);
    builder.link("sw1", `ge${n}`, router, "ge0").ip(router, "ge0", `10.0.0.${n}/24`).ip(router, "ge1", `10.${n}.0.1/24`);
  });
  builder
    .device("pc1", "PC", 0, 120).device("pc3", "PC", 0, 400)
    .link("r1", "ge1", "pc1", "eth0").link("r3", "ge1", "pc3", "eth0")
    .ip("pc1", "eth0", "10.1.0.10/24").gateway("pc1", "10.1.0.1")
    .ip("pc3", "eth0", "10.3.0.10/24").gateway("pc3", "10.3.0.1");
  return builder
    .ospf("r1", "ge0").ospf("r2", "ge0", { priority: 100 }).ospf("r3", "ge0", { priority: 0 }).ospf("r4", "ge0")
    .ospf("r1", "ge1", { mode: "passive" }).ospf("r2", "ge1", { mode: "passive" }).ospf("r3", "ge1", { mode: "passive" }).ospf("r4", "ge1", { mode: "passive" })
    .build();
}

/**
 * VRRP : deux routeurs de passerelle (R1 priorité 110, R2 priorité 100) derrière
 * le switch du réseau de PC1, adresse virtuelle 192.168.1.1 (VRID 1), passerelle
 * de PC1. OSPF relie R1 et R2 à R3, qui dessert le réseau de PC2 : après une
 * bascule, le retour passe aussi par le nouveau maître. Option `owner` : R1
 * possède l'adresse virtuelle (192.168.1.1 sur ge0, priorité 255).
 */
export function vrrpScenario(options: { owner?: boolean; r1Preempt?: boolean } = {}): NfgDocument {
  const r1Address = options.owner ? "192.168.1.1/24" : "192.168.1.2/24";
  return new ScenarioBuilder("vrrp", "VRRP : passerelle redondante")
    .device("pc1", "PC", 60, 260).device("sw1", "S-24", 260, 260)
    .device("r1", "R-200", 480, 120).device("r2", "R-200", 480, 400)
    .device("r3", "R-200", 720, 260).device("pc2", "PC", 940, 260)
    .link("pc1", "eth0", "sw1", "ge1").link("sw1", "ge2", "r1", "ge0").link("sw1", "ge3", "r2", "ge0")
    .link("r1", "ge1", "r3", "ge1").link("r2", "ge1", "r3", "ge2").link("r3", "ge0", "pc2", "eth0")
    .ip("r1", "ge0", r1Address).ip("r2", "ge0", "192.168.1.3/24")
    .ip("r1", "ge1", "10.13.0.1/30").ip("r3", "ge1", "10.13.0.2/30")
    .ip("r2", "ge1", "10.23.0.1/30").ip("r3", "ge2", "10.23.0.2/30")
    .ip("r3", "ge0", "10.3.0.1/24")
    .ip("pc1", "eth0", "192.168.1.10/24").gateway("pc1", "192.168.1.1")
    .ip("pc2", "eth0", "10.3.0.10/24").gateway("pc2", "10.3.0.1")
    .vrrp("r1", "ge0", 1, "192.168.1.1", { priority: 110, preempt: options.r1Preempt ?? true }).vrrp("r2", "ge0", 1, "192.168.1.1")
    .ospf("r1", "ge0", { mode: "passive" }).ospf("r2", "ge0", { mode: "passive" }).ospf("r3", "ge0", { mode: "passive" })
    .ospf("r1", "ge1").ospf("r2", "ge1").ospf("r3", "ge1").ospf("r3", "ge2")
    .build();
}

/**
 * OSPF multi-zone : zone 1 (R1, PC1) — R2, routeur de bordure — dorsale (R2,
 * R3, PC3) — R3, routeur de bordure — zone 2 (R4, PC4). Chaque routeur
 * interne ne connaît que sa zone ; les autres réseaux lui parviennent par les
 * résumés des routeurs de bordure. Identifiants : R1 10.12.0.1, R2 10.23.0.1,
 * R3 10.34.0.1, R4 10.34.0.2.
 */
export function ospfAreasScenario(): NfgDocument {
  return new ScenarioBuilder("ospf-zones", "OSPF : zones multiples")
    .device("pc1", "PC", 0, 300).device("r1", "R-200", 200, 300).device("r2", "R-200", 420, 300)
    .device("r3", "R-200", 640, 300).device("pc3", "PC", 640, 40).device("r4", "R-200", 860, 300).device("pc4", "PC", 1060, 300)
    .link("pc1", "eth0", "r1", "ge0").link("r1", "ge1", "r2", "ge1").link("r2", "ge2", "r3", "ge2")
    .link("r3", "ge0", "pc3", "eth0").link("r3", "ge1", "r4", "ge1").link("r4", "ge0", "pc4", "eth0")
    .ip("r1", "ge0", "10.1.0.1/24").ip("r1", "ge1", "10.12.0.1/30").ip("r2", "ge1", "10.12.0.2/30")
    .ip("r2", "ge2", "10.23.0.1/30").ip("r3", "ge2", "10.23.0.2/30").ip("r3", "ge0", "10.3.0.1/24")
    .ip("r3", "ge1", "10.34.0.1/30").ip("r4", "ge1", "10.34.0.2/30").ip("r4", "ge0", "10.4.0.1/24")
    .ip("pc1", "eth0", "10.1.0.10/24").gateway("pc1", "10.1.0.1")
    .ip("pc3", "eth0", "10.3.0.10/24").gateway("pc3", "10.3.0.1")
    .ip("pc4", "eth0", "10.4.0.10/24").gateway("pc4", "10.4.0.1")
    .ospf("r1", "ge0", { mode: "passive", area: "0.0.0.1" }).ospf("r1", "ge1", { area: "0.0.0.1" }).ospf("r2", "ge1", { area: "0.0.0.1" })
    .ospf("r2", "ge2").ospf("r3", "ge2").ospf("r3", "ge0", { mode: "passive" })
    .ospf("r3", "ge1", { area: "0.0.0.2" }).ospf("r4", "ge1", { area: "0.0.0.2" }).ospf("r4", "ge0", { mode: "passive", area: "0.0.0.2" })
    .build();
}

/**
 * BGP : trois systèmes autonomes en triangle, un routeur chacun (R1 AS 65001,
 * R2 AS 65002, R3 AS 65003), chacun annonçant le réseau de son poste. Le
 * chemin direct (un AS) l'emporte sur le détour (deux AS) ; après une
 * coupure, le détour prend le relais. Option `bgp` faux : aucun routage.
 */
export function bgpScenario(options: { bgp?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("bgp", "BGP : systèmes autonomes")
    .device("pc1", "PC", 80, 320).device("r1", "R-200", 300, 320)
    .device("r2", "R-200", 460, 130).device("pc2", "PC", 220, 130)
    .device("r3", "R-200", 620, 320).device("pc3", "PC", 840, 320)
    .link("pc1", "eth0", "r1", "ge0").link("r2", "ge0", "pc2", "eth0").link("r3", "ge0", "pc3", "eth0")
    .link("r1", "ge1", "r2", "ge1").link("r2", "ge2", "r3", "ge2").link("r1", "ge2", "r3", "ge1")
    .ip("r1", "ge0", "10.1.0.1/24").ip("r2", "ge0", "10.2.0.1/24").ip("r3", "ge0", "10.3.0.1/24")
    .ip("r1", "ge1", "10.12.0.1/30").ip("r2", "ge1", "10.12.0.2/30")
    .ip("r2", "ge2", "10.23.0.1/30").ip("r3", "ge2", "10.23.0.2/30")
    .ip("r1", "ge2", "10.13.0.1/30").ip("r3", "ge1", "10.13.0.2/30")
    .ip("pc1", "eth0", "10.1.0.10/24").gateway("pc1", "10.1.0.1")
    .ip("pc2", "eth0", "10.2.0.10/24").gateway("pc2", "10.2.0.1")
    .ip("pc3", "eth0", "10.3.0.10/24").gateway("pc3", "10.3.0.1");
  if (options.bgp ?? true) {
    builder
      .bgp("r1", 65001, [["10.12.0.2", 65002], ["10.13.0.2", 65003]], ["10.1.0.0/24"])
      .bgp("r2", 65002, [["10.12.0.1", 65001], ["10.23.0.2", 65003]], ["10.2.0.0/24"])
      .bgp("r3", 65003, [["10.23.0.1", 65002], ["10.13.0.1", 65001]], ["10.3.0.0/24"]);
  }
  return builder.build();
}

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(`scénario invalide : ${result.errors.map((issue) => issue.code).join(", ")}`);
  return result.document;
}

export class ScenarioBuilder {
  private doc: NfgDocument;
  private linkCount = 0;

  constructor(id: string, name: string) {
    this.doc = ok(createProject({ id, name, now: CREATED_AT }));
  }

  device(id: string, model: DeviceModelId, x: number, y: number): this {
    this.doc = ok(addDevice(this.doc, { id, model, name: id.toUpperCase(), position: { x, y } }));
    if (this.doc.configurations[id]?.stp) this.doc = ok(setStp(this.doc, { deviceId: id, enabled: false, priority: 32768 }));
    return this;
  }

  /** Spanning Tree d'un switch (désactivé par défaut dans les scénarios). */
  stp(deviceId: string, enabled: boolean, priority = 32768): this {
    this.doc = ok(setStp(this.doc, { deviceId, enabled, priority }));
    return this;
  }

  link(a: string, aPort: string, b: string, bPort: string): this {
    this.linkCount += 1;
    this.doc = ok(
      connectPorts(this.doc, {
        linkId: `l${String(this.linkCount)}`,
        a: { deviceId: a, portId: aPort },
        b: { deviceId: b, portId: bPort },
      }),
    );
    return this;
  }

  ip(deviceId: string, portId: string, cidr: string): this {
    const [address = "", prefix = "0"] = cidr.split("/");
    this.doc = ok(setInterfaceIpv4(this.doc, { deviceId, portId, ipv4: { address, prefixLength: Number(prefix) } }));
    return this;
  }

  gateway(deviceId: string, gateway: string): this {
    this.doc = ok(setDefaultGateway(this.doc, { deviceId, gateway }));
    return this;
  }

  dhcpClient(deviceId: string, portId = "eth0"): this {
    this.doc = ok(setInterfaceDhcp(this.doc, { deviceId, portId, enabled: true }));
    return this;
  }

  dhcpPool(deviceId: string, portId: string, start: string, end: string, gateway: string, leaseSeconds = 120): this {
    this.doc = ok(setDhcpPool(this.doc, { deviceId, interfaceId: portId, pool: { start, end, gateway, leaseSeconds } }));
    return this;
  }

  dnsServer(deviceId: string, server: string): this {
    this.doc = ok(setDnsServer(this.doc, { deviceId, server }));
    return this;
  }

  dnsRecord(deviceId: string, name: string, address: string): this {
    this.doc = ok(setDnsRecord(this.doc, { deviceId, name, address }));
    return this;
  }

  /** Participation d'une interface de routeur à RIP (active par défaut). */
  rip(deviceId: string, interfaceId: string, mode: RipMode = "active"): this {
    this.doc = ok(setRipInterface(this.doc, { deviceId, interfaceId, mode }));
    return this;
  }

  /** Participation d'une interface de routeur à OSPF (active, coût 10, priorité 1 et dorsale par défaut). */
  ospf(deviceId: string, interfaceId: string, options: { mode?: OspfMode; cost?: number; priority?: number; area?: string } = {}): this {
    const ospf = { mode: options.mode ?? "active", cost: options.cost ?? 10, priority: options.priority ?? 1, area: options.area ?? "0.0.0.0" };
    this.doc = ok(setOspfInterface(this.doc, { deviceId, interfaceId, ospf }));
    return this;
  }

  /** Groupe VRRP d'une interface de routeur (priorité 100 et préemption par défaut). */
  vrrp(deviceId: string, interfaceId: string, vrid: number, address: string, options: { priority?: number; preempt?: boolean } = {}): this {
    this.doc = ok(setVrrpGroup(this.doc, { deviceId, interfaceId, group: { vrid, address, priority: options.priority ?? 100, preempt: options.preempt ?? true } }));
    return this;
  }

  /** BGP d'un routeur : AS, voisins externes (adresse, AS distant) et réseaux annoncés (CIDR). */
  bgp(deviceId: string, as: number, neighbors: ReadonlyArray<readonly [address: string, remoteAs: number]>, networks: readonly string[]): this {
    this.doc = ok(setBgpAs(this.doc, { deviceId, as }));
    for (const [address, remoteAs] of neighbors) this.doc = ok(setBgpNeighbor(this.doc, { deviceId, address, remoteAs }));
    for (const cidr of networks) {
      const [address = "", prefix = "0"] = cidr.split("/");
      this.doc = ok(setBgpNetwork(this.doc, { deviceId, network: { address, prefixLength: Number(prefix) }, present: true }));
    }
    return this;
  }

  route(deviceId: string, cidr: string, nextHop: string): this {
    const [destination = "", prefix = "0"] = cidr.split("/");
    this.doc = ok(addStaticRoute(this.doc, { deviceId, route: { destination, prefixLength: Number(prefix), nextHop } }));
    return this;
  }

  /** Port de switch en accès dans un VLAN. */
  access(deviceId: string, portId: string, vlan: number): this {
    this.doc = ok(setSwitchport(this.doc, { deviceId, portId, switchport: { mode: "access", vlan } }));
    return this;
  }

  /** Port de switch en trunk 802.1Q. */
  trunk(deviceId: string, portId: string, allowedVlans: "all" | number[] = "all", nativeVlan = 1): this {
    this.doc = ok(setSwitchport(this.doc, { deviceId, portId, switchport: { mode: "trunk", nativeVlan, allowedVlans } }));
    return this;
  }

  /** Câble cuivre du dernier lien créé (les propriétés non données gardent le choix automatique). */
  copper(copper: Partial<Copper>): this {
    const linkId = `l${String(this.linkCount)}`;
    const current = this.doc.topology.links.find((link) => link.id === linkId)?.copper;
    if (!current) throw new Error(`câble cuivre absent : ${linkId}`);
    this.doc = ok(setCopper(this.doc, { linkId, copper: { ...current, ...copper } }));
    return this;
  }

  /** Longueurs de la ligne téléphonique du dernier lien créé (v39). */
  line(line: Partial<Line>): this {
    const linkId = `l${String(this.linkCount)}`;
    const current = this.doc.topology.links.find((link) => link.id === linkId)?.line;
    if (!current) throw new Error(`ligne téléphonique absente : ${linkId}`);
    this.doc = ok(setLine(this.doc, { linkId, line: { ...current, ...line } }));
    return this;
  }

  /** Numéro d'une ligne d'un central téléphonique (v40). */
  lineNumber(deviceId: string, portId: string, number: string): this {
    this.doc = ok(setLineNumber(this.doc, { deviceId, portId, number }));
    return this;
  }

  /** Compte SIP d'un téléphone IP (v41). */
  sipAccount(deviceId: string, server: string, extension: string): this {
    this.doc = ok(setSipAccount(this.doc, { deviceId, account: { server, extension } }));
    return this;
  }

  /** Priorité à la voix d'un équipement (v42). */
  voicePriority(deviceId: string): this {
    this.doc = ok(setVoicePriority(this.doc, { deviceId, enabled: true }));
    return this;
  }

  /** Extension d'un IPBX (v41). */
  pbxExtension(deviceId: string, extension: string): this {
    this.doc = ok(setPbxExtension(this.doc, { deviceId, extension, present: true }));
    return this;
  }

  /** Module inséré dans un emplacement SFP (v38). */
  module(deviceId: string, portId: string, module: ModuleId): this {
    this.doc = ok(setModule(this.doc, { deviceId, portId, module }));
    return this;
  }

  campusHardware(params: Parameters<typeof setCampusHardware>[1]): this {
    this.doc = ok(setCampusHardware(this.doc, params));
    return this;
  }

  /** Étiquette du dernier câble créé (v36). */
  label(label: string): this {
    this.doc = ok(setLinkLabel(this.doc, { linkId: `l${String(this.linkCount)}`, label }));
    return this;
  }

  /** Étiquette d'un port (v36). */
  portLabel(deviceId: string, portId: string, label: string): this {
    this.doc = ok(setPortLabel(this.doc, { deviceId, portId, label }));
    return this;
  }

  /** Propriétés de la fibre du dernier lien créé. */
  fiber(length: number, type: Fiber["type"] = "G.652.D", cable: Fiber["cable"] = "distribution"): this {
    this.doc = ok(setFiber(this.doc, { linkId: `l${String(this.linkCount)}`, fiber: { length, type, cable } }));
    return this;
  }

  /** Implantation d'un équipement : rue, immeuble, logement ou étage (chaîne vide : non renseigné). */
  location(deviceId: string, street: string, building: string, unit: string): this {
    this.doc = ok(setDeviceLocation(this.doc, { deviceId, location: { street, building, unit } }));
    return this;
  }

  /** Numéro de série d'un ONT (un ONT neuf reçoit NFGE00000001, NFGE00000002…). */
  serial(ontId: string, serial: string): this {
    this.doc = ok(setOntSerial(this.doc, { deviceId: ontId, serial }));
    return this;
  }

  /** Autorise sur un port d'OLT le numéro de série d'un ONT du projet, ou un numéro donné (12 caractères). */
  authorize(oltId: string, portId: string, ontOrSerial: string, onuId?: number): this {
    const serial = this.doc.configurations[ontOrSerial]?.serialNumber ?? ontOrSerial;
    this.doc = ok(setPonAuthorization(this.doc, { deviceId: oltId, portId, serial, present: true, ...(onuId === undefined ? {} : { onuId }) }));
    return this;
  }

  /** Profil d'un service sur un OLT : VLAN, débits garanti/maximal en Mbit/s (descendant, puis montant ou null). */
  service(oltId: string, service: PonService, vlan: number, down: readonly [number, number], up: readonly [number, number] | null): this {
    const rate = ([guaranteed, max]: readonly [number, number]) => ({ guaranteedKbps: Math.round(guaranteed * 1000), maxKbps: Math.round(max * 1000) });
    this.doc = ok(setPonService(this.doc, { deviceId: oltId, service, profile: { vlan, downstream: rate(down), upstream: up ? rate(up) : null } }));
    return this;
  }

  /** Offre d'un ONT autorisé (par son identifiant d'équipement) sur un port d'OLT. */
  offer(oltId: string, portId: string, ontId: string, services: readonly PonService[]): this {
    const serial = this.doc.configurations[ontId]?.serialNumber ?? ontId;
    this.doc = ok(setOntServices(this.doc, { deviceId: oltId, portId, serial, services }));
    return this;
  }

  /** Port TCP ou UDP en écoute d'un PC serveur (v17). */
  listen(deviceId: string, protocol: "tcp" | "udp", port: number): this {
    this.doc = ok(setListeningPort(this.doc, { deviceId, protocol, port, listening: true }));
    return this;
  }

  /** Zone d'une interface du pare-feu, avec ou sans réponse au ping d'administration. */
  zone(deviceId: string, portId: string, zone: FirewallZone, adminPing = false): this {
    this.doc = ok(setFirewallZone(this.doc, { deviceId, portId, zone }));
    if (adminPing) this.doc = ok(setFirewallAdminPing(this.doc, { deviceId, portId, enabled: true }));
    return this;
  }

  /** Objet adresse « réseau/préfixe » d'un pare-feu. */
  fwAddress(deviceId: string, name: string, cidr: string): this {
    const [address = "", prefix = "32"] = cidr.split("/");
    this.doc = ok(setFirewallAddress(this.doc, { deviceId, name, value: { address, prefixLength: Number(prefix) } }));
    return this;
  }

  fwService(deviceId: string, name: string, protocol: "tcp" | "udp", from: number, to = from): this {
    this.doc = ok(setFirewallService(this.doc, { deviceId, name, value: { protocol, from, to } }));
    return this;
  }

  fwGroup(deviceId: string, family: "address" | "service", name: string, members: readonly string[]): this {
    this.doc = ok((family === "address" ? setFirewallAddressGroup : setFirewallServiceGroup)(this.doc, { deviceId, name, members }));
    return this;
  }

  fwPool(deviceId: string, name: string, start: string, end: string): this {
    this.doc = ok(setFirewallPool(this.doc, { deviceId, name, value: { start, end } }));
    return this;
  }

  /** Adresse virtuelle : interface, adresse externe → interne, et éventuellement protocole et ports. */
  vip(deviceId: string, name: string, iface: string, external: string, mapped: string, ports: readonly ["tcp" | "udp", number, number] | null = null): this {
    const value = { interface: iface, external, mapped, protocol: ports ? ports[0] : null, externalPort: ports ? ports[1] : null, mappedPort: ports ? ports[2] : null };
    this.doc = ok(setFirewallVirtualIp(this.doc, { deviceId, name, value }));
    return this;
  }

  /** Horaire : jours, début et fin en heures (fin exclue). */
  fwSchedule(deviceId: string, name: string, days: readonly WeekDay[], startHour: number, endHour: number): this {
    this.doc = ok(setFirewallSchedule(this.doc, { deviceId, name, value: { days: [...days], start: startHour * 60, end: endHour * 60 } }));
    return this;
  }

  /** Profil de sécurité : catégories et applications bloquées, puis options (IPS, antivirus, inspection TLS). */
  fwProfile(deviceId: string, name: string, categories: readonly WebCategory[], applications: readonly Application[], options: { ips?: boolean; antivirus?: boolean; tlsInspection?: boolean } = {}): this {
    const value = { categories: [...categories], applications: [...applications], ips: options.ips ?? false, antivirus: options.antivirus ?? false, tlsInspection: options.tlsInspection ?? false };
    this.doc = ok(setFirewallProfile(this.doc, { deviceId, name, value }));
    return this;
  }

  sdwanMember(deviceId: string, portId: string, gateway: string, priority: number): this {
    this.doc = ok(setSdwanMember(this.doc, { deviceId, portId, value: { gateway, priority } }));
    return this;
  }

  /** Tunnel IPsec site à site ; réseaux en « adresse/préfixe ». */
  vpnTunnel(deviceId: string, name: string, portId: string, peer: string, local: readonly string[], remote: readonly string[], keyId: string): this {
    const networks = (list: readonly string[]) =>
      list.map((cidr) => {
        const [address = "", prefix = "0"] = cidr.split("/");
        return { address, prefixLength: Number(prefix) };
      });
    this.doc = ok(setVpnTunnel(this.doc, { deviceId, name, value: { interface: portId, peer, localNetworks: networks(local), remoteNetworks: networks(remote), keyId } }));
    return this;
  }

  /** Accès distant d'un pare-feu ; plage « début-fin », réseaux en « adresse/préfixe ». */
  vpnRemoteAccess(deviceId: string, portId: string, pool: string, networks: readonly string[], keyId: string): this {
    const [poolStart = "", poolEnd = poolStart] = pool.split("-");
    const list = networks.map((cidr) => {
      const [address = "", prefix = "0"] = cidr.split("/");
      return { address, prefixLength: Number(prefix) };
    });
    this.doc = ok(setVpnRemoteAccess(this.doc, { deviceId, value: { interface: portId, poolStart, poolEnd, networks: list, keyId } }));
    return this;
  }

  /** Cloud Manager : organisation, contrôleur et sites. */
  cloud(organization: string, controller: string, sites: readonly string[]): this {
    this.doc = ok(setCloudOrganization(this.doc, { name: organization }));
    this.doc = ok(setCloudController(this.doc, { deviceId: controller }));
    for (const name of sites) this.doc = ok(setCloudSite(this.doc, { name, present: true }));
    return this;
  }

  /** Revendication d'un équipement géré du projet (par son numéro de série) et configuration de ses ports. */
  claim(deviceId: string, site: string, ports: Readonly<Record<string, Switchport>> = {}): this {
    const serial = this.doc.configurations[deviceId]?.serialNumber;
    if (!serial) throw new Error(`numéro de série attendu pour ${deviceId}`);
    this.doc = ok(claimCloudDevice(this.doc, { serial, site }));
    for (const [portId, switchport] of Object.entries(ports)) this.doc = ok(setCloudPort(this.doc, { serial, portId, switchport }));
    return this;
  }

  /** SSID d'un site (phrase pour un SSID personnel), avec sa politique de groupe éventuelle. */
  ssid(site: string, name: string, security: SsidSecurity, passphrase: string | null, vlan: number, captivePortal = false, policy: string | null = null): this {
    this.doc = ok(setCloudSsid(this.doc, { site, name, value: { security, passphrase, vlan, captivePortal, policy } }));
    return this;
  }

  /** Site dans le maillage VPN automatique : pare-feu, interface WAN, réseaux « a.b.c.d/n ». */
  siteVpn(site: string, firewall: string, wan: string, cidrs: readonly string[]): this {
    const networks = cidrs.map((cidr) => {
      const [address = "", prefix = "0"] = cidr.split("/");
      return { address, prefixLength: Number(prefix) };
    });
    this.doc = ok(setCloudSiteVpn(this.doc, { site, vpn: { firewall, wan, networks } }));
    return this;
  }

  /** Position d'un site sur la carte schématique. */
  siteMap(site: string, x: number, y: number): this {
    this.doc = ok(setCloudSiteMap(this.doc, { site, position: { x, y } }));
    return this;
  }

  /** Micrologiciel cible d'un modèle géré. */
  firmware(model: string, version: string): this {
    this.doc = ok(setCloudFirmware(this.doc, { model, version }));
    return this;
  }

  /** Politique de groupe : catégories web bloquées, limite de débit par client. */
  groupPolicy(name: string, blockedCategories: readonly WebCategory[], rateLimitMbps: number | null): this {
    this.doc = ok(setCloudPolicy(this.doc, { name, value: { blockedCategories, rateLimitMbps } }));
    return this;
  }

  /** État d'un port d'un équipement revendiqué : activé ou non, PoE activé ou coupé. */
  portState(deviceId: string, portId: string, state: { enabled?: boolean; poe?: boolean }): this {
    const serial = this.doc.configurations[deviceId]?.serialNumber;
    if (!serial) throw new Error(`numéro de série attendu pour ${deviceId}`);
    this.doc = ok(setCloudPortState(this.doc, { serial, portId, ...state }));
    return this;
  }

  /** Compte 802.1X vérifié par le contrôleur. */
  wifiUser(identity: string, password: string): this {
    this.doc = ok(setCloudUser(this.doc, { identity, password }));
    return this;
  }

  /** Interface de gestion d'un équipement géré : adresse fixe et passerelle, ou DHCP. */
  management(deviceId: string, cidr: string, gateway: string | null = null): this {
    if (cidr === "dhcp") {
      this.doc = ok(setInterfaceDhcp(this.doc, { deviceId, portId: MANAGEMENT_INTERFACE, enabled: true }));
      return this;
    }
    this.ip(deviceId, MANAGEMENT_INTERFACE, cidr);
    return gateway === null ? this : this.gateway(deviceId, gateway);
  }

  /** Pare-feu logique et ses interfaces. */
  domain(deviceId: string, name: string, interfaces: readonly string[]): this {
    this.doc = ok(setFirewallDomain(this.doc, { deviceId, name, interfaces }));
    return this;
  }

  /** Haute disponibilité : groupe, priorité, interface de battement, interfaces surveillées, puis adresses virtuelles « port adresse ». */
  ha(deviceId: string, group: number, priority: number, heartbeat: string, monitored: readonly string[], virtualAddresses: ReadonlyArray<readonly [string, string]>): this {
    this.doc = ok(setFirewallHa(this.doc, { deviceId, value: { group, priority, heartbeat, monitored } }));
    for (const [portId, address] of virtualAddresses) this.doc = ok(setHaVirtualAddress(this.doc, { deviceId, portId, address }));
    return this;
  }

  sdwanProbe(deviceId: string, target: string | null, intervalSeconds: number, failures: number, recoveries: number): this {
    this.doc = ok(setSdwanProbe(this.doc, { deviceId, target, intervalSeconds, failures, recoveries }));
    return this;
  }

  fwClock(deviceId: string, day: WeekDay, minutes: number): this {
    this.doc = ok(setFirewallClock(this.doc, { deviceId, day, minutes }));
    return this;
  }

  /** Politique ajoutée en dernière position (valeurs par défaut : active, tout, accepter, sans journal). */
  policy(deviceId: string, id: number, rule: Partial<Omit<FirewallPolicy, "id">> & Pick<FirewallPolicy, "from" | "to">): this {
    const policy: FirewallPolicy = { id, name: "", enabled: true, sources: ["all"], destinations: ["all"], services: ["ALL"], action: "accept", log: false, sourceNat: null, schedule: null, profile: null, ...rule };
    this.doc = ok(setFirewallPolicy(this.doc, { deviceId, policy }));
    return this;
  }

  fault(id: string, kind: FaultKind, target: FaultTarget, extraLoss: number | null = null, positionM: number | null = null): this {
    this.doc = ok(addFault(this.doc, { id, kind, target, extraLoss, positionM }));
    return this;
  }

  /** Défaut d'un câble cuivre (v35) sur le lien donné. */
  copperFault(fault: CableFaultSpec): this {
    const { id, kind, linkId, ...params } = fault;
    this.doc = ok(addFault(this.doc, { id, kind, target: { kind: "link", linkId }, extraLoss: null, ...params }));
    return this;
  }

  build(): NfgDocument {
    return this.doc;
  }
}

/** Défaut de câble cuivre d'un scénario : type, lien et paramètres (paire, seconde paire, extrémité, position). */
export interface CableFaultSpec {
  readonly id: string;
  readonly kind: CopperFaultKind;
  readonly linkId: string;
  readonly pair?: CopperPair | null;
  readonly otherPair?: CopperPair | null;
  readonly end?: 0 | 1 | null;
  readonly positionM?: number | null;
}

/**
 * Défauts de paires (phase 12, tranche 2), LAN gigabit en catégorie 6 :
 * PC1 (PC, 192.168.30.1/24, repli de débit) — l1 (20 m) — ge1 SW1 (S-24, sans repli) ge24 — l2 (40 m) —
 * ge24 SW2 (S-24) ge1 — l3 (20 m) — PC2 (PC, 192.168.30.2/24). Défauts demandés appliqués dans l'ordre.
 */
export function cableFaultScenario(faults: readonly CableFaultSpec[] = []): NfgDocument {
  const builder = new ScenarioBuilder("cable-faults", "Défauts de paires")
    .device("pc1", "PC", 100, 200)
    .device("sw1", "S-24", 300, 200)
    .device("sw2", "S-24", 500, 200)
    .device("pc2", "PC", 700, 200)
    .link("pc1", "eth0", "sw1", "ge1")
    .copper({ length: 20 })
    .link("sw1", "ge24", "sw2", "ge24")
    .copper({ length: 40 })
    .link("pc2", "eth0", "sw2", "ge1")
    .copper({ length: 20 })
    .ip("pc1", "eth0", "192.168.30.1/24")
    .ip("pc2", "eth0", "192.168.30.2/24");
  for (const fault of faults) builder.copperFault(fault);
  return builder.build();
}

/**
 * Accès xDSL (phase 13, tranche 1) :
 * SRV (PC, 10.0.0.1/24) — l1 — ge1 DSLAM1 dsl1 — l2 (ligne téléphonique) — dsl0 BOX1 (modem en pont) lan1 — l3 — PC1 (10.0.0.2/24).
 * Par défaut : DSLAM VDSL2 et ligne de 1 km en 4/10 mm. Défauts de ligne demandés appliqués à l2.
 */
export function dslScenario(options: { dslam?: "DSLAM-A24" | "DSLAM-V24"; line?: Partial<Line>; cutAtM?: number } = {}): NfgDocument {
  const builder = new ScenarioBuilder("dsl", "Accès xDSL")
    .device("srv", "PC", 100, 200)
    .device("dslam1", options.dslam ?? "DSLAM-V24", 300, 200)
    .device("box1", "BOX-DSL", 600, 200)
    .device("pc1", "PC", 800, 200)
    .link("srv", "eth0", "dslam1", "ge1")
    .link("dslam1", "dsl1", "box1", "dsl0")
    .line(options.line ?? {})
    .link("box1", "lan1", "pc1", "eth0")
    .ip("srv", "eth0", "10.0.0.1/24")
    .ip("pc1", "eth0", "10.0.0.2/24");
  if (options.cutAtM !== undefined) builder.fault("coupure-1", "line-cut", { kind: "link", linkId: "l2" }, null, options.cutAtM);
  return builder.build();
}

/**
 * Téléphonie analogique (phase 13, tranche 2) : la voix et le VDSL2 partagent la même paire grâce aux filtres.
 * CENTRAL1 line1 (01 99 00 00 01) — l1 — phone FLT1 line — l2 (ligne de 1 km) — line FLT2 phone — l3 — TEL1 ;
 * DSLAM1 dsl1 — l4 — dsl FLT1 ; FLT2 dsl — l5 — dsl0 BOX1 lan1 — l6 — PC1 (10.0.0.2) ; SRV (10.0.0.1) — l7 — ge1 DSLAM1 ;
 * CENTRAL1 line2 (01 99 00 00 02) — l8 (ligne de 1 km) — TEL2 ; line3 (01 99 00 00 03) sans poste.
 * Options : ligne de TEL2 coupée (l8) ; ligne de TEL2 sans numéro ; poste et modem inversés sur FLT2
 * (modem sur la prise téléphone, poste sur la prise modem).
 */
export function phoneScenario(options: { cutAtM?: number; unnumbered?: boolean; swapped?: boolean } = {}): NfgDocument {
  const swapped = options.swapped === true;
  const builder = new ScenarioBuilder("telephonie", "Téléphonie analogique")
    .device("central1", "CENTRAL-24", 340, 140)
    .device("dslam1", "DSLAM-V24", 340, 380)
    .device("srv", "PC", 120, 380)
    .device("flt1", "FILTRE-ADSL", 560, 260)
    .device("flt2", "FILTRE-ADSL", 840, 260)
    .device("tel1", "TEL-A", 1060, 140)
    .device("box1", "BOX-DSL", 1060, 380)
    .device("pc1", "PC", 1260, 380)
    .device("tel2", "TEL-A", 120, 140)
    .link("central1", "line1", "flt1", "phone")
    .link("flt1", "line", "flt2", "line")
    .link("flt2", swapped ? "dsl" : "phone", "tel1", "line")
    .link("dslam1", "dsl1", "flt1", "dsl")
    .link("flt2", swapped ? "phone" : "dsl", "box1", "dsl0")
    .link("box1", "lan1", "pc1", "eth0")
    .link("srv", "eth0", "dslam1", "ge1")
    .link("central1", "line2", "tel2", "line")
    .lineNumber("central1", "line1", "0199000001")
    .lineNumber("central1", "line3", "0199000003")
    .ip("srv", "eth0", "10.0.0.1/24")
    .ip("pc1", "eth0", "10.0.0.2/24");
  if (options.unnumbered !== true) builder.lineNumber("central1", "line2", "0199000002");
  if (options.cutAtM !== undefined) builder.fault("coupure-1", "line-cut", { kind: "link", linkId: "l8" }, null, options.cutAtM);
  return builder.build();
}

/**
 * SIP simplifié (phase 13, tranche 3) : téléphones IP alimentés en PoE par SW1 (SC-24P), IPBX dans le même réseau.
 * IPBX1 (10.0.10.1/24, extensions 201, 202, 203) — l1 — ge1 SW1 ; TELIP1 (10.0.10.21, extension 201) — l2 — ge2 ;
 * TELIP2 (10.0.10.22, extension 202) — l3 — ge3. L'extension 203 n'a aucun téléphone.
 * Options : IPBX débranché (aucun lien) ; TELIP2 sur une extension non déclarée (209) ; switch sans PoE (S-24).
 */
export function sipScenario(options: { ipbxUnplugged?: boolean; unknownExtension?: boolean; noPoe?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("sip", "Téléphonie sur IP")
    .device("sw1", options.noPoe === true ? "S-24" : "SC-24P", 460, 260)
    .device("ipbx1", "IPBX-1", 160, 260)
    .device("telip1", "TEL-IP", 300, 470)
    .device("telip2", "TEL-IP", 640, 470);
  if (options.ipbxUnplugged !== true) builder.link("sw1", "ge1", "ipbx1", "eth0");
  return builder
    .link("sw1", "ge2", "telip1", "eth0")
    .link("sw1", "ge3", "telip2", "eth0")
    .ip("ipbx1", "eth0", "10.0.10.1/24")
    .ip("telip1", "eth0", "10.0.10.21/24")
    .ip("telip2", "eth0", "10.0.10.22/24")
    .pbxExtension("ipbx1", "201")
    .pbxExtension("ipbx1", "202")
    .pbxExtension("ipbx1", "203")
    .sipAccount("telip1", "10.0.10.1", "201")
    .sipAccount("telip2", "10.0.10.1", options.unknownExtension === true ? "209" : "202")
    .build();
}

/**
 * VLAN voix, QoS et qualité (phase 13, tranche 4) : site relié à l'opérateur par une ligne VDSL2 de 1 km
 * (30 Mbit/s descendants, 6 Mbit/s montants : le goulot des flux du site).
 * Site : SWV1 (SC-24P, PoE des téléphones) — l1 — ge1 SW1 (S-24, accès VLAN 20 « voix ») ; TELIP1 (192.168.20.21, 201)
 * sur SWV1 ge2 (l2) ; PC1 (192.168.10.10) sur SW1 ge2 (accès VLAN 10, l3) ; SW1 ge24 trunk (VLAN 10 et 20, l4) vers
 * R1 ge0 (sous-interfaces ge0.10 et ge0.20) ; R1 ge1 (10.0.0.1/30) — l5 — lan1 BOX1 dsl0 — l6 (ligne) — dsl1 DSLAM1 ge1
 * — l7 — ge1 R2 (10.0.0.2/30).
 * Opérateur : R2 ge0 (172.16.0.1/24) — l8 — ge24 SWV2 (SC-24P) ; IPBX1 (172.16.0.10, extensions 201 et 202) l9 ;
 * TELIP2 (172.16.0.21, 202) l10 ; SRV (172.16.0.100) l11.
 * Option : priorité à la voix sur BOX1 (file d'émission de la ligne).
 */
export function voiceQosScenario(options: { voicePriority?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("voix-qos", "VLAN voix et qualité")
    .device("swv1", "SC-24P", 140, 120)
    .device("telip1", "TEL-IP", 140, 300)
    .device("sw1", "S-24", 340, 120)
    .device("pc1", "PC", 340, 300)
    .device("r1", "R-200", 540, 120)
    .device("box1", "BOX-DSL", 740, 120)
    .device("dslam1", "DSLAM-V24", 940, 280)
    .device("r2", "R-200", 1140, 280)
    .device("swv2", "SC-24P", 1140, 440)
    .device("ipbx1", "IPBX-1", 940, 600)
    .device("telip2", "TEL-IP", 1140, 600)
    .device("srv", "PC", 1340, 600)
    .link("swv1", "ge24", "sw1", "ge1")
    .link("swv1", "ge2", "telip1", "eth0")
    .link("sw1", "ge2", "pc1", "eth0")
    .link("sw1", "ge24", "r1", "ge0")
    .link("r1", "ge1", "box1", "lan1")
    .link("box1", "dsl0", "dslam1", "dsl1")
    .link("dslam1", "ge1", "r2", "ge1")
    .link("r2", "ge0", "swv2", "ge24")
    .link("swv2", "ge1", "ipbx1", "eth0")
    .link("swv2", "ge2", "telip2", "eth0")
    .link("swv2", "ge3", "srv", "eth0")
    .access("sw1", "ge1", 20)
    .access("sw1", "ge2", 10)
    .trunk("sw1", "ge24", [10, 20])
    .ip("r1", "ge0.10", "192.168.10.1/24")
    .ip("r1", "ge0.20", "192.168.20.1/24")
    .ip("r1", "ge1", "10.0.0.1/30")
    .ip("r2", "ge1", "10.0.0.2/30")
    .ip("r2", "ge0", "172.16.0.1/24")
    .route("r1", "172.16.0.0/24", "10.0.0.2")
    .route("r2", "192.168.10.0/24", "10.0.0.1")
    .route("r2", "192.168.20.0/24", "10.0.0.1")
    .ip("pc1", "eth0", "192.168.10.10/24")
    .gateway("pc1", "192.168.10.1")
    .ip("telip1", "eth0", "192.168.20.21/24")
    .gateway("telip1", "192.168.20.1")
    .ip("ipbx1", "eth0", "172.16.0.10/24")
    .gateway("ipbx1", "172.16.0.1")
    .ip("telip2", "eth0", "172.16.0.21/24")
    .gateway("telip2", "172.16.0.1")
    .ip("srv", "eth0", "172.16.0.100/24")
    .gateway("srv", "172.16.0.1")
    .pbxExtension("ipbx1", "201")
    .pbxExtension("ipbx1", "202")
    .sipAccount("telip1", "172.16.0.10", "201")
    .sipAccount("telip2", "172.16.0.10", "202");
  if (options.voicePriority === true) builder.voicePriority("box1");
  return builder.build();
}

/**
 * Modules et fibre Ethernet (phase 12, tranche 5) :
 * PC1 (192.168.50.1/24) — l1 — ge1 SW1 (S-24S) sfp1 — l2 (fibre) — sfp1 SW2 (S-24S) ge1 — l3 — PC2 (192.168.50.2/24) ;
 * R1 (R-300, emplacements sans remplacement à chaud) sfp0 (module SFP-T) — l4 (cuivre) — ge2 SW1 ;
 * PC3 (PC-100, 192.168.50.3/24) — l5 — sfp1 R1 (module SFP-T).
 * Par défaut : modules SFP-SX aux deux bouts de l2, fibre OM3 de 300 m.
 */
export function moduleScenario(options: { moduleA?: ModuleId; moduleB?: ModuleId; fiber?: Partial<Fiber> } = {}): NfgDocument {
  return new ScenarioBuilder("modules", "Modules et fibre")
    .device("pc1", "PC", 100, 200)
    .device("sw1", "S-24S", 300, 200)
    .device("sw2", "S-24S", 500, 200)
    .device("pc2", "PC", 700, 200)
    .device("r1", "R-300", 300, 400)
    .device("pc3", "PC-100", 100, 400)
    .module("sw1", "sfp1", options.moduleA ?? "SFP-SX")
    .module("sw2", "sfp1", options.moduleB ?? options.moduleA ?? "SFP-SX")
    .module("r1", "sfp0", "SFP-T")
    .module("r1", "sfp1", "SFP-T")
    .link("pc1", "eth0", "sw1", "ge1")
    .link("sw1", "sfp1", "sw2", "sfp1")
    .fiber(options.fiber?.length ?? 300, options.fiber?.type ?? "OM3", options.fiber?.cable ?? "short")
    .link("pc2", "eth0", "sw2", "ge1")
    .link("r1", "sfp0", "sw1", "ge2")
    .link("pc3", "eth0", "r1", "sfp1")
    .ip("pc1", "eth0", "192.168.50.1/24")
    .ip("pc2", "eth0", "192.168.50.2/24")
    .ip("pc3", "eth0", "192.168.50.3/24")
    .build();
}

/**
 * Brassage (phase 12, tranche 3) : canal de bout en bout à travers un panneau et une prise murale.
 * SW1 (S-24) ge1 — l1 (cordon, 2 m) — p1 PP1 (PP-24) r1 — l2 (lien permanent, catégorie 6) — r1 PM1 (PM-2) p1
 * — l3 (cordon, 3 m) — PC1 (PC, 192.168.40.1/24) ; PC2 (PC, 192.168.40.2/24) sur SW1 ge2 (l4).
 * PC3 (PC, 192.168.40.3/24) branché sur la prise PM1 p2, dont l'arrière r2 n'est raccordé à rien (l5).
 * Étiquettes : « B1-12 » sur le lien permanent, la prise PP1 p1 et la prise PM1 p1.
 */
export function patchingScenario(options: { permanentLength?: number; permanent?: Partial<Copper>; faults?: readonly CableFaultSpec[] } = {}): NfgDocument {
  const builder = new ScenarioBuilder("patching", "Brassage")
    .device("sw1", "S-24", 100, 200)
    .device("pp1", "PP-24", 300, 200)
    .device("pm1", "PM-2", 500, 200)
    .device("pc1", "PC", 700, 200)
    .device("pc2", "PC", 100, 400)
    .device("pc3", "PC", 700, 400)
    .link("sw1", "ge1", "pp1", "p1")
    .copper({ length: 2 })
    .link("pp1", "r1", "pm1", "r1")
    .copper({ length: options.permanentLength ?? 85, ...options.permanent })
    .label("B1-12")
    .portLabel("pp1", "p1", "B1-12")
    .portLabel("pm1", "p1", "B1-12")
    .link("pm1", "p1", "pc1", "eth0")
    .copper({ length: 3 })
    .link("pc2", "eth0", "sw1", "ge2")
    .link("pc3", "eth0", "pm1", "p2")
    .ip("pc1", "eth0", "192.168.40.1/24")
    .ip("pc2", "eth0", "192.168.40.2/24")
    .ip("pc3", "eth0", "192.168.40.3/24");
  for (const fault of options.faults ?? []) builder.copperFault(fault);
  return builder.build();
}

/**
 * Câblage cuivre (phase 12) :
 * - atelier 10/100 : PC1 (PC-100, 192.168.10.1/24) — SW1 (S-8) — l3 — SW2 (S-8) — PC2 (PC-100, 192.168.10.2/24) ;
 *   l3 relie deux ports MDI-X sans croisement automatique : câble droit par défaut (aucun lien), croisé sur option ;
 * - baie 10GBASE-T : PC3 (PC, 192.168.20.3/24) — X1 (S-24X) te1 — l6 — te1 X2 (S-24X) — PC4 (PC, 192.168.20.4/24) ;
 *   l6 : catégorie 6 de 70 m par défaut (10GBASE-T impossible : 1 Gb/s), ou le câble demandé.
 */
export function copperScenario(options: { uplinkCrossover?: boolean; trunk?: Partial<Copper> } = {}): NfgDocument {
  return new ScenarioBuilder("copper", "Câblage cuivre")
    .device("pc1", "PC-100", 100, 150)
    .device("sw1", "S-8", 300, 150)
    .device("sw2", "S-8", 500, 150)
    .device("pc2", "PC-100", 700, 150)
    .link("pc1", "eth0", "sw1", "fe1")
    .link("pc2", "eth0", "sw2", "fe1")
    .link("sw1", "fe8", "sw2", "fe8")
    .copper({ ends: options.uplinkCrossover === true ? ["T568A", "T568B"] : ["T568B", "T568B"], length: 15 })
    .device("pc3", "PC", 100, 400)
    .device("x1", "S-24X", 300, 400)
    .device("x2", "S-24X", 500, 400)
    .device("pc4", "PC", 700, 400)
    .link("pc3", "eth0", "x1", "ge1")
    .link("pc4", "eth0", "x2", "ge1")
    .link("x1", "te1", "x2", "te1")
    .copper({ category: "6", length: 70, ...options.trunk })
    .ip("pc1", "eth0", "192.168.10.1/24")
    .ip("pc2", "eth0", "192.168.10.2/24")
    .ip("pc3", "eth0", "192.168.20.3/24")
    .ip("pc4", "eth0", "192.168.20.4/24")
    .build();
}

/** PC1 (192.168.1.10/24) et PC2 (192.168.1.11/24) reliés par SW1 (liens l1, l2). */
export function lanScenario(): NfgDocument {
  return new ScenarioBuilder("scenario-lan", "LAN de base")
    .device("pc1", "PC", 100, 300)
    .device("sw1", "S-24", 300, 200)
    .device("pc2", "PC", 500, 300)
    .link("pc1", "eth0", "sw1", "ge1")
    .link("pc2", "eth0", "sw1", "ge2")
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("pc2", "eth0", "192.168.1.11/24")
    .build();
}

/** LAN de base + PC3 (192.168.1.12/24) sur SW1 ge3 (lien l3). */
export function lanThreeScenario(): NfgDocument {
  return new ScenarioBuilder("scenario-lan3", "LAN à trois PC")
    .device("pc1", "PC", 100, 300)
    .device("sw1", "S-24", 300, 200)
    .device("pc2", "PC", 500, 300)
    .device("pc3", "PC", 300, 400)
    .link("pc1", "eth0", "sw1", "ge1")
    .link("pc2", "eth0", "sw1", "ge2")
    .link("pc3", "eth0", "sw1", "ge3")
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("pc2", "eth0", "192.168.1.11/24")
    .ip("pc3", "eth0", "192.168.1.12/24")
    .build();
}

/**
 * Deux sous-réseaux reliés par R1 :
 * PC1 192.168.1.10/24 (passerelle .1) — SW1 — R1 ge0 192.168.1.1/24
 * R1 ge1 192.168.2.1/24 — SW2 — PC2 192.168.2.10/24 (passerelle .1)
 */
export function routedScenario(): NfgDocument {
  return new ScenarioBuilder("scenario-routed", "Deux sous-réseaux")
    .device("pc1", "PC", 100, 300)
    .device("sw1", "S-24", 250, 200)
    .device("r1", "R-200", 400, 120)
    .device("sw2", "S-24", 550, 200)
    .device("pc2", "PC", 700, 300)
    .link("pc1", "eth0", "sw1", "ge1")
    .link("sw1", "ge24", "r1", "ge0")
    .link("r1", "ge1", "sw2", "ge24")
    .link("sw2", "ge1", "pc2", "eth0")
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("r1", "ge0", "192.168.1.1/24")
    .ip("r1", "ge1", "192.168.2.1/24")
    .ip("pc2", "eth0", "192.168.2.10/24")
    .gateway("pc1", "192.168.1.1")
    .gateway("pc2", "192.168.2.1")
    .build();
}

/**
 * Trois réseaux et deux routeurs : les routes statiques sont indispensables.
 * PC1 10.0.1.10/24 — R1 (ge0 10.0.1.1/24, ge1 10.0.12.1/30)
 * R2 (ge1 10.0.12.2/30, ge0 10.0.2.1/24) — PC2 10.0.2.10/24
 */
export function twoRoutersScenario(options: { r1Route?: boolean; r2Route?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("scenario-two-routers", "Deux routeurs")
    .device("pc1", "PC", 100, 300)
    .device("r1", "R-200", 300, 200)
    .device("r2", "R-200", 500, 200)
    .device("pc2", "PC", 700, 300)
    .link("pc1", "eth0", "r1", "ge0")
    .link("r1", "ge1", "r2", "ge1")
    .link("r2", "ge0", "pc2", "eth0")
    .ip("pc1", "eth0", "10.0.1.10/24")
    .ip("r1", "ge0", "10.0.1.1/24")
    .ip("r1", "ge1", "10.0.12.1/30")
    .ip("r2", "ge1", "10.0.12.2/30")
    .ip("r2", "ge0", "10.0.2.1/24")
    .ip("pc2", "eth0", "10.0.2.10/24")
    .gateway("pc1", "10.0.1.1")
    .gateway("pc2", "10.0.2.1");
  if (options.r1Route ?? true) builder.route("r1", "10.0.2.0/24", "10.0.12.2");
  if (options.r2Route ?? true) builder.route("r2", "10.0.1.0/24", "10.0.12.1");
  return builder.build();
}

/** Trajet statique de trois routeurs pour le diagnostic ICMP. */
export function tracerouteScenario(options: { missingRoute?: boolean; silentRouter?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("scenario-traceroute", "Traceroute IPv4")
    .device("pc1", "PC", 100, 280)
    .device("r1", "R-200", 260, 200)
    .device("r2", "R-200", 420, 200)
    .device("r3", "R-200", 580, 200)
    .device("pc2", "PC", 740, 280)
    .link("pc1", "eth0", "r1", "ge0")
    .link("r1", "ge1", "r2", "ge0")
    .link("r2", "ge1", "r3", "ge0")
    .link("r3", "ge1", "pc2", "eth0")
    .ip("pc1", "eth0", "10.0.1.10/24")
    .ip("r1", "ge0", "10.0.1.1/24").ip("r1", "ge1", "10.0.12.1/30")
    .ip("r2", "ge0", "10.0.12.2/30").ip("r2", "ge1", "10.0.23.1/30")
    .ip("r3", "ge0", "10.0.23.2/30").ip("r3", "ge1", "10.0.3.1/24")
    .ip("pc2", "eth0", "10.0.3.10/24")
    .gateway("pc1", "10.0.1.1").gateway("pc2", "10.0.3.1")
    .route("r1", "10.0.3.0/24", "10.0.12.2");
  if (!options.missingRoute) builder.route("r2", "10.0.3.0/24", "10.0.23.2");
  if (options.silentRouter) {
    // Les réponses au-delà de R2 reviennent directement par R3–R1.
    builder.link("r1", "ge2", "r3", "ge2")
      .ip("r1", "ge2", "10.0.13.1/30").ip("r3", "ge2", "10.0.13.2/30")
      .route("r3", "10.0.1.0/24", "10.0.13.1");
  } else {
    builder.route("r2", "10.0.1.0/24", "10.0.12.1").route("r3", "10.0.1.0/24", "10.0.23.1");
  }
  return builder.build();
}

export const VLAN_SCENARIO = {
  /** VLAN 10 : PC1 (SW1) et PC3 (SW2) ; VLAN 20 : PC2 (SW1) ; PC4 en VLAN 20 mais adressé dans le réseau du VLAN 10. */
  pc1: "192.168.10.11",
  pc2: "192.168.20.12",
  pc3: "192.168.10.13",
  pc4: "192.168.10.14",
} as const;

/**
 * VLAN et routage inter-VLAN (« router-on-a-stick ») : SW1 et SW2 reliés par
 * un trunk (l5, VLAN 10 et 20 autorisés) ; R1 relié à SW1 par un trunk (l6)
 * avec les sous-interfaces ge0.10 et ge0.20. PC4, en VLAN 20, porte une
 * adresse du réseau du VLAN 10 : ses diffusions ARP restent dans le VLAN 20.
 */
export function vlanScenario(options: { trunkAllowed?: "all" | number[] } = {}): NfgDocument {
  return new ScenarioBuilder("scenario-vlan", "VLAN et routage inter-VLAN")
    .device("pc1", "PC", 100, 380)
    .device("pc2", "PC", 260, 380)
    .device("sw1", "S-24", 180, 220)
    .device("sw2", "S-24", 500, 220)
    .device("pc3", "PC", 440, 380)
    .device("pc4", "PC", 580, 380)
    .device("r1", "R-200", 180, 60)
    .link("pc1", "eth0", "sw1", "ge1")
    .link("pc2", "eth0", "sw1", "ge2")
    .link("pc3", "eth0", "sw2", "ge1")
    .link("pc4", "eth0", "sw2", "ge2")
    .link("sw1", "ge24", "sw2", "ge24")
    .link("r1", "ge0", "sw1", "ge23")
    .access("sw1", "ge1", 10)
    .access("sw1", "ge2", 20)
    .access("sw2", "ge1", 10)
    .access("sw2", "ge2", 20)
    .trunk("sw1", "ge24", options.trunkAllowed ?? [10, 20])
    .trunk("sw2", "ge24", options.trunkAllowed ?? [10, 20])
    .trunk("sw1", "ge23", [10, 20])
    .ip("r1", "ge0.10", "192.168.10.1/24")
    .ip("r1", "ge0.20", "192.168.20.1/24")
    .ip("pc1", "eth0", `${VLAN_SCENARIO.pc1}/24`)
    .ip("pc2", "eth0", `${VLAN_SCENARIO.pc2}/24`)
    .ip("pc3", "eth0", `${VLAN_SCENARIO.pc3}/24`)
    .ip("pc4", "eth0", `${VLAN_SCENARIO.pc4}/24`)
    .gateway("pc1", "192.168.10.1")
    .gateway("pc2", "192.168.20.1")
    .gateway("pc3", "192.168.10.1")
    .build();
}

/**
 * Boucle de commutation : LAN de base + SW2 relié à SW1 par trois câbles
 * parallèles (l3 à l5). Sans STP, une trame diffusée s'y multiplie.
 */
export function switchLoopScenario(): NfgDocument {
  return new ScenarioBuilder("scenario-loop", "Boucle de commutation")
    .device("pc1", "PC", 100, 300)
    .device("sw1", "S-24", 300, 200)
    .device("pc2", "PC", 500, 300)
    .device("sw2", "S-24", 300, 50)
    .link("pc1", "eth0", "sw1", "ge1")
    .link("pc2", "eth0", "sw1", "ge2")
    .link("sw1", "ge10", "sw2", "ge1")
    .link("sw1", "ge11", "sw2", "ge2")
    .link("sw1", "ge12", "sw2", "ge3")
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("pc2", "eth0", "192.168.1.11/24")
    .build();
}

/**
 * Spanning Tree : trois switches en triangle, STP activé. SW1 (priorité 4096)
 * est la racine ; SW2 (28672) l'emporte sur SW3 (32768) sur le segment SW2–SW3,
 * dont le port de SW3 (ge2) est bloqué. PC1 sur SW2, PC2 sur SW3.
 * Liens : l1 SW1 ge1–SW2 ge1, l2 SW2 ge2–SW3 ge2, l3 SW3 ge1–SW1 ge2, l4 et l5 vers les PC.
 */
export function stpTriangleScenario(): NfgDocument {
  return new ScenarioBuilder("scenario-stp", "Spanning Tree en triangle")
    .device("sw1", "S-24", 400, 80)
    .device("sw2", "S-24", 220, 300)
    .device("sw3", "S-24", 580, 300)
    .device("pc1", "PC", 220, 460)
    .device("pc2", "PC", 580, 460)
    .link("sw1", "ge1", "sw2", "ge1")
    .link("sw2", "ge2", "sw3", "ge2")
    .link("sw3", "ge1", "sw1", "ge2")
    .link("pc1", "eth0", "sw2", "ge10")
    .link("pc2", "eth0", "sw3", "ge10")
    .stp("sw1", true, 4096)
    .stp("sw2", true, 28672)
    .stp("sw3", true, 32768)
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("pc2", "eth0", "192.168.1.11/24")
    .build();
}

/** Boucle de commutation de référence (trois câbles parallèles) avec STP activé : deux câbles bloqués. */
export function stpParallelScenario(): NfgDocument {
  return new ScenarioBuilder("scenario-stp-parallel", "Câbles parallèles et STP")
    .device("pc1", "PC", 100, 300)
    .device("sw1", "S-24", 300, 200)
    .device("pc2", "PC", 500, 300)
    .device("sw2", "S-24", 300, 50)
    .link("pc1", "eth0", "sw1", "ge1")
    .link("pc2", "eth0", "sw1", "ge2")
    .link("sw1", "ge10", "sw2", "ge1")
    .link("sw1", "ge11", "sw2", "ge2")
    .link("sw1", "ge12", "sw2", "ge3")
    .stp("sw1", true, 4096)
    .stp("sw2", true)
    .ip("pc1", "eth0", "192.168.1.10/24")
    .ip("pc2", "eth0", "192.168.1.11/24")
    .build();
}

export function aggregationScenario(options: { configured?: boolean; peerConfigured?: boolean } = {}): NfgDocument {
  let doc = new ScenarioBuilder("scenario-etherchannel", "Deux switches avec agrégation Ethernet")
    .device("pc1", "PC", 80, 90).device("pc2", "PC", 80, 290)
    .device("sw1", "S-24", 300, 180).device("sw2", "S-24", 530, 180)
    .device("pc3", "PC", 750, 90).device("pc4", "PC", 750, 290)
    .link("pc1", "eth0", "sw1", "ge1").link("pc2", "eth0", "sw1", "ge2")
    .link("pc3", "eth0", "sw2", "ge1").link("pc4", "eth0", "sw2", "ge2")
    .link("sw1", "ge23", "sw2", "ge23").link("sw1", "ge24", "sw2", "ge24")
    .stp("sw1", true, 4096).stp("sw2", true)
    .ip("pc1", "eth0", "192.0.2.11/24").ip("pc2", "eth0", "192.0.2.12/24")
    .ip("pc3", "eth0", "192.0.2.13/24").ip("pc4", "eth0", "192.0.2.14/24").build();
  if (options.configured === false) return doc;
  for (const deviceId of options.peerConfigured === false ? ["sw1"] : ["sw1", "sw2"]) {
    for (const portId of ["ge23", "ge24"]) doc = ok(setLinkAggregation(doc, { deviceId, portId, group: deviceId === "sw1" ? 1 : 7 }));
  }
  return doc;
}

export function serialScenario(options: { clockBps?: number } = {}): NfgDocument {
  const doc = new ScenarioBuilder("serial-wan", "Deux LAN sur une liaison série")
    .device("pc1", "PC", 80, 160).device("r1", "R-SERIAL", 310, 160)
    .device("r2", "R-SERIAL", 560, 160).device("pc2", "PC", 790, 160)
    .device("term1", "CONSOLE-1", 310, 350)
    .link("pc1", "eth0", "r1", "ge0").link("r1", "serial0", "r2", "serial0").link("r2", "ge0", "pc2", "eth0")
    .link("term1", "terminal", "r1", "console")
    .ip("pc1", "eth0", "192.0.2.10/24").gateway("pc1", "192.0.2.1").ip("r1", "ge0", "192.0.2.1/24")
    .ip("pc2", "eth0", "198.51.100.10/24").gateway("pc2", "198.51.100.1").ip("r2", "ge0", "198.51.100.1/24")
    .ip("r1", "serial0", "10.0.12.1/30").ip("r2", "serial0", "10.0.12.2/30")
    .route("r1", "198.51.100.0/24", "10.0.12.2").route("r2", "192.0.2.0/24", "10.0.12.1")
    .build();
  return ok(setSerialClock(doc, { deviceId: "r1", portId: "serial0", clockBps: options.clockBps ?? 64000 }));
}

export function docsisScenario(options: { allowed?: boolean; initialCut?: boolean } = {}): NfgDocument {
  const doc = new ScenarioBuilder("acces-docsis", "Accès DOCSIS sur réseau HFC")
    .device("pc1", "PC", 80, 160).device("cm1", "MODEM-CABLE", 300, 160)
    .device("cmts1", "CMTS-1", 540, 160).device("pc2", "PC", 760, 160)
    .link("pc1", "eth0", "cm1", "lan1").link("cm1", "rf0", "cmts1", "rf0").link("cmts1", "ge0", "pc2", "eth0")
    .ip("pc1", "eth0", "192.0.2.10/24").ip("pc2", "eth0", "192.0.2.20/24")
    .build();
  const configured = ok(setDocsisLink(doc, { linkId: "l2", allowed: options.allowed ?? true, initialCut: options.initialCut ?? false }));
  return ok(addAnnotation(configured, {
    id: "chemin-hfc", position: { x: 255, y: 62 },
    text: "CMTS → fibre opérateur → nœud optique → coaxial → modem câble.\nLe tronçon HFC complet est représenté par une seule liaison d’accès.",
  }));
}

export const PERFORMANCE_SCENARIO = {
  accessSwitches: 9,
  pcsPerSwitch: 10,
} as const;

/**
 * Scénario de performance : 100 équipements, 99 liens, un seul réseau /24.
 * SW0 (cœur) relie 9 switches d'accès (SW1–SW9, port ge24) ; chacun dessert
 * 10 PC (ge1–ge10). PC n = 10.10.0.n/24, n de 1 à 90.
 */
export function performanceScenario(): NfgDocument {
  const builder = new ScenarioBuilder("scenario-perf-100", "Performance 100 équipements").device("sw0", "S-24", 1400, 60);
  for (let s = 1; s <= PERFORMANCE_SCENARIO.accessSwitches; s += 1) {
    const sw = `sw${String(s)}`;
    builder.device(sw, "S-24", s * 300, 300).link("sw0", `ge${String(s)}`, sw, "ge24");
    for (let p = 1; p <= PERFORMANCE_SCENARIO.pcsPerSwitch; p += 1) {
      const n = (s - 1) * PERFORMANCE_SCENARIO.pcsPerSwitch + p;
      const pc = `pc${String(n)}`;
      builder
        .device(pc, "PC", s * 300 - 135 + ((p - 1) % 5) * 70, 480 + Math.floor((p - 1) / 5) * 140)
        .link(pc, "eth0", sw, `ge${String(p)}`)
        .ip(pc, "eth0", `10.10.0.${String(n)}/24`);
    }
  }
  return builder.build();
}

/** Longueurs des câbles de raccordement PBO → PTO (m), par abonné. */
export const FTTH_DROPS = [150, 60, 120] as const;

/**
 * Réseau FTTH de référence (GPON classe B+) :
 * OLT1 pon1 —jarretière 2 m— ODF1 f1 | r1 —transport 5 km— CPL1 (1:8) o1
 * —1 km— CPL2 (1:4) o1..o3 —distribution 800 m— PBO1 in1..in3 | out1..out3
 * —raccordement (FTTH_DROPS, G.657.A2, câble court)— PTO1..3 | out —jarretière 2 m— ONT1..3.
 * Liens : l1 à l3 (tronc), l4 à l6 (distribution), l7 à l9 (raccordement), l10 à l12 (jarretières).
 * ONT1 à ONT3 (NFGE00000001 à 3) autorisés sur OLT1 pon1, identifiants d'ONU 0 à 2.
 * Services de l'OLT : Internet (VLAN 100, descendant 100/1 000 Mbit/s, montant 20/500),
 * VoIP (VLAN 200, 0,2/0,2 dans les deux sens), IPTV (VLAN 300, descendant 20/20, multicast).
 * Offres : ONT1 Internet, VoIP, IPTV ; ONT2 Internet, VoIP ; ONT3 Internet, IPTV.
 * Implantation (adresses fictives) : central optique (OLT1, ODF1), armoire de rue (CPL1),
 * Résidence Les Lilas, bâtiment A (CPL2 et PBO1 au local technique, PTO et ONT par appartement).
 * Option dirtyPto3 : connecteur de sortie de PTO3 sale (+4,5 dB), exercice de dépannage.
 */
export function ftthScenario(options: { dirtyPto3?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("scenario-ftth", "Réseau FTTH")
    .device("olt1", "OLT-16", 80, 260)
    .device("odf1", "ODF-12", 240, 260)
    .device("cpl1", "SPL-8", 400, 260)
    .device("cpl2", "SPL-4", 560, 260)
    .device("pbo1", "PBO-8", 720, 260)
    .link("olt1", "pon1", "odf1", "f1")
    .link("odf1", "r1", "cpl1", "com")
    .fiber(5000)
    .link("cpl1", "o1", "cpl2", "com")
    .fiber(1000);
  for (let index = 1; index <= 3; index += 1) {
    builder.link("cpl2", `o${String(index)}`, "pbo1", `in${String(index)}`).fiber(800);
  }
  FTTH_DROPS.forEach((length, offset) => {
    const index = String(offset + 1);
    builder.device(`pto${index}`, "PTO", 880, 120 + offset * 140).link("pbo1", `out${index}`, `pto${index}`, "in").fiber(length, "G.657.A2", "short");
  });
  for (let index = 1; index <= 3; index += 1) {
    builder.device(`ont${String(index)}`, "ONT-1G", 1040, 120 + (index - 1) * 140).link(`pto${String(index)}`, "out", `ont${String(index)}`, "pon");
    builder.authorize("olt1", "pon1", `ont${String(index)}`);
  }
  builder
    .service("olt1", "internet", 100, [100, 1000], [20, 500])
    .service("olt1", "voip", 200, [0.2, 0.2], [0.2, 0.2])
    .service("olt1", "iptv", 300, [20, 20], null)
    .offer("olt1", "pon1", "ont1", ["internet", "voip", "iptv"])
    .offer("olt1", "pon1", "ont2", ["internet", "voip"])
    .offer("olt1", "pon1", "ont3", ["internet", "iptv"])
    .location("olt1", "Avenue des Tilleuls", "Central optique", "Salle de transmission")
    .location("odf1", "Avenue des Tilleuls", "Central optique", "Salle de transmission")
    .location("cpl1", "Avenue des Tilleuls", "", "Armoire de rue n° 3")
    .location("cpl2", "Rue des Lilas", "Résidence Les Lilas, bâtiment A", "Local technique")
    .location("pbo1", "Rue des Lilas", "Résidence Les Lilas, bâtiment A", "Local technique");
  ["Appartement 11", "Appartement 12", "Appartement 21"].forEach((unit, offset) => {
    for (const kind of ["pto", "ont"]) builder.location(`${kind}${String(offset + 1)}`, "Rue des Lilas", "Résidence Les Lilas, bâtiment A", unit);
  });
  if (options.dirtyPto3) builder.fault("panne-1", "dirty-connector", { kind: "port", deviceId: "pto3", portId: "out" }, 4.5);
  return builder.build();
}

/**
 * Réseau XGS-PON de référence (classe N1), calculable à la main :
 * OLT1 (OLT-XGS-8) pon1 —jarretière 2 m— ODF1 f1 | r1 —transport 2 km— CPL1 (1:64)
 * o1..o3 —raccordement 300 m (G.657.A2, câble court)— PTO1..3 | out —jarretière 2 m— ONT1..3.
 * ONT1 et ONT2 : ONT-10G (NFGE00000001 et 2) ; ONT3 : ONT-1G GPON (NFGE00000003), technologie incompatible.
 * Autorisations sur pon1 : ONT1 (identifiant 0) et un numéro absent du réseau, NFGE000000FF (identifiant 5) ;
 * ONT2 est découvert mais pas autorisé (option authorizeOnt2 : autorisé, identifiant 1).
 * Liens : l1 (jarretière OLT), l2 (transport), l3 à l5 (raccordement), l6 à l8 (jarretières ONT).
 */
export function xgsPonScenario(options: { authorizeOnt2?: boolean } = {}): NfgDocument {
  const builder = new ScenarioBuilder("scenario-xgs-pon", "Réseau XGS-PON")
    .device("olt1", "OLT-XGS-8", 80, 260)
    .device("odf1", "ODF-12", 260, 260)
    .device("cpl1", "SPL-64", 440, 260)
    .link("olt1", "pon1", "odf1", "f1")
    .link("odf1", "r1", "cpl1", "com")
    .fiber(2000);
  for (let index = 1; index <= 3; index += 1) {
    builder.device(`pto${String(index)}`, "PTO", 640, 120 + (index - 1) * 140).link("cpl1", `o${String(index)}`, `pto${String(index)}`, "in").fiber(300, "G.657.A2", "short");
  }
  for (let index = 1; index <= 3; index += 1) {
    builder.device(`ont${String(index)}`, index === 3 ? "ONT-1G" : "ONT-10G", 840, 120 + (index - 1) * 140).link(`pto${String(index)}`, "out", `ont${String(index)}`, "pon");
  }
  builder.authorize("olt1", "pon1", "ont1", 0).authorize("olt1", "pon1", "NFGE000000FF", 5);
  if (options.authorizeOnt2) builder.authorize("olt1", "pon1", "ont2", 1);
  return builder.build();
}
