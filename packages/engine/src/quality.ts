/**
 * Score de qualité de la voix (v42), explicitement simulé : modèle E de la
 * recommandation UIT-T G.107 (06/2015, téléchargée sur itu.int le
 * 2026-11-21), simplifié par NetForge. Seuls varient le retard absolu Ta
 * (terme Idd, équations 7-27 et 7-28) et les pertes de paquets (terme Ie-eff,
 * équation 7-29) ; tous les autres paramètres gardent leurs valeurs par
 * défaut (tableau 3), qui donnent R = 93,2. Hypothèses et limites :
 * docs/protocols/voix-qualite.md.
 */

/** Facteur R avec tous les paramètres par défaut (G.107 §7.7). */
export const EMODEL_DEFAULT_R = 93.2;
/** Sensibilité au retard sT et retard minimal perceptible mT (ms), valeurs par défaut (G.107, tableau 3). */
export const EMODEL_ST = 1;
export const EMODEL_MT_MS = 100;
/** Facteur de dégradation de l'équipement Ie, robustesse aux pertes Bpl, rapport de rafales BurstR (défauts du tableau 3). */
export const EMODEL_IE = 0;
export const EMODEL_BPL = 4.3;
export const EMODEL_BURST_R = 1;
/** Durée d'un paquet G.711 (ms), RFC 3551 : ajoutée au retard réseau pour estimer Ta (hypothèse NetForge, sans tampon de gigue). */
export const PACKETIZATION_MS = 20;

/** Terme Idd (équations 7-27, 7-28) : nul jusqu'à mT, puis croissant avec le retard absolu Ta (ms). */
export function delayImpairment(taMs: number): number {
  if (taMs <= EMODEL_MT_MS) return 0;
  const x = Math.log10(taMs / EMODEL_MT_MS) / Math.log10(2);
  const p = 6 * EMODEL_ST;
  return 25 * ((1 + x ** p) ** (1 / p) - 3 * (1 + (x / 3) ** p) ** (1 / p) + 2);
}

/** Terme Ie-eff (équation 7-29) pour un taux de pertes Ppl (en %). */
export function lossImpairment(lossPercent: number): number {
  return EMODEL_IE + ((95 - EMODEL_IE) * lossPercent) / (lossPercent / EMODEL_BURST_R + EMODEL_BPL);
}

/**
 * Note d'opinion moyenne estimée (MOS_CQE) à partir de R (annexe B, équation B-4), bornée à 1 : l'équation descend
 * légèrement sous 1 pour R < 6,5 (domaine d'inversion de l'appendice I), hors de l'échelle de 1 à 5.
 */
export function mosFromR(r: number): number {
  if (r <= 0) return 1;
  if (r >= 100) return 4.5;
  return Math.max(1, 1 + 0.035 * r + r * (r - 60) * (100 - r) * 7e-6);
}

export interface VoiceScore {
  /** Retard absolu estimé Ta (ms) : retard réseau moyen mesuré + mise en paquets. */
  readonly taMs: number;
  readonly idd: number;
  readonly ieEff: number;
  readonly r: number;
  readonly mos: number;
}

/** Score simulé d'un flux : retard réseau moyen (ms) et pertes (%) mesurés par le simulateur. */
export function voiceScore(networkDelayMs: number, lossPercent: number): VoiceScore {
  const taMs = networkDelayMs + PACKETIZATION_MS;
  const idd = delayImpairment(taMs);
  const ieEff = lossImpairment(lossPercent);
  const r = EMODEL_DEFAULT_R - idd - ieEff;
  return { taMs, idd, ieEff, r, mos: mosFromR(r) };
}
