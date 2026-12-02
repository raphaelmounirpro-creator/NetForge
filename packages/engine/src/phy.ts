import { SPEED_REQUIREMENTS, commonSpeeds, type CopperProfile, type DslTechnology, type EthernetSpeed, type Fault, type Fiber, type Line, type ModuleSpec } from "@netforge/project";
import { qualityFailures, type QualityFailure } from "./cable-test.js";
import { pairPaths, type CableModel } from "./wiring.js";
import { lineSync, type DslSync } from "./dsl.js";

/**
 * Couche physique d'un câble cuivre (v34, défauts de paires en v35), figée
 * pour une exécution : établie une fois au démarrage d'après le câble, ses
 * défauts et les profils des deux ports (docs/protocols/cuivre.md). Aucune
 * part de hasard.
 * - « ok » : plus haut débit commun aux deux ports ;
 * - « limited » : débit inférieur (câble hors des conditions des débits supérieurs, ou repli de débit) ;
 * - « out-of-spec » : aucun débit dont le câble remplit les conditions ; plus bas débit commun, hors spécification ;
 * - « no-link » : aucun lien.
 */
export type PhyStatus = "ok" | "limited" | "out-of-spec" | "no-link";

/**
 * Cause d'un lien limité, hors spécification ou absent :
 * - crossing : croisement non résolu (tranche 1) ; no-common-speed : aucun débit commun ;
 * - cable : catégorie, longueur ou atténuation hors des conditions du débit ;
 * - pairs : paire 1-2 ou 3-6 coupée ou en court-circuit (aucune autonégociation) ;
 * - wiring : les paires 1-2 et 3-6 n'arrivent pas sur les paires 1-2 et 3-6 de l'autre extrémité ;
 * - polarity : paire inversée, sans correction de polarité aux deux ports ;
 * - four-pairs : paires 4-5 ou 7-8 inutilisables pour un débit à quatre paires ;
 * - next, return-loss : diaphonie ou réflexions hors des limites du débit ;
 * - incomplete (v36) : chaîne de câbles interrompue sur un panneau ou une prise sans continuité ;
 * - no-module (v38) : emplacement SFP vide ; module-mismatch : modules de types différents aux deux bouts ;
 *   fiber-mode : fibre non admise par le module (multimode/monomode) ; fiber-reach : fibre plus longue que sa portée.
 * - line-cut, line-attenuation, dsl-ends (v39) : ligne coupée, trop affaiblie, ou qui ne relie pas un DSLAM à un modem ;
 * - filtered (v40) : chaîne xDSL arrêtée sur la prise téléphone d'un filtre ADSL (passe-bas : la voix seulement).
 */
export type PhyReason =
  | "crossing"
  | "no-common-speed"
  | "cable"
  | "pairs"
  | "wiring"
  | "polarity"
  | "four-pairs"
  | "next"
  | "return-loss"
  | "incomplete"
  | "no-module"
  | "module-mismatch"
  | "fiber-mode"
  | "fiber-reach"
  | "line-cut"
  | "line-attenuation"
  | "dsl-ends"
  | "serial-no-clock"
  | "filtered";

export type LinkSpeed = EthernetSpeed | 25000 | 40000;

export interface PhyLink {
  readonly docsis?: "no-signal" | "registering" | "refused" | "registered";
  readonly status: PhyStatus;
  /** Débit établi (null sans lien). */
  readonly speedMbps: LinkSpeed | null;
  /** Plus haut débit commun aux deux ports (null s'il n'y en a aucun). */
  readonly maxSpeedMbps: LinkSpeed | null;
  readonly reason: PhyReason | null;
  /** Câble croisé : la paire 1-2 d'une extrémité arrive sur la paire 3-6 de l'autre. */
  readonly crossover: boolean;
  /** Croisement assuré par un port à croisement automatique. */
  readonly autoMdix: boolean;
  /**
   * Débits propres à chaque sens (Mbit/s), pour une ligne xDSL synchronisée (v39) : émission depuis
   * l'extrémité 0 et depuis l'extrémité 1 du lien ; absent pour un lien symétrique.
   */
  readonly rates?: { readonly fromEnd0: number; readonly fromEnd1: number };
  /** Synchronisation xDSL estimée (technologie, affaiblissement, débits descendant et montant). */
  readonly dsl?: DslSync;
  /** Câble de ligne qui ne porte que la voix (v40) : aucun débit, état de la paire seulement. */
  readonly voice?: true;
}

/** Câble de ligne qui ne porte que la voix (v40) : paire continue. */
export const VOICE_PHY: PhyLink = { status: "ok", speedMbps: null, maxSpeedMbps: null, reason: null, crossover: false, autoMdix: false, voice: true };
/** Câble de ligne vocale coupé par le formateur (v40). */
export const VOICE_CUT_PHY: PhyLink = { status: "no-link", speedMbps: null, maxSpeedMbps: null, reason: "line-cut", crossover: false, autoMdix: false, voice: true };

/** Câble d'une chaîne qui ne relie pas deux ports actifs (v36) : aucun lien. */
export const INCOMPLETE_PHY: PhyLink = { status: "no-link", speedMbps: null, maxSpeedMbps: null, reason: "incomplete", crossover: false, autoMdix: false };

/** Lien sans profil cuivre (cas défensif) : établi au débit le plus bas des deux ports. */
export function unprofiledPhy(speedMbps: number): PhyLink {
  return { status: "ok", speedMbps: speedMbps as EthernetSpeed, maxSpeedMbps: speedMbps as EthernetSpeed, reason: null, crossover: false, autoMdix: false };
}

const QUALITY_ORDER: readonly QualityFailure[] = ["cable", "next", "return-loss"];
const qualityReason = (failures: readonly QualityFailure[]): PhyReason => QUALITY_ORDER.find((item) => failures.includes(item)) ?? "cable";

/**
 * Établissement du lien :
 * 1. l'autonégociation passe par les paires 1-2 et 3-6 : intactes, arrivant sur les paires 1-2 et 3-6
 *    de l'autre extrémité ; sans croisement automatique, un nombre impair de croisements ; une paire
 *    inversée exige la correction de polarité aux deux ports. Sinon, aucun lien ;
 * 2. les débits à quatre paires exigent aussi les paires 4-5 et 7-8 intactes, chacune arrivant sur une
 *    paire (l'ordre des paires et leur polarité sont corrigés par le récepteur). Sinon, si le plus haut
 *    débit commun est à quatre paires, le lien n'existe que si l'un des ports se replie (repli de débit) ;
 * 3. le lien prend le plus haut débit restant dont le câble remplit les conditions (catégorie, longueur,
 *    atténuation, NEXT, return loss) ;
 * 4. si aucun ne les remplit : aucun lien si l'un des ports a le profil « no-link », sinon le plus bas
 *    débit restant, signalé hors spécification.
 */
export function resolvePhy(model: CableModel, a: CopperProfile, b: CopperProfile): PhyLink {
  const paths = pairPaths(model, 0);
  const path = (pair: "1-2" | "3-6") => paths.find((item) => item.pair === pair);
  const first = path("1-2");
  const second = path("3-6");
  const crossover = first?.farPair === "3-6";
  const autoMdix = a.autoMdix || b.autoMdix;
  const speeds = commonSpeeds(a, b);
  const maxSpeedMbps = speeds[0] ?? null;
  const base = { maxSpeedMbps, crossover, autoMdix };
  const none = (reason: PhyReason): PhyLink => ({ ...base, status: "no-link", speedMbps: null, reason });
  if (maxSpeedMbps === null) return none("no-common-speed");
  if (!first || !second || !first.intact || !second.intact) return none("pairs");
  const landing = [first.farPair, second.farPair];
  if (!landing.every((pair) => pair === "1-2" || pair === "3-6") || first.farPair === second.farPair) return none("wiring");
  const crossings = (crossover ? 1 : 0) + (a.mdi === "mdi-x" ? 1 : 0) + (b.mdi === "mdi-x" ? 1 : 0);
  if (!autoMdix && crossings % 2 === 0) return none("crossing");
  const polarity = a.autoPolarity && b.autoPolarity;
  if ((first.reversed || second.reversed) && !polarity) return none("polarity");

  const fourPairs = paths.every((item) => item.intact && item.farPair !== null && (polarity || !item.reversed));
  const fourPairSpeed = (speed: EthernetSpeed) => SPEED_REQUIREMENTS[speed].pairs === 4;
  if (!fourPairs && fourPairSpeed(maxSpeedMbps) && !a.downshift && !b.downshift) return none("four-pairs");
  const usable = fourPairs ? speeds : speeds.filter((speed) => !fourPairSpeed(speed));
  const lowest = usable[usable.length - 1];
  if (lowest === undefined) return none("four-pairs");

  const failures = new Map(usable.map((speed) => [speed, qualityFailures(model, speed)]));
  const supported = usable.find((speed) => failures.get(speed)?.length === 0);
  if (supported !== undefined) {
    if (supported === maxSpeedMbps) return { ...base, status: "ok", speedMbps: supported, reason: null };
    return { ...base, status: "limited", speedMbps: supported, reason: fourPairs ? qualityReason(failures.get(maxSpeedMbps) ?? []) : "four-pairs" };
  }
  const reason = qualityReason(failures.get(lowest) ?? []);
  if (a.outOfSpec === "no-link" || b.outOfSpec === "no-link") return none(reason);
  return { ...base, status: "out-of-spec", speedMbps: lowest, reason };
}

/**
 * Lien Ethernet optique entre deux modules (v38), établi au démarrage ou au
 * remplacement d'un module : les deux modules doivent être du même type de port
 * optique (même norme, même longueur d'onde), la fibre admise par ce type et
 * pas plus longue que sa portée. Sinon, aucun lien, cause expliquée.
 */
export function resolveOpticalPhy(a: ModuleSpec | null, b: ModuleSpec | null, fiber: Fiber): PhyLink {
  const none = (reason: PhyReason, max: LinkSpeed | null = null): PhyLink => ({ status: "no-link", speedMbps: null, maxSpeedMbps: max, reason, crossover: false, autoMdix: false });
  if (a?.kind !== "optical" || b?.kind !== "optical") return none("no-module");
  if (a.standard !== b.standard) return none("module-mismatch");
  const reach = a.reachM[fiber.type];
  if (reach === undefined) return none("fiber-mode", a.speedMbps);
  if (fiber.length > reach) return none("fiber-reach", a.speedMbps);
  return { status: "ok", speedMbps: a.speedMbps, maxSpeedMbps: a.speedMbps, reason: null, crossover: false, autoMdix: false };
}

/**
 * Ligne téléphonique entre un DSLAM et un modem (v39) : synchronisation estimée
 * pour la technologie du DSLAM (VDSL2 seulement si le modem la prend aussi en
 * charge). Le sens descendant va du DSLAM au modem. Ligne coupée ou trop
 * affaiblie : aucune synchronisation, cause expliquée.
 */
export function resolveLinePhy(
  ends: readonly [{ readonly role: "dslam" | "modem" | null; readonly technology: DslTechnology | null }, { readonly role: "dslam" | "modem" | null; readonly technology: DslTechnology | null }],
  line: Line,
  faults: readonly Fault[],
): PhyLink {
  const none = (reason: PhyReason): PhyLink => ({ status: "no-link", speedMbps: null, maxSpeedMbps: null, reason, crossover: false, autoMdix: false });
  const [a, b] = ends;
  const dslamEnd = a.role === "dslam" ? 0 : b.role === "dslam" ? 1 : null;
  const dslam = dslamEnd === 0 ? a : b;
  const modem = dslamEnd === 0 ? b : a;
  if (dslamEnd === null || modem.role !== "modem") return none("dsl-ends");
  const technology: DslTechnology = dslam.technology === "vdsl2" && modem.technology === "vdsl2" ? "vdsl2" : "adsl2+";
  const state = lineSync(technology, line, faults);
  if (state.status === "cut") return none("line-cut");
  if (state.status === "too-long") return none("line-attenuation");
  const { downMbps, upMbps } = state.sync;
  return {
    status: "ok",
    speedMbps: null,
    maxSpeedMbps: null,
    reason: null,
    crossover: false,
    autoMdix: false,
    rates: dslamEnd === 0 ? { fromEnd0: downMbps, fromEnd1: upMbps } : { fromEnd0: upMbps, fromEnd1: downMbps },
    dsl: state.sync,
  };
}
