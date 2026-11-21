import { lineAttenuationDb, type DslTechnology, type Fault, type Line } from "@netforge/project";

/**
 * Estimation du débit synchronisé xDSL (v39) d'après l'affaiblissement de la
 * ligne. Sources et hypothèses : docs/protocols/xdsl.md. C'est une estimation
 * affichée comme telle, jamais une mesure ; aucune part de hasard.
 */

/**
 * Débit descendant ADSL2+ estimé selon l'affaiblissement (dB → Mbit/s), d'après le tableau de la
 * page Wikipédia « ADSL » (français), consultée le 2026-11-21, qui cite la base d'Ariase (novembre 2009).
 */
export const ADSL2_PLUS_DOWNSTREAM: readonly (readonly [number, number])[] = [
  [4.1, 19.4],
  [8.4, 18.7],
  [12.5, 18.2],
  [15.5, 16.6],
  [20.3, 14.2],
  [29.7, 11.3],
  [39.6, 7.4],
  [47.6, 5.4],
  [53.0, 4.3],
  [60.8, 3.0],
];

/** Au-delà du dernier point du tableau, la ligne ne se synchronise pas (hypothèse NetForge prudente). */
export const ADSL_MAX_ATTENUATION_DB = 60.8;

/** Débit montant ADSL et ADSL2+ : 1 024 kbit/s au plus (même page, structure des mots-codes Reed-Solomon). */
export const ADSL_UPSTREAM_MAX_MBPS = 1.024;
/** Débit montant typique minimal en France : 128 kbit/s (même page). */
export const ADSL_UPSTREAM_MIN_MBPS = 0.128;

/**
 * Repères VDSL2 profil 17a (page Wikipédia « VDSL2 », français, consultée le 2026-11-21) :
 * 100 Mbit/s jusqu'à 500 m ; plus de 30 Mbit/s seulement en dessous d'un kilomètre ; équivalent à
 * l'ADSL2+ à partir de 2 km. Longueurs converties en affaiblissement à 15 dB/km (4/10 mm).
 */
export const VDSL2_ANCHORS = { fullRateDb: 7.5, fullRateMbps: 100, oneKmDb: 15, oneKmMbps: 30, adslEquivalentDb: 30 } as const;
/** Débit montant VDSL2 : un cinquième du descendant (hypothèse NetForge de répartition des bandes, sans source). */
export const VDSL2_UPSTREAM_RATIO = 0.2;

const interpolate = (x: number, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number]) => y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);

/** Débit descendant ADSL2+ (Mbit/s) ou null au-delà du tableau. */
export function adsl2PlusDownstream(attenuationDb: number): number | null {
  const table = ADSL2_PLUS_DOWNSTREAM;
  const first = table[0];
  if (!first) return null;
  if (attenuationDb <= first[0]) return first[1];
  if (attenuationDb > ADSL_MAX_ATTENUATION_DB) return null;
  for (let index = 1; index < table.length; index += 1) {
    const previous = table[index - 1];
    const next = table[index];
    if (previous && next && attenuationDb <= next[0]) return interpolate(attenuationDb, previous, next);
  }
  return null;
}

export interface DslSync {
  readonly technology: DslTechnology;
  readonly attenuationDb: number;
  /** Débits synchronisés estimés (Mbit/s). */
  readonly downMbps: number;
  readonly upMbps: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** Débits estimés d'une technologie selon l'affaiblissement ; null si la ligne ne se synchronise pas. */
export function estimateSync(technology: DslTechnology, attenuationDb: number): DslSync | null {
  const adsl = adsl2PlusDownstream(attenuationDb);
  if (adsl === null) return null;
  const adslUp = Math.max(ADSL_UPSTREAM_MIN_MBPS, (ADSL_UPSTREAM_MAX_MBPS * adsl) / (ADSL2_PLUS_DOWNSTREAM[0]?.[1] ?? adsl));
  if (technology === "adsl2+" || attenuationDb >= VDSL2_ANCHORS.adslEquivalentDb) {
    return { technology, attenuationDb, downMbps: round(adsl), upMbps: round(adslUp) };
  }
  const a = VDSL2_ANCHORS;
  const down =
    attenuationDb <= a.fullRateDb
      ? a.fullRateMbps
      : attenuationDb <= a.oneKmDb
        ? interpolate(attenuationDb, [a.fullRateDb, a.fullRateMbps], [a.oneKmDb, a.oneKmMbps])
        : interpolate(attenuationDb, [a.oneKmDb, a.oneKmMbps], [a.adslEquivalentDb, adsl2PlusDownstream(a.adslEquivalentDb) ?? adsl]);
  return { technology, attenuationDb, downMbps: round(down), upMbps: round(down * VDSL2_UPSTREAM_RATIO) };
}

/** Synchronisation d'une ligne : coupure, affaiblissement trop fort, ou débits estimés. */
export type LineSync = { readonly status: "sync"; readonly sync: DslSync } | { readonly status: "cut"; readonly positionM: number } | { readonly status: "too-long"; readonly attenuationDb: number };

/** Synchronisation estimée d'une ligne avec ses défauts (ligne coupée), pour la technologie du DSLAM. */
export function lineSync(technology: DslTechnology, line: Line, faults: readonly Fault[]): LineSync {
  const cut = faults.find((fault) => fault.kind === "line-cut");
  if (cut) return { status: "cut", positionM: cut.positionM ?? 0 };
  const attenuationDb = lineAttenuationDb(line);
  const sync = estimateSync(technology, attenuationDb);
  return sync ? { status: "sync", sync } : { status: "too-long", attenuationDb };
}

