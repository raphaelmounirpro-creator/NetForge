import type { PhoneView, TraceParams } from "@netforge/engine";
import { fill, messages } from "./index";

/** Textes de la qualité de la voix et du générateur de trafic (v42) : score simulé, hypothèses, traces. */
const q = messages.quality;

/** Nombre à la française, une décimale : « 146,8 ». */
const decimal = (value: number, digits = 1) => value.toFixed(digits).replace(".", ",");

/** Appréciation d'un facteur R d'après le guide provisoire de l'UIT-T G.107 (tableau B.1). */
export function verdictText(r: number): string {
  const floor = ([90, 80, 70, 60, 50] as const).find((limit) => r >= limit) ?? 0;
  return q.verdicts[floor];
}

const num = (value: unknown) => (typeof value === "number" ? value : null);

/** Valeurs des gabarits « rtp.* », « traffic.* » et « eth.queue-drop ». */
export function qualityValues(params: TraceParams): Record<string, string> {
  const values: Record<string, string> = {};
  const fields: ReadonlyArray<readonly [string, string, number]> = [
    ["lossPercent", "lossText", 1],
    ["delayMs", "delayText", 1],
    ["jitterMs", "jitterText", 1],
    ["r", "rText", 1],
    ["mos", "mosText", 2],
    ["taMs", "taText", 1],
    ["idd", "iddText", 1],
    ["ieEff", "ieEffText", 1],
    ["rateMbps", "rateText", 1],
    ["seconds", "secondsText", 1],
  ];
  for (const [key, target, digits] of fields) {
    const value = num(params[key]);
    if (value !== null) values[target] = decimal(value, digits);
  }
  const r = num(params["r"]);
  if (r !== null) values["verdictText"] = verdictText(r);
  return values;
}

/** Qualité du dernier flux reçu, pour le panneau du téléphone et « show sip ». */
export function qualityLines(quality: NonNullable<PhoneView["quality"]>): string[] {
  return [
    q.title,
    fill(q.summary, { received: quality.received, sent: quality.sent, loss: decimal(quality.lossPercent), delay: decimal(quality.delayMs), jitter: decimal(quality.jitterMs) }),
    fill(q.score, { r: decimal(quality.r), mos: decimal(quality.mos, 2), verdict: verdictText(quality.r) }),
  ];
}

/** Hypothèses et sources du score, affichées avec lui. */
export function qualityHypotheses(): readonly string[] {
  return q.hypotheses;
}
