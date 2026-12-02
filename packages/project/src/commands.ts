import { compareListening, isAppPort, isAppProtocol, MAX_LISTENING_PORTS } from "./apps.js";
import { APPLICATIONS, WEB_CATEGORIES } from "./security.js";
import {
  emptyFirewall,
  FIREWALL_LIMITS,
  SDWAN_DEFAULTS,
  MINUTES_PER_DAY,
  NAT_INTERFACE,
  isWeekDay,
  type FirewallProfile,
  type FirewallSchedule,
  type FirewallVirtualIp,
  isFirewallName,
  isFirewallZone,
  isInterfaceZone,
  ROOT_DOMAIN,
  VPN_KEY_PATTERN,
  isPredefinedAddress,
  isPredefinedService,
  type FirewallConfig,
  type FirewallPolicy,
} from "./firewall.js";
import { CATALOG_VERSION, DEVICE_MODEL_IDS, findPort, firmwareOf, getModel, hasHostStack, isCopperMedium, isForwarding, isManagedModel, type DeviceModelId } from "./catalog.js";
import { SITE_MAP_MAX, SITE_VPN_NETWORKS, CLOUD_LIMITS, isCloudRole, type CloudRole, CLOUD_POLICY_PATTERN, POLICY_RATE_MAX, POLICY_RATE_MIN, IDENTITY_PATTERN, isCloudSiteName, isSsidSecurity, MANAGEMENT_INTERFACE, nextCloudSerial, normalizeCloudSerial, PASSPHRASE_PATTERN, SSID_PATTERN, USER_PASSWORD_PATTERN, type CloudConfig } from "./cloud.js";
import { automaticCopperFor, isCopperFault, shieldingAllowed } from "./copper.js";
import { effectiveCopperProfile, effectiveMedium, isCage, MODULES, type ModuleId } from "./modules.js";
import { LINE_MAX_SECTION_M } from "./dsl.js";
import { VOICE_PRIORITY_KINDS, compareExtensions, defaultLineFor, isFictionalNumber, lineOfNumber, normalizePhoneNumber, SIP_EXTENSION_PATTERN, SIP_MAX_EXTENSIONS } from "./telephony.js";
import { PHYSICAL_LIMITS, PLACE_NAME_PATTERN, type PlaceKind } from "./physical.js";
import { DHCP_LEASE_MAX, DHCP_LEASE_MIN, isDhcpLease, type DhcpPool } from "./dhcp.js";
import { DNS_MAX_RECORDS, isDnsAddress, normalizeDnsName } from "./dns.js";
import { OSPF_COST_MAX, OSPF_COST_MIN, OSPF_PRIORITY_MAX, isOspfCost, isOspfPriority, parseOspfArea, type OspfInterface } from "./ospf.js";
import { PON_MAX_AUTHORIZATIONS, isOnuId, lowestFreeOnuId, nextPonSerial, normalizePonSerial, normalizeServices, ONU_ID_MAX, ponTechnologyOf, type PonService, type PonServiceProfile } from "./pon.js";
import type { RipMode } from "./rip.js";
import { BGP_AS_MAX, BGP_AS_MIN, BGP_MAX_NEIGHBORS, BGP_MAX_NETWORKS, isBgpAs } from "./bgp.js";
import { VRID_MAX, VRID_MIN, VRRP_PRIORITY_MAX, VRRP_PRIORITY_MIN, isVrid, isVrrpPriority, type VrrpGroup } from "./vrrp.js";
import { error, type Issue } from "./issues.js";
import { canRouteIpv6, supportsIpv6Port, formatIpv6, isIpv6LinkLocal, isIpv6Unicast, ipv6Network, parseIpv6, parseIpv6Prefix } from "./ipv6.js";
import { isIpv4Address, networkAddress, parseIpv4, parsePrefixOrMask, type Ipv4Interface } from "./ipv4.js";
import {
  CURRENT_SCHEMA_VERSION,
  DEVICE_NAME_PATTERN,
  LABEL_PATTERN,
  LIMITS,
  NFG_FORMAT,
  type Device,
  type DeviceConfig,
  type DeviceLocation,
  type LinkEndpoint,
  type NfgDocument,
  type Position,
  type Annotation,
  type Fault,
  type CopperPair,
  type Placement,
  type Line,
  type FaultKind,
  type FaultTarget,
  type Fiber,
  type Copper,
  type StaticRoute,
  arpBindingsSchema,
} from "./schema.js";
import { STP_DEFAULT_PRIORITY, STP_PRIORITY_MAX, STP_PRIORITY_STEP, isStpPriority } from "./stp.js";
import { validateDocument } from "./validation.js";
import { DEFAULT_VLAN, VLAN_MAX, VLAN_MIN, isVlanId, normalizeVlans, parseSubinterface, type Switchport } from "./vlan.js";

/**
 * Commandes d'édition : fonctions pures, partagées par les formulaires et la
 * future CLI. Chaque commande renvoie un nouveau document (l'ancien n'est
 * jamais modifié) ou des erreurs, ainsi que les nouveaux avertissements.
 */
export type CommandResult =
  | { ok: true; document: NfgDocument; warnings: Issue[] }
  | { ok: false; errors: Issue[] };

function fail(...errors: Issue[]): CommandResult {
  return { ok: false, errors };
}

const issueKey = (issue: Issue): string => `${issue.code}|${JSON.stringify(issue.params)}`;

/**
 * Valide le document produit. Seuls les problèmes absents du document de
 * départ sont attribués à la commande : une erreur nouvelle la refuse.
 */
function commit(before: NfgDocument, after: NfgDocument): CommandResult {
  const previous = new Set(validateDocument(before).map(issueKey));
  const introduced = validateDocument(after).filter((issue) => !previous.has(issueKey(issue)));
  const errors = introduced.filter((issue) => issue.severity === "error");
  if (errors.length > 0) return fail(...errors);
  return { ok: true, document: after, warnings: introduced };
}

function emptyConfig(): DeviceConfig {
  return { interfaces: {}, defaultGateway: null, staticRoutes: [], switchports: {}, stp: null, dhcpPools: {}, dnsServer: null, dnsRecords: null, ripInterfaces: {}, ospfInterfaces: {}, vrrpGroups: {}, bgp: null, ponAuthorizations: {}, ponServices: {}, serialNumber: null, listeningPorts: [], firewall: null, lineNumbers: {}, sip: null, pbxExtensions: [], voicePriority: false };
}

function findDevice(doc: NfgDocument, deviceId: string): Device | undefined {
  return doc.topology.devices.find((device) => device.id === deviceId);
}

function deviceNotFound(deviceId: string): CommandResult {
  return fail(error("device.not-found", { deviceId }));
}

function normalizeProjectName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed.length > 0 && trimmed.length <= LIMITS.maxProjectNameLength ? trimmed : null;
}

// ---------------------------------------------------------------- Projet

export function createProject(params: { id: string; name: string; now: string }): CommandResult {
  const name = normalizeProjectName(params.name);
  if (name === null) return fail(error("project.invalid-name", { max: LIMITS.maxProjectNameLength }));
  return {
    ok: true,
    warnings: [],
    document: {
      format: NFG_FORMAT,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      models: { catalog: CATALOG_VERSION },
      metadata: { id: params.id, name, description: "", createdAt: params.now, updatedAt: params.now },
      topology: { devices: [], links: [] },
      configurations: {},
      faults: [],
      physical: { places: [], racks: [], placements: {} },
      cloud: null,
      layout: { devices: {}, annotations: [] },
    },
  };
}

export function renameProject(doc: NfgDocument, params: { name: string }): CommandResult {
  const name = normalizeProjectName(params.name);
  if (name === null) return fail(error("project.invalid-name", { max: LIMITS.maxProjectNameLength }));
  return commit(doc, { ...doc, metadata: { ...doc.metadata, name } });
}

// ---------------------------------------------------------------- Équipements

/** Plus petit nom libre de la forme préfixe + numéro (PC1, PC2…), insensible à la casse. */
export function nextDeviceName(doc: NfgDocument, prefix: string): string {
  const used = new Set(doc.topology.devices.map((device) => device.name.toLowerCase()));
  let index = 1;
  while (used.has(`${prefix}${String(index)}`.toLowerCase())) index += 1;
  return `${prefix}${String(index)}`;
}

function clampPosition(position: Position): Position {
  const clamp = (value: number) =>
    Math.round(Math.min(LIMITS.maxCoordinate, Math.max(-LIMITS.maxCoordinate, Number.isFinite(value) ? value : 0)));
  return { x: clamp(position.x), y: clamp(position.y) };
}

export function addDevice(
  doc: NfgDocument,
  params: { id: string; model: DeviceModelId; position: Position; name?: string },
): CommandResult {
  if (doc.topology.devices.length >= LIMITS.maxDevices) {
    return fail(error("project.too-many-devices", { max: LIMITS.maxDevices }));
  }
  const name = params.name ?? nextDeviceName(doc, getModel(params.model).namePrefix);
  if (!DEVICE_NAME_PATTERN.test(name)) return fail(error("device.invalid-name", { name }));
  const device: Device = { id: params.id, model: params.model, name, location: null, portLabels: {}, modules: {} };
  // Un switch neuf a STP activé (comme un équipement réel sorti d'usine) ;
  // un ONT neuf porte un numéro de série d'usine, distinct de ceux du projet.
  const kind = getModel(params.model).kind;
  const usedSerials = Object.values(doc.configurations).flatMap((item) => (item.serialNumber === null ? [] : [item.serialNumber]));
  // Un équipement géré sort d'usine avec son numéro de série et sa gestion en DHCP (prêt à joindre le contrôleur).
  const config = isManagedModel(params.model)
    ? { ...emptyConfig(), stp: kind === "switch" ? { enabled: true, priority: STP_DEFAULT_PRIORITY } : null, serialNumber: nextCloudSerial(usedSerials), interfaces: { [MANAGEMENT_INTERFACE]: { ipv4: null, dhcp: true } } }
    : kind === "switch"
      ? { ...emptyConfig(), stp: { enabled: true, priority: STP_DEFAULT_PRIORITY } }
      : kind === "ont"
        ? { ...emptyConfig(), serialNumber: nextPonSerial(usedSerials) }
        : kind === "firewall"
          ? { ...emptyConfig(), firewall: emptyFirewall() }
          : emptyConfig();
  return commit(doc, {
    ...doc,
    topology: { ...doc.topology, devices: [...doc.topology.devices, device] },
    configurations: { ...doc.configurations, [device.id]: config },
    layout: { ...doc.layout, devices: { ...doc.layout.devices, [device.id]: clampPosition(params.position) } },
  });
}

export function renameDevice(doc: NfgDocument, params: { deviceId: string; name: string }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const name = params.name.trim();
  if (!DEVICE_NAME_PATTERN.test(name)) return fail(error("device.invalid-name", { name }));
  return commit(doc, {
    ...doc,
    topology: {
      ...doc.topology,
      devices: doc.topology.devices.map((item) => (item.id === device.id ? { ...item, name } : item)),
    },
  });
}

/** Déplacement : modifie la disposition uniquement, jamais le réseau. */
/**
 * Implantation d'un équipement (rue, immeuble, logement ou étage) : champs
 * vides ignorés ; tout vide efface l'implantation.
 */
export function setDeviceLocation(doc: NfgDocument, params: { deviceId: string; location: { street: string; building: string; unit: string } }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const part = (value: string) => {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  };
  const parts = { street: part(params.location.street), building: part(params.location.building), unit: part(params.location.unit) };
  if (Object.values(parts).some((value) => value !== null && value.length > LIMITS.maxLocationLength)) {
    return fail(error("device.invalid-location", { deviceId: device.id, deviceName: device.name, max: LIMITS.maxLocationLength }));
  }
  const location: DeviceLocation | null = parts.street === null && parts.building === null && parts.unit === null ? null : parts;
  return commit(doc, { ...doc, topology: { ...doc.topology, devices: doc.topology.devices.map((item) => (item.id === device.id ? { ...item, location } : item)) } });
}

/** Étiquette saisie : espaces de tête et de fin retirés ; vide = aucune étiquette ; null si invalide. */
function normalizeLabel(value: string): string | null | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  return trimmed.length <= LIMITS.maxLabelLength && LABEL_PATTERN.test(trimmed) ? trimmed : undefined;
}

/** Étiquette d'un câble (v36) : repérage, sans effet sur le réseau ; vide pour la retirer. */
export function setLinkLabel(doc: NfgDocument, params: { linkId: string; label: string }): CommandResult {
  const link = doc.topology.links.find((item) => item.id === params.linkId);
  if (!link) return fail(error("link.not-found", { linkId: params.linkId }));
  const label = normalizeLabel(params.label);
  if (label === undefined) return fail(error("label.invalid", { max: LIMITS.maxLabelLength }));
  return commit(doc, { ...doc, topology: { ...doc.topology, links: doc.topology.links.map((item) => (item.id === link.id ? { ...item, label } : item)) } });
}

/** Étiquette d'un port (v36) : repérage, sans effet sur le réseau ; vide pour la retirer. */
export function setPortLabel(doc: NfgDocument, params: { deviceId: string; portId: string; label: string }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!findPort(device.model, params.portId)) return fail(error("label.unknown-port", { deviceName: device.name, portId: params.portId }));
  const label = normalizeLabel(params.label);
  if (label === undefined) return fail(error("label.invalid", { max: LIMITS.maxLabelLength }));
  const { [params.portId]: _previous, ...others } = device.portLabels;
  const portLabels = label === null ? others : { ...others, [params.portId]: label };
  return commit(doc, { ...doc, topology: { ...doc.topology, devices: doc.topology.devices.map((item) => (item.id === device.id ? { ...item, portLabels } : item)) } });
}

export function moveDevice(doc: NfgDocument, params: { deviceId: string; position: Position }): CommandResult {
  if (!findDevice(doc, params.deviceId)) return deviceNotFound(params.deviceId);
  return commit(doc, {
    ...doc,
    layout: { ...doc.layout, devices: { ...doc.layout.devices, [params.deviceId]: clampPosition(params.position) } },
  });
}

/** Supprime l'équipement, ses liens, sa configuration et sa position. */
export function removeDevice(doc: NfgDocument, params: { deviceId: string }): CommandResult {
  if (!findDevice(doc, params.deviceId)) return deviceNotFound(params.deviceId);
  const { [params.deviceId]: _removedConfig, ...configurations } = doc.configurations;
  const { [params.deviceId]: _removedPosition, ...positions } = doc.layout.devices;
  const links = doc.topology.links.filter((link) => link.endpoints.every((end) => end.deviceId !== params.deviceId));
  return commit(doc, {
    ...doc,
    // Contrôleur retiré : le Cloud Manager reste, sans contrôleur sur le réseau.
    cloud: doc.cloud?.controller === params.deviceId ? { ...doc.cloud, controller: null } : doc.cloud,
    topology: { devices: doc.topology.devices.filter((device) => device.id !== params.deviceId), links },
    configurations,
    layout: { ...doc.layout, devices: positions },
    physical: { ...doc.physical, placements: Object.fromEntries(Object.entries(doc.physical.placements).filter(([id]) => id !== params.deviceId)) },
    // Les pannes de l'équipement et de ses câbles disparaissent avec eux.
    faults: doc.faults.filter(({ target }) =>
      target.kind === "port" ? target.deviceId !== params.deviceId : links.some((link) => link.id === target.linkId),
    ),
  });
}

// ---------------------------------------------------------------- Liens

/** Ports d'un équipement non encore reliés, dans l'ordre du modèle. */
export function freePorts(doc: NfgDocument, deviceId: string): string[] {
  const device = findDevice(doc, deviceId);
  if (!device) return [];
  const used = new Set(
    doc.topology.links.flatMap((link) =>
      link.endpoints.filter((end) => end.deviceId === deviceId).map((end) => end.portId),
    ),
  );
  // Une interface sans fil ne se câble pas.
  return getModel(device.model)
    .ports.filter((port) => !used.has(port.id) && port.medium !== "wifi")
    .map((port) => port.id);
}

export function connectPorts(
  doc: NfgDocument,
  params: { linkId: string; a: LinkEndpoint; b: LinkEndpoint },
): CommandResult {
  if (doc.topology.links.length >= LIMITS.maxLinks) {
    return fail(error("project.too-many-links", { max: LIMITS.maxLinks }));
  }
  const devices = [params.a, params.b].map((end) => findDevice(doc, end.deviceId));
  const [deviceA, deviceB] = devices;
  if (!deviceA) return deviceNotFound(params.a.deviceId);
  if (!deviceB) return deviceNotFound(params.b.deviceId);
  // Une fibre reçoit des propriétés par défaut (jarretière intérieure de 2 m), un câble cuivre le câble
  // choisi automatiquement d'après les deux ports ; les deux restent modifiables ensuite.
  // Support effectif : celui du module inséré pour un emplacement SFP (v38).
  const mediumA = effectiveMedium(deviceA, params.a.portId);
  const mediumB = effectiveMedium(deviceB, params.b.portId);
  const fiberLink = mediumA === "fiber" && mediumB === "fiber";
  const copperLink = mediumA !== null && mediumA === mediumB && isCopperMedium(mediumA);
  return commit(doc, {
    ...doc,
    topology: {
      ...doc.topology,
      links: [
        ...doc.topology.links,
        {
          id: params.linkId,
          endpoints: [params.a, params.b],
          fiber: fiberLink ? automaticFiber(deviceA, params.a.portId, deviceB, params.b.portId) : null,
          copper: copperLink ? automaticCopperFor(effectiveCopperProfile(deviceA, params.a.portId), effectiveCopperProfile(deviceB, params.b.portId)) : null,
          ...(mediumA === "serial" && mediumB === "serial" ? { serial: { dce: 0 as const, clockBps: 0 as const } } : {}),
          ...(mediumA === "coax" && mediumB === "coax" ? { docsis: { allowed: true, initialCut: false } } : {}),
          label: null,
          // Ligne de 1 km, ou cordon de 2 m vers la prise téléphone ou modem d'un filtre (v40).
          line: mediumA === "rj11" && mediumB === "rj11" ? defaultLineFor(deviceA.model, params.a.portId, deviceB.model, params.b.portId) : null,
        },
      ],
    },
  });
}

export function setSerialClock(doc: NfgDocument, params: { deviceId: string; portId: string; clockBps: number }): CommandResult {
  const link = doc.topology.links.find((item) => item.serial && item.endpoints.some((end) => end.deviceId === params.deviceId && end.portId === params.portId));
  const serial = link?.serial;
  if (!link || !serial) return fail(error("serial.no-cable", { portId: params.portId }));
  const dce = link.endpoints[serial.dce];
  if (dce.deviceId !== params.deviceId || dce.portId !== params.portId) return fail(error("serial.not-dce", { portId: params.portId }));
  const clockBps = ([0, 64000, 128000, 256000, 512000, 1000000, 2000000] as const).find((rate) => rate === params.clockBps);
  if (clockBps === undefined) return fail(error("serial.invalid-clock", { value: params.clockBps }));
  return commit(doc, { ...doc, topology: { ...doc.topology,
    links: doc.topology.links.map((item) => item.id === link.id ? { ...item, serial: { ...serial, clockBps } } : item),
  } });
}

export function setDocsisLink(doc: NfgDocument, params: { linkId: string; allowed?: boolean; initialCut?: boolean }): CommandResult {
  const link = doc.topology.links.find((item) => item.id === params.linkId);
  if (!link?.docsis) return fail(error("docsis.link-invalid", { linkId: params.linkId }));
  const docsis = { allowed: params.allowed ?? link.docsis.allowed, initialCut: params.initialCut ?? link.docsis.initialCut };
  return commit(doc, { ...doc, topology: { ...doc.topology,
    links: doc.topology.links.map((item) => item.id === link.id ? { ...item, docsis } : item),
  } });
}

/** Fibre par défaut d'un nouveau lien optique : jarretière intérieure G.657.A2 de 2 m. */
export const DEFAULT_FIBER: Fiber = { length: 2, type: "G.657.A2", cable: "short" };

/** Fibre d'un nouveau lien : jarretière multimode OM3 entre deux modules qui n'admettent pas le monomode, fibre par défaut sinon. */
function automaticFiber(deviceA: Device, portA: string, deviceB: Device, portB: string): Fiber {
  const modules = [deviceA.modules[portA], deviceB.modules[portB]].map((id) => (id === undefined ? undefined : MODULES[id]));
  const multimodeOnly = modules.every((spec) => spec?.kind === "optical" && spec.reachM["G.657.A2"] === undefined);
  return multimodeOnly ? { ...DEFAULT_FIBER, type: "OM3" } : { ...DEFAULT_FIBER };
}

/**
 * Relie deux équipements par leurs premiers ports libres.
 * Le choix est visible ensuite dans les propriétés et modifiable.
 */
export function connectDevices(
  doc: NfgDocument,
  params: { linkId: string; aDeviceId: string; bDeviceId: string },
): CommandResult {
  const deviceA = findDevice(doc, params.aDeviceId);
  const deviceB = findDevice(doc, params.bDeviceId);
  if (!deviceA) return deviceNotFound(params.aDeviceId);
  if (!deviceB) return deviceNotFound(params.bDeviceId);
  if (deviceA.id === deviceB.id) return fail(error("link.same-device", { deviceId: deviceA.id, deviceName: deviceA.name }));

  const freeA = freePorts(doc, deviceA.id);
  const freeB = freePorts(doc, deviceB.id);
  if (freeA.length === 0 || freeB.length === 0) {
    const saturated = freeA.length === 0 ? deviceA : deviceB;
    return fail(error("link.no-free-port", { deviceId: saturated.id, deviceName: saturated.name }));
  }
  const pair = bestPortPair(doc, deviceA, freeA, deviceB, freeB);
  if (!pair) {
    return fail(
      error("link.incompatible-media", {
        linkId: params.linkId,
        deviceId: deviceA.id,
        deviceName: deviceA.name,
        portId: freeA[0] ?? "",
        otherDeviceName: deviceB.name,
        otherPortId: freeB[0] ?? "",
      }),
    );
  }
  return connectPorts(doc, {
    linkId: params.linkId,
    a: { deviceId: deviceA.id, portId: pair[0] },
    b: { deviceId: deviceB.id, portId: pair[1] },
  });
}

/**
 * Choix des ports d'un raccordement automatique : même support obligatoire ;
 * on préfère, sur un équipement passif, le port qui prolonge un chemin déjà
 * raccordé (sortie d'un coupleur dont l'entrée est câblée…), puis deux ports
 * de même nature (connecteur ↔ connecteur, entrée de câble ↔ entrée de câble).
 * À score égal, l'ordre des ports du modèle décide (comportement inchangé en cuivre).
 */
function bestPortPair(doc: NfgDocument, deviceA: Device, freeA: readonly string[], deviceB: Device, freeB: readonly string[]): [string, string] | null {
  const continues = (device: Device, portId: string) => {
    const connected = new Set(doc.topology.links.flatMap((link) => link.endpoints.filter((end) => end.deviceId === device.id).map((end) => end.portId)));
    return (getModel(device.model).channels ?? []).some(
      (channel) => (channel.from === portId && connected.has(channel.to)) || (channel.to === portId && connected.has(channel.from)),
    );
  };
  const continuesA = new Map(freeA.map((port) => [port, continues(deviceA, port)]));
  const continuesB = new Map(freeB.map((port) => [port, continues(deviceB, port)]));
  let best: { pair: [string, string]; score: number } | null = null;
  for (const portA of freeA) {
    const specA = findPort(deviceA.model, portA);
    const mediumA = effectiveMedium(deviceA, portA);
    for (const portB of freeB) {
      const specB = findPort(deviceB.model, portB);
      if (!specA || !specB || mediumA === null || mediumA !== effectiveMedium(deviceB, portB) || mediumA === "wifi") continue;
      const score =
        (continuesA.get(portA) === true ? 2 : 0) + (continuesB.get(portB) === true ? 2 : 0) + ((specA.connector === null) === (specB.connector === null) ? 1 : 0);
      if (!best || score > best.score) best = { pair: [portA, portB], score };
    }
  }
  return best?.pair ?? null;
}

export function disconnect(doc: NfgDocument, params: { linkId: string }): CommandResult {
  if (!doc.topology.links.some((link) => link.id === params.linkId)) {
    return fail(error("link.not-found", { linkId: params.linkId }));
  }
  return commit(doc, {
    ...doc,
    topology: { ...doc.topology, links: doc.topology.links.filter((link) => link.id !== params.linkId) },
    faults: doc.faults.filter((fault) => fault.target.kind !== "link" || fault.target.linkId !== params.linkId),
  });
}

/** Modifie les propriétés d'une fibre : longueur (m), type et usage du câble. */
export function setFiber(doc: NfgDocument, params: { linkId: string; fiber: Fiber }): CommandResult {
  const link = doc.topology.links.find((item) => item.id === params.linkId);
  if (!link) return fail(error("link.not-found", { linkId: params.linkId }));
  if (link.fiber === null) return fail(error("link.fiber-unexpected", { linkId: link.id }));
  const { length } = params.fiber;
  if (!Number.isFinite(length) || length < LIMITS.minFiberLength || length > LIMITS.maxFiberLength) {
    return fail(error("link.invalid-fiber", { min: LIMITS.minFiberLength, max: LIMITS.maxFiberLength }));
  }
  return commit(doc, {
    ...doc,
    topology: { ...doc.topology, links: doc.topology.links.map((item) => (item.id === link.id ? { ...item, fiber: { ...params.fiber } } : item)) },
  });
}

/**
 * Modifie un câble cuivre (v34) : catégorie, blindage, brochage de chaque
 * extrémité (droit ou croisé) et longueur réelle en mètres.
 */
export function setCopper(doc: NfgDocument, params: { linkId: string; copper: Copper }): CommandResult {
  const link = doc.topology.links.find((item) => item.id === params.linkId);
  if (!link) return fail(error("link.not-found", { linkId: params.linkId }));
  if (link.copper === null) return fail(error("link.copper-unexpected", { linkId: link.id }));
  const { length, category, shielding } = params.copper;
  if (!Number.isFinite(length) || length < LIMITS.minCopperLength || length > LIMITS.maxCopperLength) {
    return fail(error("link.invalid-copper-length", { min: LIMITS.minCopperLength, max: LIMITS.maxCopperLength }));
  }
  if (!shieldingAllowed(category, shielding)) return fail(error("link.copper-shielding", { category, shielding }));
  return commit(doc, {
    ...doc,
    topology: {
      ...doc.topology,
      links: doc.topology.links.map((item) => (item.id === link.id ? { ...item, copper: { ...params.copper, ends: [params.copper.ends[0], params.copper.ends[1]] } } : item)),
    },
  });
}

// ---------------------------------------------------------------- IPv4

/**
 * Analyse une saisie adresse + masque (préfixe « 24 », « /24 » ou masque
 * « 255.255.255.0 »). Partagée par les formulaires et la future CLI.
 */
export function parseIpv4Input(
  addressText: string,
  maskText: string,
): { ok: true; ipv4: Ipv4Interface } | { ok: false; errors: Issue[] } {
  const errors: Issue[] = [];
  const address = addressText.trim();
  if (parseIpv4(address) === null) errors.push(error("ipv4.invalid-address", { value: address }));
  const prefixLength = parsePrefixOrMask(maskText);
  if (prefixLength === null) errors.push(error("ipv4.invalid-mask", { value: maskText.trim() }));
  if (errors.length > 0 || prefixLength === null) return { ok: false, errors };
  return { ok: true, ipv4: { address, prefixLength } };
}

/** Activation IPv6 ou adressage statique d’une interface Ethernet. */
export function configureIpv6Interface(doc: NfgDocument, params: { deviceId: string; portId: string; input: string | null; linkLocal?: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!supportsIpv6Port(device.model, params.portId)) {
    return fail(error("ipv6.interface-not-supported", { portId: params.portId }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  const previous = config.ipv6Interfaces?.[params.portId] ?? { global: null, linkLocal: null };
  let current = previous;
  if (params.input !== null) {
    if (params.linkLocal) {
      const address = parseIpv6(params.input);
      if (address === null || !isIpv6LinkLocal(params.input)) return fail(error("ipv6.invalid-address", { value: params.input }));
      current = { ...previous, linkLocal: formatIpv6(address) };
    } else {
      const global = parseIpv6Prefix(params.input);
      if (!global || global.prefixLength === 0 || !isIpv6Unicast(global.address) || isIpv6LinkLocal(global.address)) {
        return fail(error("ipv6.invalid-address", { value: params.input }));
      }
      current = { ...previous, global };
    }
  }
  const ipv6Interfaces = { ...config.ipv6Interfaces, [params.portId]: current };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ipv6Interfaces } } });
}

export function setIpv6Autoconfiguration(doc: NfgDocument, params: { deviceId: string; portId: string; kind: "slaac" | "advertise"; enabled: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!supportsIpv6Port(device.model, params.portId)) return fail(error("ipv6.interface-not-supported", { portId: params.portId }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const previous = config.ipv6Interfaces?.[params.portId] ?? { global: null, linkLocal: null };
  const { [params.kind]: _previous, ...values } = previous;
  const current = params.enabled ? { ...values, [params.kind]: true as const } : values;
  return commit(doc, { ...doc, configurations: {
    ...doc.configurations, [device.id]: { ...config, ipv6Interfaces: { ...config.ipv6Interfaces, [params.portId]: current } },
  } });
}

export function setDhcpv6(doc: NfgDocument, params: { deviceId: string; portId: string } & (
  { role: "client"; enabled: boolean } | { role: "server"; pool: { start: string; end: string; leaseSeconds: number } | null }
)): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!supportsIpv6Port(device.model, params.portId)) return fail(error("ipv6.interface-not-supported", { portId: params.portId }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const previous = config.ipv6Interfaces?.[params.portId] ?? { global: null, linkLocal: null };
  const current = (() => {
    if (params.role === "client") {
      const { dhcpClient: _previous, ...values } = previous;
      return params.enabled ? { ...values, dhcpClient: true as const } : values;
    }
    const { dhcpPool: _previous, ...values } = previous;
    return params.pool ? { ...values, dhcpPool: params.pool } : values;
  })();
  return commit(doc, { ...doc, configurations: {
    ...doc.configurations, [device.id]: { ...config, ipv6Interfaces: { ...config.ipv6Interfaces, [params.portId]: current } },
  } });
}

export function enableIpv6Forwarding(doc: NfgDocument, deviceId: string): CommandResult {
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  if (!canRouteIpv6(device.model)) return fail(error("ipv6.routing-not-supported", {}));
  const config = doc.configurations[device.id] ?? emptyConfig();
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ipv6Forwarding: true } } });
}

export function addIpv6Route(doc: NfgDocument, params: { deviceId: string; prefix: string; nextHop: string; outPort?: string }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const kind = getModel(device.model).kind;
  if (!canRouteIpv6(device.model) && kind !== "pc") return fail(error("ipv6.routing-not-supported", {}));
  const prefix = parseIpv6Prefix(params.prefix);
  const destination = parseIpv6(prefix?.address ?? "");
  const nextHop = parseIpv6(params.nextHop);
  if (!prefix || destination === null || ipv6Network(destination, prefix.prefixLength) !== destination ||
      nextHop === null || !isIpv6Unicast(params.nextHop) ||
      (params.outPort !== undefined && !supportsIpv6Port(device.model, params.outPort))) {
    return fail(error("ipv6.invalid-route", { value: params.prefix + " " + params.nextHop }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  const ipv6Routes = (config.ipv6Routes ?? []).filter((route) =>
    parseIpv6(route.destination) !== destination || route.prefixLength !== prefix.prefixLength,
  );
  if (ipv6Routes.length >= LIMITS.maxStaticRoutes) return fail(error("ipv6.invalid-route", { value: params.prefix }));
  ipv6Routes.push({ destination: prefix.address, prefixLength: prefix.prefixLength, nextHop: formatIpv6(nextHop),
    ...(params.outPort === undefined ? {} : { outPort: params.outPort }) });
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ipv6Routes } } });
}

export function configureOspfv3(doc: NfgDocument, deviceId: string, processId: number, options: { routerId?: string; ipv6Unicast?: true; port?: { id: string; area: number } } = {}): CommandResult {
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  if (!canRouteIpv6(device.model)) return fail(error("ipv6.routing-not-supported", {}));
  const config = doc.configurations[deviceId] ?? emptyConfig();
  if (!Number.isInteger(processId) || processId < 1 || processId > 65535 ||
      (config.ospfv3 && config.ospfv3.processId !== processId)) {
    return fail(error("ospfv3.invalid-process", { value: processId }));
  }
  if (options.routerId !== undefined && (!isIpv4Address(options.routerId) || options.routerId === "0.0.0.0")) {
    return fail(error("ipv4.invalid-address", { value: options.routerId }));
  }
  if (options.port && !supportsIpv6Port(device.model, options.port.id)) {
    return fail(error("ipv6.interface-not-supported", { portId: options.port.id }));
  }
  const previous = config.ospfv3;
  const ospfv3 = {
    processId,
    routerId: options.routerId ?? previous?.routerId ?? null,
    ipv6Unicast: options.ipv6Unicast ?? (options.port && getModel(device.model).kind === "switch" ? true : previous?.ipv6Unicast ?? false),
    areas: options.port ? { ...previous?.areas, [options.port.id]: options.port.area } : previous?.areas ?? {},
  };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [deviceId]: { ...config, ospfv3 } } });
}

export function setInterfaceIpv4(
  doc: NfgDocument,
  params: { deviceId: string; portId: string; ipv4: Ipv4Interface | null },
): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (params.portId.includes(".")) {
    // Sous-interface 802.1Q « port.vlan » (routeurs) : la validation du document vérifie le reste.
    const sub = parseSubinterface(params.portId);
    if (!sub) return fail(error("config.invalid-subinterface", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
    if (getModel(device.model).kind !== "router") {
      return fail(error("config.subinterface-not-supported", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
    }
    if (!findPort(device.model, sub.parent)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: sub.parent }));
  } else if (!findPort(device.model, params.portId) && !(params.portId === MANAGEMENT_INTERFACE && isManagedModel(device.model))) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  }
  if (!getModel(device.model).ipCapable && params.portId !== MANAGEMENT_INTERFACE) {
    return fail(error("config.not-ip-capable", { deviceId: device.id, deviceName: device.name }));
  }
  if (params.ipv4 && !isIpv4Address(params.ipv4.address)) {
    return fail(error("ipv4.invalid-address", { value: params.ipv4.address }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [params.portId]: _previous, ...otherInterfaces } = config.interfaces;
  // Une adresse manuelle remplace l'adressage automatique (DHCP) ; null : interface non configurée.
  const interfaces = params.ipv4 ? { ...otherInterfaces, [params.portId]: { ipv4: params.ipv4, dhcp: false } } : otherInterfaces;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, interfaces } } });
}

/**
 * Adressage automatique d'un PC (DHCP) : l'interface n'a plus d'adresse
 * manuelle et le poste plus de passerelle saisie ; il les obtient du serveur
 * pendant la simulation. Désactivé : interface non configurée.
 */
export function setInterfaceDhcp(doc: NfgDocument, params: { deviceId: string; portId: string; enabled: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const managed = params.portId === MANAGEMENT_INTERFACE && isManagedModel(device.model);
  if (!findPort(device.model, params.portId) && !managed) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  }
  if (getModel(device.model).kind !== "pc" && !managed) {
    return fail(error("config.dhcp-client-not-supported", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [params.portId]: previous, ...otherInterfaces } = config.interfaces;
  if (!params.enabled) {
    // Retour à l'adressage manuel : une adresse déjà saisie est conservée.
    const interfaces = previous?.ipv4 ? { ...otherInterfaces, [params.portId]: { ipv4: previous.ipv4, dhcp: false } } : otherInterfaces;
    return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, interfaces } } });
  }
  const interfaces = { ...otherInterfaces, [params.portId]: { ipv4: null, dhcp: true } };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, interfaces, defaultGateway: null } } });
}

/**
 * Plage DHCP d'un routeur, rattachée à une interface (port ou sous-interface) ;
 * null la retire. La validation vérifie qu'elle appartient au réseau de l'interface.
 */
export function setDhcpPool(doc: NfgDocument, params: { deviceId: string; interfaceId: string; pool: DhcpPool | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") {
    return fail(error("config.dhcp-server-not-supported", { deviceId: device.id, deviceName: device.name }));
  }
  const sub = parseSubinterface(params.interfaceId);
  const portId = sub ? sub.parent : params.interfaceId;
  if ((params.interfaceId.includes(".") && !sub) || !findPort(device.model, portId)) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const pool = params.pool;
  if (pool) {
    const invalid = [pool.start, pool.end, pool.gateway].find((value) => !isIpv4Address(value));
    if (invalid !== undefined) return fail(error("ipv4.invalid-address", { value: invalid }));
    if (!isDhcpLease(pool.leaseSeconds)) {
      return fail(error("dhcp.invalid-lease", { value: String(pool.leaseSeconds), min: DHCP_LEASE_MIN, max: DHCP_LEASE_MAX }));
    }
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [params.interfaceId]: _previous, ...others } = config.dhcpPools;
  const dhcpPools = pool ? { ...others, [params.interfaceId]: { start: pool.start, end: pool.end, gateway: pool.gateway, leaseSeconds: pool.leaseSeconds } } : others;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, dhcpPools } } });
}

/** Serveur DHCP auquel relayer les diffusions reçues par cette interface. */
export function setDhcpRelay(doc: NfgDocument, params: { deviceId: string; interfaceId: string; server: string | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("config.dhcp-server-not-supported", { deviceId: device.id, deviceName: device.name }));
  const server = params.server;
  if (server !== null && !isIpv4Address(server)) return fail(error("ipv4.invalid-address", { value: server }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [params.interfaceId]: _previous, ...others } = config.dhcpRelays ?? {};
  const dhcpRelays = server === null ? others : { ...others, [params.interfaceId]: server.trim() };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, dhcpRelays } } });
}

/** Plage d’adresses d’un réseau distant, indexée par l’adresse du relais. */
export function setDhcpRelayPool(doc: NfgDocument, params: { deviceId: string; relay: string; pool: (DhcpPool & { prefixLength: number }) | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("config.dhcp-server-not-supported", { deviceId: device.id, deviceName: device.name }));
  const invalid = [params.relay, ...(params.pool ? [params.pool.start, params.pool.end, params.pool.gateway] : [])].find((address) => !isIpv4Address(address));
  if (invalid !== undefined) return fail(error("ipv4.invalid-address", { value: invalid }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const relay = params.relay.trim();
  const { [relay]: _previous, ...others } = config.dhcpRelayPools ?? {};
  const dhcpRelayPools = params.pool ? { ...others, [relay]: params.pool } : others;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, dhcpRelayPools } } });
}

/** Membre d’un groupe Ethernet statique, ou null pour le retirer. */
export function setLinkAggregation(doc: NfgDocument, params: { deviceId: string; portId: string; group: number | null }): CommandResult {
  const { deviceId, portId, group } = params;
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  const details = { deviceId, deviceName: device.name, portId };
  if (getModel(device.model).kind !== "switch") return fail(error("config.switchports-not-supported", details));
  if (isManagedModel(device.model)) return fail(error("cloud.managed-device", details));
  if (!getModel(device.model).ports.some((port) => port.id === portId) && !isCage(device, portId)) {
    return fail(error("config.unknown-port", details));
  }
  if (group !== null && (!Number.isInteger(group) || group < 1 || group > 64)) return fail(error("lag.invalid-group", { group }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [portId]: _previous, ...other } = config.linkAggregation ?? {};
  const linkAggregation = group === null ? other : { ...other, [portId]: group };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [deviceId]: { ...config, linkAggregation } } });
}

/** Filtrage DHCP actif avec la liste des ports de confiance, ou null pour le désactiver. */
export function setDhcpGuard(doc: NfgDocument, params: { deviceId: string; trustedPorts: readonly string[] | null }): CommandResult {
  const { deviceId, trustedPorts } = params;
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  const issue = { deviceId, deviceName: device.name };
  const model = getModel(device.model);
  if (model.kind !== "switch") return fail(error("config.switchports-not-supported", issue));
  if (isManagedModel(device.model)) return fail(error("cloud.managed-device", issue));
  const ports = trustedPorts === null ? null : [...new Set(trustedPorts)].sort();
  for (const portId of ports ?? []) {
    if (!findPort(device.model, portId)) return fail(error("config.unknown-port", { ...issue, portId }));
  }
  const current = doc.configurations[deviceId] ?? emptyConfig();
  const { dhcpTrustedPorts: _previous, ...config } = current;
  const updated = ports === null ? config : { ...config, dhcpTrustedPorts: ports };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [deviceId]: updated } });
}

/** Associations ARP statiques, au format VLAN/IPv4=MAC. */
export function setArpBindings(doc: NfgDocument, params: { deviceId: string; bindings: readonly string[] }): CommandResult {
  const { deviceId, bindings } = params;
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  const current = doc.configurations[deviceId] ?? emptyConfig();
  const { arpBindings: _previous, ...config } = current;
  const rules = [...new Set(bindings.map((value) => value.toLowerCase()))].sort();
  if (!arpBindingsSchema.safeParse(rules).success) return fail(error("config.invalid-arp-bindings", { deviceId, deviceName: device.name }));
  const updated = rules.length === 0 ? config : { ...config, arpBindings: rules };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [deviceId]: updated } });
}

/** Limite d’apprentissage d’un port de switch, ou null pour la retirer. */
export function setMacLimit(doc: NfgDocument, params: { deviceId: string; portId: string; limit: number | null }): CommandResult {
  const { deviceId, portId, limit } = params;
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  const issue = { deviceId, deviceName: device.name, portId };
  if (getModel(device.model).kind !== "switch") return fail(error("config.switchports-not-supported", issue));
  if (isManagedModel(device.model)) return fail(error("cloud.managed-device", issue));
  if (!findPort(device.model, portId)) return fail(error("config.unknown-port", issue));
  if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 64)) return fail(error("switch.invalid-mac-limit", issue));
  const current = doc.configurations[deviceId] ?? emptyConfig();
  const { macLimits, ...config } = current;
  const { [portId]: _previous, ...otherPorts } = macLimits ?? {};
  const limits = limit === null ? otherPorts : { ...otherPorts, [portId]: limit };
  const updated = Object.keys(limits).length ? { ...config, macLimits: limits } : config;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [deviceId]: updated } });
}

/**
 * Port de switch (VLAN) : accès dans un VLAN, trunk (VLAN natif, VLAN
 * autorisés), ou null pour revenir au défaut (accès VLAN 1).
 */
export function setSwitchport(doc: NfgDocument, params: { deviceId: string; portId: string; switchport: Switchport | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "switch") return fail(error("config.switchports-not-supported", { deviceId: device.id, deviceName: device.name }));
  if (isManagedModel(device.model)) return fail(error("cloud.managed-device", { deviceId: device.id, deviceName: device.name }));
  if (!findPort(device.model, params.portId)) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  }
  const port = params.switchport;
  if (port) {
    const vlans = port.mode === "access" ? [port.vlan] : [port.nativeVlan, ...(port.allowedVlans === "all" ? [] : port.allowedVlans)];
    const invalid = vlans.find((vlan) => !isVlanId(vlan));
    if (invalid !== undefined) return fail(error("vlan.invalid-id", { value: String(invalid), min: VLAN_MIN, max: VLAN_MAX }));
    if (port.mode === "trunk" && port.allowedVlans !== "all" && port.allowedVlans.length === 0) return fail(error("vlan.invalid-id", { value: "", min: VLAN_MIN, max: VLAN_MAX }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [params.portId]: _previous, ...others } = config.switchports;
  const stored: DeviceConfig["switchports"][string] | null =
    port === null || (port.mode === "access" && port.vlan === DEFAULT_VLAN)
      ? null
      : port.mode === "access"
        ? { mode: "access", vlan: port.vlan }
        : { mode: "trunk", nativeVlan: port.nativeVlan, allowedVlans: port.allowedVlans === "all" ? "all" : normalizeVlans(port.allowedVlans) };
  const switchports = stored ? { ...others, [params.portId]: stored } : others;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, switchports } } });
}

/** Spanning Tree d'un switch : activation et priorité du pont (multiple de 4096, de 0 à 61440). */
export function setStp(doc: NfgDocument, params: { deviceId: string; enabled: boolean; priority: number; rapid?: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "switch") return fail(error("config.stp-not-supported", { deviceId: device.id, deviceName: device.name }));
  if (!isStpPriority(params.priority)) return fail(error("stp.invalid-priority", { value: String(params.priority), max: STP_PRIORITY_MAX, step: STP_PRIORITY_STEP }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const rapid = params.rapid ?? config.stp?.rapid ?? false;
  const stp = { enabled: params.enabled, priority: params.priority, ...(rapid ? { rapid: true as const } : {}) };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, stp } } });
}

export function setLldp(doc: NfgDocument, params: { deviceId: string; enabled: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const kind = getModel(device.model).kind;
  if (kind !== "switch" && kind !== "router") return fail(error("config.lldp-not-supported", { deviceName: device.name }));
  const { lldp: _previous, ...config } = doc.configurations[device.id] ?? emptyConfig();
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ...(params.enabled ? { lldp: true as const } : {}) } } });
}

export function setDefaultGateway(
  doc: NfgDocument,
  params: { deviceId: string; gateway: string | null },
): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!hasHostStack(device.model)) {
    return fail(error("config.gateway-not-supported", { deviceId: device.id, deviceName: device.name }));
  }
  // Chaîne vide ou null : la passerelle est retirée.
  const gateway = params.gateway?.trim() || null;
  if (gateway !== null && !isIpv4Address(gateway)) return fail(error("ipv4.invalid-address", { value: gateway }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  return commit(doc, {
    ...doc,
    configurations: { ...doc.configurations, [device.id]: { ...config, defaultGateway: gateway } },
  });
}

// ---------------------------------------------------------------- Cloud Manager (v26)

function withCloud(doc: NfgDocument, cloud: CloudConfig | null): CommandResult {
  return commit(doc, { ...doc, cloud });
}

/** Organisation du Cloud Manager : la crée (sans contrôleur, sans site) ou la renomme. */
export function setCloudOrganization(doc: NfgDocument, params: { name: string }): CommandResult {
  const name = params.name.trim();
  if (name.length === 0 || name.length > CLOUD_LIMITS.organizationLength) return fail(error("cloud.invalid-organization", { max: CLOUD_LIMITS.organizationLength }));
  return withCloud(doc, doc.cloud ? { ...doc.cloud, organization: name } : { organization: name, controller: null, sites: [], inventory: [], users: [], policies: [], firmware: {}, operators: [], templates: [] });
}

/** Contrôleur : un équipement CLOUD-1 du projet, ou null. */
export function setCloudController(doc: NfgDocument, params: { deviceId: string | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  if (params.deviceId !== null) {
    const device = findDevice(doc, params.deviceId);
    if (!device) return deviceNotFound(params.deviceId);
    if (getModel(device.model).kind !== "cloud") return fail(error("cloud.controller-invalid", { deviceId: device.id, deviceName: device.name }));
  }
  return withCloud(doc, { ...doc.cloud, controller: params.deviceId });
}

/** Site : ajouté (nom unique) ou retiré (aucun équipement revendiqué ne doit y être). */
export function setCloudSite(doc: NfgDocument, params: { name: string; present: boolean }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  if (!params.present) {
    if (!cloud.sites.some((site) => site.name === params.name)) return fail(error("cloud.unknown-site", { name: params.name }));
    if (cloud.inventory.some((entry) => entry.site === params.name)) return fail(error("cloud.site-in-use", { name: params.name }));
    return withCloud(doc, { ...cloud, sites: cloud.sites.filter((site) => site.name !== params.name) });
  }
  if (!isCloudSiteName(params.name)) return fail(error("cloud.invalid-site", { name: params.name }));
  if (cloud.sites.some((site) => site.name === params.name) || cloud.templates.some((item) => item.name === params.name)) return fail(error("cloud.duplicate-site", { name: params.name }));
  if (cloud.sites.length >= CLOUD_LIMITS.sites) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.sites }));
  return withCloud(doc, { ...cloud, sites: [...cloud.sites, { name: params.name, ssids: [], template: null, map: null, vpn: null }] });
}

/** Modèle de configuration (v32) : SSID partagés par les sites liés ; retrait refusé tant qu'un site y est lié. */
export function setCloudTemplate(doc: NfgDocument, params: { name: string; present: boolean }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  if (!params.present) {
    if (!cloud.templates.some((item) => item.name === params.name)) return fail(error("template.unknown", { name: params.name }));
    const bound = cloud.sites.find((site) => site.template === params.name);
    if (bound) return fail(error("template.in-use", { name: params.name, site: bound.name }));
    return withCloud(doc, { ...cloud, templates: cloud.templates.filter((item) => item.name !== params.name) });
  }
  if (!isCloudSiteName(params.name)) return fail(error("template.invalid", { name: params.name }));
  if (cloud.sites.some((site) => site.name === params.name) || cloud.templates.some((item) => item.name === params.name)) return fail(error("cloud.duplicate-site", { name: params.name }));
  if (cloud.templates.length >= CLOUD_LIMITS.templates) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.templates }));
  return withCloud(doc, { ...cloud, templates: [...cloud.templates, { name: params.name, ssids: [] }] });
}

/** Lie un site à un modèle de configuration (ou l'en détache) : ses SSID effectifs deviennent ceux du modèle. */
export function setCloudSiteTemplate(doc: NfgDocument, params: { site: string; template: string | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  if (!cloud.sites.some((site) => site.name === params.site)) return fail(error("cloud.unknown-site", { name: params.site }));
  if (params.template !== null && !cloud.templates.some((item) => item.name === params.template)) return fail(error("template.unknown", { name: params.template }));
  return withCloud(doc, { ...cloud, sites: cloud.sites.map((site) => (site.name === params.site ? { ...site, template: params.template } : site)) });
}

/**
 * VPN intersites automatique (v33) : le site entre dans le maillage avec son
 * pare-feu NG-100, l'interface WAN (adressée) et ses réseaux ; null l'en retire.
 * Chaque pare-feu ne sert qu'un site.
 */
export function setCloudSiteVpn(
  doc: NfgDocument,
  params: { site: string; vpn: { firewall: string; wan: string; networks: ReadonlyArray<{ address: string; prefixLength: number }> } | null },
): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  if (!cloud.sites.some((site) => site.name === params.site)) return fail(error("cloud.unknown-site", { name: params.site }));
  const vpn = params.vpn;
  if (vpn) {
    const invalid = (reason: string) => fail(error("cloud.vpn-invalid", { site: params.site, reason }));
    const device = doc.topology.devices.find((item) => item.id === vpn.firewall);
    if (!device || getModel(device.model).kind !== "firewall") return invalid("firewall");
    if (!doc.configurations[device.id]?.interfaces[vpn.wan]?.ipv4) return invalid("wan");
    if (cloud.sites.some((site) => site.name !== params.site && site.vpn?.firewall === vpn.firewall)) return invalid("shared");
    if (vpn.networks.length === 0 || vpn.networks.length > SITE_VPN_NETWORKS) return invalid("networks");
    for (const network of vpn.networks) {
      const value = parseIpv4(network.address);
      if (value === null || !Number.isInteger(network.prefixLength) || network.prefixLength < 0 || network.prefixLength > 32) return invalid("networks");
      if (networkAddress(value, network.prefixLength) >>> 0 !== value >>> 0) return invalid("networks");
    }
  }
  const stored = vpn ? { firewall: vpn.firewall, wan: vpn.wan, networks: vpn.networks.map((item) => ({ address: item.address, prefixLength: item.prefixLength })) } : null;
  return withCloud(doc, { ...cloud, sites: cloud.sites.map((site) => (site.name === params.site ? { ...site, vpn: stored } : site)) });
}

/** Position d'un site sur la carte schématique (entiers de 0 à 100), ou null. */
export function setCloudSiteMap(doc: NfgDocument, params: { site: string; position: { x: number; y: number } | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  if (!cloud.sites.some((site) => site.name === params.site)) return fail(error("cloud.unknown-site", { name: params.site }));
  const position = params.position;
  const valid = (value: number) => Number.isInteger(value) && value >= 0 && value <= SITE_MAP_MAX;
  if (position && (!valid(position.x) || !valid(position.y))) return fail(error("cloud.invalid-position", { max: SITE_MAP_MAX }));
  return withCloud(doc, { ...cloud, sites: cloud.sites.map((site) => (site.name === params.site ? { ...site, map: position ? { x: position.x, y: position.y } : null } : site)) });
}

/** Revendication d'un équipement par son numéro de série, dans un site ; il est ajouté sans configuration de ports. */
export function claimCloudDevice(doc: NfgDocument, params: { serial: string; site: string }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const serial = normalizeCloudSerial(params.serial);
  if (serial === null) return fail(error("cloud.invalid-serial", { value: params.serial.trim() }));
  if (!cloud.sites.some((site) => site.name === params.site)) return fail(error("cloud.unknown-site", { name: params.site }));
  const existing = cloud.inventory.find((entry) => entry.serial === serial);
  if (existing) {
    // Changement de site : la configuration des ports suit l'équipement.
    if (existing.site === params.site) return fail(error("cloud.already-claimed", { serial, site: existing.site }));
    return withCloud(doc, { ...cloud, inventory: cloud.inventory.map((entry) => (entry.serial === serial ? { ...entry, site: params.site } : entry)) });
  }
  if (cloud.inventory.length >= CLOUD_LIMITS.inventory) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.inventory }));
  return withCloud(doc, { ...cloud, inventory: [...cloud.inventory, { serial, site: params.site, ports: {}, disabledPorts: [], poeOff: [] }] });
}

/**
 * SSID d'un site (v27) : sécurité, phrase pédagogique pour les SSID
 * personnels (WPA2, WPA3), VLAN et portail captif ; null le retire.
 */
export function setCloudSsid(
  doc: NfgDocument,
  params: { site: string; name: string; value: { security: string; passphrase: string | null; vlan: number; captivePortal: boolean; policy?: string | null } | null },
): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  // Conteneur des SSID : un site, ou un modèle de configuration (v32).
  const site = cloud.sites.find((item) => item.name === params.site) ?? cloud.templates.find((item) => item.name === params.site);
  if (!site) return fail(error("cloud.unknown-site", { name: params.site }));
  const template = !cloud.sites.some((item) => item.name === params.site);
  const others = site.ssids.filter((item) => item.name !== params.name);
  const update = (ssids: typeof site.ssids) =>
    withCloud(
      doc,
      template
        ? { ...cloud, templates: cloud.templates.map((item) => (item.name === site.name ? { ...item, ssids } : item)) }
        : { ...cloud, sites: cloud.sites.map((item) => (item.name === site.name ? { ...item, ssids } : item)) },
    );
  if (params.value === null) {
    if (others.length === site.ssids.length) return fail(error("wifi.unknown-ssid", { name: params.name, site: site.name }));
    return update(others);
  }
  const value = params.value;
  if (!SSID_PATTERN.test(params.name) || !isSsidSecurity(value.security) || !isVlanId(value.vlan)) return fail(error("wifi.invalid-ssid", { name: params.name }));
  const personal = value.security === "wpa2-psk" || value.security === "wpa3-sae";
  if (personal && (value.passphrase === null || !PASSPHRASE_PATTERN.test(value.passphrase))) return fail(error("wifi.invalid-passphrase", { name: params.name }));
  const policy = value.policy ?? null;
  if (policy !== null && !cloud.policies.some((item) => item.name === policy)) return fail(error("policy.unknown", { name: policy }));
  const exists = others.length !== site.ssids.length;
  if (!exists && site.ssids.length >= CLOUD_LIMITS.ssidsPerSite) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.ssidsPerSite }));
  const ssid = { name: params.name, security: value.security, passphrase: personal ? value.passphrase : null, vlan: value.vlan, captivePortal: value.captivePortal, policy };
  return update(exists ? site.ssids.map((item) => (item.name === params.name ? ssid : item)) : [...site.ssids, ssid]);
}

/**
 * Politique de groupe (v29) : catégories web bloquées et limite de débit par
 * client (Mb/s, ou null) ; null la retire, refusé tant qu'un SSID l'utilise.
 */
export function setCloudPolicy(doc: NfgDocument, params: { name: string; value: { blockedCategories: readonly string[]; rateLimitMbps: number | null } | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const others = cloud.policies.filter((item) => item.name !== params.name);
  if (params.value === null) {
    if (others.length === cloud.policies.length) return fail(error("policy.unknown", { name: params.name }));
    const user = cloud.sites.flatMap((site) => site.ssids.filter((ssid) => ssid.policy === params.name).map((ssid) => ssid.name))[0];
    if (user !== undefined) return fail(error("policy.in-use", { name: params.name, ssid: user }));
    return withCloud(doc, { ...cloud, policies: others });
  }
  const value = params.value;
  const rate = value.rateLimitMbps;
  const valid =
    CLOUD_POLICY_PATTERN.test(params.name) &&
    value.blockedCategories.every((item) => (WEB_CATEGORIES as readonly string[]).includes(item)) &&
    (rate === null || (Number.isInteger(rate) && rate >= POLICY_RATE_MIN && rate <= POLICY_RATE_MAX));
  if (!valid) return fail(error("policy.invalid", { name: params.name, min: POLICY_RATE_MIN, max: POLICY_RATE_MAX }));
  const exists = others.length !== cloud.policies.length;
  if (!exists && cloud.policies.length >= CLOUD_LIMITS.policies) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.policies }));
  // Catégories dans l'ordre de la table : même politique, même version de configuration.
  const policy = { name: params.name, blockedCategories: WEB_CATEGORIES.filter((item) => value.blockedCategories.includes(item)), rateLimitMbps: rate };
  return withCloud(doc, { ...cloud, policies: exists ? cloud.policies.map((item) => (item.name === params.name ? policy : item)) : [...cloud.policies, policy] });
}

/**
 * Micrologiciel cible d'un modèle géré (v30) : version fictive du catalogue ;
 * null revient au micrologiciel d'usine (aucune mise à jour ordonnée).
 */
export function setCloudFirmware(doc: NfgDocument, params: { model: string; version: string | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const model = DEVICE_MODEL_IDS.find((id) => id === params.model);
  const firmware = model ? firmwareOf(model) : null;
  if (!model || !firmware || (params.version !== null && !firmware.available.includes(params.version))) {
    return fail(error("firmware.invalid", { model: params.model, version: params.version ?? "", versions: firmware?.available.join(", ") ?? "" }));
  }
  const { [model]: _previous, ...others } = cloud.firmware;
  return withCloud(doc, { ...cloud, firmware: params.version === null ? others : { ...others, [model]: params.version } });
}

/**
 * Opérateur du Cloud Manager du projet (v31) : rôle administration ou lecture
 * seule ; null le retire. Dès qu'un opérateur existe, il reste au moins un administrateur.
 */
export function setCloudOperator(doc: NfgDocument, params: { name: string; role: string | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const others = cloud.operators.filter((item) => item.name !== params.name);
  const exists = others.length !== cloud.operators.length;
  let operators: Array<{ name: string; role: CloudRole }>;
  if (params.role === null) {
    if (!exists) return fail(error("operator.unknown", { name: params.name }));
    operators = others;
  } else {
    const role = params.role;
    if (!IDENTITY_PATTERN.test(params.name) || !isCloudRole(role)) return fail(error("operator.invalid", { name: params.name }));
    if (!exists && cloud.operators.length >= CLOUD_LIMITS.operators) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.operators }));
    operators = exists ? cloud.operators.map((item) => (item.name === params.name ? { name: params.name, role } : item)) : [...cloud.operators, { name: params.name, role }];
  }
  if (operators.length > 0 && !operators.some((item) => item.role === "admin")) return fail(error("operator.last-admin", { name: params.name }));
  return withCloud(doc, { ...cloud, operators });
}

/** Compte 802.1X pédagogique (v27) : identité et mot de passe, vérifiés par le contrôleur ; null le retire. */
export function setCloudUser(doc: NfgDocument, params: { identity: string; password: string | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const others = cloud.users.filter((item) => item.identity !== params.identity);
  if (params.password === null) {
    if (others.length === cloud.users.length) return fail(error("wifi.unknown-user", { identity: params.identity }));
    return withCloud(doc, { ...cloud, users: others });
  }
  if (!IDENTITY_PATTERN.test(params.identity) || !USER_PASSWORD_PATTERN.test(params.password)) return fail(error("wifi.invalid-user", { identity: params.identity }));
  if (others.length === cloud.users.length && cloud.users.length >= CLOUD_LIMITS.users) return fail(error("cloud.too-many", { max: CLOUD_LIMITS.users }));
  const user = { identity: params.identity, password: params.password };
  return withCloud(doc, { ...cloud, users: others.length === cloud.users.length ? [...cloud.users, user] : cloud.users.map((item) => (item.identity === params.identity ? user : item)) });
}

/** Retrait d'un équipement de l'inventaire : il redevient « non revendiqué ». */
export function releaseCloudDevice(doc: NfgDocument, params: { serial: string }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const serial = normalizeCloudSerial(params.serial) ?? params.serial.trim();
  if (!doc.cloud.inventory.some((entry) => entry.serial === serial)) return fail(error("cloud.not-claimed", { serial }));
  return withCloud(doc, { ...doc.cloud, inventory: doc.cloud.inventory.filter((entry) => entry.serial !== serial) });
}

/**
 * Port d'un switch géré, configuré dans le Cloud Manager : accès ou trunk
 * (mêmes règles qu'un port de switch local) ; null le rend à son réglage
 * d'usine (accès VLAN 1). L'équipement doit être revendiqué et présent dans
 * le projet (pour connaître ses ports).
 */
/**
 * État d'un port d'un équipement revendiqué (v28) : activé ou désactivé,
 * PoE activé ou coupé (source PoE seulement). Appliqué par l'équipement une
 * fois adopté ; les champs absents restent inchangés.
 */
export function setCloudPortState(doc: NfgDocument, params: { serial: string; portId: string; enabled?: boolean; poe?: boolean }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const serial = normalizeCloudSerial(params.serial) ?? params.serial.trim();
  const entry = cloud.inventory.find((item) => item.serial === serial);
  if (!entry) return fail(error("cloud.not-claimed", { serial }));
  const device = doc.topology.devices.find((item) => doc.configurations[item.id]?.serialNumber === serial);
  if (!device) return fail(error("cloud.serial-unknown", { serial }));
  if (!findPort(device.model, params.portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  if (params.poe !== undefined && getModel(device.model).poeBudgetW === undefined) return fail(error("poe.not-supported", { deviceId: device.id, deviceName: device.name }));
  // Listes triées dans l'ordre des ports du modèle : même configuration, même version.
  const order = getModel(device.model).ports.map((port) => port.id);
  const toggle = (list: readonly string[], present: boolean | undefined) =>
    present === undefined ? [...list] : order.filter((id) => (id === params.portId ? present : list.includes(id)));
  const disabledPorts = toggle(entry.disabledPorts, params.enabled === undefined ? undefined : !params.enabled);
  const poeOff = toggle(entry.poeOff, params.poe === undefined ? undefined : !params.poe);
  return withCloud(doc, { ...cloud, inventory: cloud.inventory.map((item) => (item.serial === serial ? { ...item, disabledPorts, poeOff } : item)) });
}

export function setCloudPort(doc: NfgDocument, params: { serial: string; portId: string; switchport: Switchport | null }): CommandResult {
  if (!doc.cloud) return fail(error("cloud.not-configured", {}));
  const cloud = doc.cloud;
  const serial = normalizeCloudSerial(params.serial) ?? params.serial.trim();
  const entry = cloud.inventory.find((item) => item.serial === serial);
  if (!entry) return fail(error("cloud.not-claimed", { serial }));
  const device = doc.topology.devices.find((item) => doc.configurations[item.id]?.serialNumber === serial);
  if (!device) return fail(error("cloud.serial-unknown", { serial }));
  if (!findPort(device.model, params.portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  const switchport = params.switchport;
  if (switchport) {
    const vlans = switchport.mode === "access" ? [switchport.vlan] : [switchport.nativeVlan, ...(switchport.allowedVlans === "all" ? [] : switchport.allowedVlans)];
    const invalid = vlans.find((vlan) => !isVlanId(vlan));
    if (invalid !== undefined) return fail(error("vlan.invalid-id", { value: String(invalid), min: VLAN_MIN, max: VLAN_MAX }));
    if (switchport.mode === "trunk" && switchport.allowedVlans !== "all" && switchport.allowedVlans.length === 0) return fail(error("vlan.invalid-id", { value: "", min: VLAN_MIN, max: VLAN_MAX }));
  }
  const { [params.portId]: _previous, ...others } = entry.ports;
  // Copie modifiable ; VLAN autorisés triés, sans doublon.
  const stored =
    switchport === null
      ? null
      : switchport.mode === "access"
        ? { mode: "access" as const, vlan: switchport.vlan }
        : { mode: "trunk" as const, nativeVlan: switchport.nativeVlan, allowedVlans: switchport.allowedVlans === "all" ? ("all" as const) : [...new Set(switchport.allowedVlans)].sort((a, b) => a - b) };
  const ports = stored === null ? others : { ...others, [params.portId]: stored };
  return withCloud(doc, { ...cloud, inventory: cloud.inventory.map((item) => (item.serial === serial ? { ...item, ports } : item)) });
}

// ---------------------------------------------------------------- Routes statiques

/**
 * Analyse une saisie de route : réseau de destination, masque (préfixe ou
 * notation décimale) et prochain saut. Partagée par les formulaires et la future CLI.
 */
export function parseRouteInput(
  destinationText: string,
  maskText: string,
  nextHopText: string,
): { ok: true; route: StaticRoute } | { ok: false; errors: Issue[] } {
  const errors: Issue[] = [];
  const destination = destinationText.trim();
  const nextHop = nextHopText.trim();
  if (parseIpv4(destination) === null) errors.push(error("ipv4.invalid-address", { value: destination }));
  const prefixLength = parsePrefixOrMask(maskText);
  if (prefixLength === null) errors.push(error("ipv4.invalid-mask", { value: maskText.trim() }));
  if (parseIpv4(nextHop) === null) errors.push(error("ipv4.invalid-address", { value: nextHop }));
  if (errors.length > 0 || prefixLength === null) return { ok: false, errors };
  return { ok: true, route: { destination, prefixLength, nextHop } };
}

function routesNotSupported(device: Device): CommandResult {
  return fail(error("config.routes-not-supported", { deviceId: device.id, deviceName: device.name }));
}

/** Ajoute une route statique à un routeur (doublons et incohérences refusés par la validation). */
export function addStaticRoute(doc: NfgDocument, params: { deviceId: string; route: StaticRoute }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!isForwarding(getModel(device.model).kind)) return routesNotSupported(device);
  for (const value of [params.route.destination, params.route.nextHop]) {
    if (!isIpv4Address(value)) return fail(error("ipv4.invalid-address", { value }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  if (config.staticRoutes.length >= LIMITS.maxStaticRoutes) {
    return fail(error("route.too-many", { deviceId: device.id, deviceName: device.name, max: LIMITS.maxStaticRoutes }));
  }
  const staticRoutes = [...config.staticRoutes, { ...params.route }];
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, staticRoutes } } });
}

/** Retire la route identifiée par sa destination et sa longueur de préfixe. */
export function removeStaticRoute(
  doc: NfgDocument,
  params: { deviceId: string; destination: string; prefixLength: number },
): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const config = doc.configurations[device.id] ?? emptyConfig();
  const matches = (route: StaticRoute) => route.destination === params.destination && route.prefixLength === params.prefixLength;
  if (!config.staticRoutes.some(matches)) {
    return fail(
      error("route.not-found", {
        deviceId: device.id,
        deviceName: device.name,
        destination: params.destination,
        prefixLength: params.prefixLength,
      }),
    );
  }
  const staticRoutes = config.staticRoutes.filter((route) => !matches(route));
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, staticRoutes } } });
}

// ---------------------------------------------------------------- Annotations

function normalizeAnnotationText(text: string): string | null {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= LIMITS.maxAnnotationLength ? trimmed : null;
}

function annotationNotFound(annotationId: string): CommandResult {
  return fail(error("annotation.not-found", { annotationId }));
}

function withAnnotations(doc: NfgDocument, annotations: Annotation[]): NfgDocument {
  return { ...doc, layout: { ...doc.layout, annotations } };
}

/** Ajoute une annotation libre : texte affiché sur le canevas, sans effet sur le réseau simulé. */
export function addAnnotation(doc: NfgDocument, params: { id: string; text: string; position: Position }): CommandResult {
  if (doc.layout.annotations.length >= LIMITS.maxAnnotations) return fail(error("annotation.too-many", { max: LIMITS.maxAnnotations }));
  const text = normalizeAnnotationText(params.text);
  if (text === null) return fail(error("annotation.invalid-text", { max: LIMITS.maxAnnotationLength }));
  const position = clampPosition(params.position);
  return commit(doc, withAnnotations(doc, [...doc.layout.annotations, { id: params.id, text, x: position.x, y: position.y }]));
}

export function editAnnotation(doc: NfgDocument, params: { id: string; text: string }): CommandResult {
  if (!doc.layout.annotations.some((item) => item.id === params.id)) return annotationNotFound(params.id);
  const text = normalizeAnnotationText(params.text);
  if (text === null) return fail(error("annotation.invalid-text", { max: LIMITS.maxAnnotationLength }));
  return commit(doc, withAnnotations(doc, doc.layout.annotations.map((item) => (item.id === params.id ? { ...item, text } : item))));
}

export function moveAnnotation(doc: NfgDocument, params: { id: string; position: Position }): CommandResult {
  if (!doc.layout.annotations.some((item) => item.id === params.id)) return annotationNotFound(params.id);
  const position = clampPosition(params.position);
  return commit(
    doc,
    withAnnotations(doc, doc.layout.annotations.map((item) => (item.id === params.id ? { ...item, x: position.x, y: position.y } : item))),
  );
}

export function removeAnnotation(doc: NfgDocument, params: { id: string }): CommandResult {
  if (!doc.layout.annotations.some((item) => item.id === params.id)) return annotationNotFound(params.id);
  return commit(doc, withAnnotations(doc, doc.layout.annotations.filter((item) => item.id !== params.id)));
}

// ---------------------------------------------------------------- Pannes optiques et défauts cuivre

/**
 * Ajoute une panne (formateur) : optique, ou défaut d'un câble cuivre (v35)
 * avec sa paire, sa seconde paire et son extrémité. Les cibles, pertes et
 * paramètres sont vérifiés par la validation.
 */
export function addFault(
  doc: NfgDocument,
  params: { id: string; kind: FaultKind; target: FaultTarget; extraLoss: number | null; positionM?: number | null; pair?: CopperPair | null; otherPair?: CopperPair | null; end?: 0 | 1 | null },
): CommandResult {
  if (doc.faults.length >= LIMITS.maxFaults) return fail(error("fault.too-many", { max: LIMITS.maxFaults }));
  if (params.extraLoss !== null && (!Number.isFinite(params.extraLoss) || params.extraLoss < LIMITS.minFaultLoss || params.extraLoss > LIMITS.maxFaultLoss)) {
    return fail(error("fault.invalid-loss", { min: LIMITS.minFaultLoss, max: LIMITS.maxFaultLoss }));
  }
  const positionM = params.positionM ?? null;
  if (positionM !== null && (!Number.isFinite(positionM) || positionM < 0)) return fail(error("fault.position-out-of-range", { faultId: params.id, kind: params.kind, position: positionM, length: 0 }));
  const fault: Fault = {
    id: params.id,
    kind: params.kind,
    target: { ...params.target },
    extraLoss: params.extraLoss,
    positionM,
    pair: params.pair ?? null,
    otherPair: params.otherPair ?? null,
    end: params.end ?? null,
  };
  return commit(doc, { ...doc, faults: [...doc.faults, fault] });
}

export function removeFault(doc: NfgDocument, params: { id: string }): CommandResult {
  if (!doc.faults.some((fault) => fault.id === params.id)) return fail(error("fault.not-found", { faultId: params.id }));
  return commit(doc, { ...doc, faults: doc.faults.filter((fault) => fault.id !== params.id) });
}

export const REPAIR_ACTIONS = ["clean", "reconnect", "resplice", "replace-fiber"] as const;
export type RepairAction = (typeof REPAIR_ACTIONS)[number];

/** Pannes supprimées par chaque intervention de terrain. */
const REPAIRS: Readonly<Record<RepairAction, readonly FaultKind[]>> = {
  clean: ["dirty-connector"],
  reconnect: ["polish-mismatch"],
  resplice: ["bad-splice"],
  "replace-fiber": ["cut", "bend"],
};

const sameTarget = (a: FaultTarget, b: FaultTarget) =>
  a.kind === "link" ? b.kind === "link" && a.linkId === b.linkId : b.kind === "port" && a.deviceId === b.deviceId && a.portId === b.portId;

/**
 * Intervention de réparation sur un composant (nettoyer un connecteur,
 * refaire une épissure, remplacer une fibre…) : supprime les pannes qu'elle
 * corrige à cet endroit. Sans panne correspondante, l'intervention est refusée
 * avec une explication (elle n'aurait rien changé).
 */
export function repair(doc: NfgDocument, params: { action: RepairAction; target: FaultTarget }): CommandResult {
  const fixed = REPAIRS[params.action];
  const remaining = doc.faults.filter((fault) => !(fixed.includes(fault.kind) && sameTarget(fault.target, params.target)));
  if (remaining.length === doc.faults.length) return fail(error("repair.nothing-found", { action: params.action }));
  return commit(doc, { ...doc, faults: remaining });
}

/** Remplace le câble cuivre par un équivalent sain en conservant ses raccordements. */
export function replaceCopperCable(doc: NfgDocument, params: { linkId: string }): CommandResult {
  const link = doc.topology.links.find((item) => item.id === params.linkId);
  if (!link) return fail(error("link.not-found", { linkId: params.linkId }));
  if (link.copper === null) return fail(error("link.copper-unexpected", { linkId: link.id }));

  const faults = doc.faults.filter((fault) =>
    !isCopperFault(fault.kind) || fault.target.kind !== "link" || fault.target.linkId !== link.id,
  );
  if (faults.length === doc.faults.length) return fail(error("repair.copper-no-change", { linkId: link.id }));
  return commit(doc, { ...doc, faults });
}

/** Résolveur d'un poste : adresse du serveur DNS interrogé, ou null (chaîne vide) pour le retirer. */
export function setDnsServer(doc: NfgDocument, params: { deviceId: string; server: string | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "pc") return fail(error("dns.client-not-supported", { deviceId: device.id, deviceName: device.name }));
  const server = params.server?.trim() || null;
  if (server !== null && !isDnsAddress(server)) return fail(error("dns.invalid-address", { value: server }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, dnsServer: server } } });
}

// ---------------------------------------------------------------- Pare-feu (v18)

type FirewallContext = { readonly device: Device; readonly config: DeviceConfig; readonly firewall: FirewallConfig };

function firewallOf(doc: NfgDocument, deviceId: string): FirewallContext | CommandResult {
  const device = findDevice(doc, deviceId);
  if (!device) return deviceNotFound(deviceId);
  const config = doc.configurations[device.id] ?? emptyConfig();
  if (getModel(device.model).kind !== "firewall") return fail(error("firewall.not-supported", { deviceId: device.id, deviceName: device.name }));
  return { device, config, firewall: config.firewall ?? emptyFirewall() };
}

const isContext = (value: FirewallContext | CommandResult): value is FirewallContext => "firewall" in value;

function withFirewall(doc: NfgDocument, context: FirewallContext, firewall: FirewallConfig): CommandResult {
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [context.device.id]: { ...context.config, firewall } } });
}

/** Zone d'une interface physique du pare-feu (null : aucune zone). */
export function setFirewallZone(doc: NfgDocument, params: { deviceId: string; portId: string; zone: string | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (!findPort(device.model, params.portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  if (params.zone !== null && !isFirewallZone(params.zone)) return fail(error("firewall.invalid-zone", { value: params.zone }));
  if (params.zone !== null && !isInterfaceZone(params.zone)) return fail(error("firewall.reserved-zone", { value: params.zone }));
  const others = Object.entries(firewall.zones).filter(([portId]) => portId !== params.portId);
  const zones = Object.fromEntries(params.zone === null ? others : [...others, [params.portId, params.zone]]);
  return withFirewall(doc, context, { ...firewall, zones });
}

/** Accès d'administration : le pare-feu répond (ou non) au ping reçu sur cette interface. */
export function setFirewallAdminPing(doc: NfgDocument, params: { deviceId: string; portId: string; enabled: boolean }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  const ports = getModel(device.model).ports.map((port) => port.id);
  if (!ports.includes(params.portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  const adminPing = ports.filter((id) => (id === params.portId ? params.enabled : firewall.adminPing.includes(id)));
  return withFirewall(doc, context, { ...firewall, adminPing });
}

type Family = "address" | "service";

/** Noms existants d'une famille (objets et groupes), hors prédéfinis. */
function familyNames(firewall: FirewallConfig, family: Family): { objects: string[]; groups: string[] } {
  return family === "address"
    ? { objects: firewall.addresses.map((item) => item.name), groups: firewall.addressGroups.map((item) => item.name) }
    : { objects: firewall.services.map((item) => item.name), groups: firewall.serviceGroups.map((item) => item.name) };
}

/** Qui utilise ce nom : un groupe de la même famille, ou une politique (identifiant). */
function usageOf(firewall: FirewallConfig, family: Family, name: string): string | null {
  const groups = family === "address" ? firewall.addressGroups : firewall.serviceGroups;
  const group = groups.find((item) => item.members.includes(name));
  if (group) return group.name;
  const policy = firewall.policies.find((item) => (family === "address" ? [...item.sources, ...item.destinations] : item.services).includes(name));
  return policy ? String(policy.id) : null;
}

function checkName(firewall: FirewallConfig, family: Family, name: string, kind: "object" | "group"): Issue | null {
  if (!isFirewallName(name)) return error("firewall.invalid-name", { value: name });
  if (family === "address" ? isPredefinedAddress(name) : isPredefinedService(name)) return error("firewall.reserved-name", { name });
  const names = familyNames(firewall, family);
  if ((kind === "object" ? names.groups : names.objects).includes(name)) return error("firewall.duplicate-name", { name });
  return null;
}

function upsertNamed<T extends { readonly name: string }>(list: readonly T[], item: T): T[] {
  return list.some((entry) => entry.name === item.name) ? list.map((entry) => (entry.name === item.name ? item : entry)) : [...list, item];
}

function removeNamed(doc: NfgDocument, context: FirewallContext, family: Family, kind: "object" | "group", name: string): CommandResult {
  const { firewall } = context;
  const names = familyNames(firewall, family);
  if (!(kind === "object" ? names.objects : names.groups).includes(name)) return fail(error("firewall.object-not-found", { name }));
  const by = usageOf(firewall, family, name);
  if (by !== null) return fail(error("firewall.object-in-use", { name, by }));
  const keep = <T extends { readonly name: string }>(list: readonly T[]) => list.filter((item) => item.name !== name);
  return withFirewall(
    doc,
    context,
    family === "address"
      ? kind === "object"
        ? { ...firewall, addresses: keep(firewall.addresses) }
        : { ...firewall, addressGroups: keep(firewall.addressGroups) }
      : kind === "object"
        ? { ...firewall, services: keep(firewall.services) }
        : { ...firewall, serviceGroups: keep(firewall.serviceGroups) },
  );
}

/** Objet adresse : réseau ou hôte (/32), ajouté, remplacé ou retiré (null ; refusé s'il est utilisé). */
export function setFirewallAddress(doc: NfgDocument, params: { deviceId: string; name: string; value: { address: string; prefixLength: number } | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  if (params.value === null) return removeNamed(doc, context, "address", "object", params.name);
  const { firewall } = context;
  const problem = checkName(firewall, "address", params.name, "object");
  if (problem) return fail(problem);
  const { address, prefixLength } = params.value;
  const value = parseIpv4(address);
  if (value === null) return fail(error("ipv4.invalid-address", { value: address }));
  if (!Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > 32) return fail(error("ipv4.invalid-mask", { value: String(prefixLength) }));
  if (networkAddress(value, prefixLength) >>> 0 !== value >>> 0) return fail(error("firewall.not-network-address", { name: params.name, address, prefixLength }));
  const exists = firewall.addresses.some((item) => item.name === params.name);
  if (!exists && firewall.addresses.length >= FIREWALL_LIMITS.addresses) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.addresses }));
  return withFirewall(doc, context, { ...firewall, addresses: upsertNamed(firewall.addresses, { name: params.name, address, prefixLength }) });
}

/** Objet service : protocole TCP ou UDP et plage de ports de destination. */
export function setFirewallService(doc: NfgDocument, params: { deviceId: string; name: string; value: { protocol: string; from: number; to: number } | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  if (params.value === null) return removeNamed(doc, context, "service", "object", params.name);
  const { firewall } = context;
  const problem = checkName(firewall, "service", params.name, "object");
  if (problem) return fail(problem);
  const { protocol, from, to } = params.value;
  if (protocol !== "tcp" && protocol !== "udp") return fail(error("app.invalid-protocol", { value: protocol }));
  if (!isAppPort(from) || !isAppPort(to) || from > to) return fail(error("firewall.invalid-port-range", { from, to }));
  const exists = firewall.services.some((item) => item.name === params.name);
  if (!exists && firewall.services.length >= FIREWALL_LIMITS.services) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.services }));
  return withFirewall(doc, context, { ...firewall, services: upsertNamed(firewall.services, { name: params.name, protocol, from, to }) });
}

/** Groupe d'objets de la même famille (objets ou prédéfinis, jamais un autre groupe). */
function setGroup(doc: NfgDocument, params: { deviceId: string; name: string; members: readonly string[] | null }, family: Family): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  if (params.members === null) return removeNamed(doc, context, family, "group", params.name);
  const { firewall } = context;
  const problem = checkName(firewall, family, params.name, "group");
  if (problem) return fail(problem);
  const members = [...new Set(params.members)];
  if (members.length === 0) return fail(error("firewall.empty-list", { name: params.name }));
  if (members.length > FIREWALL_LIMITS.groupMembers) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.groupMembers }));
  const objects = familyNames(firewall, family).objects;
  const unknown = members.find((member) => !objects.includes(member) && !(family === "address" ? isPredefinedAddress(member) : isPredefinedService(member)));
  if (unknown !== undefined) return fail(error("firewall.unknown-object", { name: unknown }));
  const list = family === "address" ? firewall.addressGroups : firewall.serviceGroups;
  const max = family === "address" ? FIREWALL_LIMITS.addressGroups : FIREWALL_LIMITS.serviceGroups;
  if (!list.some((item) => item.name === params.name) && list.length >= max) return fail(error("firewall.too-many", { max }));
  const groups = upsertNamed(list, { name: params.name, members });
  return withFirewall(doc, context, family === "address" ? { ...firewall, addressGroups: groups } : { ...firewall, serviceGroups: groups });
}

export function setFirewallAddressGroup(doc: NfgDocument, params: { deviceId: string; name: string; members: readonly string[] | null }): CommandResult {
  return setGroup(doc, params, "address");
}

export function setFirewallServiceGroup(doc: NfgDocument, params: { deviceId: string; name: string; members: readonly string[] | null }): CommandResult {
  return setGroup(doc, params, "service");
}

/**
 * Politique ajoutée (en dernière position) ou remplacée à sa place, par
 * identifiant. Zones, adresses et services doivent exister ; les doublons
 * d'une liste sont retirés.
 */
export function setFirewallPolicy(doc: NfgDocument, params: { deviceId: string; policy: FirewallPolicy }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  const input = params.policy;
  if (!Number.isInteger(input.id) || input.id < 1 || input.id > FIREWALL_LIMITS.policyIdMax) return fail(error("firewall.invalid-policy-id", { value: String(input.id), max: FIREWALL_LIMITS.policyIdMax }));
  const unique = <T>(list: readonly T[]) => [...new Set(list)];
  const policy: FirewallPolicy = {
    ...input,
    name: input.name.trim().slice(0, FIREWALL_LIMITS.policyNameLength),
    from: unique(input.from),
    to: unique(input.to),
    sources: unique(input.sources),
    destinations: unique(input.destinations),
    services: unique(input.services),
  };
  for (const zone of [...policy.from, ...policy.to]) if (!isFirewallZone(zone)) return fail(error("firewall.invalid-zone", { value: zone }));
  for (const [list, field] of [[policy.from, "from"], [policy.to, "to"], [policy.sources, "sources"], [policy.destinations, "destinations"], [policy.services, "services"]] as const) {
    if (list.length === 0) return fail(error("firewall.empty-list", { name: field }));
    if (list.length > FIREWALL_LIMITS.policyItems) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.policyItems }));
  }
  const addresses = familyNames(firewall, "address");
  const services = familyNames(firewall, "service");
  const unknownAddress = [...policy.sources, ...policy.destinations].find((name) => !isPredefinedAddress(name) && !addresses.objects.includes(name) && !addresses.groups.includes(name));
  if (unknownAddress !== undefined) return fail(error("firewall.unknown-object", { name: unknownAddress }));
  const unknownService = policy.services.find((name) => !isPredefinedService(name) && !services.objects.includes(name) && !services.groups.includes(name));
  if (unknownService !== undefined) return fail(error("firewall.unknown-object", { name: unknownService }));
  if (policy.sourceNat !== null && policy.sourceNat !== NAT_INTERFACE && !firewall.pools.some((item) => item.name === policy.sourceNat)) return fail(error("firewall.unknown-pool", { name: policy.sourceNat }));
  if (policy.schedule !== null && !firewall.schedules.some((item) => item.name === policy.schedule)) return fail(error("firewall.unknown-schedule", { name: policy.schedule }));
  if (policy.profile !== null && !firewall.profiles.some((item) => item.name === policy.profile)) return fail(error("firewall.unknown-profile", { name: policy.profile }));
  const exists = firewall.policies.some((item) => item.id === policy.id);
  if (!exists && firewall.policies.length >= FIREWALL_LIMITS.policies) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.policies }));
  const policies = exists ? firewall.policies.map((item) => (item.id === policy.id ? policy : item)) : [...firewall.policies, policy];
  return withFirewall(doc, context, { ...firewall, policies });
}

export function deleteFirewallPolicy(doc: NfgDocument, params: { deviceId: string; id: number }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  if (!firewall.policies.some((item) => item.id === params.id)) return fail(error("firewall.policy-not-found", { id: params.id }));
  return withFirewall(doc, context, { ...firewall, policies: firewall.policies.filter((item) => item.id !== params.id) });
}

/** Déplace une politique juste avant une autre (null : en dernière position). L'ordre décide de la politique appliquée. */
export function moveFirewallPolicy(doc: NfgDocument, params: { deviceId: string; id: number; before: number | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  const moved = firewall.policies.find((item) => item.id === params.id);
  if (!moved) return fail(error("firewall.policy-not-found", { id: params.id }));
  if (params.before !== null && !firewall.policies.some((item) => item.id === params.before)) return fail(error("firewall.policy-not-found", { id: params.before }));
  if (params.before === params.id) return commit(doc, doc);
  const rest = firewall.policies.filter((item) => item.id !== params.id);
  const index = params.before === null ? rest.length : rest.findIndex((item) => item.id === params.before);
  return withFirewall(doc, context, { ...firewall, policies: [...rest.slice(0, index), moved, ...rest.slice(index)] });
}

/** Nom libre parmi les plages, adresses virtuelles ou horaires (familles distinctes des objets). */
function namedCheck(name: string, taken: readonly string[]): Issue | null {
  if (!isFirewallName(name)) return error("firewall.invalid-name", { value: name });
  if (name === NAT_INTERFACE) return error("firewall.reserved-name", { name });
  return taken.includes(name) ? error("firewall.duplicate-name", { name }) : null;
}

/** Plage du NAT source (v19) : adresses de début et de fin incluses ; retrait refusé si une politique l'utilise. */
export function setFirewallPool(doc: NfgDocument, params: { deviceId: string; name: string; value: { start: string; end: string } | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  const exists = firewall.pools.some((item) => item.name === params.name);
  if (params.value === null) {
    if (!exists) return fail(error("firewall.object-not-found", { name: params.name }));
    const user = firewall.policies.find((item) => item.sourceNat === params.name);
    if (user) return fail(error("firewall.object-in-use", { name: params.name, by: String(user.id) }));
    return withFirewall(doc, context, { ...firewall, pools: firewall.pools.filter((item) => item.name !== params.name) });
  }
  const problem = namedCheck(params.name, exists ? [] : firewall.pools.map((item) => item.name));
  if (problem) return fail(problem);
  const start = parseIpv4(params.value.start);
  const end = parseIpv4(params.value.end);
  if (start === null) return fail(error("ipv4.invalid-address", { value: params.value.start }));
  if (end === null) return fail(error("ipv4.invalid-address", { value: params.value.end }));
  if (start >>> 0 > end >>> 0) return fail(error("firewall.invalid-range", { start: params.value.start, end: params.value.end }));
  if (!exists && firewall.pools.length >= FIREWALL_LIMITS.pools) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.pools }));
  return withFirewall(doc, context, { ...firewall, pools: upsertNamed(firewall.pools, { name: params.name, start: params.value.start, end: params.value.end }) });
}

/**
 * Adresse virtuelle (NAT de destination, v19) : interface de réception,
 * adresse externe, adresse interne ; protocole et ports facultatifs mais
 * ensemble (redirection d'un port) ; une seule redirection par interface,
 * adresse, protocole et port externes.
 */
export function setFirewallVirtualIp(doc: NfgDocument, params: { deviceId: string; name: string; value: Omit<FirewallVirtualIp, "name"> | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  const exists = firewall.virtualIps.some((item) => item.name === params.name);
  if (params.value === null) {
    if (!exists) return fail(error("firewall.object-not-found", { name: params.name }));
    return withFirewall(doc, context, { ...firewall, virtualIps: firewall.virtualIps.filter((item) => item.name !== params.name) });
  }
  const problem = namedCheck(params.name, exists ? [] : firewall.virtualIps.map((item) => item.name));
  if (problem) return fail(problem);
  const value = params.value;
  if (!findPort(device.model, value.interface)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: value.interface }));
  for (const address of [value.external, value.mapped]) if (!isIpv4Address(address)) return fail(error("ipv4.invalid-address", { value: address }));
  const portsGiven = value.externalPort !== null && value.mappedPort !== null;
  const portsAbsent = value.externalPort === null && value.mappedPort === null;
  if ((value.protocol === null && !portsAbsent) || (value.protocol !== null && !portsGiven) || (portsGiven && !(isAppPort(value.externalPort ?? 0) && isAppPort(value.mappedPort ?? 0)))) {
    return fail(error("firewall.invalid-vip", { name: params.name }));
  }
  const clash = firewall.virtualIps.find(
    (item) => item.name !== params.name && item.interface === value.interface && item.external === value.external && (item.protocol === null || value.protocol === null || (item.protocol === value.protocol && item.externalPort === value.externalPort)),
  );
  if (clash) return fail(error("firewall.duplicate-vip", { name: params.name, other: clash.name }));
  if (!exists && firewall.virtualIps.length >= FIREWALL_LIMITS.virtualIps) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.virtualIps }));
  return withFirewall(doc, context, { ...firewall, virtualIps: upsertNamed(firewall.virtualIps, { name: params.name, ...value }) });
}

/** Horaire (v19) : jours et plage « début inclus, fin exclue » ; retrait refusé si une politique l'utilise. */
export function setFirewallSchedule(doc: NfgDocument, params: { deviceId: string; name: string; value: Omit<FirewallSchedule, "name"> | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  const exists = firewall.schedules.some((item) => item.name === params.name);
  if (params.value === null) {
    if (!exists) return fail(error("firewall.object-not-found", { name: params.name }));
    const user = firewall.policies.find((item) => item.schedule === params.name);
    if (user) return fail(error("firewall.object-in-use", { name: params.name, by: String(user.id) }));
    return withFirewall(doc, context, { ...firewall, schedules: firewall.schedules.filter((item) => item.name !== params.name) });
  }
  const problem = namedCheck(params.name, exists ? [] : firewall.schedules.map((item) => item.name));
  if (problem) return fail(problem);
  const { start, end } = params.value;
  const days = [...new Set(params.value.days)].filter(isWeekDay);
  if (days.length === 0 || !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > MINUTES_PER_DAY || start >= end) {
    return fail(error("firewall.invalid-schedule", { name: params.name }));
  }
  if (!exists && firewall.schedules.length >= FIREWALL_LIMITS.schedules) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.schedules }));
  const ordered = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).filter((day) => days.includes(day));
  return withFirewall(doc, context, { ...firewall, schedules: upsertNamed(firewall.schedules, { name: params.name, days: ordered, start, end }) });
}

/** Profil de sécurité (v20) : ajouté, remplacé ou retiré (refusé s'il est utilisé par une politique). */
export function setFirewallProfile(doc: NfgDocument, params: { deviceId: string; name: string; value: Omit<FirewallProfile, "name"> | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  const exists = firewall.profiles.some((item) => item.name === params.name);
  if (params.value === null) {
    if (!exists) return fail(error("firewall.object-not-found", { name: params.name }));
    const user = firewall.policies.find((item) => item.profile === params.name);
    if (user) return fail(error("firewall.object-in-use", { name: params.name, by: String(user.id) }));
    return withFirewall(doc, context, { ...firewall, profiles: firewall.profiles.filter((item) => item.name !== params.name) });
  }
  const problem = namedCheck(params.name, exists ? [] : firewall.profiles.map((item) => item.name));
  if (problem) return fail(problem);
  const value = params.value;
  const badCategory = value.categories.find((item) => !(WEB_CATEGORIES as readonly string[]).includes(item));
  const badApplication = value.applications.find((item) => !(APPLICATIONS as readonly string[]).includes(item));
  if (badCategory !== undefined || badApplication !== undefined) return fail(error("firewall.invalid-profile", { name: params.name, value: badCategory ?? badApplication ?? "" }));
  if (!exists && firewall.profiles.length >= FIREWALL_LIMITS.profiles) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.profiles }));
  const profile: FirewallProfile = {
    name: params.name,
    categories: WEB_CATEGORIES.filter((item) => value.categories.includes(item)),
    applications: APPLICATIONS.filter((item) => value.applications.includes(item)),
    ips: value.ips,
    antivirus: value.antivirus,
    tlsInspection: value.tlsInspection,
  };
  return withFirewall(doc, context, { ...firewall, profiles: upsertNamed(firewall.profiles, profile) });
}

/**
 * Membre SD-WAN (v21) : interface, passerelle et priorité (la plus petite
 * préférée) ; null le retire. Le premier membre crée le SD-WAN avec les
 * sondes par défaut ; le retrait du dernier le supprime.
 */
export function setSdwanMember(doc: NfgDocument, params: { deviceId: string; portId: string; value: { gateway: string; priority: number } | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (!findPort(device.model, params.portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  const members = firewall.sdwan?.members ?? [];
  if (params.value === null) {
    if (!members.some((item) => item.interface === params.portId)) return fail(error("sdwan.not-member", { portId: params.portId }));
    const rest = members.filter((item) => item.interface !== params.portId);
    return withFirewall(doc, context, { ...firewall, sdwan: rest.length === 0 || !firewall.sdwan ? null : { ...firewall.sdwan, members: rest } });
  }
  const { gateway, priority } = params.value;
  if (!isIpv4Address(gateway)) return fail(error("ipv4.invalid-address", { value: gateway }));
  if (!Number.isInteger(priority) || priority < 1 || priority > 100) return fail(error("sdwan.invalid-member", { portId: params.portId }));
  const exists = members.some((item) => item.interface === params.portId);
  if (!exists && members.length >= FIREWALL_LIMITS.sdwanMembers) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.sdwanMembers }));
  const member = { interface: params.portId, gateway, priority };
  const next = exists ? members.map((item) => (item.interface === params.portId ? member : item)) : [...members, member];
  const base = firewall.sdwan ?? { members: [], target: null, ...SDWAN_DEFAULTS };
  return withFirewall(doc, context, { ...firewall, sdwan: { ...base, members: next } });
}

/**
 * Tunnel IPsec site à site (v22) : remplacé par nom, null le retire. Réseaux
 * en adresse de réseau exacte ; un seul tunnel par pair ; identifiant de clé
 * simulé (lettres, chiffres, « _ », « . », « - »).
 */
export function setVpnTunnel(
  doc: NfgDocument,
  params: {
    deviceId: string;
    name: string;
    value: { interface: string; peer: string; localNetworks: ReadonlyArray<{ address: string; prefixLength: number }>; remoteNetworks: ReadonlyArray<{ address: string; prefixLength: number }>; keyId: string } | null;
  },
): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (params.value === null) {
    if (!firewall.tunnels.some((item) => item.name === params.name)) return fail(error("vpn.unknown-tunnel", { name: params.name }));
    return withFirewall(doc, context, { ...firewall, tunnels: firewall.tunnels.filter((item) => item.name !== params.name) });
  }
  const input = params.value;
  if (!isFirewallName(params.name) || !VPN_KEY_PATTERN.test(input.keyId)) return fail(error("vpn.invalid-tunnel", { name: params.name }));
  if (!findPort(device.model, input.interface)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: input.interface }));
  if (!isIpv4Address(input.peer)) return fail(error("ipv4.invalid-address", { value: input.peer }));
  const counts = [input.localNetworks.length, input.remoteNetworks.length];
  if (counts.some((count) => count < 1 || count > FIREWALL_LIMITS.tunnelNetworks)) return fail(error("vpn.invalid-tunnel", { name: params.name }));
  for (const network of [...input.localNetworks, ...input.remoteNetworks]) {
    const value = parseIpv4(network.address);
    if (value === null) return fail(error("ipv4.invalid-address", { value: network.address }));
    if (!Number.isInteger(network.prefixLength) || network.prefixLength < 0 || network.prefixLength > 32) return fail(error("ipv4.invalid-mask", { value: String(network.prefixLength) }));
    if (networkAddress(value, network.prefixLength) >>> 0 !== value >>> 0) return fail(error("vpn.not-network-address", { name: params.name, address: network.address, prefixLength: network.prefixLength }));
  }
  if (firewall.tunnels.some((item) => item.name !== params.name && item.peer === input.peer)) return fail(error("vpn.duplicate-peer", { name: params.name, peer: input.peer }));
  const exists = firewall.tunnels.some((item) => item.name === params.name);
  if (!exists && firewall.tunnels.length >= FIREWALL_LIMITS.tunnels) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.tunnels }));
  const copy = (list: ReadonlyArray<{ address: string; prefixLength: number }>) => list.map((item) => ({ address: item.address, prefixLength: item.prefixLength }));
  const tunnel = { name: params.name, interface: input.interface, peer: input.peer, localNetworks: copy(input.localNetworks), remoteNetworks: copy(input.remoteNetworks), keyId: input.keyId };
  return withFirewall(doc, context, { ...firewall, tunnels: upsertNamed(firewall.tunnels, tunnel) });
}

/**
 * Accès distant (v23) : interface d'écoute, plage d'adresses attribuées
 * (256 au plus), réseaux accessibles, identifiant de clé simulé ; null le retire.
 */
export function setVpnRemoteAccess(
  doc: NfgDocument,
  params: { deviceId: string; value: { interface: string; poolStart: string; poolEnd: string; networks: ReadonlyArray<{ address: string; prefixLength: number }>; keyId: string } | null },
): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (params.value === null) {
    if (firewall.remoteAccess === null) return fail(error("vpn.no-remote-access", {}));
    return withFirewall(doc, context, { ...firewall, remoteAccess: null });
  }
  const input = params.value;
  if (!findPort(device.model, input.interface)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: input.interface }));
  const start = parseIpv4(input.poolStart);
  const end = parseIpv4(input.poolEnd);
  if (start === null) return fail(error("ipv4.invalid-address", { value: input.poolStart }));
  if (end === null) return fail(error("ipv4.invalid-address", { value: input.poolEnd }));
  const size = (end >>> 0) - (start >>> 0) + 1;
  const validNetworks =
    input.networks.length >= 1 &&
    input.networks.length <= FIREWALL_LIMITS.tunnelNetworks &&
    input.networks.every((network) => {
      const value = parseIpv4(network.address);
      return value !== null && Number.isInteger(network.prefixLength) && network.prefixLength >= 0 && network.prefixLength <= 32 && networkAddress(value, network.prefixLength) >>> 0 === value >>> 0;
    });
  if (size < 1 || size > FIREWALL_LIMITS.remotePool || !validNetworks || !VPN_KEY_PATTERN.test(input.keyId)) return fail(error("vpn.invalid-remote-access", { max: FIREWALL_LIMITS.remotePool }));
  const remoteAccess = {
    interface: input.interface,
    poolStart: input.poolStart,
    poolEnd: input.poolEnd,
    networks: input.networks.map((item) => ({ address: item.address, prefixLength: item.prefixLength })),
    keyId: input.keyId,
  };
  return withFirewall(doc, context, { ...firewall, remoteAccess });
}

/**
 * Pare-feu logique (v25) : nom et interfaces (une interface n'appartient
 * qu'à un seul) ; null le retire, ses interfaces reviennent au pare-feu
 * logique racine.
 */
export function setFirewallDomain(doc: NfgDocument, params: { deviceId: string; name: string; interfaces: readonly string[] | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (params.interfaces === null) {
    if (!firewall.domains.some((item) => item.name === params.name)) return fail(error("domain.unknown", { name: params.name }));
    return withFirewall(doc, context, { ...firewall, domains: firewall.domains.filter((item) => item.name !== params.name) });
  }
  if (!isFirewallName(params.name)) return fail(error("firewall.invalid-name", { value: params.name }));
  if (params.name === ROOT_DOMAIN) return fail(error("firewall.reserved-name", { name: params.name }));
  const interfaces = [...new Set(params.interfaces)];
  if (interfaces.length === 0 || interfaces.length > 16) return fail(error("domain.invalid", { name: params.name }));
  for (const portId of interfaces) {
    if (!findPort(device.model, portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
    const other = firewall.domains.find((item) => item.name !== params.name && item.interfaces.includes(portId));
    if (other) return fail(error("domain.interface-taken", { portId, domain: other.name }));
  }
  const exists = firewall.domains.some((item) => item.name === params.name);
  if (!exists && firewall.domains.length >= FIREWALL_LIMITS.domains) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.domains }));
  const order = getModel(device.model).ports.map((port) => port.id);
  const domain = { name: params.name, interfaces: interfaces.sort((a, b) => order.indexOf(a) - order.indexOf(b)) };
  return withFirewall(doc, context, { ...firewall, domains: upsertNamed(firewall.domains, domain) });
}

/**
 * Haute disponibilité (v24) : groupe, priorité, interface des battements,
 * interfaces surveillées ; null la retire. Les adresses virtuelles déjà
 * déclarées sont conservées.
 */
export function setFirewallHa(
  doc: NfgDocument,
  params: { deviceId: string; value: { group: number; priority: number; heartbeat: string; monitored: readonly string[] } | null },
): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (params.value === null) {
    if (firewall.ha === null) return fail(error("ha.not-configured", {}));
    return withFirewall(doc, context, { ...firewall, ha: null });
  }
  const input = params.value;
  const valid = (value: number) => Number.isInteger(value) && value >= 1 && value <= 255;
  for (const portId of [input.heartbeat, ...input.monitored]) {
    if (!findPort(device.model, portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId }));
  }
  const monitored = [...new Set(input.monitored)];
  if (!valid(input.group) || !valid(input.priority) || monitored.length > FIREWALL_LIMITS.haMonitored) return fail(error("ha.invalid", { max: FIREWALL_LIMITS.haMonitored }));
  if (monitored.includes(input.heartbeat)) return fail(error("ha.heartbeat-shared", { portId: input.heartbeat }));
  const ha = { group: input.group, priority: input.priority, heartbeat: input.heartbeat, monitored, virtualAddresses: firewall.ha?.virtualAddresses ?? [] };
  return withFirewall(doc, context, { ...firewall, ha });
}

/** Adresse virtuelle de la HA (v24) sur une interface ; null la retire. La HA doit être configurée. */
export function setHaVirtualAddress(doc: NfgDocument, params: { deviceId: string; portId: string; address: string | null }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { device, firewall } = context;
  if (!firewall.ha) return fail(error("ha.not-configured", {}));
  if (!findPort(device.model, params.portId)) return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.portId }));
  const others = firewall.ha.virtualAddresses.filter((item) => item.interface !== params.portId);
  if (params.address === null) return withFirewall(doc, context, { ...firewall, ha: { ...firewall.ha, virtualAddresses: others } });
  if (!isIpv4Address(params.address)) return fail(error("ipv4.invalid-address", { value: params.address }));
  if (params.portId === firewall.ha.heartbeat) return fail(error("ha.heartbeat-shared", { portId: params.portId }));
  if (others.length >= FIREWALL_LIMITS.haVirtualAddresses) return fail(error("firewall.too-many", { max: FIREWALL_LIMITS.haVirtualAddresses }));
  const virtualAddresses = [...others, { interface: params.portId, address: params.address }].sort((a, b) => a.interface.localeCompare(b.interface));
  return withFirewall(doc, context, { ...firewall, ha: { ...firewall.ha, virtualAddresses } });
}

/** Sondes SD-WAN (v21) : cible (null : passerelle de chaque membre), intervalle, seuils d'échecs et de réussites. */
export function setSdwanProbe(doc: NfgDocument, params: { deviceId: string; target: string | null; intervalSeconds: number; failures: number; recoveries: number }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  const { firewall } = context;
  if (!firewall.sdwan) return fail(error("sdwan.not-member", { portId: "" }));
  if (params.target !== null && !isIpv4Address(params.target)) return fail(error("ipv4.invalid-address", { value: params.target }));
  const valid = (value: number, max: number) => Number.isInteger(value) && value >= 1 && value <= max;
  if (!valid(params.intervalSeconds, 60) || !valid(params.failures, 10) || !valid(params.recoveries, 10)) return fail(error("sdwan.invalid-probe", {}));
  return withFirewall(doc, context, { ...firewall, sdwan: { ...firewall.sdwan, target: params.target, intervalSeconds: params.intervalSeconds, failures: params.failures, recoveries: params.recoveries } });
}

/** Horloge simulée (v19) : jour et heure du pare-feu au démarrage de la simulation. */
export function setFirewallClock(doc: NfgDocument, params: { deviceId: string; day: string; minutes: number }): CommandResult {
  const context = firewallOf(doc, params.deviceId);
  if (!isContext(context)) return context;
  if (!isWeekDay(params.day) || !Number.isInteger(params.minutes) || params.minutes < 0 || params.minutes >= MINUTES_PER_DAY) return fail(error("firewall.invalid-clock", { day: params.day, minutes: params.minutes }));
  return withFirewall(doc, context, { ...context.firewall, clock: { day: params.day, minutes: params.minutes } });
}

/**
 * Port TCP ou UDP en écoute d'un PC serveur (v17) : ouverture ou fermeture.
 * Ouvrir un port déjà en écoute, ou fermer un port fermé, est refusé.
 */
export function setListeningPort(doc: NfgDocument, params: { deviceId: string; protocol: string; port: number; listening: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "pc") return fail(error("app.not-a-pc", { deviceId: device.id, deviceName: device.name }));
  const protocol = params.protocol;
  if (!isAppProtocol(protocol)) return fail(error("app.invalid-protocol", { value: protocol }));
  if (!isAppPort(params.port)) return fail(error("app.invalid-port", { value: String(params.port) }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const current = config.listeningPorts;
  const exists = current.some((item) => item.protocol === protocol && item.port === params.port);
  const where = { deviceName: device.name, protocol, port: params.port };
  if (params.listening && exists) return fail(error("app.already-listening", where));
  if (!params.listening && !exists) return fail(error("app.not-listening", where));
  if (params.listening && current.length >= MAX_LISTENING_PORTS) return fail(error("app.too-many-ports", { deviceName: device.name, max: MAX_LISTENING_PORTS }));
  const listeningPorts = params.listening
    ? [...current, { protocol, port: params.port }].sort(compareListening)
    : current.filter((item) => item.protocol !== protocol || item.port !== params.port);
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, listeningPorts } } });
}

/** Service DNS d'un routeur : l'activer conserve ses noms ; le désactiver les retire (l'historique permet d'annuler). */
export function setDnsEnabled(doc: NfgDocument, params: { deviceId: string; enabled: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("dns.server-not-supported", { deviceId: device.id, deviceName: device.name }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const dnsRecords = params.enabled ? (config.dnsRecords ?? {}) : null;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, dnsRecords } } });
}

/**
 * Enregistrement A du service DNS d'un routeur : ajout ou remplacement (le
 * service est alors activé), ou retrait avec une adresse null.
 */
export function setDnsRecord(doc: NfgDocument, params: { deviceId: string; name: string; address: string | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("dns.server-not-supported", { deviceId: device.id, deviceName: device.name }));
  const name = normalizeDnsName(params.name);
  if (name === null) return fail(error("dns.invalid-name", { value: params.name.trim() }));
  const address = params.address?.trim() ?? null;
  if (address !== null && !isDnsAddress(address)) return fail(error("dns.invalid-address", { value: address }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const current = config.dnsRecords ?? {};
  if (address === null && !Object.hasOwn(current, name)) return fail(error("dns.record-not-found", { name, deviceName: device.name }));
  const { [name]: _replaced, ...rest } = current;
  const dnsRecords = address === null ? rest : { ...rest, [name]: address };
  if (Object.keys(dnsRecords).length > DNS_MAX_RECORDS) return fail(error("dns.too-many-records", { max: DNS_MAX_RECORDS }));
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, dnsRecords } } });
}

/**
 * Participation d'une interface de routeur (port ou sous-interface) à RIP :
 * « active », « passive », ou null pour l'en retirer. L'interface doit être
 * adressée : RIP annonce son réseau.
 */
export function setRipInterface(doc: NfgDocument, params: { deviceId: string; interfaceId: string; mode: RipMode | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("rip.not-supported", { deviceId: device.id, deviceName: device.name }));
  const sub = parseSubinterface(params.interfaceId);
  const portId = sub ? sub.parent : params.interfaceId;
  if ((params.interfaceId.includes(".") && !sub) || !findPort(device.model, portId)) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  if (params.mode !== null && !config.interfaces[params.interfaceId]?.ipv4) {
    return fail(error("rip.interface-not-addressed", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const { [params.interfaceId]: _previous, ...others } = config.ripInterfaces;
  const ripInterfaces = params.mode === null ? others : { ...others, [params.interfaceId]: params.mode };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ripInterfaces } } });
}

/**
 * Participation d'une interface de routeur (port ou sous-interface) à OSPF,
 * zone 0 : mode, coût et priorité, ou null pour l'en retirer. L'interface
 * doit être adressée : OSPF décrit son réseau.
 */
export function setOspfInterface(doc: NfgDocument, params: { deviceId: string; interfaceId: string; ospf: OspfInterface | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("ospf.not-supported", { deviceId: device.id, deviceName: device.name }));
  const sub = parseSubinterface(params.interfaceId);
  const portId = sub ? sub.parent : params.interfaceId;
  if ((params.interfaceId.includes(".") && !sub) || !findPort(device.model, portId)) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const ospf = params.ospf;
  if (ospf && !isOspfCost(ospf.cost)) return fail(error("ospf.invalid-cost", { value: String(ospf.cost), min: OSPF_COST_MIN, max: OSPF_COST_MAX }));
  if (ospf && !isOspfPriority(ospf.priority)) return fail(error("ospf.invalid-priority", { value: String(ospf.priority), max: OSPF_PRIORITY_MAX }));
  const area = ospf ? parseOspfArea(ospf.area) : null;
  if (ospf && area === null) return fail(error("ospf.invalid-area", { value: ospf.area }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  if (ospf !== null && !config.interfaces[params.interfaceId]?.ipv4) {
    return fail(error("ospf.interface-not-addressed", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const { [params.interfaceId]: _previous, ...others } = config.ospfInterfaces;
  const ospfInterfaces = ospf === null ? others : { ...others, [params.interfaceId]: { mode: ospf.mode, cost: ospf.cost, priority: ospf.priority, area: area ?? ospf.area } };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ospfInterfaces } } });
}

/**
 * Groupe VRRP d'une interface de routeur (port ou sous-interface) : VRID,
 * adresse virtuelle, priorité et préemption, ou null pour le retirer.
 * L'interface doit être adressée ; la validation vérifie que l'adresse
 * virtuelle appartient à son réseau.
 */
export function setVrrpGroup(doc: NfgDocument, params: { deviceId: string; interfaceId: string; group: VrrpGroup | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "router") return fail(error("vrrp.not-supported", { deviceId: device.id, deviceName: device.name }));
  const sub = parseSubinterface(params.interfaceId);
  const portId = sub ? sub.parent : params.interfaceId;
  if ((params.interfaceId.includes(".") && !sub) || !findPort(device.model, portId)) {
    return fail(error("config.unknown-port", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const group = params.group;
  if (group) {
    if (!isVrid(group.vrid)) return fail(error("vrrp.invalid-vrid", { value: String(group.vrid), min: VRID_MIN, max: VRID_MAX }));
    if (!isVrrpPriority(group.priority)) return fail(error("vrrp.invalid-priority", { value: String(group.priority), min: VRRP_PRIORITY_MIN, max: VRRP_PRIORITY_MAX }));
    if (!isIpv4Address(group.address)) return fail(error("ipv4.invalid-address", { value: group.address }));
  }
  const config = doc.configurations[device.id] ?? emptyConfig();
  if (group !== null && !config.interfaces[params.interfaceId]?.ipv4) {
    return fail(error("vrrp.interface-not-addressed", { deviceId: device.id, deviceName: device.name, portId: params.interfaceId }));
  }
  const { [params.interfaceId]: _previous, ...others } = config.vrrpGroups;
  const vrrpGroups = group === null ? others : { ...others, [params.interfaceId]: { vrid: group.vrid, address: group.address, priority: group.priority, preempt: group.preempt } };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, vrrpGroups } } });
}

/** Routeur dont on modifie la configuration BGP, ou refus explicite. */
function bgpRouter(doc: NfgDocument, deviceId: string): { device: Device; config: DeviceConfig } | { result: CommandResult } {
  const device = findDevice(doc, deviceId);
  if (!device) return { result: deviceNotFound(deviceId) };
  if (getModel(device.model).kind !== "router") return { result: fail(error("bgp.not-supported", { deviceId: device.id, deviceName: device.name })) };
  return { device, config: doc.configurations[device.id] ?? emptyConfig() };
}

/** Active BGP avec un numéro d'AS (voisins et réseaux conservés), ou le désactive (null). */
export function setBgpAs(doc: NfgDocument, params: { deviceId: string; as: number | null }): CommandResult {
  const found = bgpRouter(doc, params.deviceId);
  if ("result" in found) return found.result;
  const { device, config } = found;
  if (params.as !== null && !isBgpAs(params.as)) return fail(error("bgp.invalid-as", { value: String(params.as), min: BGP_AS_MIN, max: BGP_AS_MAX }));
  const bgp = params.as === null ? null : { as: params.as, neighbors: config.bgp?.neighbors ?? [], networks: config.bgp?.networks ?? [] };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, bgp } } });
}

/** Ajoute ou modifie un voisin externe (AS distant), ou le retire (null). */
export function setBgpNeighbor(doc: NfgDocument, params: { deviceId: string; address: string; remoteAs: number | null }): CommandResult {
  const found = bgpRouter(doc, params.deviceId);
  if ("result" in found) return found.result;
  const { device, config } = found;
  const bgp = config.bgp;
  const base = { deviceId: device.id, deviceName: device.name };
  if (!bgp) return fail(error("bgp.not-enabled", base));
  const address = params.address.trim();
  if (!isIpv4Address(address)) return fail(error("ipv4.invalid-address", { value: address }));
  const others = bgp.neighbors.filter((neighbor) => neighbor.address !== address);
  if (params.remoteAs === null) {
    if (others.length === bgp.neighbors.length) return fail(error("bgp.neighbor-not-found", { ...base, address }));
    return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, bgp: { ...bgp, neighbors: others } } } });
  }
  if (!isBgpAs(params.remoteAs)) return fail(error("bgp.invalid-as", { value: String(params.remoteAs), min: BGP_AS_MIN, max: BGP_AS_MAX }));
  if (others.length === bgp.neighbors.length && bgp.neighbors.length >= BGP_MAX_NEIGHBORS) return fail(error("bgp.too-many", { ...base, max: BGP_MAX_NEIGHBORS }));
  const neighbors = [...others, { address, remoteAs: params.remoteAs }].sort((a, b) => (parseIpv4(a.address) ?? 0) - (parseIpv4(b.address) ?? 0));
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, bgp: { ...bgp, neighbors } } } });
}

/** Ajoute (present vrai) ou retire un réseau annoncé. */
export function setBgpNetwork(doc: NfgDocument, params: { deviceId: string; network: { address: string; prefixLength: number }; present: boolean }): CommandResult {
  const found = bgpRouter(doc, params.deviceId);
  if ("result" in found) return found.result;
  const { device, config } = found;
  const bgp = config.bgp;
  const base = { deviceId: device.id, deviceName: device.name };
  if (!bgp) return fail(error("bgp.not-enabled", base));
  const { address, prefixLength } = params.network;
  if (!isIpv4Address(address)) return fail(error("ipv4.invalid-address", { value: address }));
  const cidr = `${address}/${String(prefixLength)}`;
  const others = bgp.networks.filter((network) => network.address !== address || network.prefixLength !== prefixLength);
  if (!params.present) {
    if (others.length === bgp.networks.length) return fail(error("bgp.network-not-found", { ...base, network: cidr }));
    return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, bgp: { ...bgp, networks: others } } } });
  }
  if (others.length !== bgp.networks.length) return fail(error("bgp.duplicate-network", { ...base, network: cidr }));
  if (bgp.networks.length >= BGP_MAX_NETWORKS) return fail(error("bgp.too-many", { ...base, max: BGP_MAX_NETWORKS }));
  const networks = [...bgp.networks, { address, prefixLength }].sort((a, b) => (parseIpv4(a.address) ?? 0) - (parseIpv4(b.address) ?? 0) || a.prefixLength - b.prefixLength);
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, bgp: { ...bgp, networks } } } });
}

// ---------------------------------------------------------------- PON (v13)

/** Remplace le numéro de série d'un ONT (ONT changé, saisie de l'étiquette). */
export function setOntSerial(doc: NfgDocument, params: { deviceId: string; serial: string }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "ont") return fail(error("pon.not-ont", { deviceId: device.id, deviceName: device.name }));
  const serial = normalizePonSerial(params.serial);
  if (serial === null) return fail(error("pon.invalid-serial", { value: params.serial.trim() }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, serialNumber: serial } } });
}

/**
 * Autorise un ONT sur un port d'OLT par son numéro de série, avec un
 * identifiant d'ONU choisi ou, à défaut, le plus petit libre ; ou retire
 * l'autorisation (present faux).
 */
export function setPonAuthorization(
  doc: NfgDocument,
  params: { deviceId: string; portId: string; serial: string; present: boolean; onuId?: number },
): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const base = { deviceId: device.id, deviceName: device.name };
  const technology = ponTechnologyOf(device.model);
  if (getModel(device.model).kind !== "olt" || technology === null) return fail(error("pon.not-olt", base));
  if (!findPort(device.model, params.portId)) return fail(error("pon.not-pon-port", { ...base, portId: params.portId }));
  const serial = normalizePonSerial(params.serial);
  if (serial === null) return fail(error("pon.invalid-serial", { value: params.serial.trim() }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const current = config.ponAuthorizations[params.portId] ?? [];
  const others = current.filter((entry) => entry.serial !== serial);
  const write = (entries: DeviceConfig["ponAuthorizations"][string]) => {
    const { [params.portId]: _removed, ...rest } = config.ponAuthorizations;
    const ponAuthorizations = entries.length === 0 ? rest : { ...rest, [params.portId]: [...entries].sort((a, b) => a.onuId - b.onuId) };
    return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ponAuthorizations } } });
  };
  if (!params.present) {
    if (others.length === current.length) return fail(error("pon.not-authorized", { ...base, portId: params.portId, serial }));
    return write(others);
  }
  if (others.length !== current.length) return fail(error("pon.duplicate-serial", { ...base, portId: params.portId, serial }));
  if (current.length >= PON_MAX_AUTHORIZATIONS) return fail(error("pon.too-many", { ...base, portId: params.portId, max: PON_MAX_AUTHORIZATIONS }));
  const onuId = params.onuId ?? lowestFreeOnuId(technology, current);
  if (onuId === null) return fail(error("pon.no-free-onu-id", { ...base, portId: params.portId }));
  if (!isOnuId(technology, onuId)) return fail(error("pon.invalid-onu-id", { ...base, portId: params.portId, value: String(onuId), max: ONU_ID_MAX[technology] }));
  if (current.some((entry) => entry.onuId === onuId)) return fail(error("pon.duplicate-onu-id", { ...base, portId: params.portId, onuId }));
  return write([...current, { serial, onuId, services: [] }]);
}

/** OLT dont on modifie la configuration PON, ou refus explicite. */
function ponOlt(doc: NfgDocument, deviceId: string): { device: Device; config: DeviceConfig } | { result: CommandResult } {
  const device = findDevice(doc, deviceId);
  if (!device) return { result: deviceNotFound(deviceId) };
  if (getModel(device.model).kind !== "olt") return { result: fail(error("pon.not-olt", { deviceId: device.id, deviceName: device.name })) };
  return { device, config: doc.configurations[device.id] ?? emptyConfig() };
}

/**
 * Définit le profil d'un service sur un OLT (VLAN, débits), ou le retire
 * (null) : le service est alors retiré de l'offre de chaque ONT autorisé.
 */
export function setPonService(doc: NfgDocument, params: { deviceId: string; service: PonService; profile: PonServiceProfile | null }): CommandResult {
  const found = ponOlt(doc, params.deviceId);
  if ("result" in found) return found.result;
  const { device, config } = found;
  const { [params.service]: _removed, ...others } = config.ponServices;
  if (params.profile === null) {
    const ponAuthorizations = Object.fromEntries(
      Object.entries(config.ponAuthorizations).map(([port, entries]) => [port, entries.map((entry) => ({ ...entry, services: entry.services.filter((service) => service !== params.service) }))]),
    );
    return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ponServices: others, ponAuthorizations } } });
  }
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ponServices: { ...config.ponServices, [params.service]: params.profile } } } });
}

/** Remplace l'offre (services souscrits) d'un ONT autorisé sur un port d'OLT. */
export function setOntServices(doc: NfgDocument, params: { deviceId: string; portId: string; serial: string; services: readonly PonService[] }): CommandResult {
  const found = ponOlt(doc, params.deviceId);
  if ("result" in found) return found.result;
  const { device, config } = found;
  const base = { deviceId: device.id, deviceName: device.name, portId: params.portId };
  const serial = normalizePonSerial(params.serial);
  if (serial === null) return fail(error("pon.invalid-serial", { value: params.serial.trim() }));
  const entries = config.ponAuthorizations[params.portId] ?? [];
  if (!entries.some((entry) => entry.serial === serial)) return fail(error("pon.not-authorized", { ...base, serial }));
  const services = normalizeServices(params.services);
  const missing = services.find((service) => !config.ponServices[service]);
  if (missing) return fail(error("pon.service-undefined", { ...base, serial, service: missing }));
  const ponAuthorizations = { ...config.ponAuthorizations, [params.portId]: entries.map((entry) => (entry.serial === serial ? { ...entry, services } : entry)) };
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, ponAuthorizations } } });
}

// ---------------------------------------------------------------- Vue physique (v37)

/** Nom de lieu ou de baie saisi : espaces de tête et de fin retirés ; null si invalide. */
function normalizePlaceName(value: string): string | null {
  const trimmed = value.trim();
  return trimmed !== "" && trimmed.length <= PHYSICAL_LIMITS.maxNameLength && PLACE_NAME_PATTERN.test(trimmed) ? trimmed : null;
}

const withPhysical = (doc: NfgDocument, physical: Partial<NfgDocument["physical"]>): NfgDocument => ({ ...doc, physical: { ...doc.physical, ...physical } });

/** Ajoute un lieu (ville, bâtiment, étage, local) sous son parent ; parent, nom et limites vérifiés par la validation. */
export function addPlace(doc: NfgDocument, params: { id: string; kind: PlaceKind; name: string; parent: string | null }): CommandResult {
  if (doc.physical.places.length >= PHYSICAL_LIMITS.maxPlaces) return fail(error("physical.too-many", { max: PHYSICAL_LIMITS.maxPlaces }));
  const name = normalizePlaceName(params.name);
  if (name === null) return fail(error("physical.invalid-name", { max: PHYSICAL_LIMITS.maxNameLength }));
  return commit(doc, withPhysical(doc, { places: [...doc.physical.places, { id: params.id, kind: params.kind, name, parent: params.parent }] }));
}

export function renamePlace(doc: NfgDocument, params: { id: string; name: string }): CommandResult {
  const name = normalizePlaceName(params.name);
  if (name === null) return fail(error("physical.invalid-name", { max: PHYSICAL_LIMITS.maxNameLength }));
  const place = doc.physical.places.find((item) => item.id === params.id);
  const rack = doc.physical.racks.find((item) => item.id === params.id);
  if (place) return commit(doc, withPhysical(doc, { places: doc.physical.places.map((item) => (item.id === params.id ? { ...item, name } : item)) }));
  if (rack) return commit(doc, withPhysical(doc, { racks: doc.physical.racks.map((item) => (item.id === params.id ? { ...item, name } : item)) }));
  return fail(error("physical.unknown-place", { name: params.id }));
}

/** Retire un lieu vide (sans lieu, baie ni équipement placé) ou une baie vide. */
export function removePlace(doc: NfgDocument, params: { id: string }): CommandResult {
  const place = doc.physical.places.find((item) => item.id === params.id);
  const rack = doc.physical.racks.find((item) => item.id === params.id);
  if (!place && !rack) return fail(error("physical.unknown-place", { name: params.id }));
  const name = place?.name ?? rack?.name ?? params.id;
  const placed = Object.values(doc.physical.placements).some((placement) => ("rack" in placement ? placement.rack === params.id : placement.room === params.id));
  const children = doc.physical.places.some((item) => item.parent === params.id) || doc.physical.racks.some((item) => item.room === params.id);
  if (placed || children) return fail(error("physical.not-empty", { name }));
  return commit(doc, withPhysical(doc, { places: doc.physical.places.filter((item) => item.id !== params.id), racks: doc.physical.racks.filter((item) => item.id !== params.id) }));
}

/** Ajoute une baie dans un local (42 U par défaut). */
export function addRack(doc: NfgDocument, params: { id: string; name: string; room: string; units: number }): CommandResult {
  if (doc.physical.racks.length >= PHYSICAL_LIMITS.maxRacks) return fail(error("physical.too-many", { max: PHYSICAL_LIMITS.maxRacks }));
  const name = normalizePlaceName(params.name);
  if (name === null) return fail(error("physical.invalid-name", { max: PHYSICAL_LIMITS.maxNameLength }));
  if (!Number.isInteger(params.units) || params.units < 1 || params.units > PHYSICAL_LIMITS.maxRackUnits) return fail(error("physical.invalid-units", { max: PHYSICAL_LIMITS.maxRackUnits }));
  return commit(doc, withPhysical(doc, { racks: [...doc.physical.racks, { id: params.id, name, room: params.room, units: params.units }] }));
}

/** Place un équipement en baie (à partir d'une unité, vers le haut) ou dans un local ; null le retire de la vue physique. */
export function placeDevice(doc: NfgDocument, params: { deviceId: string; placement: Placement | null }): CommandResult {
  if (!findDevice(doc, params.deviceId)) return deviceNotFound(params.deviceId);
  const { [params.deviceId]: _previous, ...others } = doc.physical.placements;
  return commit(doc, withPhysical(doc, { placements: params.placement === null ? others : { ...others, [params.deviceId]: { ...params.placement } } }));
}

// ---------------------------------------------------------------- Modules (v38)

/** Un changement de baie ou d’alimentation est enregistré avec le matériel du projet. */
export function setCampusHardware(doc: NfgDocument, params: {
  deviceId: string;
  bay: Device["bay"];
  poeSupply: Device["poeSupply"];
}): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const { bay: _bay, poeSupply: _poeSupply, ...rest } = device;
  const updated = {
    ...rest,
    ...(params.bay === undefined ? {} : { bay: params.bay }),
    ...(params.poeSupply === undefined ? {} : { poeSupply: params.poeSupply }),
  };
  return commit(doc, { ...doc, topology: { ...doc.topology, devices: doc.topology.devices.map((item) => item.id === device.id ? updated : item) } });
}

/**
 * Insère un module dans un emplacement SFP, ou l'en retire (null). Le câble
 * branché doit rester compatible (module cuivre : câble cuivre, module
 * optique : fibre) : la validation refuse sinon.
 */
export function setModule(doc: NfgDocument, params: { deviceId: string; portId: string; module: ModuleId | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!isCage(device, params.portId)) return fail(error("module.not-a-cage", { deviceName: device.name, portId: params.portId }));
  const { [params.portId]: _previous, ...others } = device.modules;
  const modules = params.module === null ? others : { ...others, [params.portId]: params.module };
  return commit(doc, { ...doc, topology: { ...doc.topology, devices: doc.topology.devices.map((item) => (item.id === device.id ? { ...item, modules } : item)) } });
}

// ---------------------------------------------------------------- Lignes téléphoniques (v39)

/** Longueurs d'une ligne téléphonique (m) en 4/10 et 6/10 mm ; au moins un tronçon non nul. */
export function setLine(doc: NfgDocument, params: { linkId: string; line: Line }): CommandResult {
  const link = doc.topology.links.find((item) => item.id === params.linkId);
  if (!link) return fail(error("link.not-found", { linkId: params.linkId }));
  if (link.line === null) return fail(error("link.line-unexpected", { linkId: link.id }));
  const { length04, length06 } = params.line;
  const valid = (value: number) => Number.isFinite(value) && value >= 0 && value <= LINE_MAX_SECTION_M;
  if (!valid(length04) || !valid(length06) || length04 + length06 <= 0) return fail(error("link.invalid-line", { max: LINE_MAX_SECTION_M }));
  return commit(doc, { ...doc, topology: { ...doc.topology, links: doc.topology.links.map((item) => (item.id === link.id ? { ...item, line: { length04, length06 } } : item)) } });
}

/**
 * Numéro d'une ligne d'abonné d'un central téléphonique (v40), ou null pour le retirer : dix chiffres
 * d'une tranche réservée à la fiction, unique dans le projet.
 */
export function setLineNumber(doc: NfgDocument, params: { deviceId: string; portId: string; number: string | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  const base = { deviceId: device.id, deviceName: device.name, portId: params.portId };
  if (getModel(device.model).kind !== "exchange") return fail(error("phone.number-not-supported", { deviceId: device.id, deviceName: device.name }));
  if (findPort(device.model, params.portId)?.medium !== "rj11") return fail(error("config.unknown-port", base));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const { [params.portId]: _previous, ...others } = config.lineNumbers;
  if (params.number === null) return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, lineNumbers: others } } });
  const number = normalizePhoneNumber(params.number);
  if (number === null) return fail(error("phone.invalid-number", { value: params.number.trim() }));
  if (!isFictionalNumber(number)) return fail(error("phone.number-not-fictional", { number }));
  const owner = lineOfNumber(doc, number);
  if (owner && !(owner.deviceId === device.id && owner.portId === params.portId)) {
    const ownerName = findDevice(doc, owner.deviceId)?.name ?? owner.deviceId;
    return fail(error("phone.duplicate-number", { number, deviceName: ownerName, portId: owner.portId }));
  }
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, lineNumbers: { ...others, [params.portId]: number } } } });
}

/**
 * Compte SIP d'un téléphone IP (v41) : adresse de l'IPBX et extension, ou null pour le retirer. Le
 * téléphone s'enregistre au démarrage de la simulation.
 */
export function setSipAccount(doc: NfgDocument, params: { deviceId: string; account: { server: string; extension: string } | null }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "ip-phone") return fail(error("sip.not-supported", { deviceId: device.id, deviceName: device.name }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  if (params.account === null) return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, sip: null } } });
  const server = params.account.server.trim();
  const extension = params.account.extension.trim();
  // Adresse d'hôte attribuable (ni réseau réservé, ni diffusion, ni multicast), comme un serveur DNS.
  if (!isDnsAddress(server)) return fail(error("sip.invalid-server", { value: server }));
  if (!SIP_EXTENSION_PATTERN.test(extension)) return fail(error("sip.invalid-extension", { value: extension }));
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, sip: { server, extension } } } });
}

/** Ajoute ou retire une extension d'un IPBX (v41) ; la liste reste triée, sans doublon. */
export function setPbxExtension(doc: NfgDocument, params: { deviceId: string; extension: string; present: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (getModel(device.model).kind !== "ipbx") return fail(error("pbx.not-supported", { deviceId: device.id, deviceName: device.name }));
  const extension = params.extension.trim();
  if (!SIP_EXTENSION_PATTERN.test(extension)) return fail(error("sip.invalid-extension", { value: extension }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  const others = config.pbxExtensions.filter((item) => item !== extension);
  if (params.present && others.length >= SIP_MAX_EXTENSIONS) return fail(error("pbx.too-many-extensions", { max: SIP_MAX_EXTENSIONS }));
  const pbxExtensions = params.present ? [...others, extension].sort(compareExtensions) : others;
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, pbxExtensions } } });
}

/** Priorité à la voix d'un équipement qui achemine des trames (v42) : file prioritaire stricte pour DSCP EF. */
export function setVoicePriority(doc: NfgDocument, params: { deviceId: string; enabled: boolean }): CommandResult {
  const device = findDevice(doc, params.deviceId);
  if (!device) return deviceNotFound(params.deviceId);
  if (!(VOICE_PRIORITY_KINDS as readonly string[]).includes(getModel(device.model).kind)) return fail(error("qos.not-supported", { deviceId: device.id, deviceName: device.name }));
  const config = doc.configurations[device.id] ?? emptyConfig();
  return commit(doc, { ...doc, configurations: { ...doc.configurations, [device.id]: { ...config, voicePriority: params.enabled } } });
}
