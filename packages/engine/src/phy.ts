import { cableSupports, commonSpeeds, crossingResolved, isCrossover, type Copper, type CopperProfile, type EthernetSpeed } from "@netforge/project";

/**
 * Couche physique d'un câble cuivre (v34), figée pour une exécution : établie
 * une fois au démarrage d'après le câble et les profils des deux ports
 * (docs/protocols/cuivre.md). Aucune part de hasard.
 * - « ok » : plus haut débit commun aux deux ports ;
 * - « limited » : débit inférieur, le câble ne remplit pas les conditions des débits supérieurs ;
 * - « out-of-spec » : aucun débit dont le câble remplit les conditions ; plus bas débit commun, hors spécification ;
 * - « no-link » : aucun lien.
 */
export type PhyStatus = "ok" | "limited" | "out-of-spec" | "no-link";

/** Cause d'un lien limité, hors spécification ou absent. */
export type PhyReason = "crossing" | "no-common-speed" | "cable";

export interface PhyLink {
  readonly status: PhyStatus;
  /** Débit établi (null sans lien). */
  readonly speedMbps: EthernetSpeed | null;
  /** Plus haut débit commun aux deux ports (null s'il n'y en a aucun). */
  readonly maxSpeedMbps: EthernetSpeed | null;
  readonly reason: PhyReason | null;
  /** Câble croisé (brochages différents aux deux extrémités). */
  readonly crossover: boolean;
  /** Croisement assuré par un port à croisement automatique. */
  readonly autoMdix: boolean;
}

/** Lien sans profil cuivre (cas défensif) : établi au débit le plus bas des deux ports. */
export function unprofiledPhy(speedMbps: number): PhyLink {
  return { status: "ok", speedMbps: speedMbps as EthernetSpeed, maxSpeedMbps: speedMbps as EthernetSpeed, reason: null, crossover: false, autoMdix: false };
}

/**
 * Établissement du lien :
 * 1. sans croisement automatique, un nombre impair de croisements est nécessaire, sinon aucun lien ;
 * 2. le lien prend le plus haut débit commun dont le câble remplit les conditions (catégorie, longueur) ;
 * 3. si aucun ne les remplit : aucun lien si l'un des ports a le profil « no-link », sinon le plus bas
 *    débit commun, signalé hors spécification.
 */
export function resolvePhy(copper: Copper, a: CopperProfile, b: CopperProfile): PhyLink {
  const crossover = isCrossover(copper);
  const autoMdix = a.autoMdix || b.autoMdix;
  const speeds = commonSpeeds(a, b);
  const maxSpeedMbps = speeds[0] ?? null;
  const base = { maxSpeedMbps, crossover, autoMdix };
  if (maxSpeedMbps === null) return { ...base, status: "no-link", speedMbps: null, reason: "no-common-speed" };
  if (!crossingResolved(copper, a, b)) return { ...base, status: "no-link", speedMbps: null, reason: "crossing" };
  const supported = speeds.find((speed) => cableSupports(copper, speed));
  if (supported !== undefined) return { ...base, status: supported === maxSpeedMbps ? "ok" : "limited", speedMbps: supported, reason: supported === maxSpeedMbps ? null : "cable" };
  if (a.outOfSpec === "no-link" || b.outOfSpec === "no-link") return { ...base, status: "no-link", speedMbps: null, reason: "cable" };
  return { ...base, status: "out-of-spec", speedMbps: speeds[speeds.length - 1] ?? maxSpeedMbps, reason: "cable" };
}
