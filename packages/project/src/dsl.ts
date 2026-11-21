import { getModel, type DeviceModelId } from "./catalog.js";
import type { Line } from "./schema.js";

/**
 * Lignes téléphoniques et xDSL (v39). Une ligne est une paire de cuivre
 * téléphonique faite de tronçons en 4/10 mm et en 6/10 mm. Les valeurs ci-dessous
 * viennent de la page Wikipédia « ADSL » (français), consultée le 2026-11-21,
 * qui cite la base de données d'Ariase (novembre 2009) ; ce sont des estimations,
 * pas des mesures (docs/protocols/xdsl.md).
 */

/** Affaiblissement linéique approximatif d'une paire téléphonique (dB/km) selon le diamètre des conducteurs. */
export const LINE_ATTENUATION_DB_PER_KM = { "0.4": 15, "0.6": 10.5 } as const;

/** Longueur maximale d'un tronçon de ligne (m). */
export const LINE_MAX_SECTION_M = 8000;

/** Technologies xDSL modélisées : ADSL2+ (G.992.5) et VDSL2 profil 17a (G.993.2). */
export type DslTechnology = "adsl2+" | "vdsl2";

/** Affaiblissement estimé d'une ligne (dB) : somme des tronçons, chacun selon son diamètre. */
export function lineAttenuationDb(line: Line): number {
  return (line.length04 * LINE_ATTENUATION_DB_PER_KM["0.4"] + line.length06 * LINE_ATTENUATION_DB_PER_KM["0.6"]) / 1000;
}

/** Longueur totale d'une ligne (m). */
export const lineLength = (line: Line): number => line.length04 + line.length06;

/** Ligne par défaut d'un nouveau raccordement : 1 km en 4/10 mm. */
export const DEFAULT_LINE: Line = { length04: 1000, length06: 0 };

/** Technologie d'un DSLAM, ou technologies acceptées par un modem (null : pas d'équipement DSL). */
export function dslTechnologyOf(modelId: DeviceModelId): DslTechnology | null {
  return getModel(modelId).dsl?.technology ?? null;
}
