import {
  CATEGORY_RANK,
  COPPER_PAIRS,
  isCopperFault,
  type CopperChain,
  type Copper,
  type CopperCategory,
  type CopperPair,
  type CopperWiring,
  type Fault,
  type Link,
  type NfgDocument,
} from "@netforge/project";

/**
 * Câble cuivre au niveau des conducteurs (v35) : raccordement de chaque broche
 * aux deux extrémités, coupures, courts-circuits et écrasements le long du
 * câble. Source des règles et simplifications : docs/protocols/cuivre.md.
 * Fonctions pures, sans hasard ; le moteur (couche physique, PoE) et le
 * testeur de câble lisent le même modèle.
 */

/** Broche d'un connecteur RJ45 (1 à 8). */
export type Pin = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
/** Paire de broches d'un port (IEEE 802.3 : 1-2, 3-6, 4-5, 7-8 ; paires A à D du 1000BASE-T). */
export type PinPair = "1-2" | "3-6" | "4-5" | "7-8";
export const PIN_PAIRS: readonly PinPair[] = ["1-2", "3-6", "4-5", "7-8"];
export const PINS: Readonly<Record<PinPair, readonly [Pin, Pin]>> = { "1-2": [1, 2], "3-6": [3, 6], "4-5": [4, 5], "7-8": [7, 8] };
const PIN_PAIR_OF: Readonly<Record<Pin, PinPair>> = { 1: "1-2", 2: "1-2", 3: "3-6", 6: "3-6", 4: "4-5", 5: "4-5", 7: "7-8", 8: "7-8" };
export const pinPairOf = (pin: Pin): PinPair => PIN_PAIR_OF[pin];

/**
 * Conducteur : 2 × rang de sa paire (bleue, orange, verte, marron) + 0 pour le
 * conducteur rayé (blanc-couleur), 1 pour le conducteur uni.
 */
type Conductor = number;
const conductor = (pair: CopperPair, striped: boolean): Conductor => COPPER_PAIRS.indexOf(pair) * 2 + (striped ? 0 : 1);
const pairOfConductor = (k: Conductor): CopperPair => COPPER_PAIRS[Math.floor(k / 2)] ?? "blue";

/**
 * Raccordement normalisé (ANSI/TIA-568) : conducteur de chaque broche 1 à 8.
 * T568B : orange sur 1-2, verte sur 3-6 ; T568A : paires orange et verte permutées.
 */
const WIRING: Readonly<Record<CopperWiring, readonly Conductor[]>> = {
  T568B: [conductor("orange", true), conductor("orange", false), conductor("green", true), conductor("blue", false), conductor("blue", true), conductor("green", false), conductor("brown", true), conductor("brown", false)],
  T568A: [conductor("green", true), conductor("green", false), conductor("orange", true), conductor("blue", false), conductor("blue", true), conductor("orange", false), conductor("brown", true), conductor("brown", false)],
};

export interface CableModel {
  /**
   * Câble (ou chaîne de câbles, v36) : catégorie la moins performante des tronçons, longueur totale ;
   * les brochages sont ceux des deux extrémités.
   */
  readonly copper: Copper;
  /** Tronçons successifs (catégorie, longueur) : l'atténuation s'additionne tronçon par tronçon. */
  readonly sections: readonly { readonly category: CopperCategory; readonly lengthM: number }[];
  /**
   * Repère de paire torsadée de chaque conducteur : deux conducteurs forment une paire torsadée
   * s'ils ont le même repère (même paire dans chaque tronçon).
   */
  readonly pairLabels: readonly string[];
  /** Conducteur raccordé à chaque broche (index 0 = broche 1), aux extrémités 0 et 1, défauts de connecteur compris. */
  readonly terminations: readonly [readonly Conductor[], readonly Conductor[]];
  /** Raccordement déclaré (brochages du câble, sans défaut) : schéma de câblage attendu. */
  readonly declared: readonly [readonly Conductor[], readonly Conductor[]];
  /** Coupures : conducteurs coupés et position depuis l'extrémité 0 (m). */
  readonly cuts: readonly { readonly conductors: readonly Conductor[]; readonly positionM: number }[];
  /** Courts-circuits : couples de conducteurs reliés et position depuis l'extrémité 0 (m). */
  readonly shorts: readonly { readonly joins: readonly (readonly [Conductor, Conductor])[]; readonly positionM: number }[];
  /** Écrasements (anomalies d'impédance) : positions depuis l'extrémité 0 (m). */
  readonly crushes: readonly number[];
}

const byId = (a: Fault, b: Fault) => a.id.localeCompare(b.id);

/**
 * Raccordement d'une extrémité, défauts de son connecteur appliqués dans un
 * ordre fixe : paires croisées, paire inversée, paire dédoublée.
 */
function terminate(wiring: CopperWiring, faults: readonly Fault[]): Conductor[] {
  const pins = [...WIRING[wiring]];
  const swap = (k1: Conductor, k2: Conductor) => {
    const i = pins.indexOf(k1);
    const j = pins.indexOf(k2);
    [pins[i], pins[j]] = [k2, k1];
  };
  for (const fault of faults.filter((item) => item.kind === "pairs-crossed")) {
    if (fault.pair === null || fault.otherPair === null) continue;
    swap(conductor(fault.pair, true), conductor(fault.otherPair, true));
    swap(conductor(fault.pair, false), conductor(fault.otherPair, false));
  }
  for (const fault of faults.filter((item) => item.kind === "pair-reversed")) {
    if (fault.pair !== null) swap(conductor(fault.pair, true), conductor(fault.pair, false));
  }
  // Paire dédoublée : les conducteurs des broches 4 et 6 sont échangés (couleurs posées dans l'ordre 1 à 8).
  if (faults.some((item) => item.kind === "split-pair")) {
    const four = pins[3] ?? 0;
    const six = pins[5] ?? 0;
    swap(four, six);
  }
  return pins;
}

/** Modèle d'un câble cuivre et de ses défauts (pannes du document visant ce lien). */
export function cableModel(copper: Copper, faults: readonly Fault[]): CableModel {
  const own = faults.filter((fault) => isCopperFault(fault.kind)).sort(byId);
  const atEnd = (end: 0 | 1) => own.filter((fault) => fault.end === end);
  const cuts: { conductors: Conductor[]; positionM: number }[] = [];
  const shorts: { joins: (readonly [Conductor, Conductor])[]; positionM: number }[] = [];
  const crushes: number[] = [];
  for (const fault of own) {
    const position = fault.positionM ?? 0;
    if (fault.kind === "pair-open" && fault.pair !== null) cuts.push({ conductors: [conductor(fault.pair, true), conductor(fault.pair, false)], positionM: position });
    else if (fault.kind === "pair-short" && fault.pair !== null) {
      const other = fault.otherPair;
      shorts.push({
        joins:
          other === null
            ? [[conductor(fault.pair, true), conductor(fault.pair, false)]]
            : [
                [conductor(fault.pair, true), conductor(other, true)],
                [conductor(fault.pair, false), conductor(other, false)],
              ],
        positionM: position,
      });
    } else if (fault.kind === "crushed") crushes.push(position);
  }
  return {
    copper,
    terminations: [terminate(copper.ends[0], atEnd(0)), terminate(copper.ends[1], atEnd(1))],
    declared: [[...WIRING[copper.ends[0]]], [...WIRING[copper.ends[1]]]],
    cuts,
    shorts,
    crushes: crushes.sort((a, b) => a - b),
    sections: [{ category: copper.category, lengthM: copper.length }],
    pairLabels: Array.from({ length: 8 }, (_, k) => pairOfConductor(k)),
  };
}

/** Modèle du câble d'un lien cuivre du document, avec les défauts qui le visent ; null pour une fibre. */
export function linkCableModel(doc: NfgDocument, link: Link): CableModel | null {
  if (link.copper === null) return null;
  return cableModel(
    link.copper,
    doc.faults.filter((fault) => fault.target.kind === "link" && fault.target.linkId === link.id),
  );
}

const distanceFrom = (model: CableModel, end: 0 | 1, positionM: number) => (end === 0 ? positionM : model.copper.length - positionM);
const isCut = (model: CableModel, k: Conductor) => model.cuts.some((cut) => cut.conductors.includes(k));

/** Conducteurs reliés à k par des courts-circuits (directement ou de proche en proche), k exclu. */
function shortedWith(model: CableModel, k: Conductor): Conductor[] {
  const group = new Set([k]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const short of model.shorts) {
      for (const [x, y] of short.joins) {
        if (group.has(x) !== group.has(y)) {
          group.add(x);
          group.add(y);
          grew = true;
        }
      }
    }
  }
  group.delete(k);
  return [...group];
}

const conductorAt = (model: CableModel, end: 0 | 1, pin: Pin): Conductor => model.terminations[end][pin - 1] ?? 0;
const pinOf = (terminations: readonly Conductor[], k: Conductor): Pin => (terminations.indexOf(k) + 1) as Pin;

/** Conducteur continu d'une extrémité à l'autre, sans coupure ni court-circuit. */
const intactConductor = (model: CableModel, k: Conductor) => !isCut(model, k) && shortedWith(model, k).length === 0;

/** Trajet d'une paire de broches d'une extrémité vers l'autre. */
export interface PairPath {
  readonly pair: PinPair;
  /** Ses deux conducteurs sont continus, sans court-circuit. */
  readonly intact: boolean;
  /** Paire de broches d'arrivée (null : ses conducteurs arrivent sur deux paires différentes). */
  readonly farPair: PinPair | null;
  /** Polarité inversée à l'arrivée (première broche sur la seconde). */
  readonly reversed: boolean;
  /** Ses deux conducteurs forment une même paire torsadée (faux pour une paire dédoublée). */
  readonly twisted: boolean;
}

/** Trajets déjà calculés pour chaque modèle (immuable) et chaque extrémité. */
const pathsCache = new WeakMap<CableModel, [readonly PairPath[] | null, readonly PairPath[] | null]>();

export function pairPaths(model: CableModel, fromEnd: 0 | 1): readonly PairPath[] {
  const cached = pathsCache.get(model) ?? [null, null];
  const known = cached[fromEnd];
  if (known) return known;
  const paths = computePairPaths(model, fromEnd);
  cached[fromEnd] = paths;
  pathsCache.set(model, cached);
  return paths;
}

function computePairPaths(model: CableModel, fromEnd: 0 | 1): PairPath[] {
  const far = model.terminations[fromEnd === 0 ? 1 : 0];
  return PIN_PAIRS.map((pair) => {
    const [p1, p2] = PINS[pair];
    const k1 = conductorAt(model, fromEnd, p1);
    const k2 = conductorAt(model, fromEnd, p2);
    const f1 = pinOf(far, k1);
    const f2 = pinOf(far, k2);
    const farPair = PIN_PAIR_OF[f1] === PIN_PAIR_OF[f2] ? PIN_PAIR_OF[f1] : null;
    return {
      pair,
      intact: intactConductor(model, k1) && intactConductor(model, k2),
      farPair,
      reversed: farPair !== null && f1 === PINS[farPair][1],
      twisted: model.pairLabels[k1] === model.pairLabels[k2],
    };
  });
}

/** Résultat d'une paire de broches par réflectométrie (TDR), depuis l'extrémité mesurée. */
export type TdrStatus = "ok" | "open" | "short" | "cross-short";

export interface TdrPair {
  readonly pair: PinPair;
  readonly status: TdrStatus;
  /** Distance du défaut depuis l'extrémité mesurée (m) ; longueur du câble pour une paire sans défaut. */
  readonly distanceM: number;
  /** Paire de broches reliée par un court-circuit entre paires ; null sinon. */
  readonly otherPair: PinPair | null;
  /** Anomalies d'impédance (écrasement) rencontrées avant le défaut ou la fin du câble, depuis l'extrémité mesurée (m). */
  readonly anomaliesM: readonly number[];
}

/**
 * Réflectométrie de chaque paire depuis une extrémité : le premier défaut franc
 * (coupure, court-circuit) renvoie l'impulsion ; au-delà, rien n'est vu. Les
 * écrasements ne réfléchissent qu'une partie du signal : ceux qui précèdent le
 * premier défaut sont signalés. Distances exactes (vitesse de propagation non modélisée).
 */
export function tdr(model: CableModel, fromEnd: 0 | 1): TdrPair[] {
  const near = model.terminations[fromEnd];
  return PIN_PAIRS.map((pair) => {
    const own = PINS[pair].map((pin) => conductorAt(model, fromEnd, pin));
    type Event = { readonly distanceM: number; readonly partner: Conductor | null };
    const events: Event[] = [];
    for (const cut of model.cuts) {
      if (cut.conductors.some((k) => own.includes(k))) events.push({ distanceM: distanceFrom(model, fromEnd, cut.positionM), partner: null });
    }
    for (const short of model.shorts) {
      for (const [x, y] of short.joins) {
        const partner = own.includes(x) ? y : own.includes(y) ? x : null;
        if (partner !== null) events.push({ distanceM: distanceFrom(model, fromEnd, short.positionM), partner });
      }
    }
    events.sort((a, b) => a.distanceM - b.distanceM || Number(a.partner !== null) - Number(b.partner !== null));
    const first = events[0];
    const until = first?.distanceM ?? model.copper.length;
    const anomaliesM = model.crushes.map((position) => distanceFrom(model, fromEnd, position)).filter((distance) => distance < until).sort((a, b) => a - b);
    if (!first) return { pair, status: "ok", distanceM: model.copper.length, otherPair: null, anomaliesM };
    if (first.partner === null) return { pair, status: "open", distanceM: first.distanceM, otherPair: null, anomaliesM };
    if (own.includes(first.partner)) return { pair, status: "short", distanceM: first.distanceM, otherPair: null, anomaliesM };
    return { pair, status: "cross-short", distanceM: first.distanceM, otherPair: PIN_PAIR_OF[pinOf(near, first.partner)], anomaliesM };
  });
}

/** Une broche du schéma de câblage, vue depuis l'extrémité testée (testeur et boîtier distant). */
export interface WiremapEntry {
  readonly pin: Pin;
  /** Broche d'arrivée à l'autre extrémité (null si le conducteur est coupé). */
  readonly farPin: Pin | null;
  /** Broche d'arrivée attendue d'après les brochages déclarés du câble. */
  readonly expectedFarPin: Pin;
  readonly status: "ok" | "open" | "short";
  /** Broches de l'extrémité testée reliées à celle-ci par un court-circuit. */
  readonly shortedWith: readonly Pin[];
}

export function wiremap(model: CableModel, fromEnd: 0 | 1): WiremapEntry[] {
  const near = model.terminations[fromEnd];
  const far = model.terminations[fromEnd === 0 ? 1 : 0];
  const declaredNear = model.declared[fromEnd];
  const declaredFar = model.declared[fromEnd === 0 ? 1 : 0];
  return ([1, 2, 3, 4, 5, 6, 7, 8] as const).map((pin) => {
    const k = conductorAt(model, fromEnd, pin);
    const shorted = shortedWith(model, k)
      .map((other) => pinOf(near, other))
      .sort((a, b) => a - b);
    const cut = isCut(model, k);
    return {
      pin,
      farPin: cut ? null : pinOf(far, k),
      expectedFarPin: pinOf(declaredFar, declaredNear[pin - 1] ?? 0),
      status: shorted.length > 0 ? "short" : cut ? "open" : "ok",
      shortedWith: shorted,
    };
  });
}

/**
 * Le modèle utilise les paires 1-2 et 3-6 pour les classes 0 à 4,
 * et ajoute 4-5 et 7-8 pour les classes 5 à 8. Chaque paire utilisée
 * garde un conducteur continu. Un court-circuit entre polarités
 * opposées sur le même circuit d’alimentation l’invalide.
 */
export function powerPairsIntact(model: CableModel, sourceEnd: 0 | 1, fourPairs = false): boolean {
  const intact = (plusPins: readonly [Pin, Pin], minusPins: readonly [Pin, Pin]) => {
    const plus = plusPins.map((pin) => conductorAt(model, sourceEnd, pin));
    const minus = minusPins.map((pin) => conductorAt(model, sourceEnd, pin));
    if (plus.every((k) => isCut(model, k)) || minus.every((k) => isCut(model, k))) return false;
    return !plus.some((k) => shortedWith(model, k).some((other) => minus.includes(other)));
  };
  return intact([1, 2], [3, 6]) && (!fourPairs || intact([4, 5], [7, 8]));
}

const worstCategory = (categories: readonly CopperCategory[]): CopperCategory =>
  categories.reduce((worst, category) => (CATEGORY_RANK[category] < CATEGORY_RANK[worst] ? category : worst), categories[0] ?? "5e");

/**
 * Modèle d'une chaîne de câbles : les conducteurs sont suivis de tronçon en
 * tronçon (prises traversées broche à broche) ; coupures, courts-circuits et
 * écrasements sont placés à leur distance depuis la première extrémité de la
 * chaîne. Un seul tronçon donne le modèle de son câble.
 */
export function composeCable(parts: readonly { readonly model: CableModel; readonly reversed: boolean }[]): CableModel {
  const [only] = parts;
  if (parts.length === 1 && only && !only.reversed) return only.model;
  const pins = [0, 1, 2, 3, 4, 5, 6, 7];
  /** Conducteur du tronçon s porté par le chemin p (p = broche p + 1 à la première extrémité). */
  const follow = (declared: boolean) => {
    const conductors: number[][] = [];
    let current = pins.map((p) => p + 1);
    for (const { model, reversed } of parts) {
      const source = declared ? model.declared : model.terminations;
      const near = source[reversed ? 1 : 0];
      const far = source[reversed ? 0 : 1];
      const own = current.map((pin) => near[pin - 1] ?? 0);
      conductors.push(own);
      current = own.map((k) => far.indexOf(k) + 1);
    }
    const last: number[] = new Array<number>(8).fill(0);
    current.forEach((pin, p) => {
      last[pin - 1] = p;
    });
    return { conductors, last };
  };
  const actual = follow(false);
  const declared = follow(true);
  const pathOf = (s: number, k: number) => actual.conductors[s]?.indexOf(k) ?? -1;
  const cuts: { conductors: number[]; positionM: number }[] = [];
  const shorts: { joins: (readonly [number, number])[]; positionM: number }[] = [];
  const crushes: number[] = [];
  let offset = 0;
  parts.forEach(({ model, reversed }, s) => {
    const length = model.copper.length;
    const at = (position: number) => offset + (reversed ? length - position : position);
    for (const cut of model.cuts) cuts.push({ conductors: cut.conductors.map((k) => pathOf(s, k)), positionM: at(cut.positionM) });
    for (const short of model.shorts) shorts.push({ joins: short.joins.map(([x, y]) => [pathOf(s, x), pathOf(s, y)] as const), positionM: at(short.positionM) });
    for (const crush of model.crushes) crushes.push(at(crush));
    offset += length;
  });
  const firstPart = parts[0];
  const lastPart = parts[parts.length - 1];
  const sections = parts.flatMap(({ model, reversed }) => (reversed ? [...model.sections].reverse() : model.sections));
  return {
    copper: {
      category: worstCategory(sections.map((section) => section.category)),
      shielding: firstPart?.model.copper.shielding ?? "U/UTP",
      ends: [
        firstPart ? firstPart.model.copper.ends[firstPart.reversed ? 1 : 0] : "T568B",
        lastPart ? lastPart.model.copper.ends[lastPart.reversed ? 0 : 1] : "T568B",
      ],
      length: offset,
    },
    sections,
    pairLabels: pins.map((p) => parts.map(({ model }, s) => model.pairLabels[actual.conductors[s]?.[p] ?? 0] ?? "").join("|")),
    terminations: [pins, actual.last],
    declared: [pins, declared.last],
    cuts,
    shorts,
    crushes: crushes.sort((a, b) => a - b),
  };
}

/** Modèle d'une chaîne de câbles du document, chaque tronçon avec ses défauts. */
export function chainCableModel(doc: NfgDocument, chain: CopperChain): CableModel | null {
  const parts: { model: CableModel; reversed: boolean }[] = [];
  for (const { link, reversed } of chain.segments) {
    const model = linkCableModel(doc, link);
    if (!model) return null;
    parts.push({ model, reversed });
  }
  return composeCable(parts);
}
