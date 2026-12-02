import {
  broadcastAddress,
  findPort,
  getModel,
  resolveAddresses,
  resolveServices,
  type AddressSet,
  type Copper,
  type FirewallAction,
  type FirewallProfile,
  type FirewallSdwan,
  type FirewallSchedule,
  type FirewallVirtualIp,
  WEEK_DAYS,
  MINUTES_PER_DAY,
  type FirewallZone,
  type ServiceSet,
  copperChain,
  chainLine,
  FILTER_PORTS,
  isLineFilter,
  lineChain,
  isBridge,
  MODULES,
  type Fault,
  type Fiber,
  type Line,
  type ModuleId,
  isOptical,
  isPassiveCopper,
  networkAddress,
  parseIpv4,
  parseSubinterface,
  switchportOf,
  type DeviceKind,
  type NfgDocument,
  type BgpConfig,
  type OspfInterface,
  type VrrpGroup,
  type RipMode,
  type Switchport,
  cloudConfigVersion,
  isManagedModel,
  MANAGEMENT_INTERFACE,
  CLOUD_LIMITS,
  credentialDigest,
  devicePoeBudget,
  poeDemandW,
  type CampusBay,
  siteSsids,
  autoVpnTunnelName,
  firmwareOf,
  type DeviceModelId,
  type SsidSecurity,
  type WebCategory,
} from "@netforge/project";
import { ipv6Vlan } from "@netforge/project";
import { ipv6Addresses } from "./ipv6-lan.js";
import { assignMacs, haVirtualMac, type MacAddress } from "./mac.js";
import { resolveLinePhy, resolveOpticalPhy, resolvePhy, unprofiledPhy, VOICE_CUT_PHY, VOICE_PHY, type PhyLink } from "./phy.js";
import { buildTelephony, type RuntimeTelephony } from "./telephony.js";
import { buildAggregation, type Aggregation } from "./aggregation.js";
import { chainCableModel, type CableModel } from "./wiring.js";
import type { SimTime } from "./time.js";

/**
 * Réseau d'exécution construit à partir d'un document validé. La
 * configuration y est figée : modifier le projet impose de réinitialiser
 * la simulation (docs/DECISIONS.md, D-022). Seuls évoluent pendant
 * l'exécution l'état des liens, la disponibilité des émetteurs et l'adresse
 * (et la passerelle) qu'un poste en DHCP obtient de son serveur.
 */
export interface RuntimeAddress {
  readonly address: string;
  readonly value: number;
  readonly prefixLength: number;
  readonly network: number;
  readonly broadcast: number;
}

export interface RuntimePort {
  ipv6?: readonly import("@netforge/project").Ipv6Interface[];
  readonly deviceId: string;
  readonly portId: string;
  readonly mac: MacAddress;
  speedMbps: number;
  /** Adresse configurée, ou obtenue par DHCP pendant la simulation (port en DHCP). */
  ipv4: RuntimeAddress | null;
  /** Adressage automatique (PC) : l'adresse vient d'un bail DHCP. */
  readonly dhcp: boolean;
  readonly linkId: string | null;
  /** Sous-interface 802.1Q d'un routeur : VLAN encapsulé (null pour un port physique). */
  readonly vlan: number | null;
  /** Sous-interface : port physique qui la porte (même MAC, même lien). */
  readonly parent: string | null;
  /** Port de switch : configuration VLAN effective (accès VLAN 1 par défaut) ; null ailleurs. */
  readonly switchport: Switchport | null;
  /** Interface de gestion intégrée d'un équipement géré : sans câble, reliée à sa commutation (VLAN 1). */
  readonly internal: boolean;
  /**
   * Rôle du port : physique (câblé), gestion (interne), SSID d'un point d'accès
   * (interne, actif quand le SSID est diffusé), sans fil d'un poste (actif une fois associé).
   */
  readonly role: PortRole;
  /** Instant où l'émetteur du port redevient libre : les trames partent une à une. */
  txFreeAt: SimTime;
}

export type PortRole = "physical" | "management" | "ssid" | "wireless" | "svi";

/** Port interne du n-ième SSID d'un point d'accès (BSSID propre). */
export function ssidPortId(index: number): string {
  return `ssid${String(index + 1)}`;
}

/** Uplink d'un point d'accès en réglage d'usine : trunk, VLAN natif 1, tous les VLAN (les SSID y sont étiquetés). */
export const AP_UPLINK: Switchport = { mode: "trunk", nativeVlan: 1, allowedVlans: "all" };

/** Politique de groupe appliquée par un point d'accès aux clients d'un SSID (v29). */
export interface RuntimePolicy {
  readonly name: string;
  readonly blockedCategories: readonly WebCategory[];
  readonly rateLimitMbps: number | null;
}

/** SSID diffusé : la phrase n'est jamais transmise, seule son empreinte l'est (comparée par le point d'accès). */
export interface RuntimeSsid {
  readonly name: string;
  readonly security: SsidSecurity;
  readonly keyDigest: string | null;
  readonly vlan: number;
  readonly captivePortal: boolean;
  readonly policy: RuntimePolicy | null;
}

export interface PortRef {
  readonly deviceId: string;
  readonly portId: string;
}

export interface RuntimeLink {
  readonly id: string;
  readonly ends: readonly [PortRef, PortRef];
  /** Faux après une coupure injectée pendant la simulation. */
  up: boolean;
  /** Couche physique établie au démarrage (câble cuivre et profils des ports, v34), rétablie au remplacement d'un module (v38). */
  phy: PhyLink;
  /** Fibre d'un lien Ethernet optique entre deux modules (v38) ; null pour un câble cuivre. */
  readonly fiber: Fiber | null;
  /** Ligne téléphonique (v39) et ses défauts ; null pour un autre lien. */
  readonly line: { readonly line: Line; readonly faults: readonly Fault[] } | null;
  readonly transport?: { readonly kind: "serial"; readonly clockBps: number } | { readonly kind: "console" };
  readonly docsisAllowed?: boolean;
  docsisRegistrationAt?: SimTime;
  /** Câble cuivre décrit dans le projet (null sans profil cuivre) ; pour une chaîne, catégorie la moins performante et longueur totale. */
  readonly copper: Copper | null;
  /** Câble cuivre au niveau des conducteurs, avec ses défauts (v35) ; null pour une fibre. */
  readonly cable: CableModel | null;
  /**
   * Câbles du document qui forment ce lien (v36), de la première extrémité à la seconde : un seul
   * pour un câble direct, plusieurs à travers un panneau de brassage ou une prise murale.
   */
  readonly segments: readonly string[];
  /** Câbles de la chaîne coupés pendant la simulation : le lien n'est intact que sans aucun. */
  readonly down: Set<string>;
}

/**
 * Chaîne de câbles cuivre qui part d'un port actif et s'arrête sur un équipement passif sans
 * continuité (prise ou panneau non raccordé) : le port n'a aucun lien (v36).
 */
export interface IncompleteChain {
  readonly start: PortRef;
  readonly last: PortRef;
  /** Nom de l'équipement passif où la chaîne s'arrête. */
  readonly lastName: string;
  readonly segments: readonly string[];
  /** incomplete : équipement passif sans continuité ; filtered (v40) : prise téléphone d'un filtre ADSL. */
  readonly reason: "incomplete" | "filtered";
}

/** Le lien transporte des trames : câble intact et couche physique établie. */
export function carries(link: RuntimeLink): boolean {
  return link.up && link.phy.status !== "no-link" && (link.phy.docsis === undefined || link.phy.docsis === "registered");
}

export interface RuntimeStaticRoute {
  readonly destination: string;
  readonly destinationValue: number;
  readonly prefixLength: number;
  readonly nextHop: string;
  readonly nextHopValue: number;
}

export interface RuntimeDevice {
  readonly id: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly ports: readonly RuntimePort[];
  readonly portById: ReadonlyMap<string, RuntimePort>;
  /** Passerelle par défaut (PC) : configurée, ou obtenue par DHCP. */
  gateway: { readonly address: string; readonly value: number } | null;
  readonly staticRoutes: readonly RuntimeStaticRoute[];
  /** Spanning Tree (switches) : activation et priorité du pont ; null ailleurs. */
  readonly stp: { readonly enabled: boolean; readonly priority: number; readonly rapid: boolean } | null;
  /** Serveur DHCP (routeur) : plage de chaque interface qui en a une. */
  readonly dhcpPools: ReadonlyMap<string, RuntimeDhcpPool>;
  readonly dhcpRelayPools: ReadonlyMap<string, RuntimeDhcpPool & { prefixLength: number }>;
  /** Résolveur (PC) : serveur DNS interrogé, ou null. */
  readonly dnsServer: string | null;
  /** Service DNS (routeur) : enregistrements A par nom ; null si le service est désactivé. */
  readonly dnsRecords: ReadonlyMap<string, string> | null;
  /** RIP (routeur) : mode des interfaces participantes ; vide sans RIP. */
  readonly ripInterfaces: ReadonlyMap<string, RipMode>;
  /** OSPF (routeur) : mode, coût et priorité des interfaces participantes ; vide sans OSPF. */
  readonly ospfInterfaces: ReadonlyMap<string, OspfInterface>;
  /** VRRP (routeur) : groupe de chaque interface qui en a un ; vide sans VRRP. */
  readonly vrrpGroups: ReadonlyMap<string, VrrpGroup>;
  /** BGP (routeur) : AS, voisins et réseaux annoncés ; null sans BGP. */
  readonly bgp: BgpConfig | null;
  /** Applications de test (PC, v17) : ports en écoute, clés « tcp/80 » ou « udp/53 ». */
  readonly listening: ReadonlySet<string>;
  /** Pare-feu (NG-100, v18) : zones, accès d'administration et politiques compilées ; null ailleurs. */
  readonly firewall: RuntimeFirewall | null;
  /** Équipement géré par le Cloud Manager (v26) : numéro de série d'usine ; null ailleurs. */
  readonly serial: string | null;
  readonly model: string;
  readonly bay: CampusBay | undefined;
  /** Source PoE (v28) : budget total en watts ; null ailleurs. */
  readonly poeBudgetW: number | null;
  /** Équipement alimenté par PoE (v28) : puissance réservée à sa source, en watts ; null ailleurs. */
  readonly poeDemandW: number | null;
  /** Équipement géré (v30) : micrologiciel d'usine, au démarrage de chaque simulation ; null ailleurs. */
  readonly firmware: string | null;
  /** Téléphone IP (v41) : compte SIP (adresse de l'IPBX, extension) ; null ailleurs. */
  readonly sip: { readonly server: string; readonly extension: string } | null;
  /** IPBX (v41) : extensions déclarées ; null ailleurs. */
  readonly pbxExtensions: ReadonlySet<string> | null;
  /** Priorité à la voix (v42) : file prioritaire stricte pour DSCP EF sur tous les ports de l'équipement. */
  readonly voicePriority: boolean;
}

/** Politique compilée : ensembles d'adresses et de services résolus une fois pour toutes. */
export interface RuntimeFirewallPolicy {
  readonly id: number;
  readonly name: string;
  readonly enabled: boolean;
  readonly from: ReadonlySet<FirewallZone>;
  readonly to: ReadonlySet<FirewallZone>;
  readonly sources: AddressSet;
  readonly destinations: AddressSet;
  readonly services: ServiceSet;
  readonly action: FirewallAction;
  readonly log: boolean;
  /** NAT source : « interface », nom de plage, ou null. */
  readonly sourceNat: string | null;
  /** Horaire (null : toujours active). */
  readonly schedule: FirewallSchedule | null;
  /** Profil de sécurité appliqué aux flux acceptés (null : aucune inspection). */
  readonly profile: FirewallProfile | null;
}

export interface RuntimeTunnel {
  readonly name: string;
  readonly portId: string;
  readonly peer: string;
  readonly keyId: string;
  readonly local: ReadonlyArray<{ readonly network: number; readonly prefixLength: number; readonly text: string }>;
  readonly remote: ReadonlyArray<{ readonly network: number; readonly prefixLength: number; readonly text: string }>;
}

export interface RuntimeFirewall {
  readonly zones: ReadonlyMap<string, FirewallZone>;
  readonly adminPing: ReadonlySet<string>;
  /** Plages du NAT source : adresses de début et de fin (entiers non signés). */
  readonly pools: ReadonlyMap<string, readonly [number, number]>;
  readonly virtualIps: readonly FirewallVirtualIp[];
  /** Horloge au démarrage : minute de la semaine (lundi 0 h 00 = 0). */
  readonly clockStart: number;
  readonly sdwan: FirewallSdwan | null;
  /** Tunnels IPsec site à site : réseaux protégés (entiers non signés) et leur écriture « adresse/préfixe ». */
  readonly tunnels: readonly RuntimeTunnel[];
  /** Pare-feux logiques : nom de chacun, interface → pare-feu logique (absente : racine). */
  readonly domainNames: readonly string[];
  readonly domains: ReadonlyMap<string, string>;
  /** Haute disponibilité : adresses virtuelles avec leur MAC virtuelle. */
  readonly ha: {
    readonly group: number;
    readonly priority: number;
    readonly heartbeat: string;
    readonly monitored: readonly string[];
    readonly virtual: ReadonlyArray<{ readonly portId: string; readonly address: string; readonly value: number; readonly mac: MacAddress }>;
  } | null;
  /** Accès distant : plage d'adresses attribuées (entiers non signés), réseaux accessibles. */
  readonly remoteAccess: {
    readonly portId: string;
    readonly start: number;
    readonly end: number;
    readonly networks: ReadonlyArray<{ readonly network: number; readonly prefixLength: number; readonly text: string }>;
    readonly keyId: string;
  } | null;
  /** Dans l'ordre d'évaluation ; une politique aux références introuvables (refusée par la validation) est ignorée. */
  readonly policies: readonly RuntimeFirewallPolicy[];
}

export interface RuntimeDhcpPool {
  readonly start: number;
  readonly end: number;
  readonly gateway: string;
  readonly leaseSeconds: number;
}

export interface RuntimeNetwork {
  /** Équipements dans l'ordre de leur identifiant (ordre stable, indépendant du document). */
  readonly devices: ReadonlyMap<string, RuntimeDevice>;
  readonly links: ReadonlyMap<string, RuntimeLink>;
  readonly aggregation: Aggregation;
  /** Modules insérés, par « équipement/port » (v38) ; modifiés par un remplacement à chaud. */
  readonly modules: Map<string, ModuleId>;
  /** Lien d'exécution de chaque câble cuivre du document qui en fait partie (v36). */
  readonly linkOfSegment: ReadonlyMap<string, string>;
  /** Câbles cuivre qui ne forment aucun lien entre deux ports actifs, et chaînes incomplètes issues d'un port actif. */
  readonly looseSegments: readonly string[];
  readonly incomplete: readonly IncompleteChain[];
  /** Câbles de ligne qui ne portent que la voix (v40), avec l'état de leur paire : aucun lien xDSL ne les emprunte. */
  readonly voiceSegments: ReadonlyMap<string, PhyLink>;
  /** Téléphonie analogique (v40) : chemins des postes vers les lignes des centraux, numéros. */
  readonly telephony: RuntimeTelephony;
  /** Cloud Manager : contrôleur (équipement) et inventaire par numéro de série, avec la version de configuration. */
  readonly cloud: {
    readonly organization: string;
    readonly controller: string | null;
    readonly inventory: ReadonlyMap<
      string,
      {
        readonly site: string;
        readonly version: string;
        readonly ports: ReadonlyArray<{ readonly port: string; readonly switchport: Switchport }>;
        readonly disabledPorts: readonly string[];
        readonly poeOff: readonly string[];
        readonly ssids: readonly RuntimeSsid[] | null;
      }
    >;
    /** Comptes 802.1X : identité → empreinte de l'identité et du mot de passe. */
    readonly users: ReadonlyMap<string, string>;
    /** Micrologiciel cible par modèle (v30). */
    readonly firmware: ReadonlyMap<string, string>;
  } | null;
  /** Position sur le canevas au démarrage : un poste s'associe au point d'accès le plus proche (pas de modèle radio). */
  readonly positions: ReadonlyMap<string, { readonly x: number; readonly y: number }>;
}

export function runtimeAddress(address: string, prefixLength: number): RuntimeAddress | null {
  const value = parseIpv4(address);
  if (value === null) return null;
  return {
    address,
    value,
    prefixLength,
    network: networkAddress(value, prefixLength),
    broadcast: broadcastAddress(value, prefixLength),
  };
}

const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Couche physique d'un lien d'après ses extrémités et les modules insérés : fibre entre deux modules
 * optiques, câble cuivre entre deux profils (port RJ45, ou module cuivre d'un emplacement).
 */
export function phyOfLink(
  link: {
    readonly ends: readonly [PortRef, PortRef];
    readonly cable: CableModel | null;
    readonly fiber: Fiber | null;
    readonly line: { readonly line: Line; readonly faults: readonly Fault[] } | null;
    readonly transport?: RuntimeLink["transport"];
  },
  modelOf: (deviceId: string) => DeviceModelId | undefined,
  modules: ReadonlyMap<string, ModuleId>,
): PhyLink {
  const ends = link.ends.map((end) => {
    const model = modelOf(end.deviceId);
    const spec = model ? findPort(model, end.portId) : undefined;
    const module = modules.get(`${end.deviceId}/${end.portId}`);
    return { spec, cage: spec?.medium === "sfp", module: module === undefined ? null : MODULES[module] };
  });
  const [a, b] = ends;
  if (!a || !b) return unprofiledPhy(0);
  if (link.transport?.kind === "serial") {
    if (link.transport.clockBps === 0) return { ...unprofiledPhy(0), status: "no-link", speedMbps: null, reason: "serial-no-clock" };
    return unprofiledPhy(link.transport.clockBps / 1_000_000);
  }
  if (link.transport?.kind === "console") return unprofiledPhy(0.0096);
  if (link.fiber) return resolveOpticalPhy(a.module, b.module, link.fiber);
  if (link.line) {
    const dslOf = (end: PortRef) => {
      const model = modelOf(end.deviceId);
      const dsl = model ? getModel(model).dsl : undefined;
      return { role: dsl?.role ?? null, technology: dsl?.technology ?? null };
    };
    return resolveLinePhy([dslOf(link.ends[0]), dslOf(link.ends[1])], link.line.line, link.line.faults);
  }
  const profile = (end: typeof a) => (end.cage ? (end.module?.kind === "copper" ? end.module.copper : null) : (end.spec?.copper ?? null));
  if ((a.cage && !profile(a)) || (b.cage && !profile(b))) return { status: "no-link", speedMbps: null, maxSpeedMbps: null, reason: "no-module", crossover: false, autoMdix: false };
  const [profileA, profileB] = [profile(a), profile(b)];
  return link.cable && profileA && profileB ? resolvePhy(link.cable, profileA, profileB) : unprofiledPhy(Math.min(a.spec?.speedMbps ?? 0, b.spec?.speedMbps ?? 0));
}

export function buildNetwork(doc: NfgDocument): RuntimeNetwork {
  // Le réseau optique (OLT, coupleurs, ONT…) ne transporte pas de trames simulées :
  // il est analysé par le bilan optique (optics.ts). Les câbles fibre ne relient
  // que des ports fibre (validation), les deux réseaux sont donc disjoints.
  // Les équipements cuivre passifs (panneau, prise) ne sont pas simulés : le lien les traverse (v36).
  // Les filtres ADSL (v40) non plus : la ligne les traverse (xDSL entre ligne et modem, voix partout).
  const ethernetDevices = doc.topology.devices.filter((device) => {
    const kind = getModel(device.model).kind;
    return !isOptical(kind) && !isPassiveCopper(kind) && !isLineFilter(kind);
  });
  const documentDevices = new Map(doc.topology.devices.map((device) => [device.id, device]));
  const isDslEnd = (deviceId: string) => {
    const device = documentDevices.get(deviceId);
    return device !== undefined && getModel(device.model).dsl !== undefined;
  };
  const lineCut = (linkId: string) => doc.faults.some((fault) => fault.kind === "line-cut" && fault.target.kind === "link" && fault.target.linkId === linkId);
  const voiceSegments = new Map<string, PhyLink>();
  const ethernetIds = new Set(ethernetDevices.map((device) => device.id));
  const linkOfPort = new Map<string, string>();
  const links = new Map<string, RuntimeLink>();
  const modelOf = new Map(ethernetDevices.map((device) => [device.id, device.model]));
  /** Débit établi de chaque port câblé : il règle la sérialisation et le coût STP. */
  const negotiated = new Map<string, number>();
  const linkOfSegment = new Map<string, string>();
  const looseSegments: string[] = [];
  const incomplete: IncompleteChain[] = [];
  const assigned = new Set<string>();
  const modules = new Map<string, ModuleId>();
  for (const device of ethernetDevices) for (const [portId, module] of Object.entries(device.modules)) modules.set(`${device.id}/${portId}`, module);
  // Parcours par identifiant croissant : une chaîne est trouvée depuis son câble de plus petit identifiant, qui la nomme.
  // Fibres : seules celles entre deux équipements Ethernet (modules SFP, v38) ; le réseau FTTH est analysé à part.
  for (const link of [...doc.topology.links].filter((item) => item.fiber === null || item.endpoints.every((end) => ethernetIds.has(end.deviceId))).sort(byId)) {
    if (assigned.has(link.id)) continue;
    // Ligne (v40) : prolongée à travers les filtres ADSL, comme un câble cuivre à travers les panneaux.
    const chain = link.copper ? copperChain(doc, link.id) : link.line ? lineChain(doc, link.id) : null;
    const segments = chain ? chain.segments.map((segment) => segment.link.id) : [link.id];
    for (const id of segments) assigned.add(id);
    const [a, b] = chain ? chain.ends : link.endpoints;
    if (link.line && !isDslEnd(a.deviceId) && !isDslEnd(b.deviceId)) {
      // Ligne sans DSLAM ni modem à ses extrémités : elle ne porte que la voix (téléphonie, telephony.ts).
      for (const id of segments) voiceSegments.set(id, lineCut(id) ? VOICE_CUT_PHY : VOICE_PHY);
      continue;
    }
    if (!ethernetIds.has(a.deviceId) || !ethernetIds.has(b.deviceId)) {
      // Chaîne interrompue sur un équipement passif : aucun lien ; expliquée si elle part d'un port actif.
      looseSegments.push(...segments);
      const start = ethernetIds.has(a.deviceId) ? a : ethernetIds.has(b.deviceId) ? b : null;
      if (start) {
        const last = start === a ? b : a;
        const lastName = doc.topology.devices.find((device) => device.id === last.deviceId)?.name ?? last.deviceId;
        const filtered = link.line !== null && isLineFilter(getModel(documentDevices.get(last.deviceId)?.model ?? "PC").kind) && last.portId === FILTER_PORTS.phone;
        incomplete.push({ start: { ...start }, last: { ...last }, lastName, segments: start === a ? segments : [...segments].reverse(), reason: filtered ? "filtered" : "incomplete" });
      }
      continue;
    }
    const cable = chain ? chainCableModel(doc, chain) : null;
    // Ligne d'une chaîne : longueurs additionnées, coupures de tous ses câbles.
    const line =
      link.line && chain
        ? { line: chainLine(chain), faults: doc.faults.filter((fault) => fault.kind === "line-cut" && fault.target.kind === "link" && segments.includes(fault.target.linkId)) }
        : null;
    const medium = findPort(modelOf.get(a.deviceId) ?? "PC", a.portId)?.medium;
    const transport: RuntimeLink["transport"] = link.serial ? { kind: "serial", clockBps: link.serial.clockBps }
      : medium === "console" ? { kind: "console" } : undefined;
    const physical = phyOfLink({ ends: [a, b], cable, fiber: link.fiber, line, transport }, (deviceId) => modelOf.get(deviceId), modules);
    const initialCut = link.docsis?.initialCut === true;
    const phy: PhyLink = link.docsis ? { ...physical, docsis: initialCut ? "no-signal" : "registering" } : physical;
    if (phy.speedMbps !== null) {
      negotiated.set(`${a.deviceId}/${a.portId}`, phy.speedMbps);
      negotiated.set(`${b.deviceId}/${b.portId}`, phy.speedMbps);
    }
    links.set(link.id, {
      id: link.id, ends: [{ ...a }, { ...b }], up: !initialCut, phy, copper: cable ? cable.copper : link.copper,
      cable, fiber: link.fiber, line, segments, down: new Set(initialCut ? [link.id] : []),
      ...(transport ? { transport } : {}), ...(link.docsis ? { docsisAllowed: link.docsis.allowed } : {}),
    });
    for (const id of segments) linkOfSegment.set(id, link.id);
    linkOfPort.set(`${a.deviceId}/${a.portId}`, link.id);
    linkOfPort.set(`${b.deviceId}/${b.portId}`, link.id);
  }

  const sortedDevices = [...ethernetDevices].sort(byId);
  const macs = assignMacs(
    sortedDevices.flatMap((device) => [
      ...getModel(device.model).ports.map((port) => `${device.id}/${port.id}`),
      ...Object.keys(doc.configurations[device.id]?.ipv6Interfaces ?? {}).filter((portId) => ipv6Vlan(portId) !== null).map((portId) => `${device.id}/${portId}`),
      ...(isManagedModel(device.model) ? [`${device.id}/${MANAGEMENT_INTERFACE}`] : []),
      ...(getModel(device.model).kind === "ap" ? Array.from({ length: CLOUD_LIMITS.ssidsPerSite }, (_, index) => `${device.id}/${ssidPortId(index)}`) : []),
    ]),
  );

  const devices = new Map<string, RuntimeDevice>();
  for (const device of sortedDevices) {
    const model = getModel(device.model);
    const config = doc.configurations[device.id];
    const physical: RuntimePort[] = model.ports.map((spec) => {
      const key = `${device.id}/${spec.id}`;
      const ipv4 = config?.interfaces[spec.id]?.ipv4;
      const mac = macs.get(key) ?? "";
      const ipv6 = config?.ipv6Interfaces?.[spec.id];
      return {
        ...(ipv6 ? { ipv6: ipv6Addresses(ipv6, mac) } : {}),
        deviceId: device.id,
        portId: spec.id,
        mac,
        speedMbps: negotiated.get(key) ?? spec.speedMbps,
        ipv4: ipv4 ? runtimeAddress(ipv4.address, ipv4.prefixLength) : null,
        dhcp: model.kind === "pc" && config?.interfaces[spec.id]?.dhcp === true,
        linkId: spec.medium === "wifi" ? null : (linkOfPort.get(key) ?? null),
        vlan: null,
        parent: null,
        // DSLAM et modem (v39) : ponts de niveau 2, ports en accès dans le VLAN 1.
        switchport: model.kind === "ap" ? AP_UPLINK : model.kind === "switch" ? switchportOf(config?.switchports, spec.id) : isBridge(model.kind) ? switchportOf(undefined, spec.id) : null,
        txFreeAt: 0,
        internal: false,
        role: spec.medium === "wifi" ? "wireless" : "physical",
      };
    });
    // Équipement géré : interface de gestion intégrée, en accès dans le VLAN 1, adresse fixe ou DHCP.
    const management: RuntimePort[] = isManagedModel(device.model)
      ? [
          {
            deviceId: device.id,
            portId: MANAGEMENT_INTERFACE,
            mac: macs.get(`${device.id}/${MANAGEMENT_INTERFACE}`) ?? "",
            speedMbps: 1000,
            ipv4: (() => {
              const value = config?.interfaces[MANAGEMENT_INTERFACE]?.ipv4;
              return value ? runtimeAddress(value.address, value.prefixLength) : null;
            })(),
            dhcp: config?.interfaces[MANAGEMENT_INTERFACE]?.dhcp === true,
            linkId: null,
            vlan: null,
            parent: null,
            switchport: { mode: "access", vlan: 1 },
            txFreeAt: 0,
            internal: true,
            role: "management",
          },
        ]
      : [];
    // Point d'accès : un port interne par SSID possible ; son VLAN vient de la configuration reçue du contrôleur.
    const ssidPorts: RuntimePort[] =
      model.kind !== "ap"
        ? []
        : Array.from({ length: CLOUD_LIMITS.ssidsPerSite }, (_, index) => ({
            deviceId: device.id,
            portId: ssidPortId(index),
            mac: macs.get(`${device.id}/${ssidPortId(index)}`) ?? "",
            speedMbps: 300,
            ipv4: null,
            dhcp: false,
            linkId: null,
            vlan: null,
            parent: null,
            switchport: { mode: "access", vlan: 1 },
            txFreeAt: 0,
            internal: true,
            role: "ssid",
          }));
    // Sous-interfaces 802.1Q (routeurs) : ports logiques triés par port parent puis VLAN.
    const subinterfaces: RuntimePort[] =
      model.kind !== "router"
        ? []
        : Object.entries(config?.interfaces ?? {})
            .flatMap(([id, value]) => {
              const sub = parseSubinterface(id);
              const parent = sub ? physical.find((port) => port.portId === sub.parent) : undefined;
              if (!sub || !parent || !value.ipv4) return [];
              return [{ ...parent, portId: id, ipv4: runtimeAddress(value.ipv4.address, value.ipv4.prefixLength), dhcp: false, vlan: sub.vlan, parent: parent.portId, switchport: null, txFreeAt: 0, internal: false, role: "physical" as const }];
            })
            .sort((a, b) => a.parent.localeCompare(b.parent) || a.vlan - b.vlan);
    const svis: RuntimePort[] = Object.entries(config?.ipv6Interfaces ?? {}).flatMap(([portId, ipv6]) => {
      const vlan = ipv6Vlan(portId);
      if (vlan === null || model.kind !== "switch") return [];
      const mac = macs.get(`${device.id}/${portId}` ) ?? "";
      return [{
        deviceId: device.id, portId, mac, speedMbps: 1000, ipv4: null, ipv6: ipv6Addresses(ipv6, mac),
        dhcp: false, linkId: null, vlan, parent: null, switchport: { mode: "access", vlan },
        txFreeAt: 0, internal: true, role: "svi",
      }];
    });
    const ports = [...physical, ...subinterfaces, ...management, ...ssidPorts, ...svis];
    const gatewayValue = config?.defaultGateway ? parseIpv4(config.defaultGateway) : null;
    const staticRoutes: RuntimeStaticRoute[] = [];
    for (const route of config?.staticRoutes ?? []) {
      const destinationValue = parseIpv4(route.destination);
      const nextHopValue = parseIpv4(route.nextHop);
      if (destinationValue === null || nextHopValue === null) continue;
      staticRoutes.push({ ...route, destinationValue, nextHopValue });
    }
    devices.set(device.id, {
      id: device.id,
      name: device.name,
      kind: model.kind,
      ports,
      portById: new Map(ports.map((port) => [port.portId, port])),
      gateway: config?.defaultGateway && gatewayValue !== null ? { address: config.defaultGateway, value: gatewayValue } : null,
      staticRoutes,
      stp: model.kind === "switch" && config?.stp ? { enabled: config.stp.enabled, priority: config.stp.priority, rapid: config.stp.rapid === true } : null,
      dhcpPools: new Map(
        model.kind !== "router"
          ? []
          : Object.entries(config?.dhcpPools ?? {}).flatMap(([id, pool]) => {
              const start = parseIpv4(pool.start);
              const end = parseIpv4(pool.end);
              return start === null || end === null ? [] : [[id, { start, end, gateway: pool.gateway, leaseSeconds: pool.leaseSeconds }] as const];
            }),
      ),
      dhcpRelayPools: new Map(Object.entries(config?.dhcpRelayPools ?? {}).flatMap(([relay, pool]) => {
        const start = parseIpv4(pool.start);
        const end = parseIpv4(pool.end);
        return start === null || end === null ? [] : [[relay, { ...pool, start, end }] as const];
      })),
      dnsServer: model.kind === "pc" ? (config?.dnsServer ?? null) : null,
      dnsRecords: model.kind === "router" && config?.dnsRecords ? new Map(Object.entries(config.dnsRecords)) : null,
      ripInterfaces: new Map(model.kind === "router" ? Object.entries(config?.ripInterfaces ?? {}).sort(([a], [b]) => a.localeCompare(b)) : []),
      ospfInterfaces: new Map(model.kind === "router" ? Object.entries(config?.ospfInterfaces ?? {}).sort(([a], [b]) => a.localeCompare(b)) : []),
      vrrpGroups: new Map(model.kind === "router" ? Object.entries(config?.vrrpGroups ?? {}).sort(([a], [b]) => a.localeCompare(b)) : []),
      bgp: model.kind === "router" ? (config?.bgp ?? null) : null,
      listening: new Set(model.kind === "pc" ? (config?.listeningPorts ?? []).map((item) => `${item.protocol}/${String(item.port)}`) : []),
      firewall: model.kind === "firewall" && config?.firewall ? compileFirewall(config.firewall, autoVpnOf(doc, device.id)) : null,
      serial: isManagedModel(device.model) ? (config?.serialNumber ?? null) : null,
      model: device.model,
      bay: device.bay,
      poeBudgetW: devicePoeBudget(device) ?? null,
      poeDemandW: poeDemandW(device.model),
      firmware: firmwareOf(device.model)?.factory ?? null,
      sip: model.kind === "ip-phone" ? (config?.sip ?? null) : null,
      pbxExtensions: model.kind === "ipbx" ? new Set(config?.pbxExtensions ?? []) : null,
      voicePriority: config?.voicePriority === true,
    });
  }
  // Modèle de chaque numéro de série : seul un point d'accès reçoit les SSID de son site.
  const kindOfSerial = new Map(
    doc.topology.devices.flatMap((device) => {
      const serial = doc.configurations[device.id]?.serialNumber;
      return serial ? [[serial, getModel(device.model).kind] as const] : [];
    }),
  );
  const cloud = doc.cloud
    ? {
        organization: doc.cloud.organization,
        controller: doc.cloud.controller,
        inventory: new Map(
          doc.cloud.inventory.map((entry) => {
            // Politique résolue dans les SSID : modifier une politique change la version de configuration du point d'accès.
            const ssids =
              kindOfSerial.get(entry.serial) === "ap"
                ? (doc.cloud ? siteSsids(doc.cloud, entry.site) : []).map((ssid) => ({ ...ssid, policy: doc.cloud?.policies.find((policy) => policy.name === ssid.policy) ?? null }))
                : null;
            return [
              entry.serial,
              {
                site: entry.site,
                version: cloudConfigVersion(ssids === null ? entry : { ...entry, ssids }),
                ports: Object.entries(entry.ports).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })).map(([port, switchport]) => ({ port, switchport })),
                disabledPorts: entry.disabledPorts,
                poeOff: entry.poeOff,
                ssids:
                  ssids?.map((ssid) => ({
                    name: ssid.name,
                    security: ssid.security,
                    keyDigest: ssid.passphrase === null ? null : credentialDigest(ssid.name, ssid.passphrase),
                    vlan: ssid.vlan,
                    captivePortal: ssid.captivePortal,
                    policy: ssid.policy,
                  })) ?? null,
              },
            ] as const;
          }),
        ),
        users: new Map(doc.cloud.users.map((user) => [user.identity, credentialDigest(user.identity, user.password)] as const)),
        firmware: new Map(Object.entries(doc.cloud.firmware).flatMap(([model, version]) => (firmwareOf(model as DeviceModelId) === null ? [] : [[model, version] as const]))),
      }
    : null;
  const positions = new Map(Object.entries(doc.layout.devices).map(([id, position]) => [id, { x: position.x, y: position.y }] as const));
  return { devices, links, aggregation: buildAggregation(doc, devices, links), modules, linkOfSegment, looseSegments: looseSegments.sort(), incomplete, voiceSegments, telephony: buildTelephony(doc), cloud, positions };
}

/** Identifiant de politique des règles du VPN intersites automatique (hors de la plage des politiques saisies). */
export const AUTO_VPN_POLICY_IDS = [9001, 9002] as const;
const ALL_SERVICES = { tcp: [[1, 65535]] as const, udp: [[1, 65535]] as const, icmp: true, any: true };

/**
 * VPN intersites automatique (v33) : le pare-feu d'un site du maillage reçoit
 * un tunnel vers chaque autre site du maillage (son WAN vers le WAN de l'autre,
 * réseaux des deux sites) et deux politiques qui laissent passer le trafic
 * entre ses réseaux (zone lan) et ceux des autres sites (zone vpn). Clé commune
 * dérivée du nom de l'organisation : un libellé comparé, jamais une clé.
 */
function autoVpnOf(doc: NfgDocument, deviceId: string): { readonly tunnels: RuntimeTunnel[]; readonly policies: RuntimeFirewallPolicy[] } {
  const cloud = doc.cloud;
  const own = cloud?.sites.find((site) => site.vpn?.firewall === deviceId);
  const ownVpn = own?.vpn;
  if (!cloud || !own || !ownVpn) return { tunnels: [], policies: [] };
  const networks = (list: ReadonlyArray<{ address: string; prefixLength: number }>) =>
    list.map((item) => ({ network: (parseIpv4(item.address) ?? 0) >>> 0, prefixLength: item.prefixLength, text: `${item.address}/${String(item.prefixLength)}` }));
  const ranges = (list: ReadonlyArray<{ address: string; prefixLength: number }>): Array<readonly [number, number]> =>
    list.map((item) => {
      const value = parseIpv4(item.address) ?? 0;
      return [networkAddress(value, item.prefixLength) >>> 0, broadcastAddress(value, item.prefixLength) >>> 0] as const;
    });
  const keyId = `AUTO-${credentialDigest(cloud.organization, "vpn")}`;
  const peers = cloud.sites.flatMap((site) => {
    const vpn = site.vpn;
    const address = vpn && site.name !== own.name ? doc.configurations[vpn.firewall]?.interfaces[vpn.wan]?.ipv4?.address : undefined;
    return vpn && address ? [{ site, vpn, address }] : [];
  });
  const tunnels = peers.map((peer) => ({ name: autoVpnTunnelName(peer.site.name), portId: ownVpn.wan, peer: peer.address, keyId, local: networks(ownVpn.networks), remote: networks(peer.vpn.networks) }));
  if (tunnels.length === 0) return { tunnels: [], policies: [] };
  const local = ranges(ownVpn.networks);
  const remote = peers.flatMap((peer) => ranges(peer.vpn.networks));
  const policy = (id: number, from: FirewallZone, to: FirewallZone, sources: AddressSet, destinations: AddressSet): RuntimeFirewallPolicy => ({
    id,
    name: "VPN-AUTO",
    enabled: true,
    from: new Set([from]),
    to: new Set([to]),
    sources,
    destinations,
    services: ALL_SERVICES,
    action: "accept",
    log: false,
    sourceNat: null,
    schedule: null,
    profile: null,
  });
  return { tunnels, policies: [policy(AUTO_VPN_POLICY_IDS[0], "lan", "vpn", local, remote), policy(AUTO_VPN_POLICY_IDS[1], "vpn", "lan", remote, local)] };
}

function compileFirewall(config: NonNullable<NfgDocument["configurations"][string]["firewall"]>, auto: { readonly tunnels: readonly RuntimeTunnel[]; readonly policies: readonly RuntimeFirewallPolicy[] }): RuntimeFirewall {
  const policies = config.policies.flatMap((policy) => {
    const sources = resolveAddresses(config, policy.sources);
    const destinations = resolveAddresses(config, policy.destinations);
    const services = resolveServices(config, policy.services);
    if (!sources || !destinations || !services) return [];
    const schedule = policy.schedule === null ? null : (config.schedules.find((item) => item.name === policy.schedule) ?? null);
    const profile = policy.profile === null ? null : (config.profiles.find((item) => item.name === policy.profile) ?? null);
    return [{ id: policy.id, name: policy.name, enabled: policy.enabled, from: new Set(policy.from), to: new Set(policy.to), sources, destinations, services, action: policy.action, log: policy.log, sourceNat: policy.sourceNat, schedule, profile }];
  });
  return {
    zones: new Map(Object.entries(config.zones).flatMap(([port, zone]) => (zone === undefined ? [] : [[port, zone] as const]))),
    adminPing: new Set(config.adminPing),
    pools: new Map(config.pools.flatMap((pool) => {
      const start = parseIpv4(pool.start);
      const end = parseIpv4(pool.end);
      return start === null || end === null ? [] : [[pool.name, [start >>> 0, end >>> 0] as const] as const];
    })),
    virtualIps: config.virtualIps,
    clockStart: WEEK_DAYS.indexOf(config.clock.day) * MINUTES_PER_DAY + config.clock.minutes,
    sdwan: config.sdwan,
    domainNames: config.domains.map((domain) => domain.name),
    domains: new Map(config.domains.flatMap((domain) => domain.interfaces.map((portId) => [portId, domain.name] as const))),
    tunnels: [
      ...config.tunnels.map((tunnel) => {
        const networks = (list: ReadonlyArray<{ address: string; prefixLength: number }>) =>
          list.map((item) => ({ network: (parseIpv4(item.address) ?? 0) >>> 0, prefixLength: item.prefixLength, text: `${item.address}/${String(item.prefixLength)}` }));
        return { name: tunnel.name, portId: tunnel.interface, peer: tunnel.peer, keyId: tunnel.keyId, local: networks(tunnel.localNetworks), remote: networks(tunnel.remoteNetworks) };
      }),
      ...auto.tunnels,
    ],
    ha: config.ha
      ? {
          group: config.ha.group,
          priority: config.ha.priority,
          heartbeat: config.ha.heartbeat,
          monitored: config.ha.monitored,
          virtual: config.ha.virtualAddresses.map((item) => {
            const value = (parseIpv4(item.address) ?? 0) >>> 0;
            return { portId: item.interface, address: item.address, value, mac: haVirtualMac(config.ha?.group ?? 1, value) };
          }),
        }
      : null,
    remoteAccess: config.remoteAccess
      ? {
          portId: config.remoteAccess.interface,
          start: (parseIpv4(config.remoteAccess.poolStart) ?? 0) >>> 0,
          end: (parseIpv4(config.remoteAccess.poolEnd) ?? 0) >>> 0,
          networks: config.remoteAccess.networks.map((item) => ({ network: (parseIpv4(item.address) ?? 0) >>> 0, prefixLength: item.prefixLength, text: `${item.address}/${String(item.prefixLength)}` })),
          keyId: config.remoteAccess.keyId,
        }
      : null,
    // Politiques du VPN automatique en tête : le trafic entre sites ne dépend pas des politiques saisies.
    policies: [...auto.policies, ...policies],
  };
}

/** Un port est actif s'il est câblé et que son lien n'est pas coupé (ports SSID et sans fil : voir la simulation). */
export function isPortUp(network: RuntimeNetwork, port: RuntimePort): boolean {
  if (port.role === "management") return true;
  if (port.role !== "physical") return false;
  if (port.linkId === null) return false;
  const link = network.links.get(port.linkId);
  return link ? carries(link) : false;
}

export function peerOf(link: RuntimeLink, deviceId: string, portId: string): PortRef {
  const [a, b] = link.ends;
  return a.deviceId === deviceId && a.portId === portId ? b : a;
}
