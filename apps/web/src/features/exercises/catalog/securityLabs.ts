import { EXERCISE_FORMAT, EXERCISE_VERSION, ScenarioBuilder, type Criterion, type Exercise } from "@netforge/engine";
import { addIpv6Route, configureIpv6Interface, enableIpv6Forwarding, type CommandResult, type NfgDocument } from "@netforge/project";

const wan = "192.0.2.10";
const wan6 = "2001:db8:40::10";
const lan = "192.168.10.10";
const ssid = "Invites";
const passphrase = "atelier-invites";
const wifi = { ssid, passphrase, vlan: 30 };

function ok(result: CommandResult): NfgDocument {
  if (!result.ok) throw new Error(result.errors.map(({ code }) => code).join(", "));
  return result.document;
}

export function guestProject(faults: { trunk?: boolean; ssid?: boolean; policy?: boolean; ipv6?: boolean } = {}): NfgDocument {
  const project = new ScenarioBuilder("wifi-invites", "Wi-Fi invités isolé du LAN")
    .device("pc-lan", "PC", 120, 330).device("invite", "LAPTOP-1", 50, 90).device("mr1", "AP-1", 240, 90)
    .device("sw1", "SC-24P", 360, 250).device("sw2", "S-24", 550, 250).device("mx1", "NG-100", 740, 330)
    .device("wan", "R-200", 920, 180).device("srv", "PC", 1140, 180).device("cloud", "CLOUD-1", 400, 440)
    .device("dhcp", "R-200", 620, 480)
    .link("sw1", "ge1", "pc-lan", "eth0").link("sw1", "ge2", "mr1", "eth0").link("sw1", "ge24", "sw2", "ge24")
    .link("sw2", "ge1", "mx1", "ge0").link("sw2", "ge2", "mx1", "ge1").link("sw2", "ge3", "wan", "ge2")
    .link("mx1", "ge2", "wan", "ge0").link("wan", "ge1", "srv", "eth0").link("sw1", "ge3", "cloud", "eth0")
    .link("sw2", "ge4", "dhcp", "ge0").link("sw2", "ge5", "dhcp", "ge1")
    .trunk("sw2", "ge24", [10, 30]).access("sw2", "ge1", 10).access("sw2", "ge2", 30).access("sw2", "ge3", 30)
    .access("sw2", "ge4", 10).access("sw2", "ge5", 30)
    .ip("mx1", "ge0", "192.168.10.1/24").ip("mx1", "ge1", "192.168.30.1/24").ip("mx1", "ge2", "203.0.113.2/30")
    .ip("wan", "ge0", "203.0.113.1/30").ip("wan", "ge1", "192.0.2.1/24")
    .ip("srv", "eth0", `${wan}/24`).gateway("srv", "192.0.2.1").listen("srv", "tcp", 443)
    .route("mx1", "0.0.0.0/0", "203.0.113.1")
    .ip("cloud", "eth0", "192.168.10.50/24").gateway("cloud", "192.168.10.1")
    .management("mr1", "192.168.10.3/24", "192.168.10.1")
    .management("sw1", "192.168.10.2/24", "192.168.10.1")
    .ip("dhcp", "ge0", "192.168.10.254/24").ip("dhcp", "ge1", "192.168.30.254/24")
    .dhcpPool("dhcp", "ge0", lan, lan, "192.168.10.1").dhcpPool("dhcp", "ge1", "192.168.30.100", "192.168.30.110", "192.168.30.1")
    .dhcpClient("pc-lan").dhcpClient("invite", "wlan0")
    .zone("mx1", "ge0", "lan").zone("mx1", "ge1", "guest").zone("mx1", "ge2", "wan")
    .policy("mx1", 10, { from: ["guest"], to: ["lan"], action: faults.policy ? "accept" : "deny", log: true })
    .policy("mx1", 20, { from: ["lan", "guest"], to: ["wan"], services: ["HTTPS", "PING"], sourceNat: "interface", log: true })
    .cloud("Atelier NetForge", "cloud", ["Atelier"])
    .ssid("Atelier", ssid, "wpa2-psk", passphrase, faults.ssid ? 10 : 30)
    .claim("sw1", "Atelier", {
      ge1: { mode: "access", vlan: 10 }, ge3: { mode: "access", vlan: 10 },
      ge2: { mode: "trunk", nativeVlan: 10, allowedVlans: [10, 30] },
      ge24: { mode: "trunk", nativeVlan: 1, allowedVlans: faults.trunk ? [10] : [10, 30] },
    }).claim("mr1", "Atelier");
  let doc = project.build();
  for (const [deviceId, portId, input] of [
    ["wan", "ge1", "2001:db8:40::1/64"], ["wan", "ge2", "2001:db8:30::1/64"],
    ["invite", "wlan0", "2001:db8:30::10/64"], ["pc-lan", "eth0", "2001:db8:10::10/64"], ["dhcp", "ge0", "2001:db8:10::254/64"],
    ["srv", "eth0", `${wan6}/64`],
  ] as const) doc = ok(configureIpv6Interface(doc, { deviceId, portId, input }));
  doc = ok(enableIpv6Forwarding(doc, "wan"));
  doc = ok(addIpv6Route(doc, { deviceId: "srv", prefix: "2001:db8:30::/64", nextHop: "2001:db8:40::1" }));
  if (!faults.ipv6) doc = ok(addIpv6Route(doc, { deviceId: "invite", prefix: "::/0", nextHop: "2001:db8:30::1" }));
  return doc;
}

export function fortigateProject(corrected = false): NfgDocument {
  const project = new ScenarioBuilder("fortigate-dmz", "FortiGate · Publier les bons services")
    .device("pc-lan", "PC", 100, 200).device("fw1", "EDGE-FW-5G", 340, 200)
    .device("dmz", "PC", 340, 370).device("wan", "R-200", 570, 200).device("srv", "PC", 770, 200)
    .link("pc-lan", "eth0", "fw1", "ge0").link("fw1", "ge1", "dmz", "eth0")
    .link("fw1", "ge2", "wan", "ge0").link("wan", "ge1", "srv", "eth0")
    .ip("pc-lan", "eth0", `${lan}/24`).gateway("pc-lan", "192.168.10.1").listen("pc-lan", "tcp", 443)
    .ip("dmz", "eth0", "192.168.20.10/24").gateway("dmz", "192.168.20.1").listen("dmz", "tcp", 443)
    .ip("fw1", "ge0", "192.168.10.1/24").ip("fw1", "ge1", "192.168.20.1/24").ip("fw1", "ge2", "203.0.113.2/29")
    .ip("wan", "ge0", "203.0.113.1/29").ip("wan", "ge1", "192.0.2.1/24")
    .ip("srv", "eth0", `${wan}/24`).gateway("srv", "192.0.2.1")
    .listen("srv", "tcp", 443).listen("srv", "tcp", 53).listen("srv", "udp", 53).listen("srv", "tcp", 80)
    .route("fw1", "0.0.0.0/0", corrected ? "203.0.113.1" : "203.0.113.3")
    .zone("fw1", "ge0", "lan").zone("fw1", "ge1", "dmz").zone("fw1", "ge2", "wan")
    .policy("fw1", 10, { from: ["lan"], to: ["dmz"], services: ["HTTPS"] })
    .policy("fw1", 20, { from: ["lan"], to: ["wan"], services: ["DNS", "HTTPS"], log: true, sourceNat: corrected ? "interface" : null })
    .policy("fw1", 30, { from: ["lan"], to: ["wan"], services: ["HTTP"], action: "deny", log: true })
    .policy("fw1", 40, { from: ["dmz"], to: ["lan"], action: "deny", log: true });
  return project.build();
}

const guestCriteria: Criterion[] = [
  { kind: "connection-succeeds", from: "invite", to: wan, protocol: "tcp", port: 443, wifi },
  { kind: "ping-succeeds", from: "invite", to: wan6, wifi },
  { kind: "ping-fails", from: "invite", to: lan, wifi, firewallDeny: "mx1" },
  { kind: "ping-fails", from: "invite", to: "2001:db8:10::10", wifi },
  { kind: "ping-succeeds", from: "pc-lan", to: wan },
  { kind: "ping-succeeds", from: "dhcp", to: "2001:db8:10::10" },
];

function lab(id: string, title: string, project: NfgDocument, statement: string, criteria: Criterion[], hints: string[], debrief: string): Exercise {
  return {
    format: EXERCISE_FORMAT, version: EXERCISE_VERSION, revision: 1, id, title, summary: statement, statement,
    level: "intermediate", objective: "Vérifier les services autorisés et démontrer l’isolation avec le journal du moteur.",
    project: { ...project, metadata: { ...project.metadata, id: `exercice-${id}`, name: title } },
    allowed: ["simulation", "addressing", "routes", "topology", "switching", "console", "firewall"], hints, hintPenalty: 5,
    steps: [
      { kind: "fix", title: "Configurer et vérifier", instruction: statement, points: 100, criteria },
      { kind: "debrief", title: "Expliquer le résultat", text: debrief },
    ],
  };
}

const guestDebrief = "En IPv4, le moteur rejoue l’association au VLAN 30, le test TCP 443 vers le serveur simulé et le ping qui doit atteindre la règle de refus du pare-feu. En IPv6, le VLAN 30 est routé vers le serveur et le LAN conserve son lien IPv6 séparé. Le pare-feu IPv4 ne filtre pas le chemin IPv6 de ce laboratoire.";

export const securityLabs = [
  lab("fortigate-dmz", "FortiGate · Accès HTTPS, DNS et DMZ", fortigateProject(),
    "Rétablissez le trajet WAN et le NAT du LAN. Le LAN doit joindre la DMZ en HTTPS et le serveur externe en HTTPS et DNS (UDP et TCP). Conservez le refus de HTTP externe et de l’accès de la DMZ au LAN.", [
      { kind: "connection-succeeds", from: "pc-lan", to: "192.168.20.10", protocol: "tcp", port: 443 },
      { kind: "connection-succeeds", from: "pc-lan", to: wan, protocol: "tcp", port: 443 },
      { kind: "connection-succeeds", from: "pc-lan", to: wan, protocol: "udp", port: 53 },
      { kind: "connection-succeeds", from: "pc-lan", to: wan, protocol: "tcp", port: 53 },
      { kind: "connection-fails", from: "pc-lan", to: wan, protocol: "tcp", port: 80, firewallDeny: "fw1" },
      { kind: "connection-fails", from: "dmz", to: lan, protocol: "tcp", port: 443, firewallDeny: "fw1" },
    ], ["Vérifiez le prochain saut sur le réseau de transit.", "Utilisez 203.0.113.1 et le NAT source sur l’interface de sortie de la règle 20."],
    "La traduction source est requise vers le WAN, dont le routeur n’a pas de route vers le LAN privé. La règle LAN vers DMZ est locale et conserve l’adresse source."),
  lab("meraki-ssid", "Meraki MX · Affecter le SSID au bon VLAN", guestProject({ ssid: true }),
    "Le réseau Invites utilise la phrase de laboratoire atelier-invites. Vérifiez le VLAN attribué par Cloud Manager, le bail DHCP du portable et l’accès HTTPS. Conservez l’isolement vis-à-vis du LAN.", guestCriteria,
    ["Dans Cloud Manager, consultez le SSID du site Atelier.", "Associez Invites au VLAN 30, puis réinitialisez et réassociez le portable pour vérifier le nouveau bail."], guestDebrief),
  lab("tp-wifi-invites", "TP commun · Wi-Fi invités isolé du LAN", guestProject({ policy: true, ipv6: true }),
    "Le réseau Invites (phrase atelier-invites) doit atteindre 192.0.2.10 en TCP 443 et 2001:db8:40::10 en ICMPv6. Isolez le LAN des invités en IPv4 et vérifiez que PC-LAN conserve Internet. Vérifiez également l’isolement IPv6.", guestCriteria,
    ["Comparez le routage IPv6 du portable à son plan : la passerelle du VLAN 30 est 2001:db8:30::1.", "Ajoutez la route IPv6 ::/0 sur le portable et remettez la politique 10 de MX1 sur Refuser."], guestDebrief),
  lab("tp-wifi-invites-depannage", "TP commun · Trois pannes sur le réseau invités", guestProject({ trunk: true, ssid: true, policy: true }),
    "Le portable Invites (phrase atelier-invites) doit retrouver HTTPS vers 192.0.2.10 et le ping vers 2001:db8:40::10, sans accès à PC-LAN. Réparez les trois écarts au plan sans couper Internet pour le LAN.", guestCriteria,
    ["Repérez le VLAN annoncé au portable dans la simulation et comparez la liste des VLAN sur le lien entre les switches.",
      "Dans Cloud Manager, remettez le SSID Invites dans le VLAN 30 et autorisez 10 et 30 sur le trunk ge24 de SW1.",
      "Remettez la politique 10 de MX1 sur Refuser. Vérifiez que le ping vers PC-LAN atteint bien ce refus dans le journal."], guestDebrief),
];
