import { broadcastAddress, networkAddress, parseIpv4 } from "./ipv4.js";
import type { DeviceConfig } from "./schema.js";

/**
 * Pare-feu NG-100 (v18) : zones des interfaces, objets (adresses, services et
 * leurs groupes), politiques ordonnées. Fonctions pures partagées par le
 * format (validation, règles masquées) et le moteur (correspondance des
 * paquets). Aucun texte : codes et paramètres seulement.
 */

/** Zones des politiques ; « vpn » (v22) désigne les tunnels et n'est jamais celle d'une interface. */
export const FIREWALL_ZONES = ["lan", "wan", "dmz", "guest", "vpn"] as const;
export type FirewallZone = (typeof FIREWALL_ZONES)[number];
/** Zones qu'une interface physique peut recevoir. */
export const INTERFACE_ZONES = ["lan", "wan", "dmz", "guest"] as const;
export type InterfaceZone = (typeof INTERFACE_ZONES)[number];

export const FIREWALL_ACTIONS = ["accept", "deny", "reject"] as const;
export type FirewallAction = (typeof FIREWALL_ACTIONS)[number];

/** Jours de la semaine, du lundi au dimanche (horloge simulée et horaires). */
export const WEEK_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];
export const MINUTES_PER_DAY = 1440;
/** Horloge par défaut d'un pare-feu au démarrage de la simulation : lundi 9 h 00. */
export const DEFAULT_FIREWALL_CLOCK = { day: "mon", minutes: 9 * 60 } as const;
/** Mot réservé d'une politique : NAT source vers l'adresse de l'interface de sortie. */
export const NAT_INTERFACE = "interface";

/** SD-WAN (v21) : sondes toutes les 2 s, membre perdu après 3 échecs, rétabli après 2 réussites. */
export const SDWAN_DEFAULTS = { intervalSeconds: 2, failures: 3, recoveries: 2 } as const;

export const FIREWALL_LIMITS = {
  tunnels: 4,
  tunnelNetworks: 4,
  /** Plage d'adresses de l'accès distant : 256 adresses au plus. */
  remotePool: 256,
  /** Haute disponibilité : interfaces surveillées et adresses virtuelles, 8 au plus. */
  haMonitored: 8,
  haVirtualAddresses: 8,
  /** Pare-feux logiques nommés (en plus du pare-feu logique racine implicite). */
  domains: 4,
  sdwanMembers: 4,
  profiles: 16,
  pools: 16,
  virtualIps: 32,
  schedules: 16,
  addresses: 64,
  addressGroups: 32,
  services: 64,
  serviceGroups: 32,
  groupMembers: 32,
  policies: 128,
  policyIdMax: 9999,
  policyNameLength: 40,
  policyItems: 16,
} as const;

/** Identifiant de clé d'un tunnel (simulé, jamais secret) : 1 à 32 lettres, chiffres, « _ », « . » ou « - ». */
export const VPN_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,32}$/;

/** Nom d'objet : lettre initiale, puis lettres, chiffres, « _ », « . » ou « - » (32 caractères au plus). */
export const FIREWALL_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_.-]{0,31}$/;

/** Types déduits du schéma du format (source unique). */
export type FirewallConfig = NonNullable<DeviceConfig["firewall"]>;
export type FirewallAddress = FirewallConfig["addresses"][number];
export type FirewallGroup = FirewallConfig["addressGroups"][number];
export type FirewallService = FirewallConfig["services"][number];
export type FirewallPolicy = FirewallConfig["policies"][number];

export type FirewallPool = FirewallConfig["pools"][number];
export type FirewallVirtualIp = FirewallConfig["virtualIps"][number];
export type FirewallSchedule = FirewallConfig["schedules"][number];
export type FirewallProfile = FirewallConfig["profiles"][number];
export type FirewallSdwan = NonNullable<FirewallConfig["sdwan"]>;
export type FirewallTunnel = FirewallConfig["tunnels"][number];
export type FirewallRemoteAccess = NonNullable<FirewallConfig["remoteAccess"]>;
export type FirewallHa = NonNullable<FirewallConfig["ha"]>;
export type FirewallDomain = FirewallConfig["domains"][number];

/** Pare-feu logique implicite des interfaces non attribuées. */
export const ROOT_DOMAIN = "root";

/** Pare-feu logique d'une interface (sous-interface : celui de son port parent). */
export function domainOf(firewall: Pick<FirewallConfig, "domains">, portId: string): string {
  const parent = portId.split(".")[0] ?? portId;
  return firewall.domains.find((domain) => domain.interfaces.includes(parent))?.name ?? ROOT_DOMAIN;
}

export function emptyFirewall(): FirewallConfig {
  return { zones: {}, adminPing: [], addresses: [], addressGroups: [], services: [], serviceGroups: [], policies: [], pools: [], virtualIps: [], schedules: [], clock: { ...DEFAULT_FIREWALL_CLOCK }, profiles: [], sdwan: null, tunnels: [], remoteAccess: null, ha: null, domains: [] };
}

export function isWeekDay(value: string): value is WeekDay {
  return (WEEK_DAYS as readonly string[]).includes(value);
}

/** Heure « hh:mm » (00:00 à 24:00) en minutes depuis minuit, ou null. */
export function parseClockTime(text: string): number | null {
  const match = /^([01]?\d|2[0-4]):([0-5]\d)$/.exec(text.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes <= MINUTES_PER_DAY ? minutes : null;
}

export function formatClockTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Plage horaire active à ce moment de la semaine (jour, minute du jour) : début inclus, fin exclue. */
export function scheduleActive(schedule: FirewallSchedule, day: WeekDay, minutes: number): boolean {
  return schedule.days.includes(day) && minutes >= schedule.start && minutes < schedule.end;
}

export function isFirewallZone(value: string): value is FirewallZone {
  return (FIREWALL_ZONES as readonly string[]).includes(value);
}

export function isInterfaceZone(value: string): value is InterfaceZone {
  return (INTERFACE_ZONES as readonly string[]).includes(value);
}

export function isFirewallName(value: string): boolean {
  return FIREWALL_NAME_PATTERN.test(value);
}

/** Adresse prédéfinie « all » : toute adresse IPv4. */
export const PREDEFINED_ADDRESSES: Readonly<Record<string, { readonly address: string; readonly prefixLength: number }>> = {
  all: { address: "0.0.0.0", prefixLength: 0 },
};

type ServiceEntry = { readonly protocol: "tcp" | "udp"; readonly from: number; readonly to: number } | { readonly protocol: "icmp" };

/**
 * Services prédéfinis : « ALL » (tout protocole), TCP ou UDP entiers, écho
 * ICMP et ports bien connus (registre de l'IANA, voir protocols/applications.md).
 */
export const PREDEFINED_SERVICES: Readonly<Record<string, "any" | readonly ServiceEntry[]>> = {
  ALL: "any",
  ALL_TCP: [{ protocol: "tcp", from: 1, to: 65535 }],
  ALL_UDP: [{ protocol: "udp", from: 1, to: 65535 }],
  PING: [{ protocol: "icmp" }],
  HTTP: [{ protocol: "tcp", from: 80, to: 80 }],
  HTTPS: [{ protocol: "tcp", from: 443, to: 443 }],
  SSH: [{ protocol: "tcp", from: 22, to: 22 }],
  DNS: [
    { protocol: "udp", from: 53, to: 53 },
    { protocol: "tcp", from: 53, to: 53 },
  ],
  NTP: [{ protocol: "udp", from: 123, to: 123 }],
  SMTP: [{ protocol: "tcp", from: 25, to: 25 }],
  SYSLOG: [{ protocol: "udp", from: 514, to: 514 }],
};

export function isPredefinedAddress(name: string): boolean {
  return Object.hasOwn(PREDEFINED_ADDRESSES, name);
}

export function isPredefinedService(name: string): boolean {
  return Object.hasOwn(PREDEFINED_SERVICES, name);
}

// ---------------------------------------------------------------- Ensembles d'adresses

/** Plages d'adresses fusionnées, triées et disjointes (bornes incluses, entiers non signés). */
export type AddressSet = ReadonlyArray<readonly [number, number]>;

function mergeRanges(ranges: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of sorted) {
    const last = merged.at(-1);
    if (last && start <= last[1] + 1) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

function cidrRange(address: string, prefixLength: number): [number, number] | null {
  const value = parseIpv4(address);
  if (value === null) return null;
  return [networkAddress(value, prefixLength) >>> 0, broadcastAddress(value, prefixLength) >>> 0];
}

/**
 * Adresses désignées par une liste de noms (objets, groupes, « all »), ou null
 * si un nom est inconnu. Un groupe ne contient que des objets (pas de groupe).
 */
export function resolveAddresses(config: FirewallConfig, names: readonly string[]): AddressSet | null {
  const ranges: Array<readonly [number, number]> = [];
  const objects = new Map(config.addresses.map((item) => [item.name, item]));
  const groups = new Map(config.addressGroups.map((item) => [item.name, item]));
  const one = (name: string): boolean => {
    const predefined = PREDEFINED_ADDRESSES[name];
    const object = predefined ?? objects.get(name);
    if (object) {
      const range = cidrRange(object.address, object.prefixLength);
      if (!range) return false;
      ranges.push(range);
      return true;
    }
    return false;
  };
  for (const name of names) {
    const group = groups.get(name);
    if (group) {
      if (!group.members.every(one)) return null;
    } else if (!one(name)) return null;
  }
  return mergeRanges(ranges);
}

export function addressInSet(set: AddressSet, value: number): boolean {
  const unsigned = value >>> 0;
  return set.some(([start, end]) => unsigned >= start && unsigned <= end);
}

/** Vrai si chaque plage de « inner » est entièrement couverte par « outer » (plages fusionnées). */
function rangesCover(outer: AddressSet, inner: AddressSet): boolean {
  return inner.every(([start, end]) => outer.some(([from, to]) => start >= from && end <= to));
}

// ---------------------------------------------------------------- Ensembles de services

export interface ServiceSet {
  readonly tcp: AddressSet;
  readonly udp: AddressSet;
  readonly icmp: boolean;
  /** « ALL » : tout protocole, y compris ceux qui n'ont pas de port. */
  readonly any: boolean;
}

const FULL_PORTS: AddressSet = [[1, 65535]];

/** Services désignés par une liste de noms (objets, groupes, prédéfinis), ou null si un nom est inconnu. */
export function resolveServices(config: FirewallConfig, names: readonly string[]): ServiceSet | null {
  const tcp: Array<readonly [number, number]> = [];
  const udp: Array<readonly [number, number]> = [];
  // Drapeaux modifiés par la fonction « one » : un objet, que l'analyse de flux de TypeScript ne fige pas.
  const flags = { icmp: false, any: false };
  const objects = new Map(config.services.map((item) => [item.name, item]));
  const groups = new Map(config.serviceGroups.map((item) => [item.name, item]));
  const one = (name: string): boolean => {
    const predefined = PREDEFINED_SERVICES[name];
    if (predefined === "any") {
      flags.any = true;
      return true;
    }
    const entries: readonly ServiceEntry[] | undefined = predefined ?? (objects.has(name) ? [objects.get(name) as FirewallService] : undefined);
    if (!entries) return false;
    for (const entry of entries) {
      if (entry.protocol === "icmp") flags.icmp = true;
      else (entry.protocol === "tcp" ? tcp : udp).push([entry.from, entry.to]);
    }
    return true;
  };
  for (const name of names) {
    const group = groups.get(name);
    if (group) {
      if (!group.members.every(one)) return null;
    } else if (!one(name)) return null;
  }
  return flags.any ? { tcp: FULL_PORTS, udp: FULL_PORTS, icmp: true, any: true } : { tcp: mergeRanges(tcp), udp: mergeRanges(udp), icmp: flags.icmp, any: false };
}

/** Le service correspond-il à ce trafic (protocole et port de destination ; ICMP sans port) ? */
export function serviceMatches(set: ServiceSet, protocol: "tcp" | "udp" | "icmp", port: number | null): boolean {
  if (set.any) return true;
  if (protocol === "icmp") return set.icmp;
  return port !== null && addressInSet(protocol === "tcp" ? set.tcp : set.udp, port);
}

function servicesCover(outer: ServiceSet, inner: ServiceSet): boolean {
  if (outer.any) return true;
  if (inner.any) return false;
  return (outer.icmp || !inner.icmp) && rangesCover(outer.tcp, inner.tcp) && rangesCover(outer.udp, inner.udp);
}

// ---------------------------------------------------------------- Règles masquées

export interface ShadowedPolicy {
  readonly policyId: number;
  /** Politique antérieure qui couvre tout son trafic. */
  readonly by: number;
}

/**
 * Politiques actives dont tout le trafic est déjà capté par une politique
 * active placée avant elles (zones, adresses et services inclus) : elles ne
 * s'appliqueront jamais. Les références inconnues sont ignorées (signalées
 * ailleurs).
 */
export function shadowedPolicies(config: FirewallConfig): ShadowedPolicy[] {
  const resolved = config.policies.flatMap((policy) => {
    if (!policy.enabled) return [];
    const sources = resolveAddresses(config, policy.sources);
    const destinations = resolveAddresses(config, policy.destinations);
    const services = resolveServices(config, policy.services);
    return sources && destinations && services ? [{ policy, sources, destinations, services }] : [];
  });
  const result: ShadowedPolicy[] = [];
  resolved.forEach((current, index) => {
    const cover = resolved.slice(0, index).find(
      (earlier) =>
        earlier.policy.schedule === null &&
        current.policy.from.every((zone) => earlier.policy.from.includes(zone)) &&
        current.policy.to.every((zone) => earlier.policy.to.includes(zone)) &&
        rangesCover(earlier.sources, current.sources) &&
        rangesCover(earlier.destinations, current.destinations) &&
        servicesCover(earlier.services, current.services),
    );
    if (cover) result.push({ policyId: current.policy.id, by: cover.policy.id });
  });
  return result;
}

/** Plus petit identifiant de politique libre au-delà du plus grand utilisé (1 pour la première). */
export function nextPolicyId(config: FirewallConfig): number {
  return Math.min(FIREWALL_LIMITS.policyIdMax, Math.max(0, ...config.policies.map((policy) => policy.id)) + 1);
}

/** Plage de ports saisie « 80 » ou « 8000-8080 » (1 à 65535, début ≤ fin), ou null. */
export function parsePortRange(text: string): { from: number; to: number } | null {
  const match = /^([1-9]\d{0,4})(?:-([1-9]\d{0,4}))?$/.exec(text.trim());
  if (!match) return null;
  const from = Number(match[1]);
  const to = match[2] === undefined ? from : Number(match[2]);
  return from <= to && to <= 65535 ? { from, to } : null;
}
