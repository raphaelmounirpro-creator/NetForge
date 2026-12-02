import { isModuleId, type NfgDocument } from "@netforge/project";
import { SIP_RTP_PORT, sipBytes, sipLabel } from "@netforge/engine";
import {
  BROADCAST_MAC,
  frameBytes,
  isIcmpError,
  NANOSECONDS_PER_MICROSECOND,
  NANOSECONDS_PER_MILLISECOND,
  NANOSECONDS_PER_SECOND,
  type ConnectionView,
  type DeviceView,
  type DnsLookupStatus,
  type DnsLookupView,
  type HostErrorCode,
  type PingAttemptView,
  type PingView,
  type Pdu,
  type TraceCode,
  type TraceEntry,
  type TraceParams,
  tracerouteOutcome,
} from "@netforge/engine";
import { parsePrefixOrMask } from "@netforge/project";
import { phyValues } from "./copper";
import { dslTraceValues } from "./dsl";
import { sipValues, telephonyValues } from "./telephony";
import { qualityValues } from "./quality";
import { fill, messages } from "./index";

/**
 * Textes de la simulation produits à partir des faits du moteur (codes
 * stables + paramètres). Aucune décision réseau n'est prise ici : on met en
 * forme ce que le moteur a décidé.
 */
const t = messages.simulation;

// Formateurs créés une fois : toLocaleString avec options en recrée un à chaque appel.
const formatters = new Map<number, Intl.NumberFormat>();
const decimal = (value: number, digits: number) => {
  let formatter = formatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    formatters.set(digits, formatter);
  }
  return formatter.format(value);
};

/** Instant simulé, en secondes à la microseconde : « 1,000012 s ». */
export function formatSimTime(ns: number): string {
  return `${decimal(ns / NANOSECONDS_PER_SECOND, 6)} s`;
}

/** Durée simulée dans l'unité la plus lisible : « 29,136 µs », « 4,000 s ». */
export function formatDuration(ns: number): string {
  if (ns < NANOSECONDS_PER_MICROSECOND) return `${String(ns)} ns`;
  if (ns < NANOSECONDS_PER_MILLISECOND) return `${decimal(ns / NANOSECONDS_PER_MICROSECOND, 3)} µs`;
  if (ns < NANOSECONDS_PER_SECOND) return `${decimal(ns / NANOSECONDS_PER_MILLISECOND, 3)} ms`;
  return `${decimal(ns / NANOSECONDS_PER_SECOND, 3)} s`;
}

export interface NameIndex {
  device(id: string): string;
  /** Adresse MAC suivie de son propriétaire, ex. « 02:1a:… (PC2 eth0) ». */
  mac(mac: string): string;
  /** Câble désigné par ses extrémités, ex. « PC1 eth0 ↔ SW1 ge1 ». */
  link(id: string): string;
  /** Identifiant de routeur OSPF suivi du nom de l'équipement, ex. « 10.13.0.1 (R1) ». */
  router(id: string): string;
}

/**
 * Index des noms d'une session. Câbles : désignés par les extrémités de leur lien d'exécution, sinon
 * par leurs extrémités dans le document (tronçon d'une chaîne, câble qui ne porte que la voix, v40).
 */
export function buildNameIndex(devices: readonly DeviceView[], cables: Readonly<Record<string, string>> = {}): NameIndex {
  const names = new Map<string, string>();
  const owners = new Map<string, string>();
  const ends = new Map<string, string[]>();
  const routers = new Map<string, string>();
  for (const device of devices) {
    names.set(device.deviceId, device.name);
    if (device.ospf) routers.set(device.ospf.routerId, device.name);
    for (const item of device.interfaces) {
      const label = `${device.name} ${item.portId}`;
      owners.set(item.mac, label);
      if (item.linkId) ends.set(item.linkId, [...(ends.get(item.linkId) ?? []), label]);
    }
  }
  return {
    device: (id) => names.get(id) ?? id,
    mac: (mac) => {
      if (mac === BROADCAST_MAC) return `${mac} (${messages.traceLabels.broadcast})`;
      const owner = owners.get(mac);
      return owner ? `${mac} (${owner})` : mac;
    },
    link: (id) => ends.get(id)?.join(" ↔ ") ?? cables[id] ?? id,
    router: (id) => {
      const name = routers.get(id);
      return name ? `${id} (${name})` : id;
    },
  };
}

/** Chaque câble du document désigné par ses extrémités : « CENTRAL1 line1 ↔ FLT1 phone ». */
export function cableLabels(doc: NfgDocument): Record<string, string> {
  const names = new Map(doc.topology.devices.map((device) => [device.id, device.name]));
  return Object.fromEntries(
    doc.topology.links.map((link) => {
      const [a, b] = link.endpoints;
      return [link.id, `${names.get(a.deviceId) ?? a.deviceId} ${a.portId} ↔ ${names.get(b.deviceId) ?? b.deviceId} ${b.portId}`];
    }),
  );
}

export type TraceCategory = "link" | "switch" | "arp" | "ip" | "icmp" | "dhcp" | "dns" | "routing" | "app" | "firewall" | "cloud" | "wifi" | "phone" | "system";
export const TRACE_CATEGORIES: readonly TraceCategory[] = ["link", "switch", "arp", "ip", "icmp", "dhcp", "dns", "routing", "app", "firewall", "cloud", "wifi", "phone", "system"];

export function traceCategory(code: TraceCode): TraceCategory {
  const family = code.slice(0, code.indexOf("."));
  switch (family) {
    case "eth":
    case "nic":
    case "docsis":
      return "link";
    case "switch":
    case "vlan":
    case "stp":
    case "lldp":
    case "lag":
      return "switch";
    case "arp":
      return "arp";
    case "ipv6":
      return "ip";
    case "dhcp":
    case "dhcpv6":
    case "udp":
      return "dhcp";
    case "dns":
      return "dns";
    case "rip":
    case "ospf":
    case "vrrp":
    case "bgp":
      return "routing";
    case "tcp": // Sessions BGP et applications de test.
    case "app":
    case "ntp":
    case "snmp":
      return "app";
    case "fw":
    case "sdwan":
    case "vpn":
    case "ha":
      return "firewall";
    case "cloud":
      return "cloud";
    case "poe":
    case "phy":
    case "module":
    case "dsl":
    case "serial":
      return "link";
    case "wifi":
      return "wifi";
    case "phone":
    case "call":
    case "sip":
    case "rtp":
      return "phone";
    case "traffic":
      return "app";
    case "ip":
      return "ip";
    case "icmp":
    case "traceroute":
    case "ping":
      return "icmp";
    default:
      if (code.startsWith("command.wifi-")) return "wifi";
      return code === "command.nslookup" ? "dns" : code === "command.connect" ? "app" : code === "command.vpn-connect" || code === "command.vpn-disconnect" ? "firewall" : "system";
  }
}

/**
 * Décisions qui traduisent une perte de paquet ou une erreur : trame non émise
 * ou perdue, paquet abandonné, résolution ARP échouée, erreur ICMP, écho sans
 * réponse, simulation interrompue. Classement d'affichage des codes du moteur
 * (le moteur, lui, a déjà décidé) ; toujours doublé d'un symbole et d'un texte.
 */
const LOSS_OR_ERROR_CODES: ReadonlySet<TraceCode> = new Set<TraceCode>([
  "phy.no-link",
  "eth.no-link",
  "eth.link-down",
  "eth.lost-in-transit",
  "vlan.tagged-dropped",
  "vlan.not-allowed",
  "switch.mac-limit",
  "switch.dhcp-untrusted",
  "switch.arp-binding",
  "vlan.no-subinterface",
  "nic.tagged-dropped",
  "arp.queue-full",
  "arp.failed",
  "ip.no-route",
  "ip.not-for-host",
  "ip.ttl-expired",
  "ip.broadcast-dropped",
  "icmp.error-sent",
  "icmp.error-received",
  "icmp.error-suppressed",
  "icmp.unmatched-reply",
  "traceroute.unreachable",
  "traceroute.local-failure",
  "traceroute.timeout",
  "ping.error",
  "ping.failed",
  "ping.timeout",
  "ping.late-reply",
  "sim.interrupted",
  "dhcp.pool-exhausted",
  "dhcp.gave-up",
  "dhcp.nak-sent",
  "dhcp.nak-received",
  "dhcp.expired",
  "dns.no-server",
  "dns.send-failed",
  "dns.name-error-sent",
  "dns.name-error",
  "dns.gave-up",
  "ping.unresolved",
  "rip.route-unreachable",
  "rip.ignored",
  "ospf.hello-mismatch",
  "vrrp.not-accepted",
  "vrrp.ignored",
  "tcp.reset",
  "app.refused",
  "app.unreachable",
  "app.timeout",
  "app.failed",
  "app.unresolved",
  "lag.unavailable",
  "serial.down",
  "fw.local-denied",
  "fw.no-session",
  "fw.deny",
  "fw.reject",
  "bgp.notification-sent",
  "bgp.notification-received",
  "phone.no-dial-tone",
  "phone.line-lost",
  "call.unknown-number",
  "call.line-lost",
  "eth.queue-drop",
]);

export function isLossOrError(entry: TraceEntry): boolean {
  switch (entry.code) {
    case "ping.done":
      return typeof entry.params["lost"] === "number" && entry.params["lost"] > 0;
    case "command.link-down":
      return entry.params["changed"] !== false;
    default:
      return LOSS_OR_ERROR_CODES.has(entry.code);
  }
}

export function icmpText(type: string | null, code: number | null): string {
  const key = `${type ?? ""}-${String(code ?? "")}`;
  return key in t.icmp ? t.icmp[key as keyof typeof t.icmp] : fill(t.icmp.other, { type: type ?? "?", code: code ?? "?" });
}

function failureText(reason: unknown): string {
  return typeof reason === "string" && reason in t.failures ? t.failures[reason as keyof typeof t.failures] : String(reason);
}

const MAC_PATTERN = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/;
const TIME_PARAMS = new Set(["expiresAt", "renewAt", "arrival", "departure", "until", "garbageAt"]);
const DURATION_PARAMS = new Set(["rtt", "waited", "minRtt", "maxRtt", "avgRtt"]);

export type ExplanationLevel = "beginner" | "technical";

/** Valeurs dérivées des traces de haute disponibilité : rôle, sessions recopiées, cause d'une élection. */
function haValues(params: TraceParams): Record<string, string> {
  const values: Record<string, string> = {};
  const role = params["role"];
  if (role === "init" || role === "active" || role === "passive") values["roleText"] = t.haRoles[role];
  values["sessionsText"] = typeof params["sessions"] === "number" ? fill(t.haSessions, { count: params["sessions"] }) : "";
  const reason = params["reason"];
  if (typeof reason === "string" && reason in t.haReasons) {
    values["reasonText"] = fill(t.haReasons[reason as keyof typeof t.haReasons], { priority: String(params["priority"] ?? ""), peerPriority: String(params["peerPriority"] ?? "") });
  }
  return values;
}

/** SPI en hexadécimal, comme dans les outils d'administration. */
export function spiText(spi: number): string {
  return `0x${spi.toString(16).padStart(8, "0")}`;
}

type IkeType = keyof typeof t.ikeTexts;
type IkeReason = keyof typeof t.ikeReasons;

/** Valeurs dérivées des traces VPN : type de message, cause d'un refus, SPI, rôle, état. */
function vpnValues(params: TraceParams, code: string): Record<string, string> {
  const values: Record<string, string> = {};
  const reasonParam = params["reason"];
  if (code === "vpn.client-down" && (reasonParam === "dpd" || reasonParam === "local")) values["reasonText"] = t.vpnClientDown[reasonParam];
  if (code === "vpn.client-removed" && (reasonParam === "dpd" || reasonParam === "delete")) values["reasonText"] = t.vpnClientRemoved[reasonParam];
  const reason = typeof params["reason"] === "string" && params["reason"] in t.ikeReasons ? (params["reason"] as IkeReason) : null;
  if (reason) {
    values["reasonText"] = t.ikeReasons[reason];
    values["reasonTechnical"] = t.ikeReasonsTechnical[reason];
    values["notifyText"] = t.ikeNotify[reason];
  }
  if (typeof params["type"] === "string" && params["type"] in t.ikeTexts) {
    const type = params["type"] as IkeType;
    values["ikeText"] = fill(t.ikeTexts[type], { reasonText: values["reasonText"] ?? "" });
    values["ikeTechnical"] = fill(t.ikeTechnical[type], { notifyText: values["notifyText"] ?? "" });
  }
  values["tunnelText"] = params["remote"] === true ? t.vpnRemoteAccess : typeof params["tunnel"] === "string" ? fill(t.vpnTunnel, { tunnel: params["tunnel"] }) : t.vpnNoTunnel;
  for (const key of ["spi", "inboundSpi", "outboundSpi"]) {
    const value = params[key];
    if (typeof value === "number") values[`${key}Text`] = spiText(value);
  }
  if (params["role"] === "initiator" || params["role"] === "responder") values["roleText"] = t.vpnRoles[params["role"]];
  const status = params["status"];
  if (typeof status === "string" && status in t.vpnStatuses) values["statusText"] = t.vpnStatuses[status as keyof typeof t.vpnStatuses];
  return values;
}

function templateKey(entry: TraceEntry): keyof typeof messages.trace {
  const params = entry.params;
  // Accès distant : variante dédiée quand elle existe (le texte ne parle plus d'un tunnel nommé).
  if (params["remote"] === true && `${entry.code}.remote` in messages.trace) return `${entry.code}.remote` as keyof typeof messages.trace;
  switch (entry.code) {
    case "wifi.key-checked":
      return params["ok"] === false ? "wifi.key-checked.failed" : entry.code;
    case "wifi.auth-checked":
      return params["accepted"] === false ? "wifi.auth-checked.rejected" : entry.code;
    case "wifi.policy-blocked":
      return params["action"] === "reset" ? "wifi.policy-blocked.reset" : entry.code;
    case "call.busy":
      return params["own"] === true ? "call.busy.own" : entry.code;
    case "sip.sent":
      return typeof params["attempt"] === "number" && params["attempt"] > 1 ? "sip.sent.retry" : entry.code;
    case "sip.busy":
      return params["side"] === "phone" ? "sip.busy.phone" : entry.code;
    case "eth.queue-drop":
      return params["voice"] === true ? (params["priority"] === true ? "eth.queue-drop.voice-priority" : "eth.queue-drop.voice") : entry.code;
    case "call.line-lost":
      return params["connected"] === true ? entry.code : params["side"] === "callee" ? "call.line-lost.callee" : "call.line-lost.caller";
    case "command.link-down":
    case "command.link-up":
      return params["changed"] === false ? `${entry.code}.unchanged` : entry.code;
    case "ip.route":
    case "ip.forward":
      return `${entry.code}.${params["nextHop"] === null ? "direct" : "via"}`;
    case "eth.transmit":
      return typeof params["vlan"] === "number" ? "eth.transmit.tagged" : entry.code;
    case "stp.discarded":
    case "stp.port-state": {
      if (entry.code === "stp.port-state" && params["rapid"] === true) return "stp.port-state.rapid";
      const key = `${entry.code}.${String(params["state"])}`;
      return key in messages.trace ? (key as keyof typeof messages.trace) : `${entry.code}.blocking`;
    }
    case "stp.topology-change":
      return params["rootPort"] === "" ? "stp.topology-change.root" : entry.code;
    // VLAN autre que le VLAN 1 : la phrase précise le domaine de diffusion.
    case "switch.learn":
    case "switch.forward":
    case "switch.flood-broadcast":
    case "switch.flood-multicast":
    case "switch.flood-unknown":
      return typeof params["vlan"] === "number" && params["vlan"] !== 1 ? `${entry.code}.vlan` : entry.code;
    case "command.nslookup":
      return params["server"] === null ? "command.nslookup.no-server" : entry.code;
    case "rip.route-unreachable":
      return params["nextHop"] === null ? "rip.route-unreachable.local" : entry.code;
    case "tcp.reset":
      return params["direction"] === "received" ? "tcp.reset.received" : entry.code;
    case "app.sent":
    case "app.connected":
    case "app.refused":
      return params["protocol"] === "udp" ? `${entry.code}.udp` : entry.code;
    case "fw.blocked":
      return params["action"] === "reset" ? "fw.blocked.reset" : entry.code;
    case "ha.role":
      return params["to"] === "passive" ? "ha.role.passive" : entry.code;
    case "ha.priority":
      return params["effective"] === 0 ? "ha.priority.down" : entry.code;
    case "vpn.esp-dropped":
      return params["reason"] === "selectors" ? "vpn.esp-dropped.selectors" : params["reason"] === "not-endpoint" ? "vpn.esp-dropped.not-endpoint" : entry.code;
    case "sdwan.switch":
      return params["to"] === null ? "sdwan.switch.none" : params["from"] === null ? "sdwan.switch.restored" : entry.code;
    case "web.response-received":
      return typeof params["blockedBy"] === "string" ? "web.response-received.blocked" : entry.code;
    case "fw.deny":
      return params["reason"] === "implicit" ? "fw.deny.implicit" : params["reason"] === "no-zone" ? "fw.deny.no-zone" : params["reason"] === "nat-exhausted" ? "fw.deny.nat-exhausted" : entry.code;
    case "bgp.update-sent":
      return params["announced"] === 0 ? "bgp.update-sent.withdraw" : entry.code;
    case "bgp.best-path":
      return params["local"] === true ? "bgp.best-path.local" : entry.code;
    case "vrrp.state":
      return params["to"] === "master" ? "vrrp.state.master" : params["to"] === "backup" ? "vrrp.state.backup" : "vrrp.state.initialize";
    case "ospf.hello-received":
      return params["listed"] === true ? "ospf.hello-received.listed" : entry.code;
    case "ospf.dd-sent":
      return typeof params["retransmission"] === "number" ? "ospf.dd-sent.retransmission" : entry.code;
    case "ospf.lsa-originated":
      if (params["refresh"] === true) return "ospf.lsa-originated.refresh";
      return params["lsaType"] === "network" ? "ospf.lsa-originated.network" : params["lsaType"] === "summary" ? "ospf.lsa-originated.summary" : entry.code;
    case "ospf.route-added":
      return params["inter"] === true ? "ospf.route-added.inter" : entry.code;
    case "ospf.lsa-flushed":
      return params["neighbor"] === null ? "ospf.lsa-flushed.own" : entry.code;
    case "ip.no-route": {
      const key = `ip.no-route.${String(params["reason"])}`;
      return key in messages.trace ? (key as keyof typeof messages.trace) : "ip.no-route.no-match";
    }
    default:
      return entry.code;
  }
}

/** Watts au format français (virgule décimale). */
export function formatWatts(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

/** Textes dérivés des traces PoE : puissances et cause d'un refus ou d'une extinction. */
function poeValues(params: TraceEntry["params"], names: NameIndex): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of ["demandW", "usedW", "budgetW"]) {
    const value = params[key];
    if (typeof value === "number") values[key] = formatWatts(value);
  }
  const reason = params["reason"];
  if (typeof reason === "string" && reason in messages.poe.reasons) {
    values["reasonText"] = fill(messages.poe.reasons[reason as keyof typeof messages.poe.reasons], {
      device: typeof params["toDeviceId"] === "string" ? names.device(params["toDeviceId"]) : "",
      port: typeof params["toPortId"] === "string" ? params["toPortId"] : "",
      used: values["usedW"] ?? "",
      budget: values["budgetW"] ?? "",
      demand: values["demandW"] ?? "",
    });
  }
  return values;
}

/** Textes dérivés des traces Wi-Fi : sécurité, cause, identité et portail captif. */
function wifiValues(params: TraceEntry["params"], code: string): Record<string, string> {
  const w = messages.wifi;
  const values: Record<string, string> = {};
  const security = params["security"];
  if (typeof security === "string" && security in w.securities) values["securityText"] = w.securities[security as keyof typeof w.securities];
  const reason = params["reason"];
  if (code === "wifi.auth-checked" && typeof reason === "string" && reason in w.authReasons) values["reasonText"] = w.authReasons[reason as keyof typeof w.authReasons];
  else if (typeof reason === "string" && reason in w.reasons) values["reasonText"] = w.reasons[reason as keyof typeof w.reasons];
  values["identityText"] = typeof params["identity"] === "string" ? fill(w.identityText, { identity: params["identity"] }) : "";
  values["portalText"] = params["portal"] === true ? w.portalText : "";
  const category = params["category"];
  if (typeof category === "string" && category in messages.firewall.categories) values["categoryText"] = messages.firewall.categories[category as keyof typeof messages.firewall.categories];
  values["limitText"] = typeof params["limitMbps"] === "number" ? fill(w.limitText, { limit: params["limitMbps"] }) : "";
  return values;
}

/** Gabarit technique : même clé que le niveau débutant, sauf bilan sans réponse. */
function technicalTemplate(entry: TraceEntry): string {
  if (entry.code === "ping.done" && entry.params["received"] === 0) return messages.traceTechnical["ping.done.none"];
  return messages.traceTechnical[templateKey(entry)];
}

/**
 * Phrase française expliquant une décision du moteur, au niveau débutant
 * (ce qui se passe) ou technique (mécanisme, valeurs, référence).
 */
export function formatTrace(entry: TraceEntry, names: NameIndex, level: ExplanationLevel = "beginner"): string {
  const values: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(entry.params)) {
    if (value === null) continue;
    if (typeof value === "string" && MAC_PATTERN.test(value)) values[key] = names.mac(value);
    else if (typeof value === "number" && TIME_PARAMS.has(key)) values[key] = formatSimTime(value);
    else if (typeof value === "number" && DURATION_PARAMS.has(key)) values[key] = formatDuration(value);
    else values[key] = typeof value === "boolean" ? String(value) : value;
  }
  values["device"] = entry.deviceId ? names.device(entry.deviceId) : "";
  // Port TCP ou UDP (nombre) d'une trace applicative ou BGP ; sinon interface où la décision est prise.
  values["port"] = typeof entry.params["port"] === "number" ? entry.params["port"] : (entry.portId ?? "");
  const params = entry.params;
  if (typeof params["toDeviceId"] === "string") values["toDevice"] = names.device(params["toDeviceId"]);
  if (typeof params["rootDeviceId"] === "string") values["root"] = names.device(params["rootDeviceId"]);
  if (typeof params["role"] === "string" && params["role"] in t.stpRoles) values["role"] = t.stpRoles[params["role"] as keyof typeof t.stpRoles];
  if (typeof params["linkId"] === "string") values["link"] = names.link(params["linkId"]);
  if (params["outPorts"] === "") values["outPorts"] = messages.traceLabels.nobody;
  if (typeof params["type"] === "string") values["icmp"] = icmpText(params["type"], typeof params["code"] === "number" ? params["code"] : null);
  if (entry.code === "traceroute.local-failure" || entry.code === "ping.failed" || entry.code === "app.failed") values["failure"] = failureText(params["reason"]);
  if (entry.code === "dns.send-failed" || entry.code === "ping.unresolved" || entry.code === "app.unresolved") values["reasonText"] = dnsStatusText(params["reason"]);
  if (typeof params["protocol"] === "string") values["protocolText"] = params["protocol"].toUpperCase();
  if (entry.code.startsWith("fw.") || entry.code.startsWith("web.")) Object.assign(values, firewallValues(params));
  if (entry.code.startsWith("vpn.") || entry.code.startsWith("command.vpn-")) Object.assign(values, vpnValues(params, entry.code));
  if (entry.code.startsWith("ha.")) Object.assign(values, haValues(params));
  if (entry.code.startsWith("cloud.")) {
    values["versionText"] = typeof params["version"] === "string" ? fill(t.cloudVersionKnown, { version: params["version"] }) : t.cloudVersionNone;
    values["claimedText"] = params["claimed"] === true ? t.cloudClaimed : t.cloudUnclaimed;
    values["ssidsText"] = typeof params["ssids"] === "number" ? fill(t.cloudSsidsText, { count: params["ssids"] }) : "";
  }
  if (entry.code.startsWith("wifi.") || entry.code.startsWith("command.wifi-")) Object.assign(values, wifiValues(params, entry.code));
  if (entry.code.startsWith("poe.")) Object.assign(values, poeValues(params, names));
  if (entry.code.startsWith("phy.") || entry.code === "dsl.sync") Object.assign(values, phyValues(params));
  if (entry.code === "dsl.sync") Object.assign(values, dslTraceValues(params));
  if (entry.code.startsWith("phone.") || entry.code.startsWith("call.")) Object.assign(values, telephonyValues(entry.code, params, names));
  if (entry.code.startsWith("sip.")) Object.assign(values, sipValues(params));
  if (entry.code.startsWith("rtp.") || entry.code.startsWith("traffic.")) Object.assign(values, qualityValues(params));
  if (entry.code.startsWith("module.") && typeof params["module"] === "string" && isModuleId(params["module"])) values["moduleText"] = messages.modules[params["module"]];
  if (entry.code === "sdwan.switch") {
    values["flushedText"] = typeof params["flushed"] === "number" && params["flushed"] > 0 ? fill(t.sdwanFlushed, { count: params["flushed"] }) : "";
  }
  if (entry.code === "app.sent") values["retryText"] = typeof params["attempt"] === "number" && params["attempt"] > 1 ? fill(t.connectRetry, { attempt: params["attempt"] }) : "";
  if (entry.code === "dns.ignored" && typeof params["reason"] === "string" && params["reason"] in t.dnsIgnored) {
    values["reasonText"] = t.dnsIgnored[params["reason"] as keyof typeof t.dnsIgnored];
  }
  const ripReasons = entry.code === "rip.response-sent" ? t.ripReasons : entry.code === "rip.route-unreachable" ? t.ripUnreachable : entry.code === "rip.ignored" ? t.ripIgnored : null;
  if (ripReasons && typeof params["reason"] === "string" && params["reason"] in ripReasons) {
    values["reasonText"] = ripReasons[params["reason"] as keyof typeof ripReasons];
  }
  if (entry.code.startsWith("ospf.")) Object.assign(values, ospfValues(params, names, entry.code));
  if (entry.code.startsWith("bgp.") || entry.code.startsWith("tcp.")) {
    values["fromText"] = label(t.bgpStates, params["from"]);
    values["toText"] = label(t.bgpStates, params["to"]);
    values["eventText"] = label(t.bgpEvents, params["event"]);
    values["errorText"] = label(t.bgpErrors, params["error"]);
    if (entry.code === "tcp.reset") values["reasonText"] = label(t.tcpResetReasons, params["reason"]);
  }
  if (entry.code.startsWith("vrrp.")) {
    values["fromText"] = label(t.vrrpStates, params["from"]);
    values["causeText"] = label(t.vrrpCauses, params["cause"]);
    values["reasonText"] = label(t.vrrpIgnored, params["reason"]);
    if (typeof params["state"] === "string") values["state"] = label(t.vrrpStates, params["state"]);
  }
  if (typeof params["routeKind"] === "string" && params["routeKind"] in messages.traceLabels.routeKinds) {
    values["routeKind"] = messages.traceLabels.routeKinds[params["routeKind"] as keyof typeof messages.traceLabels.routeKinds];
  }
  if (entry.code === "sim.interrupted") {
    values["limit"] = limitText(params);
    if (typeof params["pendingEvents"] === "number") values["pendingEvents"] = params["pendingEvents"].toLocaleString("fr-FR");
  }
  const template: string = level === "technical" ? technicalTemplate(entry) : messages.trace[templateKey(entry)];
  return fill(template, values);
}

/** Libellés des décisions du pare-feu : zones, sens, état de session, cause d'un refus hors session. */
function firewallValues(params: TraceParams): Record<string, string> {
  const f = messages.firewall;
  const zone = (value: unknown) => (typeof value === "string" ? label(f.zones, value) : f.zoneNone);
  return {
    fromZoneText: zone(params["fromZone"]),
    toZoneText: zone(params["toZone"]),
    directionText: label(f.runtime.directions, params["direction"]),
    stateText: label(f.runtime.states, params["state"]),
    portText: typeof params["port"] === "number" ? fill(f.runtime.port, { port: params["port"] }) : "",
    mappedPortText: typeof params["mappedPort"] === "number" ? fill(f.runtime.port, { port: params["mappedPort"] }) : "",
    sourcePortText: typeof params["sourcePort"] === "number" ? fill(f.runtime.port, { port: params["sourcePort"] }) : "",
    natSourcePortText: typeof params["natSourcePort"] === "number" ? fill(f.runtime.port, { port: params["natSourcePort"] }) : "",
    natText: params["pool"] === "interface" ? f.runtime.natInterface : fill(f.runtime.natPool, { name: typeof params["pool"] === "string" ? params["pool"] : "" }),
    scheduleText: typeof params["outOfSchedule"] === "number" ? fill(f.runtime.outOfSchedule, { id: params["outOfSchedule"] }) : "",
    translatedText: params["translated"] === true ? f.runtime.translated : "",
    categoryText: label(f.categories, params["category"]),
    applicationText: label(f.applications, params["application"]),
    reasonText: typeof params["reason"] === "string" && params["reason"] in f.blockReasons ? label(f.blockReasons, params["reason"]) : label(f.runtime.noSession, params["reason"]),
    detailText: typeof params["detail"] === "string" ? (label(f.categories, params["detail"]) !== params["detail"] ? label(f.categories, params["detail"]) : label(f.applications, params["detail"])) : "",
    schemeText: params["encrypted"] === true ? "HTTPS" : "HTTP",
    pathText:
      typeof params["path"] === "string"
        ? fill(params["decrypted"] === true ? f.runtime.pathDecrypted : f.runtime.path, { path: params["path"] })
        : params["encrypted"] === true
          ? f.runtime.pathHidden
          : "",
  };
}

/** Valeur d'une table de libellés, ou la valeur brute si elle n'y figure pas. */
function label(table: Readonly<Record<string, string>>, value: unknown): string {
  return typeof value === "string" ? (table[value] ?? value) : "";
}

/** Numéro de séquence OSPF (non signé) en hexadécimal : « 0x80000001 ». */
export function ospfSequence(value: number): string {
  return `0x${(value >>> 0).toString(16).padStart(8, "0")}`;
}

/** Valeurs lisibles des paramètres OSPF : états, causes, identifiants de routeur nommés, séquences. */
function ospfValues(params: TraceParams, names: NameIndex, code: TraceCode): Record<string, string | number> {
  const values: Record<string, string | number> = {};
  const routerOf = (value: unknown) => (typeof value === "string" ? names.router(value) : t.ospfNone);
  for (const key of ["neighbor", "routerId", "advertisingRouter"] as const) {
    if (typeof params[key] === "string") values[key] = names.router(params[key]);
  }
  values["drText"] = routerOf(params["dr"]);
  values["bdrText"] = routerOf(params["bdr"]);
  if (typeof params["sequence"] === "number") values["sequence"] = ospfSequence(params["sequence"]);
  const states: Readonly<Record<string, string>> = code === "ospf.interface-state" ? t.ospfInterfaceStates : t.ospfNeighborStates;
  values["fromText"] = label(states, params["from"]);
  values["toText"] = label(states, params["to"]);
  values["eventText"] = label(t.ospfEvents, params["event"]);
  values["causeText"] = label(t.ospfCauses, params["cause"]);
  values["fieldText"] = label(t.ospfMismatch, params["field"]);
  values["lsaTypeText"] = label(t.ospfLsaTypes, params["lsaType"]);
  values["roleText"] = label(t.ospfDdRoles, params["role"]);
  const reasons: Readonly<Record<string, string>> = code === "ospf.hello-sent" ? t.ospfHelloReasons : code === "ospf.lsu-sent" ? t.ospfLsuReasons : t.ospfIgnored;
  values["reasonText"] = label(reasons, params["reason"]);
  const bit = (key: string) => (params[key] === true ? 1 : 0);
  values["flagsText"] = fill(t.values.ospfFlags, { init: bit("init"), more: bit("more"), master: bit("master") });
  return values;
}

/** Libellé d'un échange : « écho n° 2 du ping 1 » ou « ping 1 ». */
export function formatExchange(exchange: string): string {
  const dhcp = /^dhcp-(\d+)$/.exec(exchange);
  if (dhcp) return fill(t.exchangeDhcp, { session: dhcp[1] ?? "" });
  const dns = /^dns-(\d+)$/.exec(exchange);
  if (dns) return fill(t.exchangeDns, { session: dns[1] ?? "" });
  const rip = /^rip-(\d+)$/.exec(exchange);
  if (rip) return fill(t.exchangeRip, { session: rip[1] ?? "" });
  const ospf = /^ospf-(\d+)$/.exec(exchange);
  if (ospf) return fill(t.exchangeOspf, { session: ospf[1] ?? "" });
  const vrrp = /^vrrp-(\d+)$/.exec(exchange);
  if (vrrp) return fill(t.exchangeVrrp, { session: vrrp[1] ?? "" });
  const bgp = /^bgp-(\d+)$/.exec(exchange);
  if (bgp) return fill(t.exchangeBgp, { session: bgp[1] ?? "" });
  const attempt = /^conn-(\d+)#(\d+)$/.exec(exchange);
  if (attempt) return fill(t.exchangeConnectionAttempt, { session: attempt[1] ?? "", attempt: attempt[2] ?? "" });
  const connection = /^conn-(\d+)$/.exec(exchange);
  if (connection) return fill(t.exchangeConnection, { session: connection[1] ?? "" });
  const probe = /^traceroute-(\d+)(?:#(\d+))?$/.exec(exchange);
  if (probe) {
    return probe[2]
      ? fill(t.exchangeTracerouteProbe, { session: probe[1] ?? "", sequence: probe[2] })
      : fill(t.exchangeTraceroute, { session: probe[1] ?? "" });
  }
  const echo = /^ping-(\d+)#(\d+)$/.exec(exchange);
  if (echo) return fill(t.exchangeEcho, { session: echo[1] ?? "", sequence: echo[2] ?? "" });
  const session = /^ping-(\d+)$/.exec(exchange);
  return session ? fill(t.exchangePing, { session: session[1] ?? "" }) : exchange;
}

export interface PduLayer {
  readonly id: "ethernet" | "arp" | "ipv4" | "ipv6" | "icmp" | "quoted" | "udp" | "dhcp" | "dns" | "rip" | "ospf" | "vrrp" | "tcp" | "bgp" | "app" | "http" | "ike" | "esp" | "ha" | "cloud" | "sip" | "rtp" | "load";
  readonly title: string;
  readonly osi: string;
  readonly fields: ReadonlyArray<readonly [label: string, value: string]>;
}

/**
 * Couches d'une unité de données, de la plus basse à la plus haute, avec les
 * seuls champs modélisés par le moteur (docs/protocols/README.md).
 */
export function pduLayers(pdu: Pdu, names: NameIndex): PduLayer[] {
  const f = t.fields;
  const v = t.values;
  const layer = (id: PduLayer["id"], fields: PduLayer["fields"]): PduLayer => ({ id, title: t.layers[id].title, osi: t.layers[id].osi, fields });
  switch (pdu.kind) {
    case "ethernet":
      return [
        layer("ethernet", [
          [f.macSource, names.mac(pdu.source)],
          [f.macDestination, names.mac(pdu.destination)],
          // Étiquette 802.1Q présente seulement sur une trame étiquetée (trunk, sous-interface).
          ...(pdu.vlan === undefined ? [] : [[f.vlanTag, fill(v.vlanTag, { vlan: pdu.vlan })] as const]),
          [f.etherType, pdu.payload.kind === "arp" ? v.etherTypeArp : pdu.payload.kind === "ipv6" ? "0x86DD (IPv6)" : v.etherTypeIpv4],
          [f.size, fill(v.bytes, { bytes: frameBytes(pdu) })],
        ]),
        ...pduLayers(pdu.payload, names),
      ];
    case "arp":
      return [
        layer("arp", [
          [f.operation, pdu.operation === "request" ? v.arpRequest : v.arpReply],
          [f.senderMac, names.mac(pdu.senderMac)],
          [f.senderIp, pdu.senderIp],
          [f.targetMac, names.mac(pdu.targetMac)],
          [f.targetIp, pdu.targetIp],
        ]),
      ];
    case "ipv6":
      return [layer("ipv6", [
        [f.senderIp, pdu.source],
        [f.targetIp, pdu.destination],
        ["Hop Limit", String(pdu.hopLimit)],
        [f.operation, pdu.message.type],
        ...(pdu.message.type === "ospfv3-hello" ? [["Router ID", pdu.message.routerId] as const, ["Area", String(pdu.message.area)] as const] : []),
        ...(pdu.message.type === "router-advertisement"
          ? [[f.ipv6RaPrefix, pdu.message.prefix + "/64"] as const, [f.ipv6RaLifetime, fill(v.ipv6Lifetime, { seconds: pdu.message.lifetime })] as const]
          : []),
        ...(pdu.message.type === "dad-solicit" ? [[f.ipv6DadTarget, pdu.message.address] as const] : []),
        ...(pdu.message.type === "dhcpv6" ? [
          [f.type, pdu.message.operation.toUpperCase()] as const,
          [f.transaction, String(pdu.message.transaction)] as const,
          [f.dhcpv6Client, pdu.message.clientId] as const,
          [f.dhcpv6Server, pdu.message.serverId ?? "—"] as const,
          [f.yourIp, pdu.message.address ?? "—"] as const,
          [f.sourcePort, pdu.message.operation === "advertise" || pdu.message.operation === "reply" ? "547" : "546"] as const,
          [f.destinationPort, pdu.message.operation === "advertise" || pdu.message.operation === "reply" ? "546" : "547"] as const,
        ] : []),
        ...("target" in pdu.message ? [[f.targetIp, pdu.message.target] as const] : []),
      ])];
    case "ipv4":
      return [
        layer("ipv4", [
          [f.ipSource, pdu.source],
          [f.ipDestination, pdu.destination],
          [f.ttl, String(pdu.ttl)],
          [f.identification, String(pdu.identification)],
          // Champ DS (v42) : affiché seulement s'il est marqué.
          ...(pdu.dscp === undefined || pdu.dscp === 0 ? [] : [[f.dscp, pdu.dscp === 46 ? v.dscpEf : pdu.dscp === 40 ? v.dscpCs5 : fill(v.dscpOther, { value: pdu.dscp })] as const]),
          [f.protocol, { udp: v.protocolUdp, tcp: v.protocolTcp, ospf: v.protocolOspf, vrrp: v.protocolVrrp, icmp: v.protocolIcmp, esp: v.protocolEsp }[pdu.payload.kind]],
        ]),
        ...pduLayers(pdu.payload, names),
      ];
    case "udp":
      return [layer("udp", [[f.sourcePort, String(pdu.sourcePort)], [f.destinationPort, String(pdu.destinationPort)]]), ...pduLayers(pdu.payload, names)];
    case "dhcp": {
      const options = pdu.options;
      return [layer("dhcp", [
        [f.type, t.dhcpMessages[pdu.type]], [f.transaction, String(pdu.xid)],
        [f.broadcastFlag, pdu.broadcast ? v.yes : v.no], [f.clientIp, pdu.clientIp],
        [f.yourIp, pdu.yourIp], [f.clientMac, names.mac(pdu.clientMac)],
        ...(pdu.relayIp ? [[f.relayIp, pdu.relayIp] as const] : []),
        ...([[f.serverId, options.serverId], [f.requestedIp, options.requestedIp], [f.subnetMask, options.subnetMask], [f.router, options.router], [f.lease, options.leaseSeconds]] as const)
          .flatMap(([label, value]) => value === null ? [] : [[label, String(value)] as const]),
      ])];
    }
    case "ospf":
      return [layer("ospf", ospfFields(pdu, names))];
    case "tcp":
      return [
        layer("tcp", [
          [f.sourcePort, String(pdu.sourcePort)],
          [f.destinationPort, String(pdu.destinationPort)],
          [f.tcpSequence, String(pdu.sequence)],
          [f.tcpAcknowledgment, String(pdu.acknowledgment)],
          [f.tcpFlags, fill(v.tcpFlags, { syn: pdu.flags.syn ? 1 : 0, ack: pdu.flags.ack ? 1 : 0, fin: pdu.flags.fin ? 1 : 0, rst: pdu.flags.rst ? 1 : 0 })],
        ]),
        ...(pdu.payload ? pduLayers(pdu.payload, names) : []),
      ];
    case "bgp": {
      const prefixes = (list: ReadonlyArray<{ readonly address: string; readonly prefixLength: number }>) =>
        list.length === 0 ? v.bgpNone : list.map((item) => `${item.address}/${String(item.prefixLength)}`).join(", ");
      const fields: Array<readonly [string, string]> = [[f.bgpType, v.bgpTypes[pdu.type]]];
      if (pdu.type === "open") {
        fields.push([f.bgpVersion, String(pdu.version)], [f.bgpMyAs, String(pdu.myAs)], [f.bgpHoldTime, fill(v.bgpHoldTime, { seconds: pdu.holdTime })], [f.bgpIdentifier, pdu.bgpId]);
      } else if (pdu.type === "update") {
        fields.push([f.bgpWithdrawn, prefixes(pdu.withdrawn)]);
        if (pdu.attributes) {
          fields.push(
            [f.bgpOrigin, v.bgpOriginIgp],
            [f.bgpAsPath, pdu.attributes.asPath.length === 0 ? v.bgpEmptyPath : pdu.attributes.asPath.join(" ")],
            [f.bgpNextHop, pdu.attributes.nextHop],
          );
        }
        fields.push([f.bgpNlri, prefixes(pdu.nlri)]);
      } else if (pdu.type === "notification") {
        fields.push([f.bgpError, t.bgpErrors[pdu.error]]);
      }
      return [layer("bgp", fields)];
    }
    case "http": {
      const firewall = messages.firewall;
      const fields: Array<readonly [string, string]> =
        pdu.type === "request"
          ? [[f.type, pdu.encrypted ? fill(v.httpRequestEncrypted, { host: pdu.host }) : fill(v.httpRequest, { path: pdu.path, host: pdu.host })]]
          : [
              [f.type, fill(v.httpResponse, { status: pdu.status, file: pdu.file ?? "—", bytes: pdu.bytes })],
              ...(pdu.block ? [[f.data, fill(v.httpBlock, { device: pdu.block.device, reason: firewall.blockReasons[pdu.block.reason], detail: pdu.block.detail })] as const] : []),
            ];
      return [layer("http", [...fields, [f.protocol, pdu.encrypted ? v.httpEncrypted : v.httpClear]])];
    }
    case "esp":
      return [
        layer("esp", [
          [f.espSpi, fill(v.espSpi, { hex: spiText(pdu.spi).slice(2), decimal: pdu.spi })],
          [f.espSequence, String(pdu.sequence)],
          [f.espProtection, v.espProtection],
          [f.espInner, fill(v.espInner, { source: pdu.inner.source, destination: pdu.inner.destination })],
        ]),
        ...pduLayers(pdu.inner, names),
      ];
    case "cloud":
      return [
        layer("cloud", [
          [f.cloudType, t.cloudTypes[pdu.type]],
          [f.cloudSerial, pdu.serial],
          ...(pdu.model === null ? [] : [[f.cloudModel, pdu.model] as const]),
          [f.cloudVersion, pdu.version ?? v.ikeNone],
          ...(pdu.managementAddress === null ? [] : [[f.cloudManagement, pdu.managementAddress] as const]),
          ...(pdu.site === null ? [] : [[f.cloudSite, pdu.site] as const]),
          ...(pdu.ports === null ? [] : [[f.cloudPorts, pdu.ports.length === 0 ? v.ikeNone : pdu.ports.map((item) => `${item.port} : ${item.switchport.mode === "access" ? fill(t.cloudAccess, { vlan: item.switchport.vlan }) : fill(t.cloudTrunk, { native: item.switchport.nativeVlan })}`).join(", ")] as const]),
          ...(pdu.ssids === undefined
            ? []
            : [[f.cloudSsids, pdu.ssids.length === 0 ? v.ikeNone : pdu.ssids.map((ssid) => `${ssid.name} (${messages.wifi.securities[ssid.security]}, VLAN ${String(ssid.vlan)}${ssid.policy ? `, politique ${ssid.policy.name}` : ""})`).join(", ")] as const]),
          ...(pdu.clients === undefined ? [] : [[f.cloudClients, pdu.clients.length === 0 ? v.ikeNone : pdu.clients.map((client) => `${names.mac(client.mac)} · ${client.ssid}`).join(", ")] as const]),
          ...(pdu.auth === undefined ? [] : [[f.cloudAuth, `${pdu.auth.identity} · ${names.mac(pdu.auth.client)}`] as const]),
          ...(pdu.firmware === undefined ? [] : [[f.cloudFirmware, pdu.firmware] as const]),
          ...(pdu.portsUp === undefined ? [] : [[f.cloudPortsUp, pdu.portsUp.length === 0 ? v.ikeNone : pdu.portsUp.join(", ")] as const]),
          ...(pdu.disabledPorts === undefined ? [] : [[f.cloudDisabled, pdu.disabledPorts.length === 0 ? v.ikeNone : pdu.disabledPorts.join(", ")] as const]),
          ...(pdu.poeOff === undefined ? [] : [[f.cloudPoeOff, pdu.poeOff.length === 0 ? v.ikeNone : pdu.poeOff.join(", ")] as const]),
        ]),
      ];
    case "rtp":
      return [
        layer("rtp", [
          [f.rtpPayloadType, v.rtpPcmu],
          [f.rtpSequence, String(pdu.sequence)],
          [f.rtpTimestamp, String(pdu.timestamp)],
          [f.rtpSsrc, String(pdu.ssrc)],
          [f.rtpPayload, fill(v.rtpPayload, { bytes: pdu.payloadBytes })],
        ]),
      ];
    case "load":
      return [layer("load", [[f.loadSequence, String(pdu.sequence + 1)], [f.data, fill(v.bytes, { bytes: pdu.dataLength })]])];
    case "sip":
      return [
        layer("sip", [
          [f.sipStart, pdu.method === null ? `SIP/2.0 ${sipLabel(pdu)}` : `${pdu.method} ${pdu.requestUri ?? ""} SIP/2.0`],
          [f.sipVia, `SIP/2.0/UDP ${pdu.via.address}:5060;branch=${pdu.via.branch}`],
          [f.sipFrom, `<${pdu.from.uri}>;tag=${pdu.from.tag}`],
          [f.sipTo, `<${pdu.to.uri}>${pdu.to.tag === null ? "" : `;tag=${pdu.to.tag}`}`],
          [f.sipCallId, pdu.callId],
          [f.sipCseq, `${String(pdu.cseq.sequence)} ${pdu.cseq.method}`],
          ...(pdu.contact === null ? [] : [[f.sipContact, `<${pdu.contact}>`] as const]),
          ...(pdu.expires === null ? [] : [[f.sipExpires, fill(v.sipExpires, { seconds: pdu.expires })] as const]),
          [f.sipSdp, pdu.sdpAddress === null ? v.ikeNone : fill(v.sipSdp, { address: pdu.sdpAddress, port: SIP_RTP_PORT })],
          [f.sipSize, fill(v.bytes, { bytes: sipBytes(pdu) })],
        ]),
      ];
    case "ha":
      return [
        layer("ha", [
          [f.haGroup, String(pdu.group)],
          [f.haPriority, String(pdu.priority)],
          [f.haRole, t.haRoles[pdu.role]],
          [f.haSerial, names.mac(pdu.serial)],
          [f.haSessions, pdu.sessions === null ? v.ikeNone : String(pdu.sessions.length)],
        ]),
      ];
    case "ike": {
      const reason = pdu.reason;
      return [
        layer("ike", [
          [f.ikeExchange, fill(t.ikeTechnical[pdu.type], { notifyText: reason === null ? "" : t.ikeNotify[reason] })],
          [f.ikeMessageId, String(pdu.messageId)],
          [f.ikeKey, pdu.keyId === null ? v.ikeNone : fill(v.ikeKey, { key: pdu.keyId })],
          [f.ikeSelectors, pdu.localNetworks.length === 0 ? v.ikeNone : fill(v.ikeSelectors, { local: pdu.localNetworks.join(", "), remote: pdu.remoteNetworks.join(", ") })],
          [f.ikeSpi, pdu.spi === null ? v.ikeNone : spiText(pdu.spi)],
          ...(reason === null ? [] : [[f.ikeNotify, t.ikeNotify[reason]] as const]),
        ]),
      ];
    }
    case "app": {
      const fields: Array<readonly [string, string]> = [[f.type, pdu.type === "request" ? v.appRequest : v.appResponse]];
      if (pdu.ntp) {
        fields.push([f.data, fill(v.bytes, { bytes: pdu.dataLength })], [v.ntpClientTime, String(pdu.ntp.origin)]);
        if (pdu.ntp.receive !== undefined) fields.push([v.ntpReceiveTime, String(pdu.ntp.receive)]);
        if (pdu.ntp.transmit !== undefined) fields.push([v.ntpTransmitTime, String(pdu.ntp.transmit)]);
      } else if (pdu.snmp) {
        fields.push([v.snmpRequestId, String(pdu.snmp.requestId)], [v.snmpOid, pdu.snmp.oid]);
        if (pdu.snmp.uptimeTicks !== undefined) fields.push([v.snmpUptime, String(pdu.snmp.uptimeTicks)]);
      } else {
        fields.push([f.data, fill(v.data, { bytes: pdu.dataLength })]);
      }
      return [layer("app", fields)];
    }
    case "vrrp":
      return [
        layer("vrrp", [
          [f.vrrpVersion, String(pdu.version)],
          [f.vrrpType, v.vrrpAdvertisement],
          [f.vrrpVrid, String(pdu.vrid)],
          [f.vrrpPriority, pdu.priority === 255 ? fill(v.vrrpOwner, { priority: 255 }) : String(pdu.priority)],
          [f.vrrpInterval, fill(v.vrrpInterval, { centiseconds: pdu.maxAdverInterval, seconds: decimal(pdu.maxAdverInterval / 100, 2) })],
          [f.vrrpAddresses, pdu.addresses.join(", ")],
        ]),
      ];
    case "rip":
      return [
        layer("rip", [
          [f.ripCommand, pdu.command === "request" ? v.ripRequest : v.ripResponse],
          [f.ripVersion, String(pdu.version)],
          ...pdu.entries.map(
            (entry) =>
              [
                f.ripEntry,
                entry.family === "unspecified"
                  ? v.ripWholeTable
                  : fill(v.ripEntry, { network: entry.address, prefix: parsePrefixOrMask(entry.mask) ?? entry.mask, metric: entry.metric, nextHop: entry.nextHop }),
              ] as const,
          ),
        ]),
      ];
    case "dns": {
      const bit = (value: boolean) => (value ? 1 : 0);
      return [
        layer("dns", [
          [f.dnsId, String(pdu.id)],
          [f.dnsDirection, pdu.response ? v.dnsResponse : v.dnsQuery],
          [f.dnsFlags, fill(v.dnsFlags, { aa: bit(pdu.authoritative), rd: bit(pdu.recursionDesired), ra: bit(pdu.recursionAvailable) })],
          [f.rcode, v.dnsRcodes[pdu.rcode]],
          [f.question, fill(v.dnsQuestion, { name: pdu.question.name })],
          ...pdu.answers.map((answer) => [f.answer, fill(v.dnsAnswer, { name: answer.name, address: answer.address, ttl: answer.ttl })] as const),
        ]),
      ];
    }
    case "icmp": {
      if (!isIcmpError(pdu)) {
        return [
          layer("icmp", [
            [f.type, pdu.type === "echo-request" ? v.echoRequest : v.echoReply],
            [f.code, "0"],
            [f.identifier, String(pdu.identifier)],
            [f.sequence, String(pdu.sequence)],
            [f.data, fill(v.data, { bytes: pdu.dataLength })],
          ]),
        ];
      }
      const quoted = pdu.original;
      const header = quoted.header;
      return [
        layer("icmp", [
          [f.type, pdu.type === "destination-unreachable" ? v.unreachable : v.timeExceeded],
          [f.code, `${String(pdu.code)} (${icmpText(pdu.type, pdu.code)})`],
        ]),
        layer("quoted", [
          [f.ipSource, quoted.source],
          [f.ipDestination, quoted.destination],
          [f.ttl, String(quoted.ttl)],
          [f.identification, String(quoted.identification)],
          header.kind === "icmp"
            ? [f.type, fill(v.echo, { type: header.type === "echo-request" ? v.echoRequest : v.echoReply, identifier: header.identifier, sequence: header.sequence })]
            : header.kind === "udp"
              ? [f.protocol, fill(v.quotedUdp, { source: header.sourcePort, destination: header.destinationPort })]
              : [f.protocol, fill(v.quotedTcp, { source: header.sourcePort, destination: header.destinationPort, sequence: header.sequence })],
        ]),
      ];
    }
  }
}

/** Champs d'un paquet OSPF : en-tête commun, puis corps selon le type (RFC 2328 A.3). */
function ospfFields(pdu: Extract<Pdu, { kind: "ospf" }>, names: NameIndex): Array<readonly [string, string]> {
  const f = t.fields;
  const v = t.values;
  const header = (lsa: { lsaType: "router" | "network" | "summary"; lsId: string; advertisingRouter: string; sequence: number; age: number }) =>
    fill(v.ospfLsaHeader, { type: v.ospfLsaTypes[lsa.lsaType], lsId: lsa.lsId, advertisingRouter: names.router(lsa.advertisingRouter), sequence: ospfSequence(lsa.sequence), age: lsa.age });
  const common: Array<readonly [string, string]> = [
    [f.ospfVersion, String(pdu.version)],
    [f.ospfType, v.ospfTypes[pdu.type]],
    [f.ospfRouterId, names.router(pdu.routerId)],
    [f.ospfArea, pdu.area],
  ];
  const none = (value: string) => (value === "0.0.0.0" ? v.ospfNone : value);
  switch (pdu.type) {
    case "hello":
      return [
        ...common,
        [f.ospfMask, pdu.networkMask],
        [f.ospfTimers, fill(v.ospfTimers, { hello: pdu.helloInterval, dead: pdu.deadInterval })],
        [f.ospfPriority, String(pdu.priority)],
        [f.ospfDr, none(pdu.designatedRouter)],
        [f.ospfBdr, none(pdu.backupRouter)],
        [f.ospfNeighbors, pdu.neighbors.length === 0 ? v.ospfNone : pdu.neighbors.map((id) => names.router(id)).join(", ")],
      ];
    case "dd":
      return [
        ...common,
        [f.ospfMtu, String(pdu.interfaceMtu)],
        [f.ospfFlags, fill(v.ospfFlags, { init: pdu.init ? 1 : 0, more: pdu.more ? 1 : 0, master: pdu.master ? 1 : 0 })],
        [f.ospfSequence, ospfSequence(pdu.sequence)],
        ...pdu.headers.map((item) => [f.ospfHeader, header(item)] as const),
      ];
    case "lsr":
      return [
        ...common,
        ...pdu.requests.map((item) => [f.ospfRequest, fill(v.ospfRequest, { type: v.ospfLsaTypes[item.lsaType], lsId: item.lsId, advertisingRouter: names.router(item.advertisingRouter) })] as const),
      ];
    case "lsu":
      return [
        ...common,
        ...pdu.lsas.flatMap((lsa) => [
          [f.ospfLsa, header(lsa)] as const,
          ...(lsa.lsaType === "summary"
            ? [[f.ospfMask, fill(v.ospfSummary, { mask: lsa.mask, metric: lsa.metric })] as const]
            : lsa.lsaType === "router"
            ? [
                ...(lsa.abr ? [[f.ospfBits, v.ospfBorder] as const] : []),
                ...lsa.links.map((link) => [f.ospfLink, fill(v.ospfLink, { type: v.ospfLinkTypes[link.type], linkId: link.linkId, linkData: link.linkData, metric: link.metric })] as const),
              ]
            : [
                [f.ospfMask, fill(v.ospfNetwork, { mask: lsa.mask })] as const,
                [f.ospfAttached, lsa.attachedRouters.map((id) => names.router(id)).join(", ")] as const,
              ]),
        ]),
      ];
  }
}

function limitText(params: TraceParams): string {
  const code = params["code"];
  const limit = typeof params["limit"] === "number" ? params["limit"].toLocaleString("fr-FR") : "";
  return typeof code === "string" && code in t.limits ? fill(t.limits[code as keyof typeof t.limits], { limit }) : String(code);
}

export function diagnosticText(diagnostic: { code: string; limit: number }): string {
  return limitText({ code: diagnostic.code, limit: diagnostic.limit });
}

/** Message d'erreur d'une commande refusée par le moteur. */
export function formatCommandError(code: HostErrorCode, params: TraceParams): string {
  const values: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) if (typeof value === "string" || typeof value === "number") values[key] = value;
  if (code === "command.wrong-table" && typeof params["table"] === "string") values["table"] = params["table"].toUpperCase();
  if (code === "command.invalid-destination") {
    const reason = params["reason"];
    values["reasonText"] =
      reason === "ipv6-format"
        ? messages.console.ipv6InvalidDestination
        : reason === "format"
        ? messages.commandErrors.format
        : typeof reason === "string" && reason in messages.ipv4Reasons
          ? messages.ipv4Reasons[reason as keyof typeof messages.ipv4Reasons]
          : String(reason);
  }
  return fill(messages.commandErrors[code], values);
}

/** Ligne de résultat d'un écho, à la manière de l'outil ping. */
export function pingAttemptText(attempt: PingAttemptView): string {
  const sequence = attempt.sequence;
  switch (attempt.status) {
    case "pending":
      return fill(t.pingPending, { sequence });
    case "reply":
      return fill(t.pingReply, { sequence, from: attempt.from ?? "", ttl: attempt.ttl ?? "", rtt: formatDuration(attempt.rtt ?? 0) });
    case "timeout":
      return fill(t.pingTimeout, { sequence });
    case "error":
      return fill(t.pingError, { sequence, from: attempt.from ?? "", icmp: icmpText(attempt.errorType, attempt.errorCode) });
    case "failed":
      return fill(t.pingFailed, { sequence, failure: failureText(attempt.failure) });
  }
}

/** Issue d'une résolution DNS, en clair. */
export function dnsStatusText(status: unknown): string {
  return typeof status === "string" && status in t.dnsStatus ? t.dnsStatus[status as DnsLookupStatus] : String(status);
}

export function tracerouteLine(attempt: PingAttemptView): string {
  const trace = t.traceroute;
  const { sequence } = attempt;
  const from = attempt.from ?? "";
  const rtt = formatDuration(attempt.rtt ?? 0);
  switch (attempt.status) {
    case "pending": return fill(trace.pending, { sequence });
    case "reply": return fill(trace.reply, { sequence, from, rtt });
    case "timeout": return fill(trace.timeout, { sequence });
    case "error":
      if (attempt.errorType === "time-exceeded" && attempt.errorCode === 0) return fill(trace.hop, { sequence, from, rtt });
      return fill(trace.error, { sequence, from, reason: icmpText(attempt.errorType, attempt.errorCode) });
    case "failed": return fill(trace.localFailure, { sequence, reason: failureText(attempt.failure) });
  }
}

export function tracerouteSummary(view: PingView): string | null {
  const outcome = tracerouteOutcome(view);
  return outcome === null ? null : t.traceroute[outcome];
}

/** Résolution d'un ping par nom terminée sans adresse : aucun écho n'est envoyé. */
export function pingUnresolved(view: PingView): boolean {
  return view.resolution !== null && view.resolution !== "pending" && view.resolution !== "resolved";
}

/** Ligne de résolution d'un ping par nom (null pour une adresse ou une résolution en cours). */
export function pingResolutionLine(view: PingView): { text: string; failed: boolean } | null {
  if (view.resolution === null || view.resolution === "pending") return null;
  if (view.resolution === "resolved") return { text: fill(t.pingResolved, { name: view.destination, address: view.address ?? "" }), failed: false };
  return { text: fill(t.pingUnresolved, { name: view.destination, reason: dnsStatusText(view.resolution) }), failed: true };
}

/** Résultat d'un nslookup, à la manière de l'outil : serveur, nom et adresse, ou cause de l'échec. */
export function lookupLines(view: DnsLookupView): { lines: string[]; error: string | null } | null {
  const c = messages.console;
  if (view.status === "pending") return null;
  const server = view.server === null ? [] : [fill(c.nslookupServer, { server: view.server })];
  if (view.status === "resolved") {
    return { lines: [...server, fill(c.nslookupName, { name: view.name }), fill(c.nslookupAddress, { address: view.address ?? "", ttl: view.ttl ?? "" })], error: null };
  }
  // Seule la cause de l'échec est une erreur ; le serveur interrogé reste une information.
  return { lines: server, error: fill(c.nslookupFailed, { name: view.name, reason: dnsStatusText(view.status) }) };
}

/**
 * Issue d'un test de connexion terminé, en une ligne (null tant qu'il est en
 * cours) ; « failed » vrai pour un refus, une erreur ou une absence de réponse.
 */
export function connectionOutcome(view: ConnectionView): { text: string; failed: boolean } | null {
  const address = view.address ?? view.destination;
  const tcp = view.protocol === "tcp";
  switch (view.status) {
    case "pending":
      return null;
    case "connected":
      if (view.response) return { text: fill(t.connectionWebDelivered, { status: view.response.status, address, file: view.response.file ?? "—", bytes: view.response.bytes }), failed: false };
      return { text: fill(tcp ? t.connectionConnectedTcp : t.connectionConnectedUdp, { address, port: view.port, rtt: formatDuration(view.rtt ?? 0), localPort: view.localPort }), failed: false };
    case "refused":
      return { text: fill(tcp ? t.connectionRefusedTcp : t.connectionRefusedUdp, { address, port: view.port }), failed: true };
    case "unreachable":
      return { text: fill(t.connectionUnreachable, { icmp: icmpText(view.errorType, view.errorCode), from: view.from ?? "" }), failed: true };
    case "timeout":
      return { text: fill(t.connectionTimeout, { address, port: view.port, attempts: view.attempts }), failed: true };
    case "failed":
      return { text: fill(t.connectionFailed, { failure: failureText(view.failure) }), failed: true };
    case "unresolved":
      return { text: fill(t.connectionUnresolved, { name: view.destination, reason: dnsStatusText(view.resolution) }), failed: true };
    case "blocked": {
      const block = view.response?.block;
      const firewall = messages.firewall;
      const detail = block ? (block.detail in firewall.categories ? firewall.categories[block.detail as keyof typeof firewall.categories] : block.detail in firewall.applications ? firewall.applications[block.detail as keyof typeof firewall.applications] : block.detail) : "";
      return { text: fill(t.connectionWebBlocked, { device: block?.device ?? "", reason: block ? firewall.blockReasons[block.reason] : "", detail }), failed: true };
    }
    case "reset":
      return { text: fill(t.connectionReset, { from: view.from ?? "" }), failed: true };
  }
}

/** Bilan d'un ping terminé (null tant qu'il est en cours, ou si le nom n'a pas été résolu). */
export function pingSummary(view: PingView): { summary: string; rtt: string | null; hasLoss: boolean } | null {
  if (view.mode === "traceroute" || !view.done || pingUnresolved(view)) return null;
  const rtts = view.attempts.flatMap((attempt) => (attempt.rtt === null ? [] : [attempt.rtt]));
  const sent = view.attempts.length;
  const received = rtts.length;
  const lost = sent - received;
  const summary = fill(t.pingSummary, { sent, received, lost, loss: sent === 0 ? 0 : Math.round((lost / sent) * 100) });
  if (received === 0) return { summary, rtt: null, hasLoss: lost > 0 };
  const avg = Math.round(rtts.reduce((sum, value) => sum + value, 0) / received);
  return {
    summary,
    hasLoss: lost > 0,
    rtt: fill(t.pingRtt, { min: formatDuration(Math.min(...rtts)), avg: formatDuration(avg), max: formatDuration(Math.max(...rtts)) }),
  };
}
