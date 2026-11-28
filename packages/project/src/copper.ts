import { copperProfileOf, getModel, isPassiveCopper, passThroughPort, type CopperProfile, type DeviceModelId, type EthernetSpeed } from "./catalog.js";
import { COPPER_FAULT_KINDS, type Copper, type CopperCategory, type CopperFaultKind, type CopperShielding, type Device, type Fault, type FaultKind, type Link, type NfgDocument } from "./schema.js";

/**
 * Câblage cuivre (v34) : règles du câble partagées par les commandes d'édition
 * et le moteur. Sources et simplifications : docs/protocols/cuivre.md.
 */

/** Rang des catégories, de la moins à la plus performante (ISO/IEC 11801 : D, E, EA, F, FA). */
export const CATEGORY_RANK: Readonly<Record<CopperCategory, number>> = { "5e": 0, "6": 1, "6A": 2, "7": 3, "7A": 4 };

/** Longueur maximale du canal de chaque débit Ethernet sur paires torsadées (IEEE 802.3 : 100 m). */
export const CHANNEL_MAX_LENGTH_M = 100;

/**
 * Conditions de câble de chaque débit :
 * - paires utilisées : deux pour 10BASE-T et 100BASE-TX, quatre à partir de 1000BASE-T ;
 * - longueur maximale selon la catégorie ; une catégorie absente ne permet pas le débit.
 * 10BASE-T, 100BASE-TX et 1000BASE-T : 100 m dès la catégorie 5 (donc sur toutes les catégories
 * modélisées). 10GBASE-T : catégorie 6 jusqu'à 55 m, 6A et au-delà jusqu'à 100 m.
 */
export const SPEED_REQUIREMENTS: Readonly<Record<EthernetSpeed, { readonly pairs: 2 | 4; readonly maxLengthM: Readonly<Partial<Record<CopperCategory, number>>> }>> = {
  10: { pairs: 2, maxLengthM: { "5e": 100, "6": 100, "6A": 100, "7": 100, "7A": 100 } },
  100: { pairs: 2, maxLengthM: { "5e": 100, "6": 100, "6A": 100, "7": 100, "7A": 100 } },
  1000: { pairs: 4, maxLengthM: { "5e": 100, "6": 100, "6A": 100, "7": 100, "7A": 100 } },
  2500: { pairs: 4, maxLengthM: { "5e": 100, "6": 100, "6A": 100, "7": 100, "7A": 100 } },
  5000: { pairs: 4, maxLengthM: { "6": 100, "6A": 100, "7": 100, "7A": 100 } },
  10000: { pairs: 4, maxLengthM: { "6": 55, "6A": 100, "7": 100, "7A": 100 } },
};

/** Le câble remplit-il les conditions du débit (catégorie, longueur) ? */
export function cableSupports(copper: Copper, speed: EthernetSpeed): boolean {
  const max = SPEED_REQUIREMENTS[speed].maxLengthM[copper.category];
  return max !== undefined && copper.length <= max;
}

/** Câble croisé : brochages différents aux deux extrémités (T568A d'un côté, T568B de l'autre). */
export function isCrossover(copper: Copper): boolean {
  return copper.ends[0] !== copper.ends[1];
}

/** Catégories 7 et 7A : paires blindées individuellement et écran global (S/FTP) ; les autres admettent tous les blindages modélisés. */
export function shieldingAllowed(category: CopperCategory, shielding: CopperShielding): boolean {
  return CATEGORY_RANK[category] < CATEGORY_RANK["7"] || shielding === "S/FTP";
}

/** Débits communs à deux ports, du plus haut au plus bas. */
export function commonSpeeds(a: CopperProfile, b: CopperProfile): EthernetSpeed[] {
  return a.speeds.filter((speed) => b.speeds.includes(speed)).sort((x, y) => y - x);
}

/**
 * Sans croisement automatique aux deux extrémités, l'émission d'un côté doit
 * arriver sur la réception de l'autre : un nombre impair de croisements (câble
 * croisé, port MDI-X) est nécessaire.
 */
export function crossingResolved(copper: Copper, a: CopperProfile, b: CopperProfile): boolean {
  if (a.autoMdix || b.autoMdix) return true;
  const crossings = (isCrossover(copper) ? 1 : 0) + (a.mdi === "mdi-x" ? 1 : 0) + (b.mdi === "mdi-x" ? 1 : 0);
  return crossings % 2 === 1;
}

/** Câble par défaut d'un lien cuivre : cordon droit T568B de 2 m, catégorie 6, non blindé. */
export const DEFAULT_COPPER: Copper = { category: "6", shielding: "U/UTP", ends: ["T568B", "T568B"], length: 2 };

/**
 * Choix automatique du câble à la création d'un lien entre deux ports RJ45 :
 * - croisé si aucun des deux ports ne croise automatiquement et que leurs brochages sont identiques ;
 * - catégorie 6A si le plus haut débit commun est 10GBASE-T, 6 sinon ;
 * - cordon de 2 m, non blindé, modifiable ensuite.
 */
export function automaticCopper(modelA: DeviceModelId, portA: string, modelB: DeviceModelId, portB: string): Copper {
  return automaticCopperFor(copperProfileOf(modelA, portA), copperProfileOf(modelB, portB));
}

/** Même choix à partir des profils effectifs (module cuivre d'un emplacement compris). */
export function automaticCopperFor(a: CopperProfile | null, b: CopperProfile | null): Copper {
  if (!a || !b) return { ...DEFAULT_COPPER, ends: [...DEFAULT_COPPER.ends] };
  const crossover = !a.autoMdix && !b.autoMdix && a.mdi === b.mdi;
  const top = commonSpeeds(a, b)[0];
  return { ...DEFAULT_COPPER, category: top === 10000 ? "6A" : "6", ends: crossover ? ["T568A", "T568B"] : ["T568B", "T568B"] };
}

/** Défaut d'un câble cuivre (v35) ? */
export function isCopperFault(kind: FaultKind): kind is CopperFaultKind {
  return (COPPER_FAULT_KINDS as readonly string[]).includes(kind);
}

/**
 * Paramètres de chaque défaut cuivre (v35) :
 * - paire : la paire concernée (par sa couleur) ;
 * - seconde paire : aucune, facultative (court-circuit avec une autre paire) ou obligatoire (paires croisées) ;
 * - extrémité : le connecteur qui porte le défaut ;
 * - position : distance en mètres depuis la première extrémité du lien.
 */
export const COPPER_FAULT_PARAMETERS: Readonly<
  Record<CopperFaultKind, { readonly pair: boolean; readonly otherPair: "none" | "optional" | "required"; readonly end: boolean; readonly position: boolean }>
> = {
  "pair-open": { pair: true, otherPair: "none", end: false, position: true },
  "pair-short": { pair: true, otherPair: "optional", end: false, position: true },
  "pair-reversed": { pair: true, otherPair: "none", end: true, position: false },
  "pairs-crossed": { pair: true, otherPair: "required", end: true, position: false },
  "split-pair": { pair: false, otherPair: "none", end: true, position: false },
  crushed: { pair: false, otherPair: "none", end: false, position: true },
};

/** Paramètres cohérents avec le type de panne (une panne optique n'a ni paire ni extrémité). */
export function faultParametersValid(fault: Pick<Fault, "kind" | "pair" | "otherPair" | "end" | "positionM">): boolean {
  if (!isCopperFault(fault.kind)) return fault.pair === null && fault.otherPair === null && fault.end === null;
  const spec = COPPER_FAULT_PARAMETERS[fault.kind];
  if ((fault.pair !== null) !== spec.pair || (fault.end !== null) !== spec.end || (fault.positionM !== null) !== spec.position) return false;
  if (spec.otherPair === "none") return fault.otherPair === null;
  if (spec.otherPair === "required" && fault.otherPair === null) return false;
  return fault.otherPair !== fault.pair;
}

/** Clé d'unicité d'un défaut cuivre : deux paires citées dans un ordre ou l'autre désignent le même défaut. */
export function copperFaultKey(fault: Pick<Fault, "kind" | "pair" | "otherPair" | "end">): string {
  const pairs = [fault.pair ?? "", fault.otherPair ?? ""].sort().join("+");
  return `${fault.kind}|${pairs}|${fault.end === null ? "" : String(fault.end)}`;
}

/** Tronçon d'une chaîne, parcouru de son extrémité 0 vers 1 (ou l'inverse si reversed). */
export interface ChainSegment {
  readonly link: Link;
  readonly reversed: boolean;
}

/** Chaîne de câbles cuivre (v36) prolongée à travers les panneaux et prises : tronçons dans l'ordre et ports extrêmes. */
export interface CopperChain {
  readonly segments: readonly ChainSegment[];
  readonly ends: readonly [{ readonly deviceId: string; readonly portId: string }, { readonly deviceId: string; readonly portId: string }];
}

const portKey = (deviceId: string, portId: string) => `${deviceId}/${portId}`;

/** Index d'un document (équipements, câbles cuivre par port, liens par identifiant), calculé une fois par document : un document n'est jamais modifié en place. */
const indexes = new WeakMap<NfgDocument, { devices: Map<string, Device>; linkAt: Map<string, Link>; links: Map<string, Link> }>();

function topologyIndex(doc: NfgDocument) {
  const cached = indexes.get(doc);
  if (cached) return cached;
  const linkAt = new Map<string, Link>();
  for (const link of doc.topology.links) {
    if (link.copper === null) continue;
    for (const end of link.endpoints) linkAt.set(portKey(end.deviceId, end.portId), link);
  }
  const index = { devices: new Map(doc.topology.devices.map((device) => [device.id, device])), linkAt, links: new Map(doc.topology.links.map((link) => [link.id, link])) };
  indexes.set(doc, index);
  return index;
}

/**
 * Chaîne d'un lien cuivre : prolongée de part et d'autre à travers chaque
 * équipement cuivre passif (prise avant ↔ raccordement arrière, broche à
 * broche) tant qu'un câble continue. null pour un lien qui n'est pas cuivre.
 */
export function copperChain(doc: NfgDocument, linkId: string): CopperChain | null {
  const { devices, linkAt, links } = topologyIndex(doc);
  const first = links.get(linkId);
  if (!first || first.copper === null) return null;
  const used = new Set([first.id]);
  /** Prolonge depuis le port de sortie donné ; renvoie les tronçons dans le sens du parcours et le port extrême. */
  const extend = (start: { deviceId: string; portId: string }) => {
    const segments: ChainSegment[] = [];
    let outward = start;
    for (;;) {
      const device: Device | undefined = devices.get(outward.deviceId);
      if (!device || !isPassiveCopper(getModel(device.model).kind)) break;
      const through = passThroughPort(device.model, outward.portId);
      const next = through === null ? undefined : linkAt.get(portKey(device.id, through));
      if (!next || used.has(next.id) || through === null) break;
      used.add(next.id);
      const reversed = !(next.endpoints[0].deviceId === device.id && next.endpoints[0].portId === through);
      segments.push({ link: next, reversed });
      outward = next.endpoints[reversed ? 0 : 1];
    }
    return { segments, end: outward };
  };
  const forward = extend(first.endpoints[1]);
  const backward = extend(first.endpoints[0]);
  // Vers l'arrière, les tronçons sont parcourus dans l'autre sens : on les retourne.
  const before = [...backward.segments].reverse().map((segment) => ({ link: segment.link, reversed: !segment.reversed }));
  return {
    segments: [...before, { link: first, reversed: false }, ...forward.segments],
    ends: [backward.end, forward.end],
  };
}
