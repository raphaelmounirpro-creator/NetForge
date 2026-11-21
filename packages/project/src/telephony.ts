import { FILTER_PORTS, getModel, isLineFilter, type DeviceModelId } from "./catalog.js";
import type { ChainSegment } from "./copper.js";
import { DEFAULT_LINE } from "./dsl.js";
import type { Device, Line, Link, NfgDocument } from "./schema.js";

/**
 * Téléphonie analogique (v40) : numéros des lignes d'un central, cordons et
 * traversée des filtres ADSL. Sources et simplifications :
 * docs/protocols/telephonie-analogique.md.
 */

/**
 * Numéro national à dix chiffres, sans séparateur : « 0 » puis un chiffre de 1 à 9, puis huit chiffres
 * (plan de numérotation français à dix chiffres).
 */
export const PHONE_NUMBER_PATTERN = /^0[1-9]\d{8}$/;

/**
 * Tranches de numéros non attribuables, réservées par l'ARCEP aux œuvres audiovisuelles (décision
 * 2019-0954, citée par Wikipédia « Plan de numérotation en France », consultée le 2026-11-21) :
 * 01 99 00, 02 61 91, 03 53 01, 04 65 71, 05 36 49 et 06 39 98. NetForge n'accepte qu'elles, pour
 * qu'aucun projet ne contienne le numéro d'une personne réelle.
 */
export const FICTION_RANGES = ["019900", "026191", "035301", "046571", "053649", "063998"] as const;

/** Numéro saisi (espaces, points ou tirets admis) → forme canonique à dix chiffres ; null s'il n'en est pas un. */
export function normalizePhoneNumber(text: string): string | null {
  const compact = text.trim().replace(/[\s.-]/g, "");
  return PHONE_NUMBER_PATTERN.test(compact) ? compact : null;
}

/** Numéro d'une tranche réservée à la fiction ? */
export function isFictionalNumber(number: string): boolean {
  return FICTION_RANGES.some((prefix) => number.startsWith(prefix));
}

/** Ligne d'un central qui porte ce numéro, ou null. */
export function lineOfNumber(doc: NfgDocument, number: string): { readonly deviceId: string; readonly portId: string } | null {
  for (const [deviceId, config] of Object.entries(doc.configurations)) {
    for (const [portId, value] of Object.entries(config.lineNumbers)) if (value === number) return { deviceId, portId };
  }
  return null;
}

/** Premier numéro libre de la tranche 01 99 00 xx xx, proposé pour une nouvelle ligne (null si la tranche est pleine). */
export function nextFreeNumber(doc: NfgDocument): string | null {
  const used = new Set(Object.values(doc.configurations).flatMap((config) => Object.values(config.lineNumbers)));
  for (let index = 1; index <= 9999; index += 1) {
    const number = `${FICTION_RANGES[0]}${String(index).padStart(4, "0")}`;
    if (!used.has(number)) return number;
  }
  return null;
}

/** Extension SIP d'un IPBX (v41) : numéro interne fictif de 2 à 6 chiffres, sans zéro initial. */
export const SIP_EXTENSION_PATTERN = /^[1-9]\d{1,5}$/;

/** Nombre maximal d'extensions d'un IPBX. */
export const SIP_MAX_EXTENSIONS = 200;

/** Ordre des extensions : numérique (« 99 » avant « 201 »). */
export function compareExtensions(a: string, b: string): number {
  return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
}

/** Équipements qui acheminent des trames et peuvent donner la priorité à la voix (v42). */
export const VOICE_PRIORITY_KINDS = ["switch", "router", "firewall", "modem", "dslam"] as const;

/** Port SIP par défaut sur UDP (RFC 3261 §18.2.1 et §19.1.1). */
export const SIP_PORT = 5060;

/** Cordon par défaut entre un filtre ADSL et le poste ou le modem : 2 m en 4/10 mm. */
export const DEFAULT_CORD: Line = { length04: 2, length06: 0 };

/** Ligne par défaut d'un raccordement entre deux prises RJ11 : cordon s'il part de la prise téléphone ou modem d'un filtre, ligne de 1 km sinon. */
export function defaultLineFor(modelA: DeviceModelId, portA: string, modelB: DeviceModelId, portB: string): Line {
  const cord = (model: DeviceModelId, port: string) => isLineFilter(getModel(model).kind) && port !== FILTER_PORTS.line;
  return cord(modelA, portA) || cord(modelB, portB) ? { ...DEFAULT_CORD } : { ...DEFAULT_LINE };
}

/** Bande de fréquences d'une ligne : voix (bande téléphonique) ou xDSL (au-dessus). */
export type LineBand = "voice" | "dsl";

/** Prises d'un filtre reliées à celle-ci dans une bande : toutes pour la voix, « line » ↔ « dsl » seulement pour l'xDSL. */
export function filterPassThrough(portId: string, band: LineBand): readonly string[] {
  const ports: readonly string[] = [FILTER_PORTS.line, FILTER_PORTS.phone, FILTER_PORTS.dsl];
  if (!ports.includes(portId)) return [];
  if (band === "voice") return ports.filter((port) => port !== portId);
  if (portId === FILTER_PORTS.line) return [FILTER_PORTS.dsl];
  return portId === FILTER_PORTS.dsl ? [FILTER_PORTS.line] : [];
}

/** Chaîne xDSL d'une ligne (v40) : tronçons dans l'ordre et ports extrêmes, à travers les filtres. */
export interface LineChain {
  readonly segments: readonly ChainSegment[];
  readonly ends: readonly [{ readonly deviceId: string; readonly portId: string }, { readonly deviceId: string; readonly portId: string }];
}

const portKey = (deviceId: string, portId: string) => `${deviceId}/${portId}`;

const indexes = new WeakMap<NfgDocument, { devices: Map<string, Device>; lineAt: Map<string, Link>; links: Map<string, Link> }>();

/** Index d'un document (équipements, lignes par port, liens), calculé une fois : un document n'est jamais modifié en place. */
export function lineIndex(doc: NfgDocument) {
  const cached = indexes.get(doc);
  if (cached) return cached;
  const lineAt = new Map<string, Link>();
  for (const link of doc.topology.links) {
    if (link.line === null) continue;
    for (const end of link.endpoints) lineAt.set(portKey(end.deviceId, end.portId), link);
  }
  const index = { devices: new Map(doc.topology.devices.map((device) => [device.id, device])), lineAt, links: new Map(doc.topology.links.map((link) => [link.id, link])) };
  indexes.set(doc, index);
  return index;
}

/**
 * Chaîne xDSL d'une ligne : prolongée de part et d'autre à travers chaque filtre ADSL (prise
 * « line » ↔ prise « dsl ») tant qu'une ligne continue ; elle s'arrête sur la prise « phone » d'un
 * filtre, qui ne laisse passer que la voix. null pour un lien qui n'est pas une ligne.
 */
export function lineChain(doc: NfgDocument, linkId: string): LineChain | null {
  const { devices, lineAt, links } = lineIndex(doc);
  const first = links.get(linkId);
  if (!first || first.line === null) return null;
  const used = new Set([first.id]);
  const extend = (start: { deviceId: string; portId: string }) => {
    const segments: ChainSegment[] = [];
    let outward = start;
    for (;;) {
      const device = devices.get(outward.deviceId);
      if (!device || !isLineFilter(getModel(device.model).kind)) break;
      const [through] = filterPassThrough(outward.portId, "dsl");
      const next = through === undefined ? undefined : lineAt.get(portKey(device.id, through));
      if (!next || used.has(next.id) || through === undefined) break;
      used.add(next.id);
      const reversed = !(next.endpoints[0].deviceId === device.id && next.endpoints[0].portId === through);
      segments.push({ link: next, reversed });
      outward = next.endpoints[reversed ? 0 : 1];
    }
    return { segments, end: outward };
  };
  const forward = extend(first.endpoints[1]);
  const backward = extend(first.endpoints[0]);
  const before = [...backward.segments].reverse().map((segment) => ({ link: segment.link, reversed: !segment.reversed }));
  return { segments: [...before, { link: first, reversed: false }, ...forward.segments], ends: [backward.end, forward.end] };
}

/** Ligne équivalente d'une chaîne : longueurs de chaque diamètre additionnées (l'affaiblissement s'additionne). */
export function chainLine(chain: LineChain): Line {
  let length04 = 0;
  let length06 = 0;
  for (const segment of chain.segments) {
    length04 += segment.link.line?.length04 ?? 0;
    length06 += segment.link.line?.length06 ?? 0;
  }
  return { length04, length06 };
}
