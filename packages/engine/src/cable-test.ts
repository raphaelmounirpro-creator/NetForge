import { CHANNEL_MAX_LENGTH_M, SPEED_REQUIREMENTS, cableSupports, commonSpeeds, copperChain, copperProfileOf, findPort, getModel, type CopperCategory, type EthernetSpeed, type Link, type NfgDocument } from "@netforge/project";
import { PIN_PAIRS, PINS, chainCableModel, linkCableModel, pairPaths, tdr, wiremap, type CableModel, type PinPair, type TdrPair, type WiremapEntry } from "./wiring.js";

/**
 * Testeur de câble pédagogique (v35) : schéma de câblage, longueur et distance
 * au défaut, atténuation, NEXT et return loss, verdict selon un profil de test.
 * Les valeurs, formules et limites sont celles du modèle NetForge : ni des
 * valeurs normatives, ni une certification (docs/protocols/cuivre.md).
 */

export type TestProfileId = "10BASE-T" | "100BASE-TX" | "1000BASE-T" | "2.5GBASE-T" | "5GBASE-T" | "10GBASE-T";

/** Profil de test : débit Ethernet modélisé, fréquence de mesure, paires exigées et limites NetForge. */
export interface TestProfile {
  readonly id: TestProfileId;
  readonly speed: EthernetSpeed;
  readonly frequencyMHz: number;
  readonly pairs: readonly PinPair[];
  readonly insertionLossMaxDb: number;
  readonly nextMinDb: number;
  /** null : return loss mesurée sans limite (une paire par sens de transmission en 10BASE-T et 100BASE-TX). */
  readonly returnLossMinDb: number | null;
}

const TWO_PAIRS: readonly PinPair[] = ["1-2", "3-6"];

export const TEST_PROFILES: readonly TestProfile[] = [
  { id: "10BASE-T", speed: 10, frequencyMHz: 10, pairs: TWO_PAIRS, insertionLossMaxDb: 6.5, nextMinDb: 45, returnLossMinDb: null },
  { id: "100BASE-TX", speed: 100, frequencyMHz: 100, pairs: TWO_PAIRS, insertionLossMaxDb: 20.5, nextMinDb: 32, returnLossMinDb: null },
  { id: "1000BASE-T", speed: 1000, frequencyMHz: 100, pairs: PIN_PAIRS, insertionLossMaxDb: 20.5, nextMinDb: 32, returnLossMinDb: 9 },
  { id: "2.5GBASE-T", speed: 2500, frequencyMHz: 100, pairs: PIN_PAIRS, insertionLossMaxDb: 20.5, nextMinDb: 32, returnLossMinDb: 9 },
  { id: "5GBASE-T", speed: 5000, frequencyMHz: 200, pairs: PIN_PAIRS, insertionLossMaxDb: 28, nextMinDb: 38, returnLossMinDb: 10 },
  { id: "10GBASE-T", speed: 10000, frequencyMHz: 500, pairs: PIN_PAIRS, insertionLossMaxDb: 40.5, nextMinDb: 33, returnLossMinDb: 6 },
];

export function testProfile(id: TestProfileId): TestProfile {
  return TEST_PROFILES.find((profile) => profile.id === id) ?? (TEST_PROFILES[2] as TestProfile);
}

export const profileOfSpeed = (speed: EthernetSpeed): TestProfile => TEST_PROFILES.find((profile) => profile.speed === speed) ?? (TEST_PROFILES[2] as TestProfile);

/**
 * Coefficients NetForge de chaque catégorie, à 100 MHz :
 * - atténuation en dB pour 100 m, divisée par √f (perte proportionnelle à la longueur et à √f) ;
 * - NEXT : décroît de 15 dB par décade de fréquence ;
 * - return loss : décroît de 10 dB par décade.
 */
export const CATEGORY_MODEL: Readonly<Record<CopperCategory, { readonly attenuation: number; readonly next100Db: number; readonly returnLoss100Db: number }>> = {
  "5e": { attenuation: 2.0, next100Db: 35, returnLoss100Db: 12 },
  "6": { attenuation: 1.9, next100Db: 44, returnLoss100Db: 14 },
  "6A": { attenuation: 1.8, next100Db: 47, returnLoss100Db: 16 },
  "7": { attenuation: 1.75, next100Db: 62, returnLoss100Db: 17 },
  "7A": { attenuation: 1.7, next100Db: 65, returnLoss100Db: 18 },
};
/** Plafonds des valeurs affichées et effets des défauts, modèle NetForge. */
export const NEXT_CAP_DB = 70;
export const RETURN_LOSS_CAP_DB = 30;
/** NEXT à 100 MHz entre une paire dédoublée et une autre paire : deux conducteurs non torsadés ensemble. */
export const SPLIT_PAIR_NEXT_DB = 20;
/** Return loss à 100 MHz d'un câble écrasé : l'impédance change à l'endroit de l'écrasement. */
export const CRUSHED_RETURN_LOSS_DB = 7;

const decades = (frequencyMHz: number) => Math.log10(frequencyMHz / 100);

export function insertionLossDb(category: CopperCategory, frequencyMHz: number, lengthM: number): number {
  return (CATEGORY_MODEL[category].attenuation * Math.sqrt(frequencyMHz) * lengthM) / 100;
}

/** Atténuation d'un câble ou d'une chaîne : somme des tronçons, chacun selon sa catégorie. */
const modelInsertionLossDb = (model: CableModel, frequencyMHz: number) =>
  model.sections.reduce((sum, section) => sum + insertionLossDb(section.category, frequencyMHz, section.lengthM), 0);

/**
 * Cordons d'un canal (ANSI/TIA-568, cité par Wikipédia) : 90 m de câble d'installation au plus, 100 m
 * cordons compris. Le lien permanent (panneau ↔ prise) a donc 10 m de moins que le canal du débit
 * (règle NetForge appliquée à chaque débit).
 */
export const PATCH_CORDS_ALLOWANCE_M = 10;

export function nextDb(category: CopperCategory, frequencyMHz: number, twisted: boolean): number {
  const nominal = Math.min(NEXT_CAP_DB, CATEGORY_MODEL[category].next100Db - 15 * decades(frequencyMHz));
  return twisted ? nominal : Math.min(nominal, SPLIT_PAIR_NEXT_DB - 15 * decades(frequencyMHz));
}

export function returnLossDb(category: CopperCategory, frequencyMHz: number, crushed: boolean): number {
  const nominal = Math.min(RETURN_LOSS_CAP_DB, CATEGORY_MODEL[category].returnLoss100Db - 10 * decades(frequencyMHz));
  return crushed ? Math.min(nominal, CRUSHED_RETURN_LOSS_DB - 10 * decades(frequencyMHz)) : nominal;
}

export interface PairMeasurement {
  readonly pair: PinPair;
  /** null : paire coupée ou en court-circuit, non mesurable. */
  readonly insertionLossDb: number | null;
  readonly returnLossDb: number | null;
}

export interface NextMeasurement {
  readonly pairs: readonly [PinPair, PinPair];
  readonly valueDb: number | null;
}

export interface Measurements {
  readonly pairs: readonly PairMeasurement[];
  readonly next: readonly NextMeasurement[];
}

/** Mesures de transmission depuis une extrémité, à la fréquence du profil. */
export function measure(model: CableModel, profile: TestProfile, fromEnd: 0 | 1): Measurements {
  const { category } = model.copper;
  const paths = pairPaths(model, fromEnd);
  const crushed = model.crushes.length > 0;
  const loss = modelInsertionLossDb(model, profile.frequencyMHz);
  const pairs = paths.map((path) => ({
    pair: path.pair,
    insertionLossDb: path.intact ? loss : null,
    returnLossDb: path.intact ? returnLossDb(category, profile.frequencyMHz, crushed) : null,
  }));
  const next: NextMeasurement[] = [];
  for (const [index, first] of paths.entries()) {
    for (const second of paths.slice(index + 1)) {
      next.push({ pairs: [first.pair, second.pair], valueDb: first.intact && second.intact ? nextDb(category, profile.frequencyMHz, first.twisted && second.twisted) : null });
    }
  }
  return { pairs, next };
}

const worst = (values: readonly (number | null)[], pick: (a: number, b: number) => number): number | null =>
  values.reduce<number | null>((acc, value) => (value === null ? acc : acc === null ? value : pick(acc, value)), null);

function worstMeasures(measurements: Measurements, pairs: readonly PinPair[]) {
  const own = measurements.pairs.filter((item) => pairs.includes(item.pair));
  return {
    insertionLossDb: worst(own.map((item) => item.insertionLossDb), Math.max),
    returnLossDb: worst(own.map((item) => item.returnLossDb), Math.min),
    nextDb: worst(measurements.next.filter((item) => pairs.includes(item.pairs[0]) && pairs.includes(item.pairs[1])).map((item) => item.valueDb), Math.min),
  };
}

/** Raison d'un débit refusé par la qualité du câble (et non par ses paires). */
export type QualityFailure = "cable" | "next" | "return-loss";

/**
 * Conditions de qualité du câble pour un débit, vérifiées depuis les deux
 * extrémités (chaque récepteur) : catégorie et longueur (tranche 1),
 * atténuation, NEXT et return loss du profil de test de ce débit, sur les
 * paires qu'il utilise. Les paires coupées sont jugées à part (couche physique).
 */
export function qualityFailures(model: CableModel, speed: EthernetSpeed): QualityFailure[] {
  const profile = profileOfSpeed(speed);
  const failures = new Set<QualityFailure>();
  if (!cableSupports(model.copper, speed)) failures.add("cable");
  for (const end of [0, 1] as const) {
    const values = worstMeasures(measure(model, profile, end), profile.pairs);
    if (values.insertionLossDb !== null && values.insertionLossDb > profile.insertionLossMaxDb) failures.add("cable");
    if (values.nextDb !== null && values.nextDb < profile.nextMinDb) failures.add("next");
    if (profile.returnLossMinDb !== null && values.returnLossDb !== null && values.returnLossDb < profile.returnLossMinDb) failures.add("return-loss");
  }
  return (["cable", "next", "return-loss"] as const).filter((item) => failures.has(item));
}

/** Constat du schéma de câblage et de la réflectométrie, sans nommer la panne injectée. */
export type WiringFinding =
  | { readonly kind: "open" | "short"; readonly pair: PinPair; readonly distanceM: number }
  | { readonly kind: "cross-short"; readonly pair: PinPair; readonly otherPair: PinPair; readonly distanceM: number }
  | { readonly kind: "reversed" | "miswire"; readonly pair: PinPair }
  | { readonly kind: "crossed"; readonly pair: PinPair; readonly otherPair: PinPair }
  | { readonly kind: "split"; readonly pairs: readonly PinPair[] }
  | { readonly kind: "anomaly"; readonly distanceM: number };

export type CableCheckId = "wiremap" | "category" | "length" | "insertion-loss" | "next" | "return-loss";

export interface CableCheck {
  readonly id: CableCheckId;
  readonly result: "pass" | "fail" | "not-measured" | "not-required";
  readonly measured: number | null;
  readonly limit: number | null;
}

/**
 * Ce qui est mesuré (v36) : un câble seul, un lien permanent (câble d'installation entre deux
 * raccordements arrière, panneau ↔ prise) ou le canal complet à travers panneaux et prises.
 */
export type CableTestScope = "cable" | "permanent-link" | "channel";

export interface CableTestReport {
  readonly linkId: string;
  readonly scope: CableTestScope;
  /** Ports extrêmes mesurés (testeur à fromEnd, boîtier distant à l'autre) et câbles traversés. */
  readonly ends: readonly [{ readonly deviceId: string; readonly portId: string }, { readonly deviceId: string; readonly portId: string }];
  readonly segments: readonly string[];
  readonly fromEnd: 0 | 1;
  readonly profile: TestProfile;
  readonly lengthM: number;
  readonly category: CopperCategory;
  readonly wiremap: readonly WiremapEntry[];
  readonly tdr: readonly TdrPair[];
  readonly findings: readonly WiringFinding[];
  readonly measurements: Measurements;
  readonly checks: readonly CableCheck[];
  readonly verdict: "pass" | "fail";
}

function findingsOf(model: CableModel, fromEnd: 0 | 1, map: readonly WiremapEntry[], reflections: readonly TdrPair[]): WiringFinding[] {
  const findings: WiringFinding[] = [];
  const reported = new Set<string>();
  const once = (key: string) => !reported.has(key) && Boolean(reported.add(key));
  const paths = pairPaths(model, fromEnd);
  const pinsOf = (pair: PinPair) => PINS[pair].map((pin) => map[pin - 1]);
  const expectedPair = (pair: PinPair) => {
    const target = pinsOf(pair)[0]?.expectedFarPin;
    return PIN_PAIRS.find((item) => target !== undefined && PINS[item].includes(target)) ?? pair;
  };
  for (const reflection of reflections) {
    const { pair } = reflection;
    if (reflection.status === "open" || reflection.status === "short") findings.push({ kind: reflection.status, pair, distanceM: reflection.distanceM });
    else if (reflection.status === "cross-short" && reflection.otherPair !== null && once([pair, reflection.otherPair].sort().join("|"))) {
      findings.push({ kind: "cross-short", pair, otherPair: reflection.otherPair, distanceM: reflection.distanceM });
    }
    if (reflection.status !== "ok") continue;
    const path = paths.find((item) => item.pair === pair);
    const expected = expectedPair(pair);
    if (!path) continue;
    if (path.farPair === null) findings.push({ kind: "miswire", pair });
    else if (path.farPair !== expected) {
      // La paire arrive là où une autre paire était attendue : paires croisées.
      const other = PIN_PAIRS.find((item) => expectedPair(item) === path.farPair) ?? pair;
      if (once([pair, other].sort().join("|"))) findings.push({ kind: "crossed", pair, otherPair: other });
    } else if (pinsOf(pair).some((entry) => entry && entry.farPin !== entry.expectedFarPin)) findings.push({ kind: "reversed", pair });
  }
  const untwisted = paths.filter((path) => path.intact && !path.twisted).map((path) => path.pair);
  if (untwisted.length > 0) findings.push({ kind: "split", pairs: untwisted });
  for (const distanceM of [...new Set(reflections.flatMap((item) => item.anomaliesM))].sort((a, b) => a - b)) findings.push({ kind: "anomaly", distanceM });
  return findings;
}

/** Lien permanent : câble d'installation entre deux raccordements arrière (connecteurs autodénudants). */
export function isPermanentLink(doc: NfgDocument, link: Link): boolean {
  return link.endpoints.every((end) => {
    const device = doc.topology.devices.find((item) => item.id === end.deviceId);
    return device !== undefined && findPort(device.model, end.portId)?.medium === "idc";
  });
}

/** Le câble fait partie d'une chaîne qui traverse au moins un panneau ou une prise. */
export function isChained(doc: NfgDocument, linkId: string): boolean {
  return (copperChain(doc, linkId)?.segments.length ?? 0) > 1;
}

/**
 * Test d'un câble cuivre, ou du canal dont il fait partie, depuis une
 * extrémité avec le boîtier distant à l'autre : schéma de câblage,
 * réflectométrie, mesures et verdict du profil. null si le lien n'est pas un
 * câble cuivre.
 */
export function testCable(doc: NfgDocument, linkId: string, fromEnd: 0 | 1, profileId: TestProfileId, measured: "cable" | "channel" = "cable"): CableTestReport | null {
  const link = doc.topology.links.find((item) => item.id === linkId);
  const chain = link && measured === "channel" ? copperChain(doc, linkId) : null;
  const model = chain ? chainCableModel(doc, chain) : link ? linkCableModel(doc, link) : null;
  if (!link || !model) return null;
  const scope: CableTestScope = chain && chain.segments.length > 1 ? "channel" : isPermanentLink(doc, link) ? "permanent-link" : "cable";
  const ends = chain ? chain.ends : link.endpoints;
  const segments = chain ? chain.segments.map((segment) => segment.link.id) : [link.id];
  const profile = testProfile(profileId);
  const { category, length } = model.copper;
  const map = wiremap(model, fromEnd);
  const reflections = tdr(model, fromEnd);
  const measurements = measure(model, profile, fromEnd);
  const values = worstMeasures(measurements, profile.pairs);
  const required = new Set(profile.pairs.flatMap((pair) => PINS[pair]));
  const wiringOk = map.filter((entry) => required.has(entry.pin)).every((entry) => entry.status === "ok" && entry.farPin === entry.expectedFarPin);
  const channelLength = SPEED_REQUIREMENTS[profile.speed].maxLengthM[category];
  const maxLength = channelLength === undefined ? undefined : scope === "permanent-link" ? channelLength - PATCH_CORDS_ALLOWANCE_M : channelLength;
  const below = (value: number | null, limit: number): CableCheck["result"] => (value === null ? "not-measured" : value <= limit ? "pass" : "fail");
  const above = (value: number | null, limit: number): CableCheck["result"] => (value === null ? "not-measured" : value >= limit ? "pass" : "fail");
  const checks: CableCheck[] = [
    { id: "wiremap", result: wiringOk ? "pass" : "fail", measured: null, limit: null },
    { id: "category", result: maxLength !== undefined ? "pass" : "fail", measured: null, limit: null },
    { id: "length", result: length <= (maxLength ?? CHANNEL_MAX_LENGTH_M) ? "pass" : "fail", measured: length, limit: maxLength ?? CHANNEL_MAX_LENGTH_M },
    { id: "insertion-loss", result: below(values.insertionLossDb, profile.insertionLossMaxDb), measured: values.insertionLossDb, limit: profile.insertionLossMaxDb },
    { id: "next", result: above(values.nextDb, profile.nextMinDb), measured: values.nextDb, limit: profile.nextMinDb },
    {
      id: "return-loss",
      result: profile.returnLossMinDb === null ? "not-required" : above(values.returnLossDb, profile.returnLossMinDb),
      measured: values.returnLossDb,
      limit: profile.returnLossMinDb,
    },
  ];
  return {
    linkId,
    scope,
    ends: [{ ...ends[0] }, { ...ends[1] }],
    segments,
    fromEnd,
    profile,
    lengthM: length,
    category,
    wiremap: map,
    tdr: reflections,
    findings: findingsOf(model, fromEnd, map, reflections),
    measurements,
    checks,
    verdict: checks.every((check) => check.result === "pass" || check.result === "not-required") ? "pass" : "fail",
  };
}

/** Profil de test proposé pour un lien : le plus haut débit commun aux ports actifs aux extrémités de sa chaîne. */
export function defaultTestProfile(doc: NfgDocument, linkId: string): TestProfileId {
  const profiles = (copperChain(doc, linkId)?.ends ?? []).map((end) => {
    const device = doc.topology.devices.find((item) => item.id === end.deviceId);
    return device ? copperProfileOf(device.model, end.portId) : null;
  });
  const [a, b] = profiles;
  const top = a && b ? commonSpeeds(a, b)[0] : undefined;
  return top !== undefined ? profileOfSpeed(top).id : "1000BASE-T";
}

/** Diagnostic du câble par le PHY d'un port (commande cable-test) : réflectométrie seule. */
export interface PortCableDiagnostics {
  readonly linkId: string;
  readonly peer: { readonly deviceId: string; readonly portId: string };
  readonly pairs: readonly TdrPair[];
}

/** null : port sans câble cuivre (aucun câble, ou fibre). */
export function portCableDiagnostics(doc: NfgDocument, deviceId: string, portId: string): PortCableDiagnostics | null {
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!device || getModel(device.model).ports.find((port) => port.id === portId)?.medium !== "rj45") return null;
  const link = doc.topology.links.find((item) => item.endpoints.some((end) => end.deviceId === deviceId && end.portId === portId));
  // Le PHY voit toute la chaîne : cordons, panneaux et prises traversés jusqu'au bout.
  const chain = link ? copperChain(doc, link.id) : null;
  const model = chain ? chainCableModel(doc, chain) : null;
  if (!link || !chain || !model) return null;
  const fromEnd = chain.ends[0].deviceId === deviceId && chain.ends[0].portId === portId ? 0 : 1;
  const peer = chain.ends[fromEnd === 0 ? 1 : 0];
  return { linkId: link.id, peer: { deviceId: peer.deviceId, portId: peer.portId }, pairs: tdr(model, fromEnd) };
}
