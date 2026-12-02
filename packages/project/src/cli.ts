import { isAppProtocol, parseAppPort, type AppProtocol } from "./apps.js";
import { canRouteIpv6, formatIpv6, ipv6Vlan, parseIpv6 } from "./ipv6.js";
import { effectiveMedium } from "./modules.js";
import type { Application, WebCategory } from "./security.js";
import { DEFAULT_FIREWALL_CLOCK, SDWAN_DEFAULTS, FIREWALL_LIMITS, formatClockTime, isFirewallZone, isWeekDay, parseClockTime, parsePortRange } from "./firewall.js";
import { findPort, getModel, isManagedModel, type DeviceKind } from "./catalog.js";
import { MANAGEMENT_INTERFACE } from "./cloud.js";
import {
  setLineNumber,
  setVoicePriority,
  setPbxExtension,
  setSipAccount,
  addStaticRoute,
  addIpv6Route,
  configureIpv6Interface,
  setIpv6Autoconfiguration,
  configureOspfv3,
  enableIpv6Forwarding,
  parseIpv4Input,
  parseRouteInput,
  removeStaticRoute,
  renameDevice,
  setDefaultGateway,
  setDhcpPool,
  setDhcpRelay,
  setDhcpRelayPool,
  setDhcpv6,
  setDnsEnabled,
  setDnsRecord,
  setDnsServer,
  setListeningPort,
  setFirewallZone,
  setFirewallAdminPing,
  setFirewallAddress,
  setFirewallService,
  setFirewallAddressGroup,
  setFirewallServiceGroup,
  setFirewallPolicy,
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
  setFirewallDomain,
  setCloudOrganization,
  setCloudController,
  setCloudSite,
  setCloudTemplate,
  setCloudSiteTemplate,
  setCloudSiteMap,
  setCloudSiteVpn,
  claimCloudDevice,
  releaseCloudDevice,
  setCloudPort,
  setCloudPortState,
  setCloudSsid,
  setCloudPolicy,
  setCloudFirmware,
  setCloudOperator,
  setCloudUser,
  setHaVirtualAddress,
  deleteFirewallPolicy,
  moveFirewallPolicy,
  setInterfaceDhcp,
  setInterfaceIpv4,
  setOspfInterface,
  setBgpAs,
  setBgpNeighbor,
  setBgpNetwork,
  setOntSerial,
  setOntServices,
  setPonAuthorization,
  setPonService,
  setRipInterface,
  setVrrpGroup,
  setStp,
  setLldp,
  setSerialClock,
  setLinkAggregation,
  setSwitchport,
  setMacLimit,
  setDhcpGuard,
  setArpBindings,
  type CommandResult,
  setCopper,
} from "./commands.js";
import { DHCP_LEASE_DEFAULT, formatLeaseDuration, isDhcpLease, parseDhcpPoolInput, parseLeaseDuration } from "./dhcp.js";
import { isDnsAddress, normalizeDnsName, parseDnsRecordInput, sortedDnsRecords } from "./dns.js";
import { BGP_AS_MAX, BGP_AS_MIN, isBgpAs } from "./bgp.js";
import { error, type Issue } from "./issues.js";
import { formatMbpsInput, isDownstreamOnly, isPonService, ONU_ID_MAX, parseRateInput, parseServiceList, PON_SERVICES, ponTechnologyOf } from "./pon.js";
import { VRID_MAX, VRID_MIN, VRRP_DEFAULT_PRIORITY, VRRP_PRIORITY_MAX, VRRP_PRIORITY_MIN, isVrid, isVrrpPriority } from "./vrrp.js";
import {
  OSPF_BACKBONE_AREA,
  OSPF_COST_MAX,
  OSPF_COST_MIN,
  OSPF_DEFAULT_COST,
  OSPF_DEFAULT_PRIORITY,
  OSPF_PRIORITY_MAX,
  isOspfCost,
  isOspfPriority,
  parseOspfArea,
  type OspfInterface,
  type OspfMode,
} from "./ospf.js";
import { isIpv4Address, parseIpv4, parsePrefixOrMask, prefixToMask } from "./ipv4.js";
import { COPPER_CATEGORIES, COPPER_SHIELDINGS, COPPER_WIRINGS, LIMITS, type Device, type NfgDocument } from "./schema.js";
import { STP_DEFAULT_PRIORITY, STP_PRIORITY_MAX, STP_PRIORITY_STEP, isStpPriority } from "./stp.js";
import { DEFAULT_VLAN, VLAN_MAX, VLAN_MIN, formatVlanList, isVlanId, parseSubinterface, parseVlanList, subinterfaceId } from "./vlan.js";

/**
 * Console des équipements (CLI originale de NetForge).
 *
 * L'interpréteur est pur : il analyse une ligne et renvoie l'intention
 * correspondante. Les modifications de configuration sont exprimées avec
 * les MÊMES commandes métier que les formulaires (setInterfaceIpv4,
 * addStaticRoute…), appliquées ensuite par l'interface ; les demandes
 * d'exécution (ping, affichage des tables) sont transmises au moteur.
 * Aucun texte n'est produit ici : codes stables + paramètres, mis en forme
 * par l'interface (apps/web/src/i18n).
 */

export type CliMode = { readonly kind: "operation" } | { readonly kind: "config" } | { readonly kind: "interface"; readonly portId: string } | { readonly kind: "ospfv3"; readonly processId: number; readonly family: boolean };

export const OPERATION_MODE: CliMode = { kind: "operation" };

export type CliRequest =
  | { readonly kind: "show-interfaces" }
  | { readonly kind: "show-routes" }
  | { readonly kind: "show-ospfv3"; readonly table: "neighbor" | "interface brief" | "database" }
  | { readonly kind: "show-ipv6"; readonly table: "interface brief" | "neighbors" | "route" | "route static" }
  | { readonly kind: "show-arp" }
  | { readonly kind: "show-mac" }
  | { readonly kind: "show-config" }
  | { readonly kind: "show-vlans" }
  | { readonly kind: "show-stp" }
  | { readonly kind: "show-lldp" }
  | { readonly kind: "show-etherchannel" }
  | { readonly kind: "show-dhcp" }
  | { readonly kind: "show-dns" }
  | { readonly kind: "show-rip" }
  | { readonly kind: "show-ospf" }
  | { readonly kind: "show-ospf-database" }
  | { readonly kind: "show-vrrp" }
  | { readonly kind: "show-bgp" }
  | { readonly kind: "show-pon" }
  | { readonly kind: "show-bandwidth" }
  | { readonly kind: "ipconfig" }
  /** Client DHCP d'un PC : renouveler ou libérer le bail (demande d'exécution). */
  | { readonly kind: "dhcp"; readonly action: "renew" | "release" }
  /** Destination : adresse IPv4 ou nom d'hôte (résolu par le moteur). */
  | { readonly kind: "traceroute"; readonly destination: string }
  | { readonly kind: "ping"; readonly destination: string; readonly count: number }
  /** Résolution d'un nom par le serveur DNS du poste (demande d'exécution). */
  | { readonly kind: "nslookup"; readonly name: string }
  /** Test de connexion TCP ou UDP d'un PC vers une adresse ou un nom, et un port (demande d'exécution). */
  | { readonly kind: "connect"; readonly destination: string; readonly port: number; readonly protocol: AppProtocol }
  /** Requête web simulée d'un PC (demande d'exécution) : URL http:// ou https://. */
  | { readonly kind: "web"; readonly url: string }
  /** Ports en écoute et connexions de test d'un PC. */
  | { readonly kind: "netstat" }
  /** Pare-feu : politiques et compteurs, sessions, journal (état d'exécution) ; objets (projet). */
  | { readonly kind: "show-firewall-policies" }
  | { readonly kind: "show-firewall-sessions" }
  | { readonly kind: "show-firewall-log" }
  | { readonly kind: "show-firewall-objects" }
  | { readonly kind: "show-sdwan" }
  | { readonly kind: "show-vpn" }
  | { readonly kind: "show-ha" }
  | { readonly kind: "show-cloud" }
  | { readonly kind: "show-wifi" }
  | { readonly kind: "show-poe" }
  /** Lignes xDSL d'un DSLAM ou d'un modem (v39). */
  | { readonly kind: "show-dsl" }
  /** Poste analogique (v40) : état de la ligne et de l'appel ; central : ses lignes et leurs appels. */
  | { readonly kind: "show-phone" }
  | { readonly kind: "show-lines" }
  /** Téléphone IP : enregistrement et appel ; IPBX : extensions, enregistrements et appels (v41). */
  | { readonly kind: "show-sip" }
  /** Générateur de trafic d'un PC (v42) : flux UDP vers une adresse, débit en Mbit/s, durée en secondes. */
  | { readonly kind: "traffic"; readonly destination: string; readonly rateMbps: number; readonly seconds: number }
  /** Poste analogique (v40) : décrocher, raccrocher, composer un numéro (demandes d'exécution). */
  | { readonly kind: "phone"; readonly action: "off-hook" | "on-hook" }
  | { readonly kind: "phone"; readonly action: "dial"; readonly number: string }
  /** Diagnostic du câble par le PHY du port (réflectométrie, v35). */
  | { readonly kind: "cable-test"; readonly portId: string }
  | { readonly kind: "wifi-connect"; readonly ssid: string; readonly passphrase: string | null; readonly identity: string | null; readonly password: string | null }
  | { readonly kind: "wifi-disconnect" }
  | { readonly kind: "wifi-accept" }
  | { readonly kind: "vpn-connect"; readonly gateway: string; readonly keyId: string }
  | { readonly kind: "vpn-disconnect" }
  | { readonly kind: "clear-table"; readonly table: "arp" | "mac" }
  | { readonly kind: "help"; readonly entries: readonly CliHelpEntry[] }
  | { readonly kind: "clear-screen" };

export const CLI_ERROR_CODES = [
  "cli.unknown-command",
  "cli.ambiguous",
  "cli.incomplete",
  "cli.wrong-mode",
  "cli.missing-argument",
  "cli.unexpected-argument",
  "cli.unknown-port",
  "cli.invalid-count",
] as const;

export type CliErrorCode = (typeof CLI_ERROR_CODES)[number];

export interface CliError {
  readonly code: CliErrorCode;
  readonly params: Readonly<Record<string, string | number>>;
}

export type CliResult =
  | {
      readonly ok: true;
      readonly mode: CliMode;
      /** Modification du projet (mêmes commandes que les formulaires), à appliquer par l'interface. */
      readonly edit: ((doc: NfgDocument) => CommandResult) | null;
      readonly request: CliRequest | null;
    }
  | { readonly ok: false; readonly mode: CliMode; readonly error: CliError | null; readonly issues: readonly Issue[] };

export interface CliHelpEntry {
  /** Identifiant stable de la commande (texte d'aide dans l'interface). */
  readonly id: string;
  /** Syntaxe, ex. « route add <réseau>/<préfixe> via <prochain-saut> ». */
  readonly usage: string;
}

export const DEFAULT_PING_COUNT = 4;
const MAX_PING_COUNT = 20;

type ModeKind = CliMode["kind"];

interface Invocation {
  readonly doc: NfgDocument;
  readonly device: Device;
  readonly mode: CliMode;
  readonly args: readonly string[];
}

interface CommandSpec {
  readonly id: string;
  readonly words: readonly string[];
  /** Arguments décrits dans la syntaxe (aide) ; « [x] » = facultatif. */
  readonly syntax: string;
  readonly modes: readonly ModeKind[];
  readonly devices: readonly DeviceKind[];
  /** Nombre minimal d'arguments ; le premier manquant est nommé dans l'erreur. */
  readonly required: readonly string[];
  readonly maxArgs: number;
  readonly run: (invocation: Invocation) => CliResult;
}

const ALL_MODES: readonly ModeKind[] = ["operation", "config", "interface", "ospfv3"];
const NETWORK_DEVICES: readonly DeviceKind[] = ["router", "switch", "firewall"];
/** Équipements qui relaient l'IPv4 : routes statiques, cache ARP, interfaces adressées. */
const FORWARDING_DEVICES: readonly DeviceKind[] = ["router", "firewall"];
/** Équipements actifs du réseau optique : OLT (autorisations) et ONT (numéro de série). */
const PON_DEVICES: readonly DeviceKind[] = ["olt", "ont"];
const CONFIGURABLE_DEVICES: readonly DeviceKind[] = [...NETWORK_DEVICES, ...PON_DEVICES, "cloud"];
/** Équipements dotés d'un mode configuration : les précédents et le central téléphonique (numéros des lignes, v40). */
const CONFIG_MODE_DEVICES: readonly DeviceKind[] = [...CONFIGURABLE_DEVICES, "pc", "exchange", "ip-phone", "ipbx", "modem", "dslam"];

const ok = (mode: CliMode, extra: { edit?: (doc: NfgDocument) => CommandResult; request?: CliRequest } = {}): CliResult => ({
  ok: true,
  mode,
  edit: extra.edit ?? null,
  request: extra.request ?? null,
});

const fail = (mode: CliMode, code: CliErrorCode, params: Record<string, string | number> = {}): CliResult => ({
  ok: false,
  mode,
  error: { code, params },
  issues: [],
});

const invalid = (mode: CliMode, issues: readonly Issue[]): CliResult => ({ ok: false, mode, error: null, issues });

/** « 10.0.1.0/24 » ou « 10.0.1.0 255.255.255.0 » : sépare adresse et masque. */
function splitCidr(args: readonly string[]): { address: string; mask: string; rest: readonly string[] } {
  const [first = "", ...rest] = args;
  const slash = first.indexOf("/");
  if (slash >= 0) return { address: first.slice(0, slash), mask: first.slice(slash + 1), rest };
  const [mask = "", ...after] = rest;
  return { address: first, mask, rest: after };
}

/** Enchaîne deux commandes en une seule modification (atomique pour l'historique). */
function chain(first: CommandResult, next: (doc: NfgDocument) => CommandResult): CommandResult {
  if (!first.ok) return first;
  const second = next(first.document);
  return second.ok ? { ...second, warnings: [...first.warnings, ...second.warnings] } : second;
}

/** Numéro de VLAN écrit en décimal sans zéro initial, de 1 à 4094 ; null sinon. */
function vlanNumber(text: string): number | null {
  if (!/^[1-9]\d{0,3}$/.test(text)) return null;
  const vlan = Number(text);
  return isVlanId(vlan) ? vlan : null;
}

/** Configuration STP d'un switch (défaut : activé, priorité 32768). */
function stpOf(doc: NfgDocument, device: Device): { enabled: boolean; priority: number } {
  return doc.configurations[device.id]?.stp ?? { enabled: true, priority: STP_DEFAULT_PRIORITY };
}

/** Configuration OSPF d'une interface avec un nouveau mode ; coût et priorité conservés, sinon valeurs par défaut. */
function ospfWith(doc: NfgDocument, device: Device, interfaceId: string, change: { mode: OspfMode }): OspfInterface {
  const current = doc.configurations[device.id]?.ospfInterfaces[interfaceId];
  return { mode: change.mode, cost: current?.cost ?? OSPF_DEFAULT_COST, priority: current?.priority ?? OSPF_DEFAULT_PRIORITY, area: current?.area ?? OSPF_BACKBONE_AREA };
}

/** Numéro d'AS saisi en décimal sans zéro initial, de 1 à 65535 ; null sinon. */
function asNumber(text: string): number | null {
  if (!/^[1-9]\d{0,4}$/.test(text)) return null;
  const value = Number(text);
  return isBgpAs(value) ? value : null;
}

/** Port PON d'un OLT saisi à la console (casse ignorée), ou null. */
function ponPort(device: Device, text: string): string | null {
  const port = text.toLowerCase();
  return getModel(device.model).ports.some((item) => item.id === port) ? port : null;
}

/** Liste séparée par des virgules, sans élément vide. */
function splitList(text: string): string[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

/**
 * « policy <id> … » : création ou remplacement (mots-clés from, to, src, dst,
 * service, action, puis log, disabled, name), suppression, déplacement,
 * activation. Les vérifications métier sont celles de la commande du formulaire.
 */
function policyCommand(device: Device, mode: CliMode, args: readonly string[]): CliResult {
  const [idText = "", verb = "", ...rest] = args;
  if (!/^[1-9]\d{0,3}$/.test(idText)) return invalid(mode, [error("firewall.invalid-policy-id", { value: idText, max: FIREWALL_LIMITS.policyIdMax })]);
  const id = Number(idText);
  const lower = verb.toLowerCase();
  if (lower === "delete" && rest.length === 0) return ok(mode, { edit: (doc) => deleteFirewallPolicy(doc, { deviceId: device.id, id }) });
  if (lower === "move") {
    const [where = "", target = ""] = rest;
    if (where.toLowerCase() === "end") return ok(mode, { edit: (doc) => moveFirewallPolicy(doc, { deviceId: device.id, id, before: null }) });
    if (where.toLowerCase() !== "before") return fail(mode, "cli.missing-argument", { argument: "before" });
    if (!/^[1-9]\d{0,3}$/.test(target)) return invalid(mode, [error("firewall.invalid-policy-id", { value: target, max: FIREWALL_LIMITS.policyIdMax })]);
    return ok(mode, { edit: (doc) => moveFirewallPolicy(doc, { deviceId: device.id, id, before: Number(target) }) });
  }
  if ((lower === "enable" || lower === "disable") && rest.length === 0) {
    return ok(mode, {
      edit: (doc) => {
        const policy = doc.configurations[device.id]?.firewall?.policies.find((item) => item.id === id);
        return policy ? setFirewallPolicy(doc, { deviceId: device.id, policy: { ...policy, enabled: lower === "enable" } }) : deleteFirewallPolicy(doc, { deviceId: device.id, id });
      },
    });
  }
  const words = [verb, ...rest];
  const fields: Record<string, string> = {};
  let log = false;
  let enabled = true;
  let name = "";
  let sourceNat: string | null = null;
  let schedule: string | null = null;
  let profile: string | null = null;
  for (let index = 0; index < words.length; index += 1) {
    const word = (words[index] ?? "").toLowerCase();
    if (word === "log") log = true;
    else if (word === "disabled") enabled = false;
    else if (word === "nat" || word === "schedule" || word === "profile") {
      const value = words[index + 1];
      if (value === undefined) return fail(mode, "cli.missing-argument", { argument: word });
      if (word === "nat") sourceNat = value;
      else if (word === "schedule") schedule = value;
      else profile = value;
      index += 1;
    }
    else if (word === "name") {
      name = words.slice(index + 1).join(" ");
      break;
    } else if (["from", "to", "src", "dst", "service", "action"].includes(word)) {
      const value = words[index + 1];
      if (value === undefined) return fail(mode, "cli.missing-argument", { argument: word });
      fields[word] = value;
      index += 1;
    } else return fail(mode, "cli.unexpected-argument", { word: words[index] ?? "" });
  }
  for (const key of ["from", "to", "src", "dst", "service", "action"]) {
    if (fields[key] === undefined) return fail(mode, "cli.missing-argument", { argument: key });
  }
  const action = (fields["action"] ?? "").toLowerCase();
  if (action !== "accept" && action !== "deny" && action !== "reject") return fail(mode, "cli.unexpected-argument", { word: fields["action"] ?? "" });
  const zones = (text: string) => splitList(text.toLowerCase());
  const from = zones(fields["from"] ?? "");
  const to = zones(fields["to"] ?? "");
  const badZone = [...from, ...to].find((zone) => !isFirewallZone(zone));
  if (badZone !== undefined) return invalid(mode, [error("firewall.invalid-zone", { value: badZone })]);
  const policy = {
    id,
    name,
    enabled,
    from: from.filter(isFirewallZone),
    to: to.filter(isFirewallZone),
    sources: splitList(fields["src"] ?? ""),
    destinations: splitList(fields["dst"] ?? ""),
    services: splitList(fields["service"] ?? ""),
    action,
    log,
    sourceNat,
    schedule,
    profile,
  } as const;
  return ok(mode, { edit: (doc) => setFirewallPolicy(doc, { deviceId: device.id, policy }) });
}

/** Ouverture ou fermeture d'un port en écoute (« server add|delete <tcp|udp> <port> »). */
function listening(device: Device, mode: CliMode, args: readonly string[], open: boolean): CliResult {
  const [protocolText = "", portText = ""] = args;
  const protocol = protocolText.toLowerCase();
  if (!isAppProtocol(protocol)) return invalid(mode, [error("app.invalid-protocol", { value: protocolText })]);
  const port = parseAppPort(portText);
  if (port === null) return invalid(mode, [error("app.invalid-port", { value: portText })]);
  return ok(mode, { edit: (doc) => setListeningPort(doc, { deviceId: device.id, protocol, port, listening: open }) });
}

function pcPort(device: Device): string {
  return getModel(device.model).ports[0]?.id ?? "eth0";
}

const IPV6_DEVICES: readonly DeviceKind[] = ["router", "pc", "switch"];
const IPV6_ROUTERS: readonly DeviceKind[] = ["router", "switch"];

const COMMANDS: readonly CommandSpec[] = [
  {
    id: "ospfv3-router",
    words: ["router", "ospfv3"],
    syntax: "<processus>",
    modes: ["config"],
    devices: IPV6_ROUTERS,
    required: ["processus"],
    maxArgs: 1,
    run: ({ doc, device, mode, args }) => {
      const processId = Number(args[0]);
      const result = configureOspfv3(doc, device.id, processId);
      return result.ok ? ok({ kind: "ospfv3", processId, family: false }, { edit: (current) => configureOspfv3(current, device.id, processId) }) : invalid(mode, result.errors);
    },
  },
  {
    id: "ospfv3-router-id",
    words: ["router-id"],
    syntax: "<identifiant>",
    modes: ["ospfv3"],
    devices: IPV6_ROUTERS,
    required: ["identifiant"],
    maxArgs: 1,
    run: ({ device, mode, args }) => mode.kind === "ospfv3"
      ? ok(mode, { edit: (doc) => configureOspfv3(doc, device.id, mode.processId, { routerId: args[0] ?? "" }) })
      : fail(mode, "cli.wrong-mode"),
  },
  {
    id: "ospfv3-address-family",
    words: ["address-family", "ipv6", "unicast"],
    syntax: "",
    modes: ["ospfv3"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => mode.kind === "ospfv3"
      ? ok({ ...mode, family: true }, { edit: (doc) => configureOspfv3(doc, device.id, mode.processId, { ipv6Unicast: true }) })
      : fail(mode, "cli.wrong-mode"),
  },
  {
    id: "ospfv3-exit-af",
    words: ["exit-address-family"],
    syntax: "",
    modes: ["ospfv3"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => mode.kind === "ospfv3" && mode.family ? ok({ ...mode, family: false }) : fail(mode, "cli.wrong-mode"),
  },
  {
    id: "ospfv3-interface",
    words: ["ospfv3"],
    syntax: "<processus> ipv6 area <zone>",
    modes: ["interface"],
    devices: IPV6_ROUTERS,
    required: ["processus", "ipv6", "area", "zone"],
    maxArgs: 4,
    run: ({ mode, device, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode");
      if (args[1]?.toLowerCase() !== "ipv6") return fail(mode, "cli.unexpected-argument", { word: args[1] ?? "" });
      if (args[2]?.toLowerCase() !== "area") return fail(mode, "cli.unexpected-argument", { word: args[2] ?? "" });
      const parsedArea = parseOspfArea(args[3] ?? "");
      const area = parsedArea === null ? null : parseIpv4(parsedArea);
      if (area === null) return invalid(mode, [error("ospf.invalid-area", { value: args[3] ?? "" })]);
      return ok(mode, { edit: (doc) => configureOspfv3(doc, device.id, Number(args[0]), { port: { id: mode.portId, area } }) });
    },
  },
  {
    id: "show-ospfv3-neighbor",
    words: ["show", "ospfv3", "neighbor"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ospfv3", table: "neighbor" } }),
  },
  {
    id: "show-ospfv3-database",
    words: ["show", "ospfv3", "database"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ospfv3", table: "database" } }),
  },
  {
    id: "show-ospfv3-interface-brief",
    words: ["show", "ospfv3", "interface", "brief"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ospfv3", table: "interface brief" } }),
  },
  {
    id: "ipv6-enable",
    words: ["ipv6","enable"],
    syntax: "",
    modes: ["interface"],
    devices: IPV6_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode, device }) => mode.kind === "interface" ? ok(mode, { edit: (doc) => configureIpv6Interface(doc, { deviceId: device.id, portId: mode.portId, input: null }) }) : fail(mode, "cli.unknown-command"),
  },
  {
    id: "dhcpv6-client",
    words: ["ipv6", "dhcp", "client"],
    syntax: "<enable|disable>",
    modes: ["interface"],
    devices: ["pc"],
    required: ["enable ou disable"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      const option = args[0]?.toLowerCase();
      if (option !== "enable" && option !== "disable") return fail(mode, "cli.unexpected-argument", { word: args[0] ?? "" });
      return ok(mode, { edit: (doc) => setDhcpv6(doc, { deviceId: device.id, portId: mode.portId, role: "client", enabled: option === "enable" }) });
    },
  },
  {
    id: "dhcpv6-pool",
    words: ["ipv6", "dhcp", "pool"],
    syntax: "<début> <fin> [durée]",
    modes: ["interface"],
    devices: IPV6_ROUTERS,
    required: ["début", "fin"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      const [start = "", end = "", duration = formatLeaseDuration(DHCP_LEASE_DEFAULT)] = args;
      const first = parseIpv6(start);
      const last = parseIpv6(end);
      if (first === null || last === null) return invalid(mode, [error("ipv6.invalid-address", { value: first === null ? start : end })]);
      const leaseSeconds = parseLeaseDuration(duration);
      if (leaseSeconds === null || !isDhcpLease(leaseSeconds)) return invalid(mode, [error("dhcpv6.invalid-pool", { portId: mode.portId })]);
      return ok(mode, { edit: (doc) => setDhcpv6(doc, { deviceId: device.id, portId: mode.portId, role: "server",
        pool: { start: formatIpv6(first), end: formatIpv6(last), leaseSeconds } }) });
    },
  },
  {
    id: "dhcpv6-pool-clear",
    words: ["no", "ipv6", "dhcp", "pool"],
    syntax: "",
    modes: ["interface"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => mode.kind === "interface"
      ? ok(mode, { edit: (doc) => setDhcpv6(doc, { deviceId: device.id, portId: mode.portId, role: "server", pool: null }) })
      : fail(mode, "cli.unknown-command"),
  },
  {
    id: "ipv6-slaac",
    words: ["ipv6", "slaac"],
    syntax: "<enable|disable>",
    modes: ["interface"],
    devices: ["pc"],
    required: ["enable ou disable"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      const option = args[0]?.toLowerCase();
      if (option !== "enable" && option !== "disable") return fail(mode, "cli.unexpected-argument", { word: args[0] ?? "" });
      return ok(mode, { edit: (doc) => setIpv6Autoconfiguration(doc, { deviceId: device.id, portId: mode.portId, kind: "slaac", enabled: option === "enable" }) });
    },
  },
  {
    id: "ipv6-advertise",
    words: ["ipv6", "advertise"],
    syntax: "<enable|disable>",
    modes: ["interface"],
    devices: IPV6_ROUTERS,
    required: ["enable ou disable"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      const option = args[0]?.toLowerCase();
      if (option !== "enable" && option !== "disable") return fail(mode, "cli.unexpected-argument", { word: args[0] ?? "" });
      return ok(mode, { edit: (doc) => setIpv6Autoconfiguration(doc, { deviceId: device.id, portId: mode.portId, kind: "advertise", enabled: option === "enable" }) });
    },
  },
  {
    id: "ipv6-address",
    words: ["ipv6","address"],
    syntax: "<adresse/préfixe|adresse link-local>",
    modes: ["interface"],
    devices: IPV6_DEVICES,
    required: ["adresse"],
    maxArgs: 2,
    run: ({ mode, device, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      if (args[1] !== undefined && args[1].toLowerCase() !== "link-local") return fail(mode, "cli.unexpected-argument", { word: args[1] });
      return ok(mode, { edit: (doc) => configureIpv6Interface(doc, { deviceId: device.id, portId: mode.portId, input: args[0] ?? "", linkLocal: args[1] !== undefined }) });
    },
  },
  {
    id: "ipv6-forwarding",
    words: ["ipv6","unicast-routing"],
    syntax: "",
    modes: ["config"],
    devices: IPV6_ROUTERS,
    required: [],
    maxArgs: 0,
    run: ({ mode, device }) => ok(mode, { edit: (doc) => enableIpv6Forwarding(doc, device.id) }),
  },
  {
    id: "ipv6-route",
    words: ["ipv6","route"],
    syntax: "<préfixe/longueur> [interface] <prochain-saut>",
    modes: ["config"],
    devices: IPV6_DEVICES,
    required: ["préfixe","prochain-saut"],
    maxArgs: 3,
    run: ({ mode, device, args }) => {
      const [prefix = "", first = "", second] = args;
      return ok(mode, { edit: (doc) => addIpv6Route(doc, { deviceId: device.id, prefix, nextHop: second ?? first,
        ...(second === undefined ? {} : { outPort: first.toLowerCase() }) }) });
    },
  },
  {
    id: "show-ipv6-interface-brief",
    words: ["show","ipv6","interface","brief"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ipv6", table: "interface brief" } }),
  },
  {
    id: "show-ipv6-neighbors",
    words: ["show","ipv6","neighbors"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ipv6", table: "neighbors" } }),
  },
  {
    id: "show-ipv6-route",
    words: ["show","ipv6","route"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ipv6", table: "route" } }),
  },
  {
    id: "show-ipv6-route-static",
    words: ["show","ipv6","route","static"],
    syntax: "",
    modes: ["operation"],
    devices: IPV6_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ipv6", table: "route static" } }),
  },
  {
    id: "ping-ipv6",
    words: ["ping","ipv6"],
    syntax: "<adresse>",
    modes: ["operation"],
    devices: IPV6_DEVICES,
    required: ["adresse"],
    maxArgs: 1,
    run: ({ mode, args }) => {
      const destination = args[0] ?? "";
      if (parseIpv6(destination) === null) return invalid(mode, [{ severity: "error", code: "ipv6.invalid-address", params: { value: destination } }]);
      return ok(mode, { request: { kind: "ping", destination, count: DEFAULT_PING_COUNT } });
    },
  },
  {
    id: "configure-terminal",
    words: ["configure","terminal"],
    syntax: "",
    modes: ["operation"],
    devices: CONFIG_MODE_DEVICES,
    required: [],
    maxArgs: 0,
    run: () => ok({ kind: "config" }),
  },
  // ------------------------------------------------ Commun
  {
    id: "help",
    words: ["help"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["pc", "router", "switch", "firewall", "olt", "ont"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { request: { kind: "help", entries: helpEntries(device, mode) } }),
  },
  {
    id: "cls",
    words: ["cls"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["pc", "router", "switch", "firewall", "olt", "ont"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "clear-screen" } }),
  },
  // ------------------------------------------------ Outils PC
  {
    id: "ipconfig",
    words: ["ipconfig"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc", "cloud", "ip-phone", "ipbx"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "ipconfig" } }),
  },
  {
    id: "ipconfig-set",
    words: ["ipconfig", "set"],
    syntax: "<adresse> <masque> [passerelle]",
    modes: ["operation"],
    devices: ["pc", "cloud", "ip-phone", "ipbx"],
    required: ["adresse"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const { address, mask, rest } = splitCidr(args);
      if (mask === "") return fail(mode, "cli.missing-argument", { argument: "masque" });
      const parsed = parseIpv4Input(address, mask);
      if (!parsed.ok) return invalid(mode, parsed.errors);
      const gateway = rest[0];
      if (gateway !== undefined && !isIpv4Address(gateway)) return invalid(mode, [error("ipv4.invalid-address", { value: gateway })]);
      const port = pcPort(device);
      return ok(mode, {
        edit: (doc) => {
          const addressed = setInterfaceIpv4(doc, { deviceId: device.id, portId: port, ipv4: parsed.ipv4 });
          return gateway === undefined ? addressed : chain(addressed, (next) => setDefaultGateway(next, { deviceId: device.id, gateway }));
        },
      });
    },
  },
  {
    id: "ipconfig-clear",
    words: ["ipconfig", "clear"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc", "cloud", "ip-phone", "ipbx"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) =>
      ok(mode, {
        edit: (doc) =>
          chain(setDefaultGateway(doc, { deviceId: device.id, gateway: null }), (next) =>
            setInterfaceIpv4(next, { deviceId: device.id, portId: pcPort(device), ipv4: null }),
          ),
      }),
  },
  {
    id: "ipconfig-dhcp",
    words: ["ipconfig", "dhcp"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (doc) => setInterfaceDhcp(doc, { deviceId: device.id, portId: pcPort(device), enabled: true }) }),
  },
  {
    id: "ipconfig-renew",
    words: ["ipconfig", "renew"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "dhcp", action: "renew" } }),
  },
  {
    id: "ipconfig-release",
    words: ["ipconfig", "release"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "dhcp", action: "release" } }),
  },
  {
    id: "ipconfig-dns",
    words: ["ipconfig", "dns"],
    syntax: "<serveur>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["serveur"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const server = args[0] ?? "";
      if (!isDnsAddress(server)) return invalid(mode, [error("dns.invalid-address", { value: server })]);
      return ok(mode, { edit: (doc) => setDnsServer(doc, { deviceId: device.id, server }) });
    },
  },
  {
    id: "ipconfig-dns-clear",
    words: ["ipconfig", "dns", "clear"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (doc) => setDnsServer(doc, { deviceId: device.id, server: null }) }),
  },
  {
    id: "nslookup",
    words: ["nslookup"],
    syntax: "<nom>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["nom"],
    maxArgs: 1,
    run: ({ mode, args }) => {
      const name = normalizeDnsName(args[0] ?? "");
      if (name === null) return invalid(mode, [error("dns.invalid-name", { value: args[0] ?? "" })]);
      return ok(mode, { request: { kind: "nslookup", name } });
    },
  },
  {
    id: "ping",
    words: ["ping"],
    syntax: "<adresse|nom> [-n <nombre>]",
    modes: ["operation"],
    // Diagnostic : un équipement géré (interface de gestion) et le contrôleur peuvent aussi lancer un ping.
    devices: ["pc", "switch", "ap", "cloud"],
    required: ["adresse"],
    maxArgs: 3,
    run: ({ mode, args }) => {
      const [destination = "", flag, value] = args;
      if (flag !== undefined && flag !== "-n") return fail(mode, "cli.unexpected-argument", { word: flag });
      if (flag === "-n" && value === undefined) return fail(mode, "cli.missing-argument", { argument: "nombre" });
      const count = value === undefined ? DEFAULT_PING_COUNT : Number(value);
      if (!Number.isInteger(count) || count < 1 || count > MAX_PING_COUNT) return fail(mode, "cli.invalid-count", { max: MAX_PING_COUNT });
      return ok(mode, { request: { kind: "ping", destination, count } });
    },
  },
  {
    id: "traceroute",
    words: ["traceroute"],
    syntax: "<adresse-ipv4>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["adresse"],
    maxArgs: 1,
    run: ({ mode, args }) => ok(mode, { request: { kind: "traceroute", destination: args[0] ?? "" } }),
  },
  {
    id: "connect",
    words: ["connect"],
    syntax: "<adresse|nom> <port> [udp]",
    modes: ["operation"],
    devices: ["pc"],
    required: ["adresse", "port"],
    maxArgs: 3,
    run: ({ mode, args }) => {
      const [destination = "", portText = "", protocol] = args;
      const port = parseAppPort(portText);
      if (port === null) return invalid(mode, [error("app.invalid-port", { value: portText })]);
      if (protocol !== undefined && protocol.toLowerCase() !== "udp" && protocol.toLowerCase() !== "tcp") return fail(mode, "cli.unexpected-argument", { word: protocol });
      return ok(mode, { request: { kind: "connect", destination, port, protocol: protocol?.toLowerCase() === "udp" ? "udp" : "tcp" } });
    },
  },
  {
    id: "web",
    words: ["web"],
    syntax: "<http|https>://<hôte>[:<port>]/<chemin>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["url"],
    maxArgs: 1,
    run: ({ mode, args }) => ok(mode, { request: { kind: "web", url: args[0] ?? "" } }),
  },
  {
    id: "netstat",
    words: ["netstat"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "netstat" } }),
  },
  {
    id: "server-add",
    words: ["server", "add"],
    syntax: "<tcp|udp> <port>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["protocole", "port"],
    maxArgs: 2,
    run: ({ device, mode, args }) => listening(device, mode, args, true),
  },
  {
    id: "server-delete",
    words: ["server", "delete"],
    syntax: "<tcp|udp> <port>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["protocole", "port"],
    maxArgs: 2,
    run: ({ device, mode, args }) => listening(device, mode, args, false),
  },
  {
    id: "arp-show",
    words: ["arp", "-a"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-arp" } }),
  },
  {
    id: "arp-clear",
    words: ["arp", "-d"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "clear-table", table: "arp" } }),
  },
  // ------------------------------------------------ Routeurs et switches : consultation
  {
    id: "show-interfaces",
    words: ["show", "interfaces"],
    syntax: "",
    modes: ALL_MODES,
    devices: NETWORK_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-interfaces" } }),
  },
  {
    id: "show-routes",
    words: ["show", "routes"],
    syntax: "",
    modes: ALL_MODES,
    devices: FORWARDING_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-routes" } }),
  },
  {
    id: "show-arp",
    words: ["show", "arp"],
    syntax: "",
    modes: ALL_MODES,
    devices: FORWARDING_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-arp" } }),
  },
  {
    id: "show-mac",
    words: ["show", "mac"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-mac" } }),
  },
  {
    id: "show-config",
    words: ["show", "config"],
    syntax: "",
    modes: ALL_MODES,
    devices: CONFIG_MODE_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-config" } }),
  },
  {
    id: "show-vlans",
    words: ["show", "vlans"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-vlans" } }),
  },
  {
    id: "show-etherchannel",
    words: ["show", "etherchannel", "summary"],
    syntax: "",
    modes: ["operation", "config", "interface"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-etherchannel" } }),
  },
  {
    id: "channel-group",
    words: ["channel-group"],
    syntax: "<groupe> [mode on]",
    modes: ["interface"],
    devices: ["switch"],
    required: ["groupe"],
    maxArgs: 3,
    run: ({ mode, device, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      if (args.length > 1 && (args[1]?.toLowerCase() !== "mode" || args[2]?.toLowerCase() !== "on")) {
        return fail(mode, "cli.unexpected-argument", { word: args.slice(1).join(" ") });
      }
      const value = args[0] ?? "";
      const group = /^(?:[1-9]|[1-5]\d|6[0-4])$/.test(value) ? Number(value) : null;
      if (group === null) return invalid(mode, [error("lag.invalid-group", { group: value })]);
      return ok(mode, { edit: (doc) => setLinkAggregation(doc, { deviceId: device.id, portId: mode.portId, group }) });
    },
  },
  {
    id: "channel-group-clear",
    words: ["no", "channel-group"],
    syntax: "",
    modes: ["interface"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ mode, device }) => mode.kind === "interface"
      ? ok(mode, { edit: (doc) => setLinkAggregation(doc, { deviceId: device.id, portId: mode.portId, group: null }) })
      : fail(mode, "cli.unknown-command"),
  },
  {
    id: "show-lldp",
    words: ["show", "lldp", "neighbors"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["switch", "router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-lldp" } }),
  },
  {
    id: "lldp-run",
    words: ["lldp", "run"],
    syntax: "",
    modes: ["config"],
    devices: ["switch", "router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (current) => setLldp(current, { deviceId: device.id, enabled: true }) }),
  },
  {
    id: "lldp-disable",
    words: ["lldp", "disable"],
    syntax: "",
    modes: ["config"],
    devices: ["switch", "router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (current) => setLldp(current, { deviceId: device.id, enabled: false }) }),
  },
  {
    id: "show-stp",
    words: ["show", "spanning-tree"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-stp" } }),
  },
  {
    id: "stp-enable",
    words: ["spanning-tree", "enable"],
    syntax: "",
    modes: ["config"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode, doc }) => ok(mode, { edit: (current) => setStp(current, { deviceId: device.id, enabled: true, priority: stpOf(doc, device).priority }) }),
  },
  {
    id: "stp-disable",
    words: ["spanning-tree", "disable"],
    syntax: "",
    modes: ["config"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode, doc }) => ok(mode, { edit: (current) => setStp(current, { deviceId: device.id, enabled: false, priority: stpOf(doc, device).priority }) }),
  },
  {
    id: "stp-rapid",
    words: ["spanning-tree", "rapid"],
    syntax: "",
    modes: ["config"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (current) => setStp(current, { deviceId: device.id, ...stpOf(current, device), rapid: true }) }),
  },
  {
    id: "stp-classic",
    words: ["spanning-tree", "classic"],
    syntax: "",
    modes: ["config"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (current) => setStp(current, { deviceId: device.id, ...stpOf(current, device), rapid: false }) }),
  },
  {
    id: "stp-priority",
    words: ["spanning-tree", "priority"],
    syntax: "<priorité>",
    modes: ["config"],
    devices: ["switch"],
    required: ["priorité"],
    maxArgs: 1,
    run: ({ device, mode, doc, args }) => {
      const priority = /^\d{1,5}$/.test(args[0] ?? "") ? Number(args[0]) : Number.NaN;
      if (!isStpPriority(priority)) return invalid(mode, [error("stp.invalid-priority", { value: args[0] ?? "", max: STP_PRIORITY_MAX, step: STP_PRIORITY_STEP })]);
      return ok(mode, { edit: (current) => setStp(current, { deviceId: device.id, enabled: stpOf(doc, device).enabled, priority }) });
    },
  },
  {
    id: "show-dhcp",
    words: ["show", "dhcp"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-dhcp" } }),
  },
  {
    id: "show-dns",
    words: ["show", "dns"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-dns" } }),
  },
  {
    id: "show-ospf",
    words: ["show", "ospf"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ospf" } }),
  },
  {
    id: "show-ospf-database",
    words: ["show", "ospf", "database"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ospf-database" } }),
  },
  {
    id: "show-bgp",
    words: ["show", "bgp"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-bgp" } }),
  },
  {
    id: "show-pon",
    words: ["show", "pon"],
    syntax: "",
    modes: ALL_MODES,
    devices: PON_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-pon" } }),
  },
  {
    id: "show-bandwidth",
    words: ["show", "bandwidth"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["olt"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-bandwidth" } }),
  },
  {
    id: "show-vrrp",
    words: ["show", "vrrp"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-vrrp" } }),
  },
  {
    id: "show-rip",
    words: ["show", "rip"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-rip" } }),
  },
  {
    id: "dns-enable",
    words: ["dns", "enable"],
    syntax: "",
    modes: ["config"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (doc) => setDnsEnabled(doc, { deviceId: device.id, enabled: true }) }),
  },
  {
    id: "dns-disable",
    words: ["dns", "disable"],
    syntax: "",
    modes: ["config"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (doc) => setDnsEnabled(doc, { deviceId: device.id, enabled: false }) }),
  },
  {
    id: "dns-record",
    words: ["dns", "record"],
    syntax: "<nom> <adresse>",
    modes: ["config"],
    devices: ["router"],
    required: ["nom", "adresse"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      const parsed = parseDnsRecordInput(args[0] ?? "", args[1] ?? "");
      if (!parsed.ok) return invalid(mode, parsed.errors);
      return ok(mode, { edit: (doc) => setDnsRecord(doc, { deviceId: device.id, name: parsed.name, address: parsed.address }) });
    },
  },
  {
    id: "dns-delete",
    words: ["dns", "delete"],
    syntax: "<nom>",
    modes: ["config"],
    devices: ["router"],
    required: ["nom"],
    maxArgs: 1,
    run: ({ device, mode, args }) => ok(mode, { edit: (doc) => setDnsRecord(doc, { deviceId: device.id, name: args[0] ?? "", address: null }) }),
  },
  {
    id: "clear-arp",
    words: ["clear", "arp"],
    syntax: "",
    modes: ["operation"],
    devices: FORWARDING_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "clear-table", table: "arp" } }),
  },
  {
    id: "clear-mac",
    words: ["clear", "mac"],
    syntax: "",
    modes: ["operation"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "clear-table", table: "mac" } }),
  },
  // ------------------------------------------------ Navigation entre les modes
  {
    id: "configure",
    words: ["configure"],
    syntax: "",
    modes: ["operation"],
    devices: CONFIG_MODE_DEVICES,
    required: [],
    maxArgs: 0,
    run: () => ok({ kind: "config" }),
  },
  {
    id: "exit",
    words: ["exit"],
    syntax: "",
    modes: ["config", "interface", "ospfv3"],
    devices: CONFIG_MODE_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode.kind === "ospfv3" && mode.family ? { ...mode, family: false } : mode.kind === "config" ? OPERATION_MODE : { kind: "config" }),
  },
  {
    id: "end",
    words: ["end"],
    syntax: "",
    modes: ["config", "interface", "ospfv3"],
    devices: CONFIG_MODE_DEVICES,
    required: [],
    maxArgs: 0,
    run: () => ok(OPERATION_MODE),
  },
  // ------------------------------------------------ Configuration
  {
    id: "hostname",
    words: ["hostname"],
    syntax: "<nom>",
    modes: ["config"],
    devices: CONFIG_MODE_DEVICES,
    required: ["nom"],
    maxArgs: 1,
    run: ({ device, mode, args }) => ok(mode, { edit: (doc) => renameDevice(doc, { deviceId: device.id, name: args[0] ?? "" }) }),
  },
  {
    id: "interface",
    words: ["interface"],
    syntax: "<port>[.<vlan>]",
    modes: ["config", "interface"],
    devices: [...NETWORK_DEVICES, "pc"],
    required: ["port"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const model = getModel(device.model);
      const ports = model.ports.map((port) => port.id);
      const port = (args[0] ?? "").toLowerCase();
      if (model.kind === "switch" && canRouteIpv6(device.model) && ipv6Vlan(port) !== null) return ok({ kind: "interface", portId: port });
      // Sous-interface 802.1Q « port.vlan » : routeurs seulement.
      const sub = model.kind === "router" ? parseSubinterface(port) : null;
      if (sub && ports.includes(sub.parent)) return ok({ kind: "interface", portId: subinterfaceId(sub.parent, sub.vlan) });
      if (!ports.includes(port)) return fail(mode, "cli.unknown-port", { port: args[0] ?? "", ports: ports.join(", ") });
      return ok({ kind: "interface", portId: port });
    },
  },
  {
    id: "arp-inspection",
    words: ["arp-inspection"],
    syntax: "<vlan/ipv4=mac,...|off>",
    modes: ["config"],
    devices: ["switch"],
    required: ["associations"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const value = args[0] ?? "";
      return ok(mode, { edit: (doc) => setArpBindings(doc, { deviceId: device.id, bindings: value === "off" ? [] : value.split(",") }) });
    },
  },
  {
    id: "dhcp-guard",
    words: ["dhcp-guard"],
    syntax: "<ports|none|off>",
    modes: ["config"],
    devices: ["switch"],
    required: ["ports"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const value = args[0] ?? "";
      const trustedPorts = value === "off" ? null : value === "none" ? [] : value.split(",");
      return ok(mode, { edit: (doc) => setDhcpGuard(doc, { deviceId: device.id, trustedPorts }) });
    },
  },
  {
    id: "mac-limit",
    words: ["mac-limit"],
    syntax: "<1-64|off>",
    modes: ["interface"],
    devices: ["switch"],
    required: ["limite"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "mac-limit" });
      const value = args[0] ?? "";
      const limit = value === "off" ? null : /^\d+$/.test(value) ? Number(value) : Number.NaN;
      return ok(mode, { edit: (doc) => setMacLimit(doc, { deviceId: device.id, portId: mode.portId, limit }) });
    },
  },
  {
    id: "access-vlan",
    words: ["access", "vlan"],
    syntax: "<vlan>",
    modes: ["interface"],
    devices: ["switch"],
    required: ["vlan"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "access vlan" });
      const vlan = vlanNumber(args[0] ?? "");
      if (vlan === null) return invalid(mode, [error("vlan.invalid-id", { value: args[0] ?? "", min: VLAN_MIN, max: VLAN_MAX })]);
      return ok(mode, { edit: (doc) => setSwitchport(doc, { deviceId: device.id, portId: mode.portId, switchport: { mode: "access", vlan } }) });
    },
  },
  {
    id: "trunk",
    words: ["trunk"],
    syntax: "[native <vlan>] [allowed <liste>|all]",
    modes: ["interface"],
    devices: ["switch"],
    required: [],
    maxArgs: 4,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "trunk" });
      let nativeVlan = DEFAULT_VLAN;
      let allowedVlans: "all" | number[] = "all";
      for (let index = 0; index < args.length; index += 2) {
        const keyword = (args[index] ?? "").toLowerCase();
        const value = args[index + 1];
        if (keyword !== "native" && keyword !== "allowed") return fail(mode, "cli.unexpected-argument", { word: args[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword === "native" ? "vlan" : "liste" });
        if (keyword === "native") {
          const vlan = vlanNumber(value);
          if (vlan === null) return invalid(mode, [error("vlan.invalid-id", { value, min: VLAN_MIN, max: VLAN_MAX })]);
          nativeVlan = vlan;
        } else {
          const list = parseVlanList(value);
          if (list === null) return invalid(mode, [error("vlan.invalid-id", { value, min: VLAN_MIN, max: VLAN_MAX })]);
          allowedVlans = list;
        }
      }
      return ok(mode, { edit: (doc) => setSwitchport(doc, { deviceId: device.id, portId: mode.portId, switchport: { mode: "trunk", nativeVlan, allowedVlans } }) });
    },
  },
  {
    id: "address",
    words: ["address"],
    syntax: "<adresse>/<préfixe> | <adresse> <masque>",
    modes: ["interface"],
    devices: FORWARDING_DEVICES,
    required: ["adresse"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "address" });
      const { address, mask } = splitCidr(args);
      if (mask === "") return fail(mode, "cli.missing-argument", { argument: "masque" });
      const parsed = parseIpv4Input(address, mask);
      if (!parsed.ok) return invalid(mode, parsed.errors);
      return ok(mode, { edit: (doc) => setInterfaceIpv4(doc, { deviceId: device.id, portId: mode.portId, ipv4: parsed.ipv4 }) });
    },
  },
  {
    id: "address-clear",
    words: ["address", "clear"],
    syntax: "",
    modes: ["interface"],
    devices: FORWARDING_DEVICES,
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "address clear" });
      return ok(mode, { edit: (doc) => setInterfaceIpv4(doc, { deviceId: device.id, portId: mode.portId, ipv4: null }) });
    },
  },
  {
    id: "serial-clock",
    words: ["clock", "rate"],
    syntax: "<bits/s>",
    modes: ["interface"],
    devices: ["router"],
    required: ["bits/s"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.unknown-command");
      const value = args[0] ?? "";
      if (!/^\d+$/.test(value)) return invalid(mode, [error("serial.invalid-clock", { value })]);
      return ok(mode, { edit: (doc) => setSerialClock(doc, { deviceId: device.id, portId: mode.portId, clockBps: Number(value) }) });
    },
  },
  {
    id: "dhcp-relay",
    words: ["ip", "helper-address"],
    syntax: "<serveur>",
    modes: ["interface"],
    devices: ["router"],
    required: ["serveur"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ip helper-address" });
      return ok(mode, { edit: (doc) => setDhcpRelay(doc, { deviceId: device.id, interfaceId: mode.portId, server: args[0] ?? "" }) });
    },
  },
  {
    id: "dhcp-relay-clear",
    words: ["no", "ip", "helper-address"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "no ip helper-address" });
      return ok(mode, { edit: (doc) => setDhcpRelay(doc, { deviceId: device.id, interfaceId: mode.portId, server: null }) });
    },
  },
  {
    id: "dhcp-relay-pool",
    words: ["dhcp", "relay-pool"],
    syntax: "<relais> <préfixe> <début> <fin> [durée]",
    modes: ["config"],
    devices: ["router"],
    required: ["relais", "préfixe", "début", "fin"],
    maxArgs: 5,
    run: ({ device, mode, args }) => {
      const [relay = "", prefix = "", start = "", end = "", lease = formatLeaseDuration(DHCP_LEASE_DEFAULT)] = args;
      const prefixLength = parsePrefixOrMask(prefix);
      if (prefixLength === null || prefixLength < 1 || prefixLength > 30) return invalid(mode, [error("ipv4.invalid-mask", { value: prefix })]);
      const parsed = parseDhcpPoolInput({ start, end, gateway: relay, lease });
      if (!parsed.ok) return invalid(mode, parsed.errors);
      return ok(mode, { edit: (doc) => setDhcpRelayPool(doc, { deviceId: device.id, relay, pool: { ...parsed.pool, prefixLength } }) });
    },
  },
  {
    id: "dhcp-relay-pool-clear",
    words: ["no", "dhcp", "relay-pool"],
    syntax: "<relais>",
    modes: ["config"],
    devices: ["router"],
    required: ["relais"],
    maxArgs: 1,
    run: ({ device, mode, args }) => ok(mode, { edit: (doc) => setDhcpRelayPool(doc, { deviceId: device.id, relay: args[0] ?? "", pool: null }) }),
  },
  {
    id: "dhcp-pool",
    words: ["dhcp", "pool"],
    syntax: "<début> <fin> [gateway <passerelle>] [lease <durée>]",
    modes: ["interface"],
    devices: ["router"],
    required: ["début", "fin"],
    maxArgs: 6,
    run: ({ doc, device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "dhcp pool" });
      const [start = "", end = "", ...options] = args;
      // Par défaut : l'adresse de l'interface comme passerelle, bail d'un jour.
      let gateway = doc.configurations[device.id]?.interfaces[mode.portId]?.ipv4?.address ?? "";
      let lease = formatLeaseDuration(DHCP_LEASE_DEFAULT);
      for (let index = 0; index < options.length; index += 2) {
        const keyword = (options[index] ?? "").toLowerCase();
        const value = options[index + 1];
        if (keyword !== "gateway" && keyword !== "lease") return fail(mode, "cli.unexpected-argument", { word: options[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword === "gateway" ? "passerelle" : "durée" });
        if (keyword === "gateway") gateway = value;
        else lease = value;
      }
      if (gateway === "") return invalid(mode, [error("dhcp.interface-not-addressed", { deviceId: device.id, deviceName: device.name, portId: mode.portId })]);
      const parsed = parseDhcpPoolInput({ start, end, gateway, lease });
      if (!parsed.ok) return invalid(mode, parsed.errors);
      return ok(mode, { edit: (current) => setDhcpPool(current, { deviceId: device.id, interfaceId: mode.portId, pool: parsed.pool }) });
    },
  },
  {
    id: "dhcp-clear",
    words: ["dhcp", "clear"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "dhcp clear" });
      return ok(mode, { edit: (doc) => setDhcpPool(doc, { deviceId: device.id, interfaceId: mode.portId, pool: null }) });
    },
  },
  {
    id: "rip-enable",
    words: ["rip", "enable"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "rip enable" });
      return ok(mode, { edit: (doc) => setRipInterface(doc, { deviceId: device.id, interfaceId: mode.portId, mode: "active" }) });
    },
  },
  {
    id: "rip-passive",
    words: ["rip", "passive"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "rip passive" });
      return ok(mode, { edit: (doc) => setRipInterface(doc, { deviceId: device.id, interfaceId: mode.portId, mode: "passive" }) });
    },
  },
  {
    id: "rip-disable",
    words: ["rip", "disable"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "rip disable" });
      return ok(mode, { edit: (doc) => setRipInterface(doc, { deviceId: device.id, interfaceId: mode.portId, mode: null }) });
    },
  },
  {
    id: "ospf-enable",
    words: ["ospf", "enable"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ doc, device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ospf enable" });
      return ok(mode, { edit: (current) => setOspfInterface(current, { deviceId: device.id, interfaceId: mode.portId, ospf: ospfWith(doc, device, mode.portId, { mode: "active" }) }) });
    },
  },
  {
    id: "ospf-passive",
    words: ["ospf", "passive"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ doc, device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ospf passive" });
      return ok(mode, { edit: (current) => setOspfInterface(current, { deviceId: device.id, interfaceId: mode.portId, ospf: ospfWith(doc, device, mode.portId, { mode: "passive" }) }) });
    },
  },
  {
    id: "ospf-disable",
    words: ["ospf", "disable"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ospf disable" });
      return ok(mode, { edit: (current) => setOspfInterface(current, { deviceId: device.id, interfaceId: mode.portId, ospf: null }) });
    },
  },
  {
    id: "ospf-cost",
    words: ["ospf", "cost"],
    syntax: "<coût>",
    modes: ["interface"],
    devices: ["router"],
    required: ["coût"],
    maxArgs: 1,
    run: ({ doc, device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ospf cost" });
      const cost = /^\d{1,5}$/.test(args[0] ?? "") ? Number(args[0]) : Number.NaN;
      if (!isOspfCost(cost)) return invalid(mode, [error("ospf.invalid-cost", { value: args[0] ?? "", min: OSPF_COST_MIN, max: OSPF_COST_MAX })]);
      const current = doc.configurations[device.id]?.ospfInterfaces[mode.portId];
      if (!current) return invalid(mode, [error("ospf.interface-not-enabled", { deviceId: device.id, deviceName: device.name, portId: mode.portId })]);
      return ok(mode, { edit: (next) => setOspfInterface(next, { deviceId: device.id, interfaceId: mode.portId, ospf: { ...current, cost } }) });
    },
  },
  {
    id: "ospf-priority",
    words: ["ospf", "priority"],
    syntax: "<priorité>",
    modes: ["interface"],
    devices: ["router"],
    required: ["priorité"],
    maxArgs: 1,
    run: ({ doc, device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ospf priority" });
      const priority = /^\d{1,3}$/.test(args[0] ?? "") ? Number(args[0]) : Number.NaN;
      if (!isOspfPriority(priority)) return invalid(mode, [error("ospf.invalid-priority", { value: args[0] ?? "", max: OSPF_PRIORITY_MAX })]);
      const current = doc.configurations[device.id]?.ospfInterfaces[mode.portId];
      if (!current) return invalid(mode, [error("ospf.interface-not-enabled", { deviceId: device.id, deviceName: device.name, portId: mode.portId })]);
      return ok(mode, { edit: (next) => setOspfInterface(next, { deviceId: device.id, interfaceId: mode.portId, ospf: { ...current, priority } }) });
    },
  },
  {
    id: "vrrp-group",
    words: ["vrrp"],
    syntax: "<vrid> <adresse> [priority <priorité>] [preempt on|off]",
    modes: ["interface"],
    devices: ["router"],
    required: ["vrid", "adresse"],
    maxArgs: 6,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "vrrp" });
      const [vridText = "", address = "", ...options] = args;
      const vrid = /^\d{1,3}$/.test(vridText) ? Number(vridText) : Number.NaN;
      if (!isVrid(vrid)) return invalid(mode, [error("vrrp.invalid-vrid", { value: vridText, min: VRID_MIN, max: VRID_MAX })]);
      if (!isIpv4Address(address)) return invalid(mode, [error("ipv4.invalid-address", { value: address })]);
      let priority = VRRP_DEFAULT_PRIORITY;
      let preempt = true;
      for (let index = 0; index < options.length; index += 2) {
        const keyword = (options[index] ?? "").toLowerCase();
        const value = options[index + 1];
        if (keyword !== "priority" && keyword !== "preempt") return fail(mode, "cli.unexpected-argument", { word: options[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword === "priority" ? "priorité" : "on|off" });
        if (keyword === "priority") {
          priority = /^\d{1,3}$/.test(value) ? Number(value) : Number.NaN;
          if (!isVrrpPriority(priority)) return invalid(mode, [error("vrrp.invalid-priority", { value, min: VRRP_PRIORITY_MIN, max: VRRP_PRIORITY_MAX })]);
        } else {
          const choice = value.toLowerCase();
          if (choice !== "on" && choice !== "off") return fail(mode, "cli.unexpected-argument", { word: value });
          preempt = choice === "on";
        }
      }
      return ok(mode, { edit: (doc) => setVrrpGroup(doc, { deviceId: device.id, interfaceId: mode.portId, group: { vrid, address, priority, preempt } }) });
    },
  },
  {
    id: "vrrp-clear",
    words: ["vrrp", "clear"],
    syntax: "",
    modes: ["interface"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "vrrp clear" });
      return ok(mode, { edit: (doc) => setVrrpGroup(doc, { deviceId: device.id, interfaceId: mode.portId, group: null }) });
    },
  },
  {
    id: "ospf-area",
    words: ["ospf", "area"],
    syntax: "<zone>",
    modes: ["interface"],
    devices: ["router"],
    required: ["zone"],
    maxArgs: 1,
    run: ({ doc, device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "ospf area" });
      const area = parseOspfArea(args[0] ?? "");
      if (area === null) return invalid(mode, [error("ospf.invalid-area", { value: args[0] ?? "" })]);
      const current = doc.configurations[device.id]?.ospfInterfaces[mode.portId];
      if (!current) return invalid(mode, [error("ospf.interface-not-enabled", { deviceId: device.id, deviceName: device.name, portId: mode.portId })]);
      return ok(mode, { edit: (next) => setOspfInterface(next, { deviceId: device.id, interfaceId: mode.portId, ospf: { ...current, area } }) });
    },
  },
  {
    id: "bgp-as",
    words: ["bgp", "as"],
    syntax: "<as>",
    modes: ["config"],
    devices: ["router"],
    required: ["as"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const as = asNumber(args[0] ?? "");
      if (as === null) return invalid(mode, [error("bgp.invalid-as", { value: args[0] ?? "", min: BGP_AS_MIN, max: BGP_AS_MAX })]);
      return ok(mode, { edit: (doc) => setBgpAs(doc, { deviceId: device.id, as }) });
    },
  },
  {
    id: "bgp-disable",
    words: ["bgp", "disable"],
    syntax: "",
    modes: ["config"],
    devices: ["router"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      return ok(mode, { edit: (doc) => setBgpAs(doc, { deviceId: device.id, as: null }) });
    },
  },
  {
    id: "bgp-neighbor",
    words: ["bgp", "neighbor"],
    syntax: "<adresse> remote-as <as> | <adresse> delete",
    modes: ["config"],
    devices: ["router"],
    required: ["adresse"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [address = "", keyword = "", value] = args;
      if (keyword.toLowerCase() === "delete") return ok(mode, { edit: (doc) => setBgpNeighbor(doc, { deviceId: device.id, address, remoteAs: null }) });
      if (keyword.toLowerCase() !== "remote-as") return keyword === "" ? fail(mode, "cli.missing-argument", { argument: "remote-as" }) : fail(mode, "cli.unexpected-argument", { word: keyword });
      if (value === undefined) return fail(mode, "cli.missing-argument", { argument: "as" });
      const remoteAs = asNumber(value);
      if (remoteAs === null) return invalid(mode, [error("bgp.invalid-as", { value, min: BGP_AS_MIN, max: BGP_AS_MAX })]);
      return ok(mode, { edit: (doc) => setBgpNeighbor(doc, { deviceId: device.id, address, remoteAs }) });
    },
  },
  {
    id: "bgp-network",
    words: ["bgp", "network"],
    syntax: "<réseau>/<préfixe> [delete]",
    modes: ["config"],
    devices: ["router"],
    required: ["réseau"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const { address, mask, rest } = splitCidr(args);
      const parsed = parseIpv4Input(address, mask);
      if (!parsed.ok) return invalid(mode, parsed.errors);
      const [keyword] = rest;
      if (keyword !== undefined && keyword.toLowerCase() !== "delete") return fail(mode, "cli.unexpected-argument", { word: keyword });
      const network = { address: parsed.ipv4.address, prefixLength: parsed.ipv4.prefixLength };
      return ok(mode, { edit: (doc) => setBgpNetwork(doc, { deviceId: device.id, network, present: keyword === undefined }) });
    },
  },
  {
    id: "ont-add",
    words: ["ont", "add"],
    syntax: "<port> <numéro-de-série> [onu-id <identifiant>]",
    modes: ["config"],
    devices: ["olt"],
    required: ["port", "numéro-de-série"],
    maxArgs: 4,
    run: ({ device, mode, args }) => {
      const [portArg = "", serial = "", keyword, value] = args;
      const port = ponPort(device, portArg);
      if (port === null) return fail(mode, "cli.unknown-port", { port: portArg, ports: getModel(device.model).ports.map((item) => item.id).join(", ") });
      if (keyword === undefined) return ok(mode, { edit: (doc) => setPonAuthorization(doc, { deviceId: device.id, portId: port, serial, present: true }) });
      if (keyword.toLowerCase() !== "onu-id") return fail(mode, "cli.unexpected-argument", { word: keyword });
      if (value === undefined) return fail(mode, "cli.missing-argument", { argument: "identifiant" });
      const onuId = /^\d{1,4}$/.test(value) ? Number(value) : Number.NaN;
      if (Number.isNaN(onuId)) {
        const max = ONU_ID_MAX[ponTechnologyOf(device.model) ?? "gpon"];
        return invalid(mode, [error("pon.invalid-onu-id", { deviceId: device.id, deviceName: device.name, portId: port, value, max })]);
      }
      return ok(mode, { edit: (doc) => setPonAuthorization(doc, { deviceId: device.id, portId: port, serial, present: true, onuId }) });
    },
  },
  {
    id: "ont-delete",
    words: ["ont", "delete"],
    syntax: "<port> <numéro-de-série>",
    modes: ["config"],
    devices: ["olt"],
    required: ["port", "numéro-de-série"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      const [portArg = "", serial = ""] = args;
      const port = ponPort(device, portArg);
      if (port === null) return fail(mode, "cli.unknown-port", { port: portArg, ports: getModel(device.model).ports.map((item) => item.id).join(", ") });
      return ok(mode, { edit: (doc) => setPonAuthorization(doc, { deviceId: device.id, portId: port, serial, present: false }) });
    },
  },
  {
    id: "service",
    words: ["service"],
    syntax: "<internet|voip|iptv> vlan <vlan> down <garanti>/<max> [up <garanti>/<max>] | <service> delete",
    modes: ["config"],
    devices: ["olt"],
    required: ["service", "vlan"],
    maxArgs: 7,
    run: ({ device, mode, args }) => {
      const [name = "", keyword = "", vlanText, downWord, downText, upWord, upText] = args;
      const service = name.toLowerCase();
      if (!isPonService(service)) return fail(mode, "cli.unexpected-argument", { word: name });
      if (keyword.toLowerCase() === "delete") {
        if (args.length > 2) return fail(mode, "cli.unexpected-argument", { word: args[2] ?? "" });
        return ok(mode, { edit: (doc) => setPonService(doc, { deviceId: device.id, service, profile: null }) });
      }
      if (keyword.toLowerCase() !== "vlan") return fail(mode, "cli.missing-argument", { argument: "vlan" });
      if (vlanText === undefined) return fail(mode, "cli.missing-argument", { argument: "vlan" });
      const vlan = vlanNumber(vlanText);
      if (vlan === null) return invalid(mode, [error("vlan.invalid-id", { value: vlanText, min: VLAN_MIN, max: VLAN_MAX })]);
      if (downWord?.toLowerCase() !== "down") return fail(mode, "cli.missing-argument", { argument: "down" });
      if (downText === undefined) return fail(mode, "cli.missing-argument", { argument: "garanti/max" });
      const downstream = parseRateInput(downText);
      if (downstream === null) return invalid(mode, [error("pon.invalid-rate", { value: downText })]);
      if (isDownstreamOnly(service)) {
        if (upWord !== undefined) return fail(mode, "cli.unexpected-argument", { word: upWord });
        return ok(mode, { edit: (doc) => setPonService(doc, { deviceId: device.id, service, profile: { vlan, downstream, upstream: null } }) });
      }
      if (upWord?.toLowerCase() !== "up") return fail(mode, "cli.missing-argument", { argument: "up" });
      if (upText === undefined) return fail(mode, "cli.missing-argument", { argument: "garanti/max" });
      const upstream = parseRateInput(upText);
      if (upstream === null) return invalid(mode, [error("pon.invalid-rate", { value: upText })]);
      return ok(mode, { edit: (doc) => setPonService(doc, { deviceId: device.id, service, profile: { vlan, downstream, upstream } }) });
    },
  },
  {
    id: "ont-services",
    words: ["ont", "services"],
    syntax: "<port> <numéro-de-série> <internet,voip,iptv|none>",
    modes: ["config"],
    devices: ["olt"],
    required: ["port", "numéro-de-série", "services"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [portArg = "", serial = "", list = ""] = args;
      const port = ponPort(device, portArg);
      if (port === null) return fail(mode, "cli.unknown-port", { port: portArg, ports: getModel(device.model).ports.map((item) => item.id).join(", ") });
      const services = parseServiceList(list);
      if (services === null) return invalid(mode, [error("pon.invalid-service-list", { value: list })]);
      return ok(mode, { edit: (doc) => setOntServices(doc, { deviceId: device.id, portId: port, serial, services }) });
    },
  },
  {
    id: "serial-number",
    words: ["serial-number"],
    syntax: "<numéro-de-série>",
    modes: ["config"],
    devices: ["ont"],
    required: ["numéro-de-série"],
    maxArgs: 1,
    run: ({ device, mode, args }) => ok(mode, { edit: (doc) => setOntSerial(doc, { deviceId: device.id, serial: args[0] ?? "" }) }),
  },
  // ------------------------------------------------ Pare-feu (v18)
  ...(["policies", "sessions", "log", "objects"] as const).map(
    (what): CommandSpec => ({
      id: `show-firewall-${what}`,
      words: ["show", "firewall", what],
      syntax: "",
      modes: ALL_MODES,
      devices: ["firewall"],
      required: [],
      maxArgs: 0,
      run: ({ mode }) => ok(mode, { request: { kind: `show-firewall-${what}` } }),
    }),
  ),
  {
    id: "zone",
    words: ["zone"],
    syntax: "<lan|wan|dmz|guest|none>",
    modes: ["interface"],
    devices: ["firewall"],
    required: ["zone"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "zone" });
      const value = (args[0] ?? "").toLowerCase();
      if (value !== "none" && !isFirewallZone(value)) return invalid(mode, [error("firewall.invalid-zone", { value: args[0] ?? "" })]);
      return ok(mode, { edit: (doc) => setFirewallZone(doc, { deviceId: device.id, portId: mode.portId, zone: value === "none" ? null : value }) });
    },
  },
  {
    id: "admin-ping",
    words: ["admin-ping"],
    syntax: "<on|off>",
    modes: ["interface"],
    devices: ["firewall"],
    required: ["on|off"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (mode.kind !== "interface") return fail(mode, "cli.wrong-mode", { command: "admin-ping" });
      const value = (args[0] ?? "").toLowerCase();
      if (value !== "on" && value !== "off") return fail(mode, "cli.unexpected-argument", { word: args[0] ?? "" });
      return ok(mode, { edit: (doc) => setFirewallAdminPing(doc, { deviceId: device.id, portId: mode.portId, enabled: value === "on" }) });
    },
  },
  {
    id: "object-address",
    words: ["object", "address"],
    syntax: "<nom> <réseau>/<préfixe> | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom", "réseau"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [name = "", ...rest] = args;
      if (rest[0]?.toLowerCase() === "delete" && rest.length === 1) return ok(mode, { edit: (doc) => setFirewallAddress(doc, { deviceId: device.id, name, value: null }) });
      const { address, mask } = splitCidr(rest);
      if (mask === "") return fail(mode, "cli.missing-argument", { argument: "préfixe" });
      const prefixLength = parsePrefixOrMask(mask);
      if (prefixLength === null) return invalid(mode, [error("ipv4.invalid-mask", { value: mask })]);
      return ok(mode, { edit: (doc) => setFirewallAddress(doc, { deviceId: device.id, name, value: { address, prefixLength } }) });
    },
  },
  {
    id: "object-service",
    words: ["object", "service"],
    syntax: "<nom> <tcp|udp> <port>[-<port>] | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom", "protocole"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [name = "", protocolText = "", range = ""] = args;
      if (protocolText.toLowerCase() === "delete" && args.length === 2) return ok(mode, { edit: (doc) => setFirewallService(doc, { deviceId: device.id, name, value: null }) });
      const protocol = protocolText.toLowerCase();
      if (protocol !== "tcp" && protocol !== "udp") return invalid(mode, [error("app.invalid-protocol", { value: protocolText })]);
      if (range === "") return fail(mode, "cli.missing-argument", { argument: "port" });
      const ports = parsePortRange(range);
      if (!ports) return invalid(mode, [error("app.invalid-port", { value: range })]);
      return ok(mode, { edit: (doc) => setFirewallService(doc, { deviceId: device.id, name, value: { protocol, ...ports } }) });
    },
  },
  ...(["address", "service"] as const).map(
    (family): CommandSpec => ({
      id: `object-group-${family}`,
      words: ["object", "group", family],
      syntax: "<nom> <membre>[,<membre>…] | <nom> delete",
      modes: ["config"],
      devices: ["firewall"],
      required: ["nom", "membres"],
      maxArgs: 2,
      run: ({ device, mode, args }) => {
        const [name = "", list = ""] = args;
        const members = list.toLowerCase() === "delete" ? null : splitList(list);
        const command = family === "address" ? setFirewallAddressGroup : setFirewallServiceGroup;
        return ok(mode, { edit: (doc) => command(doc, { deviceId: device.id, name, members }) });
      },
    }),
  ),
  {
    id: "object-pool",
    words: ["object", "pool"],
    syntax: "<nom> <début>-<fin> | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom", "plage"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      const [name = "", range = ""] = args;
      if (range.toLowerCase() === "delete") return ok(mode, { edit: (doc) => setFirewallPool(doc, { deviceId: device.id, name, value: null }) });
      const [start = "", end = start] = range.split("-");
      return ok(mode, { edit: (doc) => setFirewallPool(doc, { deviceId: device.id, name, value: { start, end } }) });
    },
  },
  {
    id: "vip",
    words: ["vip"],
    syntax: "<nom> <interface> <externe> <interne> [<tcp|udp> <port-externe> <port-interne>] | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom", "interface"],
    maxArgs: 7,
    run: ({ device, mode, args }) => {
      const [name = "", portText = "", external = "", mapped = "", protocolText, externalText, mappedText] = args;
      if (portText.toLowerCase() === "delete" && args.length === 2) return ok(mode, { edit: (doc) => setFirewallVirtualIp(doc, { deviceId: device.id, name, value: null }) });
      if (mapped === "") return fail(mode, "cli.missing-argument", { argument: external === "" ? "externe" : "interne" });
      const protocol = protocolText?.toLowerCase() ?? null;
      if (protocol !== null && protocol !== "tcp" && protocol !== "udp") return invalid(mode, [error("app.invalid-protocol", { value: protocolText ?? "" })]);
      const externalPort = externalText === undefined ? null : parseAppPort(externalText);
      const mappedPort = mappedText === undefined ? null : parseAppPort(mappedText);
      if (protocol !== null && (externalPort === null || mappedPort === null)) return invalid(mode, [error("app.invalid-port", { value: (externalPort === null ? externalText : mappedText) ?? "" })]);
      return ok(mode, {
        edit: (doc) => setFirewallVirtualIp(doc, { deviceId: device.id, name, value: { interface: portText.toLowerCase(), external, mapped, protocol, externalPort, mappedPort } }),
      });
    },
  },
  {
    id: "schedule",
    words: ["schedule"],
    syntax: "<nom> <jours> <hh:mm>-<hh:mm> | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom", "jours"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [name = "", daysText = "", hours = ""] = args;
      if (daysText.toLowerCase() === "delete" && args.length === 2) return ok(mode, { edit: (doc) => setFirewallSchedule(doc, { deviceId: device.id, name, value: null }) });
      const days = splitList(daysText.toLowerCase());
      if (days.some((day) => !isWeekDay(day))) return invalid(mode, [error("firewall.invalid-schedule", { name })]);
      const [startText = "", endText = ""] = hours.split("-");
      const start = parseClockTime(startText);
      const end = parseClockTime(endText);
      if (start === null || end === null) return invalid(mode, [error("firewall.invalid-schedule", { name })]);
      return ok(mode, { edit: (doc) => setFirewallSchedule(doc, { deviceId: device.id, name, value: { days: days.filter(isWeekDay), start, end } }) });
    },
  },
  {
    id: "security-profile",
    words: ["security-profile"],
    syntax: "<nom> [block-categories <c>,…] [block-apps <a>,…] [ips] [antivirus] [tls-inspection] | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom"],
    maxArgs: 9,
    run: ({ device, mode, args }) => {
      const [name = "", ...rest] = args;
      if (rest.length === 1 && rest[0]?.toLowerCase() === "delete") return ok(mode, { edit: (doc) => setFirewallProfile(doc, { deviceId: device.id, name, value: null }) });
      let categories: string[] = [];
      let applications: string[] = [];
      let ips = false;
      let antivirus = false;
      let tlsInspection = false;
      for (let index = 0; index < rest.length; index += 1) {
        const word = (rest[index] ?? "").toLowerCase();
        if (word === "ips") ips = true;
        else if (word === "antivirus") antivirus = true;
        else if (word === "tls-inspection") tlsInspection = true;
        else if (word === "block-categories" || word === "block-apps") {
          const list = rest[index + 1];
          if (list === undefined) return fail(mode, "cli.missing-argument", { argument: word });
          if (word === "block-categories") categories = splitList(list.toLowerCase());
          else applications = splitList(list.toLowerCase());
          index += 1;
        } else return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
      }
      const value = { categories: categories as WebCategory[], applications: applications as Application[], ips, antivirus, tlsInspection };
      return ok(mode, { edit: (doc) => setFirewallProfile(doc, { deviceId: device.id, name, value }) });
    },
  },
  {
    id: "sdwan-member",
    words: ["sdwan", "member"],
    syntax: "<port> <passerelle> [priority <1-100>] | <port> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["port", "passerelle"],
    maxArgs: 4,
    run: ({ device, mode, args }) => {
      const [portText = "", second = "", keyword, priorityText] = args;
      const portId = portText.toLowerCase();
      if (second.toLowerCase() === "delete" && args.length === 2) return ok(mode, { edit: (doc) => setSdwanMember(doc, { deviceId: device.id, portId, value: null }) });
      if (keyword !== undefined && keyword.toLowerCase() !== "priority") return fail(mode, "cli.unexpected-argument", { word: keyword });
      if (keyword !== undefined && priorityText === undefined) return fail(mode, "cli.missing-argument", { argument: "priority" });
      const priority = priorityText === undefined ? 1 : Number(priorityText);
      return ok(mode, { edit: (doc) => setSdwanMember(doc, { deviceId: device.id, portId, value: { gateway: second, priority } }) });
    },
  },
  {
    id: "sdwan-probe",
    words: ["sdwan", "probe"],
    syntax: "<cible|gateway> [interval <s>] [failures <n>] [recoveries <n>]",
    modes: ["config"],
    devices: ["firewall"],
    required: ["cible"],
    maxArgs: 7,
    run: ({ device, mode, args }) => {
      const [targetText = "", ...rest] = args;
      const values: Record<string, number> = { interval: SDWAN_DEFAULTS.intervalSeconds, failures: SDWAN_DEFAULTS.failures, recoveries: SDWAN_DEFAULTS.recoveries };
      for (let index = 0; index < rest.length; index += 2) {
        const word = (rest[index] ?? "").toLowerCase();
        const value = rest[index + 1];
        if (!(word in values)) return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: word });
        values[word] = /^\d{1,2}$/.test(value) ? Number(value) : Number.NaN;
      }
      const target = targetText.toLowerCase() === "gateway" ? null : targetText;
      return ok(mode, {
        edit: (doc) => setSdwanProbe(doc, { deviceId: device.id, target, intervalSeconds: values["interval"] ?? Number.NaN, failures: values["failures"] ?? Number.NaN, recoveries: values["recoveries"] ?? Number.NaN }),
      });
    },
  },
  {
    id: "vpn-tunnel",
    words: ["vpn", "tunnel"],
    syntax: "<nom> interface <port> peer <adresse> local <réseau>/<préfixe>[,…] remote <réseau>/<préfixe>[,…] key <identifiant> | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom"],
    maxArgs: 11,
    run: ({ device, mode, args }) => {
      const [name = "", ...rest] = args;
      if (rest[0]?.toLowerCase() === "delete" && rest.length === 1) return ok(mode, { edit: (doc) => setVpnTunnel(doc, { deviceId: device.id, name, value: null }) });
      const values: Record<string, string | undefined> = { interface: undefined, peer: undefined, local: undefined, remote: undefined, key: undefined };
      for (let index = 0; index < rest.length; index += 2) {
        const word = (rest[index] ?? "").toLowerCase();
        const value = rest[index + 1];
        if (!(word in values)) return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: word });
        values[word] = value;
      }
      for (const word of Object.keys(values)) if (values[word] === undefined) return fail(mode, "cli.missing-argument", { argument: word });
      const networks = (text: string) =>
        text.split(",").map((item) => {
          const [address = "", prefix = ""] = item.split("/");
          return { address, prefixLength: /^\d{1,2}$/.test(prefix) ? Number(prefix) : Number.NaN };
        });
      const value = {
        interface: (values["interface"] ?? "").toLowerCase(),
        peer: values["peer"] ?? "",
        localNetworks: networks(values["local"] ?? ""),
        remoteNetworks: networks(values["remote"] ?? ""),
        keyId: values["key"] ?? "",
      };
      return ok(mode, { edit: (doc) => setVpnTunnel(doc, { deviceId: device.id, name, value }) });
    },
  },
  {
    id: "domain",
    words: ["domain"],
    syntax: "<nom> interfaces <port>[,…] | <nom> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["nom"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [name = "", keyword, list] = args;
      if (keyword?.toLowerCase() === "delete" && list === undefined) return ok(mode, { edit: (doc) => setFirewallDomain(doc, { deviceId: device.id, name, interfaces: null }) });
      if (keyword === undefined || list === undefined) return fail(mode, "cli.missing-argument", { argument: "interfaces" });
      if (keyword.toLowerCase() !== "interfaces") return fail(mode, "cli.unexpected-argument", { word: keyword });
      const interfaces = list.split(",").map((item) => item.trim().toLowerCase()).filter((item) => item !== "");
      return ok(mode, { edit: (doc) => setFirewallDomain(doc, { deviceId: device.id, name, interfaces }) });
    },
  },
  {
    id: "ha",
    words: ["ha"],
    syntax: "group <1-255> priority <1-255> heartbeat <port> [monitor <port>[,…]] | delete",
    modes: ["config"],
    devices: ["firewall"],
    required: [],
    maxArgs: 8,
    run: ({ device, mode, args }) => {
      if (args.length === 1 && args[0]?.toLowerCase() === "delete") return ok(mode, { edit: (doc) => setFirewallHa(doc, { deviceId: device.id, value: null }) });
      const values: Record<string, string | undefined> = { group: undefined, priority: undefined, heartbeat: undefined, monitor: "" };
      for (let index = 0; index < args.length; index += 2) {
        const word = (args[index] ?? "").toLowerCase();
        const value = args[index + 1];
        if (!(word in values)) return fail(mode, "cli.unexpected-argument", { word: args[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: word });
        values[word] = value;
      }
      for (const word of ["group", "priority", "heartbeat"]) if (values[word] === undefined) return fail(mode, "cli.missing-argument", { argument: word });
      const number = (text: string | undefined) => (text !== undefined && /^\d{1,3}$/.test(text) ? Number(text) : Number.NaN);
      const monitored = (values["monitor"] ?? "").split(",").map((item) => item.trim().toLowerCase()).filter((item) => item !== "");
      const value = { group: number(values["group"]), priority: number(values["priority"]), heartbeat: (values["heartbeat"] ?? "").toLowerCase(), monitored };
      return ok(mode, { edit: (doc) => setFirewallHa(doc, { deviceId: device.id, value }) });
    },
  },
  {
    id: "ha-virtual-address",
    words: ["ha", "virtual-address"],
    syntax: "<port> <adresse> | <port> delete",
    modes: ["config"],
    devices: ["firewall"],
    required: ["port", "adresse"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      const [portText = "", second = ""] = args;
      const portId = portText.toLowerCase();
      const address = second.toLowerCase() === "delete" ? null : second;
      return ok(mode, { edit: (doc) => setHaVirtualAddress(doc, { deviceId: device.id, portId, address }) });
    },
  },
  {
    id: "management-ip",
    words: ["management", "ip"],
    syntax: "<adresse> <masque> [passerelle]",
    modes: ["config"],
    devices: ["switch"],
    required: ["adresse"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      if (!isManagedModel(device.model)) return invalid(mode, [error("cloud.not-managed", { deviceId: device.id, deviceName: device.name })]);
      const { address, mask, rest } = splitCidr(args);
      if (mask === "") return fail(mode, "cli.missing-argument", { argument: "masque" });
      const parsed = parseIpv4Input(address, mask);
      if (!parsed.ok) return invalid(mode, parsed.errors);
      const gateway = rest[0] ?? null;
      if (gateway !== null && !isIpv4Address(gateway)) return invalid(mode, [error("ipv4.invalid-address", { value: gateway })]);
      return ok(mode, {
        edit: (doc) => chain(setInterfaceIpv4(doc, { deviceId: device.id, portId: MANAGEMENT_INTERFACE, ipv4: parsed.ipv4 }), (next) => setDefaultGateway(next, { deviceId: device.id, gateway })),
      });
    },
  },
  {
    id: "management-dhcp",
    words: ["management", "dhcp"],
    syntax: "",
    modes: ["config"],
    devices: ["switch"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => {
      if (!isManagedModel(device.model)) return invalid(mode, [error("cloud.not-managed", { deviceId: device.id, deviceName: device.name })]);
      return ok(mode, { edit: (doc) => setInterfaceDhcp(doc, { deviceId: device.id, portId: MANAGEMENT_INTERFACE, enabled: true }) });
    },
  },
  {
    id: "cloud-controller",
    words: ["cloud", "controller"],
    syntax: "[delete]",
    modes: ["config"],
    devices: ["cloud"],
    required: [],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      if (args.length === 1 && args[0]?.toLowerCase() !== "delete") return fail(mode, "cli.unexpected-argument", { word: args[0] ?? "" });
      const deviceId = args.length === 1 ? null : device.id;
      return ok(mode, { edit: (doc) => setCloudController(doc, { deviceId }) });
    },
  },
  {
    id: "organization",
    words: ["organization"],
    syntax: "<nom>",
    modes: ["config"],
    devices: ["cloud"],
    required: ["nom"],
    maxArgs: 12,
    run: ({ mode, args }) => ok(mode, { edit: (doc) => setCloudOrganization(doc, { name: args.join(" ") }) }),
  },
  {
    id: "site",
    words: ["site"],
    syntax: "<nom> | <nom> delete | <nom> template <modèle>|none | <nom> map <x> <y>|none | <nom> vpn <pare-feu> <wan> <réseau>/<préfixe>[,…] | <nom> vpn none",
    modes: ["config"],
    devices: ["cloud"],
    required: ["nom"],
    maxArgs: 5,
    run: ({ mode, args }) => {
      const [name = "", keyword, first, second, third] = args;
      const word = keyword?.toLowerCase();
      if (word === "vpn" && first?.toLowerCase() === "none" && second === undefined) return ok(mode, { edit: (doc) => setCloudSiteVpn(doc, { site: name, vpn: null }) });
      if (word === "vpn" && first !== undefined && second !== undefined && third !== undefined) {
        const networks = third.split(",").map((item) => {
          const [address = "", prefix = ""] = item.split("/");
          return { address, prefixLength: /^\d{1,2}$/.test(prefix) ? Number(prefix) : Number.NaN };
        });
        // Le pare-feu se désigne par son nom (ou son identifiant).
        return ok(mode, {
          edit: (doc) => {
            const device = doc.topology.devices.find((item) => item.name.toLowerCase() === first.toLowerCase() || item.id === first);
            return setCloudSiteVpn(doc, { site: name, vpn: { firewall: device?.id ?? first, wan: second.toLowerCase(), networks } });
          },
        });
      }
      if (word === "template" && first !== undefined && second === undefined) {
        return ok(mode, { edit: (doc) => setCloudSiteTemplate(doc, { site: name, template: first.toLowerCase() === "none" ? null : first }) });
      }
      if (word === "map" && first?.toLowerCase() === "none" && second === undefined) return ok(mode, { edit: (doc) => setCloudSiteMap(doc, { site: name, position: null }) });
      if (word === "map" && first !== undefined && second !== undefined) {
        const coordinate = (value: string) => (/^\d{1,3}$/.test(value) ? Number(value) : Number.NaN);
        return ok(mode, { edit: (doc) => setCloudSiteMap(doc, { site: name, position: { x: coordinate(first), y: coordinate(second) } }) });
      }
      if (keyword !== undefined && (word !== "delete" || first !== undefined)) return fail(mode, "cli.unexpected-argument", { word: keyword });
      return ok(mode, { edit: (doc) => setCloudSite(doc, { name, present: keyword === undefined }) });
    },
  },
  {
    id: "template",
    words: ["template"],
    syntax: "<nom> | <nom> delete",
    modes: ["config"],
    devices: ["cloud"],
    required: ["nom"],
    maxArgs: 2,
    run: ({ mode, args }) => {
      const [name = "", keyword] = args;
      if (keyword !== undefined && keyword.toLowerCase() !== "delete") return fail(mode, "cli.unexpected-argument", { word: keyword });
      return ok(mode, { edit: (doc) => setCloudTemplate(doc, { name, present: keyword === undefined }) });
    },
  },
  {
    id: "claim",
    words: ["claim"],
    syntax: "<numéro de série> site <nom>",
    modes: ["config"],
    devices: ["cloud"],
    required: ["numéro de série"],
    maxArgs: 3,
    run: ({ mode, args }) => {
      const [serial = "", keyword, site] = args;
      if (keyword === undefined || site === undefined) return fail(mode, "cli.missing-argument", { argument: "site" });
      if (keyword.toLowerCase() !== "site") return fail(mode, "cli.unexpected-argument", { word: keyword });
      return ok(mode, { edit: (doc) => claimCloudDevice(doc, { serial, site }) });
    },
  },
  {
    id: "release",
    words: ["release"],
    syntax: "<numéro de série>",
    modes: ["config"],
    devices: ["cloud"],
    required: ["numéro de série"],
    maxArgs: 1,
    run: ({ mode, args }) => ok(mode, { edit: (doc) => releaseCloudDevice(doc, { serial: args[0] ?? "" }) }),
  },
  {
    id: "ssid",
    words: ["ssid"],
    syntax: "<site> <nom> open|wpa2 <phrase>|wpa3 <phrase>|enterprise vlan <n> [portal] [policy <politique>] | <site> <nom> delete",
    modes: ["config"],
    devices: ["cloud"],
    required: ["site", "nom"],
    maxArgs: 9,
    run: ({ mode, args }) => {
      const [site = "", name = "", securityWord, ...rest] = args;
      const word = securityWord?.toLowerCase();
      if (word === "delete" && rest.length === 0) return ok(mode, { edit: (doc) => setCloudSsid(doc, { site, name, value: null }) });
      const security = word === "open" ? "open" : word === "wpa2" ? "wpa2-psk" : word === "wpa3" ? "wpa3-sae" : word === "enterprise" ? "wpa2-enterprise" : null;
      if (security === null) return fail(mode, word === undefined ? "cli.missing-argument" : "cli.unexpected-argument", word === undefined ? { argument: "sécurité" } : { word: securityWord ?? "" });
      const personal = security === "wpa2-psk" || security === "wpa3-sae";
      const passphrase = personal ? (rest.shift() ?? null) : null;
      if (personal && passphrase === null) return fail(mode, "cli.missing-argument", { argument: "phrase" });
      let vlan = Number.NaN;
      let captivePortal = false;
      let policy: string | null = null;
      for (let index = 0; index < rest.length; index += 1) {
        const keyword = (rest[index] ?? "").toLowerCase();
        if (keyword === "portal") {
          captivePortal = true;
          continue;
        }
        if (keyword !== "vlan" && keyword !== "policy") return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
        const value = rest[index + 1];
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword === "vlan" ? "vlan" : "politique" });
        if (keyword === "vlan") vlan = vlanNumber(value) ?? Number.NaN;
        else policy = value;
        index += 1;
      }
      if (Number.isNaN(vlan)) return fail(mode, "cli.missing-argument", { argument: "vlan" });
      return ok(mode, { edit: (doc) => setCloudSsid(doc, { site, name, value: { security, passphrase, vlan, captivePortal, policy } }) });
    },
  },
  {
    id: "operator",
    words: ["operator"],
    syntax: "<nom> admin|read-only | <nom> delete",
    modes: ["config"],
    devices: ["cloud"],
    required: ["nom", "rôle"],
    maxArgs: 2,
    run: ({ mode, args }) => {
      const [name = "", word = ""] = args;
      const role = word.toLowerCase();
      return ok(mode, { edit: (doc) => setCloudOperator(doc, { name, role: role === "delete" ? null : role }) });
    },
  },
  {
    id: "firmware",
    words: ["firmware"],
    syntax: "<modèle> <version> | <modèle> default",
    modes: ["config"],
    devices: ["cloud"],
    required: ["modèle", "version"],
    maxArgs: 2,
    run: ({ mode, args }) => {
      const [model = "", version = ""] = args;
      const modelId = model.toUpperCase();
      return ok(mode, { edit: (doc) => setCloudFirmware(doc, { model: modelId, version: version.toLowerCase() === "default" ? null : version }) });
    },
  },
  {
    id: "group-policy",
    words: ["group-policy"],
    syntax: "<nom> [block <catégorie>,…] [limit <Mb/s>] | <nom> delete",
    modes: ["config"],
    devices: ["cloud"],
    required: ["nom"],
    maxArgs: 5,
    run: ({ mode, args }) => {
      const [name = "", ...rest] = args;
      if (rest.length === 1 && rest[0]?.toLowerCase() === "delete") return ok(mode, { edit: (doc) => setCloudPolicy(doc, { name, value: null }) });
      let blockedCategories: string[] = [];
      let rateLimitMbps: number | null = null;
      for (let index = 0; index < rest.length; index += 2) {
        const keyword = (rest[index] ?? "").toLowerCase();
        const value = rest[index + 1];
        if (keyword !== "block" && keyword !== "limit") return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword === "block" ? "catégories" : "Mb/s" });
        if (keyword === "block") blockedCategories = value.toLowerCase().split(",").filter((item) => item !== "");
        else rateLimitMbps = /^\d{1,4}$/.test(value) ? Number(value) : Number.NaN;
      }
      return ok(mode, { edit: (doc) => setCloudPolicy(doc, { name, value: { blockedCategories, rateLimitMbps } }) });
    },
  },
  {
    id: "user",
    words: ["user"],
    syntax: "<identité> password <mot de passe> | <identité> delete",
    modes: ["config"],
    devices: ["cloud"],
    required: ["identité"],
    maxArgs: 3,
    run: ({ mode, args }) => {
      const [identity = "", keyword, password] = args;
      if (keyword?.toLowerCase() === "delete" && password === undefined) return ok(mode, { edit: (doc) => setCloudUser(doc, { identity, password: null }) });
      if (keyword === undefined || password === undefined) return fail(mode, "cli.missing-argument", { argument: "password" });
      if (keyword.toLowerCase() !== "password") return fail(mode, "cli.unexpected-argument", { word: keyword });
      return ok(mode, { edit: (doc) => setCloudUser(doc, { identity, password }) });
    },
  },
  {
    id: "wifi-connect",
    words: ["wifi", "connect"],
    syntax: "<ssid> [key <phrase>] [user <identité> password <mot de passe>]",
    modes: ["operation"],
    devices: ["pc"],
    required: ["ssid"],
    maxArgs: 7,
    run: ({ mode, args }) => {
      const [ssid = "", ...rest] = args;
      let passphrase: string | null = null;
      let identity: string | null = null;
      let password: string | null = null;
      for (let index = 0; index < rest.length; index += 2) {
        const keyword = (rest[index] ?? "").toLowerCase();
        const value = rest[index + 1];
        if (keyword !== "key" && keyword !== "user" && keyword !== "password") return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword });
        if (keyword === "key") passphrase = value;
        else if (keyword === "user") identity = value;
        else password = value;
      }
      return ok(mode, { request: { kind: "wifi-connect", ssid, passphrase, identity, password } });
    },
  },
  {
    id: "wifi-disconnect",
    words: ["wifi", "disconnect"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "wifi-disconnect" } }),
  },
  {
    id: "wifi-accept",
    words: ["wifi", "accept"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "wifi-accept" } }),
  },
  {
    id: "show-wifi",
    words: ["show", "wifi"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["pc", "ap"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-wifi" } }),
  },
  {
    id: "show-poe",
    words: ["show", "poe"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["switch", "ap"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-poe" } }),
  },
  {
    id: "show-dsl",
    words: ["show", "dsl"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["dslam", "modem"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-dsl" } }),
  },
  // ------------------------------------------------ Téléphonie analogique (v40)
  {
    id: "show-phone",
    words: ["show", "phone"],
    syntax: "",
    modes: ["operation"],
    devices: ["analog-phone", "ip-phone"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-phone" } }),
  },
  {
    id: "show-lines",
    words: ["show", "lines"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["exchange"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-lines" } }),
  },
  ...(["off-hook", "on-hook"] as const).map(
    (action): CommandSpec => ({
      id: action,
      words: [action],
      syntax: "",
      modes: ["operation"],
      devices: ["analog-phone", "ip-phone"],
      required: [],
      maxArgs: 0,
      run: ({ mode }) => ok(mode, { request: { kind: "phone", action } }),
    }),
  ),
  {
    id: "dial",
    words: ["dial"],
    syntax: "<numéro>",
    modes: ["operation"],
    devices: ["analog-phone", "ip-phone"],
    required: ["numéro"],
    // Numéro écrit d'un bloc ou par groupes (« 01 99 00 00 02 ») ; analysé par le moteur.
    maxArgs: 5,
    run: ({ mode, args }) => ok(mode, { request: { kind: "phone", action: "dial", number: args.join("") } }),
  },
  {
    id: "show-sip",
    words: ["show", "sip"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["ip-phone", "ipbx"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-sip" } }),
  },
  {
    id: "sip-server",
    words: ["sip", "server"],
    syntax: "<adresse> extension <extension>",
    modes: ["config"],
    devices: ["ip-phone"],
    required: ["adresse", "extension"],
    maxArgs: 3,
    run: ({ device, mode, args }) => {
      const [server = "", keyword = "", extension] = args;
      if (keyword.toLowerCase() !== "extension") return fail(mode, "cli.unexpected-argument", { word: keyword });
      if (extension === undefined) return fail(mode, "cli.missing-argument", { argument: "extension" });
      return ok(mode, { edit: (doc) => setSipAccount(doc, { deviceId: device.id, account: { server, extension } }) });
    },
  },
  {
    id: "sip-clear",
    words: ["sip", "clear"],
    syntax: "",
    modes: ["config"],
    devices: ["ip-phone"],
    required: [],
    maxArgs: 0,
    run: ({ device, mode }) => ok(mode, { edit: (doc) => setSipAccount(doc, { deviceId: device.id, account: null }) }),
  },
  ...(["add", "delete"] as const).map(
    (action): CommandSpec => ({
      id: `extension-${action}`,
      words: ["extension", action],
      syntax: "<extension>",
      modes: ["config"],
      devices: ["ipbx"],
      required: ["extension"],
      maxArgs: 1,
      run: ({ device, mode, args }) => ok(mode, { edit: (doc) => setPbxExtension(doc, { deviceId: device.id, extension: args[0] ?? "", present: action === "add" }) }),
    }),
  ),
  {
    id: "voice-priority",
    words: ["voice-priority"],
    syntax: "enable|disable",
    modes: ["config"],
    devices: ["switch", "router", "firewall", "modem", "dslam"],
    required: ["enable|disable"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const word = (args[0] ?? "").toLowerCase();
      if (word !== "enable" && word !== "disable") return fail(mode, "cli.unexpected-argument", { word: args[0] ?? "" });
      return ok(mode, { edit: (doc) => setVoicePriority(doc, { deviceId: device.id, enabled: word === "enable" }) });
    },
  },
  {
    id: "traffic",
    words: ["traffic"],
    syntax: "<destination> <débit en Mbit/s> <durée en s>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["destination", "débit en Mbit/s", "durée en s"],
    maxArgs: 3,
    run: ({ mode, args }) => {
      const [destination = "", rateText = "", secondsText = ""] = args;
      const rateMbps = Number(rateText.replace(",", "."));
      const seconds = Number(secondsText.replace(",", ".").replace(/s$/i, ""));
      if (!Number.isFinite(rateMbps)) return fail(mode, "cli.unexpected-argument", { word: rateText });
      if (!Number.isFinite(seconds)) return fail(mode, "cli.unexpected-argument", { word: secondsText });
      return ok(mode, { request: { kind: "traffic", destination, rateMbps, seconds } });
    },
  },
  {
    id: "number-set",
    words: ["number", "set"],
    syntax: "<port> <numéro>",
    modes: ["config"],
    devices: ["exchange"],
    required: ["port", "numéro"],
    maxArgs: 6,
    run: ({ device, mode, args }) => {
      const [portText = "", ...number] = args;
      const portId = portText.toLowerCase();
      if (findPort(device.model, portId)?.medium !== "rj11") return fail(mode, "cli.unknown-port", { port: portText, ports: getModel(device.model).ports.map((item) => item.id).join(", ") });
      return ok(mode, { edit: (doc) => setLineNumber(doc, { deviceId: device.id, portId, number: number.join("") }) });
    },
  },
  {
    id: "number-clear",
    words: ["number", "clear"],
    syntax: "<port>",
    modes: ["config"],
    devices: ["exchange"],
    required: ["port"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const [portText = ""] = args;
      const portId = portText.toLowerCase();
      if (findPort(device.model, portId)?.medium !== "rj11") return fail(mode, "cli.unknown-port", { port: portText, ports: getModel(device.model).ports.map((item) => item.id).join(", ") });
      return ok(mode, { edit: (doc) => setLineNumber(doc, { deviceId: device.id, portId, number: null }) });
    },
  },
  {
    id: "cable-test",
    words: ["cable-test"],
    syntax: "<port>",
    modes: ALL_MODES,
    devices: CONFIGURABLE_DEVICES,
    required: ["port"],
    maxArgs: 1,
    run: ({ device, mode, args }) => {
      const [portText = ""] = args;
      const portId = portText.toLowerCase();
      if (effectiveMedium(device, portId) !== "rj45") {
        const ports = getModel(device.model).ports.filter((item) => effectiveMedium(device, item.id) === "rj45").map((item) => item.id);
        return fail(mode, "cli.unknown-port", { port: portText, ports: ports.join(", ") });
      }
      return ok(mode, { request: { kind: "cable-test", portId } });
    },
  },
  {
    id: "cable",
    words: ["cable"],
    syntax: "<port> <catégorie> <blindage> <brochage local> <brochage distant> <longueur en m>",
    modes: ["config"],
    devices: CONFIGURABLE_DEVICES,
    required: ["port", "catégorie", "blindage", "brochage local", "brochage distant", "longueur en m"],
    maxArgs: 6,
    run: ({ device, mode, args }) => {
      const [portText = "", categoryText = "", shieldingText = "", localText = "", remoteText = "", lengthText = ""] = args;
      const portId = portText.toLowerCase();
      if (effectiveMedium(device, portId) !== "rj45") {
        const ports = getModel(device.model).ports.filter((item) => effectiveMedium(device, item.id) === "rj45").map((item) => item.id);
        return fail(mode, "cli.unknown-port", { port: portText, ports: ports.join(", ") });
      }
      const category = COPPER_CATEGORIES.find((item) => item.toLowerCase() === categoryText.toLowerCase());
      if (!category) return fail(mode, "cli.unexpected-argument", { word: categoryText });
      const shielding = COPPER_SHIELDINGS.find((item) => item.toLowerCase() === shieldingText.toLowerCase());
      if (!shielding) return fail(mode, "cli.unexpected-argument", { word: shieldingText });
      const local = COPPER_WIRINGS.find((item) => item.toLowerCase() === localText.toLowerCase());
      if (!local) return fail(mode, "cli.unexpected-argument", { word: localText });
      const remote = COPPER_WIRINGS.find((item) => item.toLowerCase() === remoteText.toLowerCase());
      if (!remote) return fail(mode, "cli.unexpected-argument", { word: remoteText });
      const length = Number(lengthText.replace(",", ".").replace(/m$/i, ""));
      if (lengthText === "" || !Number.isFinite(length)) return invalid(mode, [error("link.invalid-copper-length", { min: LIMITS.minCopperLength, max: LIMITS.maxCopperLength })]);
      return ok(mode, {
        edit: (doc) => {
          const link = doc.topology.links.find((item) => item.endpoints.some((end) => end.deviceId === device.id && end.portId === portId));
          if (!link) return { ok: false, errors: [error("link.port-not-cabled", { deviceName: device.name, portId })] };
          // Le brochage local s'applique à l'extrémité de cet équipement, dans l'ordre des extrémités du lien.
          const localFirst = link.endpoints[0].deviceId === device.id && link.endpoints[0].portId === portId;
          return setCopper(doc, { linkId: link.id, copper: { category, shielding, ends: localFirst ? [local, remote] : [remote, local], length } });
        },
      });
    },
  },
  {
    id: "cloud-port",
    words: ["cloud-port"],
    syntax: "<numéro de série> <port> access <vlan> | trunk [native <vlan>] [allowed <liste>|all] | default | enable | disable | poe on|off",
    modes: ["config"],
    devices: ["cloud"],
    required: ["numéro de série", "port"],
    maxArgs: 7,
    run: ({ mode, args }) => {
      const [serial = "", portText = "", action, ...rest] = args;
      const portId = portText.toLowerCase();
      const verb = action?.toLowerCase();
      if (verb === undefined) return fail(mode, "cli.missing-argument", { argument: "access|trunk|default" });
      if (verb === "default" && rest.length === 0) return ok(mode, { edit: (doc) => setCloudPort(doc, { serial, portId, switchport: null }) });
      if ((verb === "enable" || verb === "disable") && rest.length === 0) return ok(mode, { edit: (doc) => setCloudPortState(doc, { serial, portId, enabled: verb === "enable" }) });
      if (verb === "poe") {
        const state = rest[0]?.toLowerCase();
        if (rest.length !== 1 || (state !== "on" && state !== "off")) return fail(mode, rest.length === 0 ? "cli.missing-argument" : "cli.unexpected-argument", rest.length === 0 ? { argument: "on|off" } : { word: rest[0] ?? "" });
        return ok(mode, { edit: (doc) => setCloudPortState(doc, { serial, portId, poe: state === "on" }) });
      }
      if (verb === "access") {
        const vlan = vlanNumber(rest[0] ?? "");
        if (vlan === null || rest.length !== 1) return invalid(mode, [error("vlan.invalid-id", { value: rest[0] ?? "", min: VLAN_MIN, max: VLAN_MAX })]);
        return ok(mode, { edit: (doc) => setCloudPort(doc, { serial, portId, switchport: { mode: "access", vlan } }) });
      }
      if (verb !== "trunk") return fail(mode, "cli.unexpected-argument", { word: action ?? "" });
      let nativeVlan = DEFAULT_VLAN;
      let allowedVlans: "all" | number[] = "all";
      for (let index = 0; index < rest.length; index += 2) {
        const keyword = (rest[index] ?? "").toLowerCase();
        const value = rest[index + 1];
        if (keyword !== "native" && keyword !== "allowed") return fail(mode, "cli.unexpected-argument", { word: rest[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: keyword === "native" ? "vlan" : "liste" });
        if (keyword === "native") {
          const vlan = vlanNumber(value);
          if (vlan === null) return invalid(mode, [error("vlan.invalid-id", { value, min: VLAN_MIN, max: VLAN_MAX })]);
          nativeVlan = vlan;
        } else {
          const list = parseVlanList(value);
          if (list === null) return invalid(mode, [error("vlan.invalid-id", { value, min: VLAN_MIN, max: VLAN_MAX })]);
          allowedVlans = list;
        }
      }
      return ok(mode, { edit: (doc) => setCloudPort(doc, { serial, portId, switchport: { mode: "trunk", nativeVlan, allowedVlans } }) });
    },
  },
  {
    id: "show-cloud",
    words: ["show", "cloud"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["switch", "cloud"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-cloud" } }),
  },
  {
    id: "show-ha",
    words: ["show", "ha"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["firewall"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-ha" } }),
  },
  {
    id: "vpn-remote-access",
    words: ["vpn", "remote-access"],
    syntax: "interface <port> pool <début>-<fin> networks <réseau>/<préfixe>[,…] key <identifiant> | delete",
    modes: ["config"],
    devices: ["firewall"],
    required: [],
    maxArgs: 8,
    run: ({ device, mode, args }) => {
      if (args.length === 1 && args[0]?.toLowerCase() === "delete") return ok(mode, { edit: (doc) => setVpnRemoteAccess(doc, { deviceId: device.id, value: null }) });
      const values: Record<string, string | undefined> = { interface: undefined, pool: undefined, networks: undefined, key: undefined };
      for (let index = 0; index < args.length; index += 2) {
        const word = (args[index] ?? "").toLowerCase();
        const value = args[index + 1];
        if (!(word in values)) return fail(mode, "cli.unexpected-argument", { word: args[index] ?? "" });
        if (value === undefined) return fail(mode, "cli.missing-argument", { argument: word });
        values[word] = value;
      }
      for (const word of Object.keys(values)) if (values[word] === undefined) return fail(mode, "cli.missing-argument", { argument: word });
      const [poolStart = "", poolEnd = poolStart] = (values["pool"] ?? "").split("-");
      const networks = (values["networks"] ?? "").split(",").map((item) => {
        const [address = "", prefix = ""] = item.split("/");
        return { address, prefixLength: /^\d{1,2}$/.test(prefix) ? Number(prefix) : Number.NaN };
      });
      const value = { interface: (values["interface"] ?? "").toLowerCase(), poolStart, poolEnd, networks, keyId: values["key"] ?? "" };
      return ok(mode, { edit: (doc) => setVpnRemoteAccess(doc, { deviceId: device.id, value }) });
    },
  },
  {
    id: "vpn-connect",
    words: ["vpn", "connect"],
    syntax: "<passerelle> key <identifiant>",
    modes: ["operation"],
    devices: ["pc"],
    required: ["passerelle"],
    maxArgs: 3,
    run: ({ mode, args }) => {
      const [gateway = "", keyword, keyId] = args;
      if (keyword === undefined) return fail(mode, "cli.missing-argument", { argument: "key" });
      if (keyword.toLowerCase() !== "key") return fail(mode, "cli.unexpected-argument", { word: keyword });
      if (keyId === undefined) return fail(mode, "cli.missing-argument", { argument: "key" });
      return ok(mode, { request: { kind: "vpn-connect", gateway, keyId } });
    },
  },
  {
    id: "vpn-disconnect",
    words: ["vpn", "disconnect"],
    syntax: "",
    modes: ["operation"],
    devices: ["pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "vpn-disconnect" } }),
  },
  {
    id: "show-vpn",
    words: ["show", "vpn"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["firewall", "pc"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-vpn" } }),
  },
  {
    id: "show-sdwan",
    words: ["show", "sdwan"],
    syntax: "",
    modes: ALL_MODES,
    devices: ["firewall"],
    required: [],
    maxArgs: 0,
    run: ({ mode }) => ok(mode, { request: { kind: "show-sdwan" } }),
  },
  {
    id: "clock",
    words: ["clock"],
    syntax: "<jour> <hh:mm>",
    modes: ["config"],
    devices: ["firewall"],
    required: ["jour", "heure"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      const [day = "", time = ""] = args;
      const minutes = parseClockTime(time);
      if (minutes === null || minutes >= 1440) return invalid(mode, [error("firewall.invalid-clock", { day, minutes: time })]);
      return ok(mode, { edit: (doc) => setFirewallClock(doc, { deviceId: device.id, day: day.toLowerCase(), minutes }) });
    },
  },
  {
    id: "policy",
    words: ["policy"],
    syntax: "<id> from <zones> to <zones> src <adresses> dst <adresses> service <services> action <accept|deny|reject> [log] [disabled] [name <texte>] | <id> delete | <id> move before <id>|end | <id> enable|disable",
    modes: ["config"],
    devices: ["firewall"],
    required: ["id"],
    maxArgs: 40,
    run: ({ device, mode, args }) => policyCommand(device, mode, args),
  },
  {
    id: "route-add",
    words: ["route", "add"],
    syntax: "<réseau>/<préfixe> via <prochain-saut>",
    modes: ["config"],
    devices: FORWARDING_DEVICES,
    required: ["réseau", "via", "prochain-saut"],
    maxArgs: 4,
    run: ({ device, mode, args }) => {
      const { address, mask, rest } = splitCidr(args);
      const [via, nextHop] = rest;
      if (via?.toLowerCase() !== "via") return fail(mode, "cli.missing-argument", { argument: "via" });
      if (nextHop === undefined) return fail(mode, "cli.missing-argument", { argument: "prochain-saut" });
      const parsed = parseRouteInput(address, mask, nextHop);
      if (!parsed.ok) return invalid(mode, parsed.errors);
      return ok(mode, { edit: (doc) => addStaticRoute(doc, { deviceId: device.id, route: parsed.route }) });
    },
  },
  {
    id: "route-delete",
    words: ["route", "delete"],
    syntax: "<réseau>/<préfixe>",
    modes: ["config"],
    devices: FORWARDING_DEVICES,
    required: ["réseau"],
    maxArgs: 2,
    run: ({ device, mode, args }) => {
      const { address, mask } = splitCidr(args);
      const parsed = parseIpv4Input(address, mask);
      if (!parsed.ok) return invalid(mode, parsed.errors);
      return ok(mode, {
        edit: (doc) =>
          removeStaticRoute(doc, { deviceId: device.id, destination: parsed.ipv4.address, prefixLength: parsed.ipv4.prefixLength }),
      });
    },
  },
];

function available(device: Device, mode: CliMode): CommandSpec[] {
  const kind = getModel(device.model).kind;
  return COMMANDS.filter((spec) => spec.devices.includes(kind) && spec.modes.includes(mode.kind));
}

function usage(spec: CommandSpec): string {
  return [...spec.words, spec.syntax].filter(Boolean).join(" ");
}

function helpEntries(device: Device, mode: CliMode): CliHelpEntry[] {
  return available(device, mode).map((spec) => ({ id: spec.id, usage: usage(spec) }));
}

/** Distance d'édition (suggestions de correction). */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0] ?? 0;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j] ?? 0;
      row[j] = Math.min((row[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length] ?? 0;
}

function tokenize(line: string): string[] {
  return line.trim().split(/\s+/).filter(Boolean);
}

type Match =
  | { readonly kind: "found"; readonly spec: CommandSpec; readonly args: string[] }
  | { readonly kind: "ambiguous"; readonly word: string; readonly candidates: string[] }
  | { readonly kind: "incomplete"; readonly command: string; readonly options: string[] }
  | { readonly kind: "none"; readonly word: string };

/**
 * Associe les premiers mots de la ligne à une commande. Chaque mot-clé peut
 * être abrégé (« sh int » = « show interfaces ») s'il n'y a pas d'ambiguïté ;
 * les mots restants sont les arguments. À mots-clés communs, la commande la
 * plus longue l'emporte (« address clear » plutôt que « address »).
 */
function match(specs: readonly CommandSpec[], tokens: readonly string[]): Match {
  let candidates = [...specs];
  let depth = 0;
  for (; depth < tokens.length; depth += 1) {
    const word = (tokens[depth] ?? "").toLowerCase();
    const continuing = candidates.filter((spec) => spec.words.length > depth);
    if (continuing.length === 0) break;
    const exact = continuing.filter((spec) => spec.words[depth] === word);
    const prefixed = exact.length > 0 ? exact : continuing.filter((spec) => spec.words[depth]?.startsWith(word));
    const keywords = [...new Set(prefixed.map((spec) => spec.words[depth] ?? ""))];
    if (keywords.length > 1) return { kind: "ambiguous", word, candidates: keywords.sort() };
    const completeHere = candidates.filter((spec) => spec.words.length === depth);
    if (keywords.length === 0) {
      // Mot qui n'est pas un mot-clé : premier argument d'une commande déjà complète.
      if (completeHere.length > 0) break;
      return depth === 0 ? { kind: "none", word } : { kind: "incomplete", command: tokens.slice(0, depth).join(" "), options: nextWords(candidates, depth) };
    }
    candidates = [...prefixed, ...completeHere];
  }
  const spec = candidates.filter((item) => item.words.length <= depth).sort((a, b) => b.words.length - a.words.length)[0];
  if (!spec) return { kind: "incomplete", command: tokens.slice(0, depth).join(" "), options: nextWords(candidates, depth) };
  return { kind: "found", spec, args: tokens.slice(spec.words.length) };
}

function nextWords(specs: readonly CommandSpec[], depth: number): string[] {
  return [...new Set(specs.flatMap((spec) => (spec.words.length > depth ? [spec.words[depth] ?? ""] : [])))].sort();
}

/** Commandes dont les premiers mots-clés commencent par les mots donnés. */
function startingWith(specs: readonly CommandSpec[], words: readonly string[]): CommandSpec[] {
  return specs.filter((spec) => words.every((word, index) => spec.words[index]?.startsWith(word.toLowerCase()) ?? false));
}

/** Exécute une ligne saisie dans la console d'un équipement. */
export function interpret(doc: NfgDocument, deviceId: string, mode: CliMode, line: string): CliResult {
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!device) return invalid(mode, [error("device.not-found", { deviceId })]);
  const tokens = tokenize(line);
  if (tokens.length === 0) return ok(mode);

  // « ? » en fin de ligne : aide contextuelle sur les commandes qui commencent ainsi.
  if (tokens.at(-1) === "?") {
    const entries = startingWith(available(device, mode), tokens.slice(0, -1)).map((spec) => ({ id: spec.id, usage: usage(spec) }));
    return ok(mode, { request: { kind: "help", entries } });
  }

  const found = match(available(device, mode), tokens);
  if (found.kind === "ambiguous") return fail(mode, "cli.ambiguous", { word: found.word, candidates: found.candidates.join(", ") });
  if (found.kind !== "found") {
    // Commande existante dans un autre mode : on l'indique plutôt que de la dire inconnue.
    const kind = getModel(device.model).kind;
    const elsewhere = match(
      COMMANDS.filter((spec) => spec.devices.includes(kind)),
      tokens,
    );
    if (elsewhere.kind === "found" && !elsewhere.spec.modes.includes(mode.kind)) {
      return fail(mode, "cli.wrong-mode", { command: elsewhere.spec.words.join(" "), mode: elsewhere.spec.modes[0] ?? "operation" });
    }
    if (found.kind === "incomplete") return fail(mode, "cli.incomplete", { command: found.command, options: found.options.join(", ") });
    const keywords = [...new Set(available(device, mode).map((spec) => spec.words[0] ?? ""))];
    const suggestion = keywords
      .map((keyword) => ({ keyword, score: distance(found.word, keyword) }))
      .filter((item) => item.score <= 2)
      .sort((a, b) => a.score - b.score || a.keyword.localeCompare(b.keyword))[0]?.keyword;
    return fail(mode, "cli.unknown-command", { word: found.word, suggestion: suggestion ?? "" });
  }
  const { spec, args } = found;
  if (args.length < spec.required.length) {
    return fail(mode, "cli.missing-argument", { argument: spec.required[args.length] ?? "", usage: usage(spec) });
  }
  if (args.length > spec.maxArgs) return fail(mode, "cli.unexpected-argument", { word: args[spec.maxArgs] ?? "" });
  return spec.run({ doc, device, mode, args });
}

/** Invite de commande : « R1> », « R1(config)> », « R1(config ge0)> », « PC1> ». */
export function cliPrompt(device: Device, mode: CliMode): string {
  if (mode.kind === "config") return `${device.name}(config)>`;
  if (mode.kind === "ospfv3") return `${device.name}(${mode.family ? "config-router-af" : "config-router"})>`;
  if (mode.kind === "interface") return `${device.name}(config ${mode.portId})>`;
  return `${device.name}>`;
}

/**
 * Complétion par la touche Tab : complète le dernier mot s'il n'existe
 * qu'une possibilité, sinon renvoie la liste des possibilités.
 */
export function complete(doc: NfgDocument, deviceId: string, mode: CliMode, line: string): { line: string; candidates: string[] } {
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!device) return { line, candidates: [] };
  const endsWithSpace = /\s$/.test(line);
  const tokens = tokenize(line);
  const done = endsWithSpace ? tokens : tokens.slice(0, -1);
  const partial = endsWithSpace ? "" : (tokens.at(-1) ?? "").toLowerCase();
  const options = new Set<string>();
  for (const spec of available(device, mode)) {
    const keywords = done.slice(0, spec.words.length);
    if (startingWith([spec], keywords).length === 0) continue;
    const next = spec.words[done.length];
    if (next !== undefined) options.add(next);
    // Après « interface » ou « ont add|delete », propose les ports de l'équipement.
    else if ((spec.id === "interface" && done.length === 1) || ((spec.id === "ont-add" || spec.id === "ont-delete" || spec.id === "ont-services") && done.length === 2)) {
      for (const port of getModel(device.model).ports) options.add(port.id);
    } else if (spec.id === "service" && done.length === 1) for (const service of PON_SERVICES) options.add(service);
  }
  const candidates = [...options].filter((option) => option.startsWith(partial)).sort();
  if (candidates.length === 1) {
    return { line: [...done, candidates[0]].join(" ") + " ", candidates };
  }
  return { line, candidates };
}

function ipv6ConfigurationCommands(config: NfgDocument["configurations"][string] | undefined): string[] {
  const lines: string[] = [];
  if (config?.ipv6Forwarding) lines.push("ipv6 unicast-routing");
  const process = config?.ospfv3;
  if (process) {
    lines.push(`router ospfv3 ${String(process.processId)}`);
    if (process.routerId) lines.push(`router-id ${process.routerId}`);
    if (process.ipv6Unicast) lines.push("address-family ipv6 unicast", "exit-address-family");
    lines.push("exit");
  }
  const ports = new Set([...Object.keys(config?.ipv6Interfaces ?? {}), ...Object.keys(process?.areas ?? {})]);
  for (const portId of [...ports].sort()) {
    const address = config?.ipv6Interfaces?.[portId];
    const area = process?.areas[portId];
    lines.push(`interface ${portId}`);
    if (address?.global) lines.push(`ipv6 address ${address.global.address}/${String(address.global.prefixLength)}`);
    if (address?.linkLocal) lines.push(`ipv6 address ${address.linkLocal} link-local`);
    if (address?.slaac) lines.push("ipv6 slaac enable");
    if (address?.dhcpClient) lines.push("ipv6 dhcp client enable");
    if (address?.dhcpPool) lines.push(`ipv6 dhcp pool ${address.dhcpPool.start} ${address.dhcpPool.end} ${formatLeaseDuration(address.dhcpPool.leaseSeconds)}`);
    if (address?.advertise) lines.push("ipv6 advertise enable");
    if (address && !address.global && !address.linkLocal && !address.slaac && !address.dhcpClient) lines.push("ipv6 enable");
    if (process && area !== undefined) lines.push(`ospfv3 ${String(process.processId)} ipv6 area ${String(area)}`);
    lines.push("exit");
  }
  for (const route of config?.ipv6Routes ?? []) {
    lines.push(`ipv6 route ${route.destination}/${String(route.prefixLength)} ${route.outPort ? route.outPort + " " : ""}${route.nextHop}`);
  }
  return lines;
}

/**
 * Configuration d'un équipement réécrite sous forme de commandes de la
 * console : la rejouer sur un équipement vierge redonne la même configuration.
 */
export function configurationCommands(doc: NfgDocument, deviceId: string): string[] {
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!device) return [];
  const config = doc.configurations[device.id];
  const model = getModel(device.model);
  if (model.kind === "ip-phone" || model.kind === "ipbx") {
    // Téléphonie sur IP (v41) : adresse (mode opération), puis compte SIP ou extensions.
    const ipv4 = config?.interfaces[pcPort(device)]?.ipv4;
    const lines: string[] = [];
    if (ipv4) lines.push(["ipconfig set", ipv4.address, prefixToMask(ipv4.prefixLength), config.defaultGateway ?? ""].join(" ").trim());
    lines.push("configure", `hostname ${device.name}`);
    if (config?.sip) lines.push(`sip server ${config.sip.server} extension ${config.sip.extension}`);
    for (const extension of config?.pbxExtensions ?? []) lines.push(`extension add ${extension}`);
    lines.push("end");
    return lines;
  }
  if (model.kind === "exchange") {
    // Central téléphonique (v40) : numéros des lignes, dans l'ordre des ports.
    const numbered = model.ports.flatMap((port) => {
      const number = config?.lineNumbers[port.id];
      return number === undefined ? [] : [`number set ${port.id} ${number}`];
    });
    return ["configure", `hostname ${device.name}`, ...numbered, "end"];
  }
  if (model.kind === "cloud") {
    const lines: string[] = [];
    const ipv4 = config?.interfaces[pcPort(device)]?.ipv4;
    if (ipv4) lines.push(["ipconfig set", ipv4.address, prefixToMask(ipv4.prefixLength), config.defaultGateway ?? ""].join(" ").trim());
    lines.push("configure", `hostname ${device.name}`);
    // Le Cloud Manager est écrit sous son contrôleur (ou, sans contrôleur, sous le premier CLOUD-1 du projet).
    const cloud = doc.cloud;
    const firstCloud = doc.topology.devices.find((item) => getModel(item.model).kind === "cloud");
    if (cloud && (cloud.controller === device.id || (cloud.controller === null && firstCloud?.id === device.id))) {
      lines.push(`organization ${cloud.organization}`);
      if (cloud.controller === device.id) lines.push("cloud controller");
      for (const [model, version] of Object.entries(cloud.firmware)) lines.push(`firmware ${model} ${version}`);
      for (const operator of cloud.operators) lines.push(`operator ${operator.name} ${operator.role}`);
      // Politiques avant les SSID qui les utilisent : la configuration se rejoue dans l'ordre.
      for (const policy of cloud.policies) {
        const parts = [`group-policy ${policy.name}`];
        if (policy.blockedCategories.length > 0) parts.push(`block ${policy.blockedCategories.join(",")}`);
        if (policy.rateLimitMbps !== null) parts.push(`limit ${String(policy.rateLimitMbps)}`);
        lines.push(parts.join(" "));
      }
      const ssidLines = (container: string, ssids: (typeof cloud.sites)[number]["ssids"]) =>
        ssids.map((ssid) => {
          const security = ssid.security === "open" ? "open" : ssid.security === "wpa2-psk" ? `wpa2 ${ssid.passphrase ?? ""}` : ssid.security === "wpa3-sae" ? `wpa3 ${ssid.passphrase ?? ""}` : "enterprise";
          return `ssid ${container} ${ssid.name} ${security} vlan ${String(ssid.vlan)}${ssid.captivePortal ? " portal" : ""}${ssid.policy === null ? "" : ` policy ${ssid.policy}`}`;
        });
      // Modèles avant les sites qui s'y lient.
      for (const template of cloud.templates) lines.push(`template ${template.name}`, ...ssidLines(template.name, template.ssids));
      for (const site of cloud.sites) {
        lines.push(`site ${site.name}`, ...ssidLines(site.name, site.ssids));
        if (site.template !== null) lines.push(`site ${site.name} template ${site.template}`);
        if (site.map !== null) lines.push(`site ${site.name} map ${String(site.map.x)} ${String(site.map.y)}`);
        const vpn = site.vpn;
        const firewall = vpn ? doc.topology.devices.find((item) => item.id === vpn.firewall) : undefined;
        if (vpn && firewall) lines.push(`site ${site.name} vpn ${firewall.name} ${vpn.wan} ${vpn.networks.map((item) => `${item.address}/${String(item.prefixLength)}`).join(",")}`);
      }
      for (const user of cloud.users) lines.push(`user ${user.identity} password ${user.password}`);
      for (const entry of cloud.inventory) {
        lines.push(`claim ${entry.serial} site ${entry.site}`);
        for (const [portId, switchport] of Object.entries(entry.ports)) {
          lines.push(
            switchport.mode === "access"
              ? `cloud-port ${entry.serial} ${portId} access ${String(switchport.vlan)}`
              : `cloud-port ${entry.serial} ${portId} trunk native ${String(switchport.nativeVlan)} allowed ${formatVlanList(switchport.allowedVlans)}`,
          );
        }
        for (const portId of entry.disabledPorts) lines.push(`cloud-port ${entry.serial} ${portId} disable`);
        for (const portId of entry.poeOff) lines.push(`cloud-port ${entry.serial} ${portId} poe off`);
      }
    }
    lines.push("end");
    return lines;
  }
  if (model.kind === "pc") {
    const lines: string[] = [];
    const ipv4 = config?.interfaces[pcPort(device)]?.ipv4;
    if (config?.interfaces[pcPort(device)]?.dhcp) lines.push("ipconfig dhcp");
    else if (ipv4) lines.push(["ipconfig set", ipv4.address, prefixToMask(ipv4.prefixLength), config.defaultGateway ?? ""].join(" ").trim());
    if (config?.dnsServer) lines.push(`ipconfig dns ${config.dnsServer}`);
    for (const item of config?.listeningPorts ?? []) lines.push(`server add ${item.protocol} ${String(item.port)}`);
    const ipv6 = ipv6ConfigurationCommands(config);
    if (ipv6.length > 0) lines.push("configure", ...ipv6, "end");
    return lines;
  }
  const lines = ["configure", `hostname ${device.name}`];
  // Priorité à la voix (v42) : seulement si elle est activée.
  if (config?.voicePriority === true) lines.push("voice-priority enable");
  if (model.kind === "modem" || model.kind === "dslam") {
    lines.push("end");
    return lines;
  }
  if (isManagedModel(device.model)) {
    const management = config?.interfaces[MANAGEMENT_INTERFACE];
    if (management?.ipv4) lines.push(["management ip", management.ipv4.address, prefixToMask(management.ipv4.prefixLength), config?.defaultGateway ?? ""].join(" ").trim());
    else if (management?.dhcp) lines.push("management dhcp");
  }
  if (model.kind === "ont") {
    if (config?.serialNumber) lines.push(`serial-number ${config.serialNumber}`);
    lines.push("end");
    return lines;
  }
  if (model.kind === "olt") {
    // Profils de service, puis ONT autorisés port par port (identifiant d'ONU attribué), puis leur offre.
    for (const service of PON_SERVICES) {
      const profile = config?.ponServices[service];
      if (!profile) continue;
      const rate = (value: { guaranteedKbps: number; maxKbps: number }) => `${formatMbpsInput(value.guaranteedKbps)}/${formatMbpsInput(value.maxKbps)}`;
      lines.push([`service ${service} vlan ${String(profile.vlan)} down ${rate(profile.downstream)}`, profile.upstream ? `up ${rate(profile.upstream)}` : ""].join(" ").trim());
    }
    for (const port of model.ports) {
      for (const entry of config?.ponAuthorizations[port.id] ?? []) {
        lines.push(`ont add ${port.id} ${entry.serial} onu-id ${String(entry.onuId)}`);
        if (entry.services.length > 0) lines.push(`ont services ${port.id} ${entry.serial} ${entry.services.join(",")}`);
      }
    }
    lines.push("end");
    return lines;
  }
  for (const [relay, pool] of Object.entries(config?.dhcpRelayPools ?? {})) {
    lines.push(`dhcp relay-pool ${relay} ${String(pool.prefixLength)} ${pool.start} ${pool.end} ${formatLeaseDuration(pool.leaseSeconds)}`);
  }
  for (const port of model.ports) {
    const ipv4 = config?.interfaces[port.id]?.ipv4;
    if (ipv4) lines.push(`interface ${port.id}`, `address ${ipv4.address}/${String(ipv4.prefixLength)}`, "exit");
    const serial = doc.topology.links.find((link) => {
      if (!link.serial) return false;
      const dce = link.endpoints[link.serial.dce];
      return dce.deviceId === deviceId && dce.portId === port.id;
    })?.serial;
    if (serial?.clockBps) lines.push(`interface ${port.id}`, `clock rate ${String(serial.clockBps)}`, "exit");
    // Sous-interfaces 802.1Q du port, par VLAN croissant.
    const subinterfaces = Object.entries(config?.interfaces ?? {})
      .flatMap(([id, value]) => {
        const sub = parseSubinterface(id);
        return sub?.parent === port.id && value.ipv4 ? [{ id, vlan: sub.vlan, ipv4: value.ipv4 }] : [];
      })
      .sort((a, b) => a.vlan - b.vlan);
    for (const sub of subinterfaces) lines.push(`interface ${sub.id}`, `address ${sub.ipv4.address}/${String(sub.ipv4.prefixLength)}`, "exit");
    // Plages DHCP, RIP, OSPF et VRRP du port puis de ses sous-interfaces (après leurs adresses).
    for (const id of [port.id, ...subinterfaces.map((sub) => sub.id)]) {
      const pool = config?.dhcpPools[id];
      if (pool) lines.push(`interface ${id}`, `dhcp pool ${pool.start} ${pool.end} gateway ${pool.gateway} lease ${formatLeaseDuration(pool.leaseSeconds)}`, "exit");
      const relay = config?.dhcpRelays?.[id];
      if (relay) lines.push(`interface ${id}`, `ip helper-address ${relay}`, "exit");
      const rip = config?.ripInterfaces[id];
      if (rip) lines.push(`interface ${id}`, rip === "active" ? "rip enable" : "rip passive", "exit");
      const ospf = config?.ospfInterfaces[id];
      if (ospf) {
        lines.push(`interface ${id}`, ospf.mode === "active" ? "ospf enable" : "ospf passive");
        // Coût et priorité : seulement s'ils diffèrent des valeurs par défaut.
        if (ospf.cost !== OSPF_DEFAULT_COST) lines.push(`ospf cost ${String(ospf.cost)}`);
        if (ospf.priority !== OSPF_DEFAULT_PRIORITY) lines.push(`ospf priority ${String(ospf.priority)}`);
        if (ospf.area !== OSPF_BACKBONE_AREA) lines.push(`ospf area ${ospf.area}`);
        lines.push("exit");
      }
      const vrrp = config?.vrrpGroups[id];
      if (vrrp) {
        // Priorité et préemption : seulement si elles diffèrent des valeurs par défaut (100, préemption active).
        const options = [vrrp.priority !== VRRP_DEFAULT_PRIORITY ? `priority ${String(vrrp.priority)}` : "", vrrp.preempt ? "" : "preempt off"].filter(Boolean);
        lines.push(`interface ${id}`, [`vrrp ${String(vrrp.vrid)} ${vrrp.address}`, ...options].join(" "), "exit");
      }
    }
    const switchport = config?.switchports[port.id];
    if (switchport?.mode === "access") lines.push(`interface ${port.id}`, `access vlan ${String(switchport.vlan)}`, "exit");
    if (switchport?.mode === "trunk") {
      lines.push(`interface ${port.id}`, ["trunk", `native ${String(switchport.nativeVlan)}`, `allowed ${formatVlanList(switchport.allowedVlans)}`].join(" "), "exit");
    }
    const channel = config?.linkAggregation?.[port.id];
    if (channel !== undefined) lines.push(`interface ${port.id}`, `channel-group ${String(channel)} mode on`, "exit");
    const macLimit = config?.macLimits?.[port.id];
    if (macLimit !== undefined) lines.push(`interface ${port.id}`, `mac-limit ${String(macLimit)}`, "exit");
  }
  lines.push(...ipv6ConfigurationCommands(config));
  for (const route of config?.staticRoutes ?? []) {
    lines.push(`route add ${route.destination}/${String(route.prefixLength)} via ${route.nextHop}`);
  }
  if (config?.dhcpTrustedPorts !== undefined) lines.push(`dhcp-guard ${config.dhcpTrustedPorts.join(",") || "none"}`);
  if (config?.arpBindings?.length) lines.push(`arp-inspection ${config.arpBindings.join(",")}`);
  // Service DNS : activé (même sans nom), puis ses enregistrements par nom.
  if (config?.dnsRecords) {
    lines.push("dns enable");
    for (const record of sortedDnsRecords(config.dnsRecords)) lines.push(`dns record ${record.name} ${record.address}`);
  }
  // BGP : AS, voisins puis réseaux annoncés.
  if (config?.bgp) {
    lines.push(`bgp as ${String(config.bgp.as)}`);
    for (const neighbor of config.bgp.neighbors) lines.push(`bgp neighbor ${neighbor.address} remote-as ${String(neighbor.remoteAs)}`);
    for (const network of config.bgp.networks) lines.push(`bgp network ${network.address}/${String(network.prefixLength)}`);
  }
  // Pare-feu : zones et accès d'administration par interface, objets, groupes, puis politiques dans l'ordre.
  const firewall = config?.firewall;
  if (firewall) {
    for (const port of model.ports) {
      const zone = firewall.zones[port.id];
      const ping = firewall.adminPing.includes(port.id);
      if (zone !== undefined || ping) lines.push(`interface ${port.id}`, ...(zone === undefined ? [] : [`zone ${zone}`]), ...(ping ? ["admin-ping on"] : []), "exit");
    }
    for (const item of firewall.addresses) lines.push(`object address ${item.name} ${item.address}/${String(item.prefixLength)}`);
    for (const item of firewall.services) lines.push(`object service ${item.name} ${item.protocol} ${item.from === item.to ? String(item.from) : `${String(item.from)}-${String(item.to)}`}`);
    for (const item of firewall.addressGroups) lines.push(`object group address ${item.name} ${item.members.join(",")}`);
    for (const item of firewall.serviceGroups) lines.push(`object group service ${item.name} ${item.members.join(",")}`);
    for (const item of firewall.pools) lines.push(`object pool ${item.name} ${item.start}-${item.end}`);
    for (const item of firewall.virtualIps) {
      lines.push([`vip ${item.name} ${item.interface} ${item.external} ${item.mapped}`, item.protocol === null ? "" : `${item.protocol} ${String(item.externalPort)} ${String(item.mappedPort)}`].join(" ").trim());
    }
    for (const item of firewall.schedules) lines.push(`schedule ${item.name} ${item.days.join(",")} ${formatClockTime(item.start)}-${formatClockTime(item.end)}`);
    for (const item of firewall.profiles) {
      lines.push(
        [
          `security-profile ${item.name}`,
          item.categories.length > 0 ? `block-categories ${item.categories.join(",")}` : "",
          item.applications.length > 0 ? `block-apps ${item.applications.join(",")}` : "",
          item.ips ? "ips" : "",
          item.antivirus ? "antivirus" : "",
          item.tlsInspection ? "tls-inspection" : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
    }
    for (const member of firewall.sdwan?.members ?? []) lines.push(`sdwan member ${member.interface} ${member.gateway} priority ${String(member.priority)}`);
    const sdwan = firewall.sdwan;
    if (sdwan && (sdwan.target !== null || sdwan.intervalSeconds !== SDWAN_DEFAULTS.intervalSeconds || sdwan.failures !== SDWAN_DEFAULTS.failures || sdwan.recoveries !== SDWAN_DEFAULTS.recoveries)) {
      lines.push(`sdwan probe ${sdwan.target ?? "gateway"} interval ${String(sdwan.intervalSeconds)} failures ${String(sdwan.failures)} recoveries ${String(sdwan.recoveries)}`);
    }
    const cidrs = (list: ReadonlyArray<{ address: string; prefixLength: number }>) => list.map((item) => `${item.address}/${String(item.prefixLength)}`).join(",");
    for (const tunnel of firewall.tunnels) {
      lines.push(`vpn tunnel ${tunnel.name} interface ${tunnel.interface} peer ${tunnel.peer} local ${cidrs(tunnel.localNetworks)} remote ${cidrs(tunnel.remoteNetworks)} key ${tunnel.keyId}`);
    }
    const remote = firewall.remoteAccess;
    for (const domain of firewall.domains) lines.push(`domain ${domain.name} interfaces ${domain.interfaces.join(",")}`);
    const ha = firewall.ha;
    if (ha) {
      lines.push(`ha group ${String(ha.group)} priority ${String(ha.priority)} heartbeat ${ha.heartbeat}${ha.monitored.length > 0 ? ` monitor ${ha.monitored.join(",")}` : ""}`);
      for (const item of ha.virtualAddresses) lines.push(`ha virtual-address ${item.interface} ${item.address}`);
    }
    if (remote) lines.push(`vpn remote-access interface ${remote.interface} pool ${remote.poolStart}-${remote.poolEnd} networks ${cidrs(remote.networks)} key ${remote.keyId}`);
    if (firewall.clock.day !== DEFAULT_FIREWALL_CLOCK.day || firewall.clock.minutes !== DEFAULT_FIREWALL_CLOCK.minutes) lines.push(`clock ${firewall.clock.day} ${formatClockTime(firewall.clock.minutes)}`);
    for (const policy of firewall.policies) {
      lines.push(
        [
          `policy ${String(policy.id)} from ${policy.from.join(",")} to ${policy.to.join(",")} src ${policy.sources.join(",")} dst ${policy.destinations.join(",")} service ${policy.services.join(",")} action ${policy.action}`,
          policy.sourceNat === null ? "" : `nat ${policy.sourceNat}`,
          policy.schedule === null ? "" : `schedule ${policy.schedule}`,
          policy.profile === null ? "" : `profile ${policy.profile}`,
          policy.log ? "log" : "",
          policy.enabled ? "" : "disabled",
          policy.name === "" ? "" : `name ${policy.name}`,
        ]
          .filter(Boolean)
          .join(" "),
      );
    }
  }
  // STP : seulement ce qui diffère d'un switch neuf (activé, priorité 32768).
  if (config?.stp && !config.stp.enabled) lines.push("spanning-tree disable");
  if (config?.stp?.rapid) lines.push("spanning-tree rapid");
  if (config?.lldp) lines.push("lldp run");
  if (config?.stp && config.stp.priority !== STP_DEFAULT_PRIORITY) lines.push(`spanning-tree priority ${String(config.stp.priority)}`);
  lines.push("end");
  return lines;
}
