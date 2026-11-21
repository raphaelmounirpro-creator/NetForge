import {
  ADSL2_PLUS_DOWNSTREAM,
  ADSL_MAX_ATTENUATION_DB,
  ADSL_UPSTREAM_MAX_MBPS,
  ADSL_UPSTREAM_MIN_MBPS,
  estimateSync,
  lineSync,
  VDSL2_ANCHORS,
  VDSL2_UPSTREAM_RATIO,
  type PhyLink,
  type TraceParams,
} from "@netforge/engine";
import { getModel, LINE_ATTENUATION_DB_PER_KM, lineAttenuationDb, lineLength, type DslTechnology, type Line, type NfgDocument } from "@netforge/project";
import { fill, messages } from "./index";

/** Textes de l'accès xDSL : estimation de la ligne, hypothèses, voyants, traces et console. */
const d = messages.dsl;

/** Nombre à la française, une décimale : « 16,6 ». */
const decimal = (value: number) => value.toFixed(1).replace(".", ",");
/** Longueur en mètres, séparateur de milliers : « 1 038 m ». */
export const meters = (value: number) => `${Math.round(value).toLocaleString("fr-FR")} m`;

function isTechnology(value: unknown): value is DslTechnology {
  return value === "adsl2+" || value === "vdsl2";
}

/** Estimation des deux technologies pour une ligne : affaiblissement et débits, ou absence de synchronisation. */
export function lineEstimateLines(line: Line): string[] {
  const attenuation = lineAttenuationDb(line);
  const lines = [fill(d.estimate.attenuation, { attenuation: decimal(attenuation), length: meters(lineLength(line)) })];
  for (const technology of ["adsl2+", "vdsl2"] as const) {
    const sync = estimateSync(technology, attenuation);
    lines.push(
      sync
        ? fill(d.estimate.rates, { technology: d.technologies[technology], down: decimal(sync.downMbps), up: decimal(sync.upMbps) })
        : fill(d.estimate.noSync, { technology: d.technologies[technology], max: decimal(ADSL_MAX_ATTENUATION_DB) }),
    );
  }
  return lines;
}

/** Hypothèses de l'estimation, affichées avec elle. */
export function hypothesesLines(): string[] {
  const h = d.hypotheses;
  const [first] = ADSL2_PLUS_DOWNSTREAM;
  return [
    fill(h.attenuation, { coefficient04: decimal(LINE_ATTENUATION_DB_PER_KM["0.4"]), coefficient06: decimal(LINE_ATTENUATION_DB_PER_KM["0.6"]) }),
    fill(h.adsl, { points: ADSL2_PLUS_DOWNSTREAM.map(([db, rate]) => `${decimal(db)} dB → ${decimal(rate)}`).join(" ; "), max: decimal(ADSL_MAX_ATTENUATION_DB) }),
    fill(h.adslUp, { max: Math.round(ADSL_UPSTREAM_MAX_MBPS * 1000).toLocaleString("fr-FR"), min: String(Math.round(ADSL_UPSTREAM_MIN_MBPS * 1000)), best: decimal(first?.[1] ?? 0) }),
    fill(h.vdsl, { full: VDSL2_ANCHORS.fullRateMbps, fullDb: decimal(VDSL2_ANCHORS.fullRateDb), km: VDSL2_ANCHORS.oneKmMbps, kmDb: decimal(VDSL2_ANCHORS.oneKmDb), adslDb: decimal(VDSL2_ANCHORS.adslEquivalentDb) }),
    fill(h.vdslUp, { percent: String(Math.round(VDSL2_UPSTREAM_RATIO * 100)) }),
    h.estimate,
  ];
}

/** Voyant d'une ligne synchronisée : « VDSL2 30,0 ↓ 6,0 ↑ Mbit/s ». */
export function dslLedText(phy: PhyLink): string | null {
  return phy.dsl ? fill(d.led, { technology: d.technologies[phy.dsl.technology], down: decimal(phy.dsl.downMbps), up: decimal(phy.dsl.upMbps) }) : null;
}

/** Débit compact du canevas : entier à partir de 10 Mbit/s, une décimale en dessous, sans « ,0 ». */
const compact = (value: number) => (value >= 10 ? String(Math.round(value)) : decimal(value).replace(/,0$/, ""));

/** Libellé court sur le canevas : « 30/6M », « 6/0,3M ». */
export function dslLedShort(phy: PhyLink): string | null {
  return phy.dsl ? fill(d.ledShort, { down: compact(phy.dsl.downMbps), up: compact(phy.dsl.upMbps) }) : null;
}

/** Valeurs du gabarit « dsl.sync ». */
export function dslTraceValues(params: TraceParams): Record<string, string> {
  const values: Record<string, string> = {};
  if (isTechnology(params["technology"])) values["technologyText"] = d.technologies[params["technology"]];
  for (const key of ["attenuationDb", "downMbps", "upMbps"] as const) {
    const value = params[key];
    if (typeof value === "number") values[key] = decimal(value);
  }
  return values;
}

/** Commande « show dsl » : chaque ligne de l'équipement, synchronisation estimée d'après le document. */
export function showDsl(doc: NfgDocument, deviceId: string): string[] {
  const device = doc.topology.devices.find((item) => item.id === deviceId);
  if (!device) return [];
  const lines = doc.topology.links.filter((link) => link.line !== null && link.endpoints.some((end) => end.deviceId === deviceId));
  if (lines.length === 0) return [d.console.none];
  return lines.flatMap((link) => {
    if (!link.line) return [];
    const own = link.endpoints.find((end) => end.deviceId === deviceId) ?? link.endpoints[0];
    const other = link.endpoints.find((end) => end !== own) ?? link.endpoints[1];
    const otherDevice = doc.topology.devices.find((item) => item.id === other.deviceId);
    const models = [device.model, otherDevice?.model].map((model) => (model ? getModel(model).dsl : undefined));
    const dslam = models.find((item) => item?.role === "dslam");
    const head = fill(d.console.line, { port: own.portId, device: otherDevice?.name ?? other.deviceId, peer: other.portId, length: meters(lineLength(link.line)), attenuation: decimal(lineAttenuationDb(link.line)) });
    if (!dslam || !models.some((item) => item?.role === "modem")) return [head, d.console.notDsl];
    const technology: DslTechnology = dslam.technology === "vdsl2" && models.every((item) => item?.technology === "vdsl2") ? "vdsl2" : "adsl2+";
    const state = lineSync(technology, link.line, doc.faults.filter((fault) => fault.kind === "line-cut" && fault.target.kind === "link" && fault.target.linkId === link.id));
    if (state.status === "cut") return [head, d.console.cut];
    if (state.status === "too-long") return [head, fill(d.console.tooLong, { technology: d.technologies[technology] })];
    return [head, fill(d.console.sync, { technology: d.technologies[technology], down: decimal(state.sync.downMbps), up: decimal(state.sync.upMbps) })];
  }).concat(d.console.note);
}

