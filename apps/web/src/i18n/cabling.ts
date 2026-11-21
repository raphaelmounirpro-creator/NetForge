import {
  CATEGORY_MODEL,
  CRUSHED_RETURN_LOSS_DB,
  NEXT_CAP_DB,
  RETURN_LOSS_CAP_DB,
  SPLIT_PAIR_NEXT_DB,
  portCableDiagnostics,
  type CableCheck,
  type CableTestReport,
  type TdrPair,
  type WiremapEntry,
  type WiringFinding,
} from "@netforge/engine";
import { isCopperFault, type Fault, type Link, type NfgDocument } from "@netforge/project";
import { formatMeters } from "./copper";
import { fill, messages } from "./index";

/** Textes de la vue Câblage : câbles, défauts du formateur, testeur et diagnostic de la console. */
const c = messages.cabling;
const t = c.tester;

const deviceName = (doc: NfgDocument, deviceId: string) => doc.topology.devices.find((device) => device.id === deviceId)?.name ?? deviceId;

/** Port, avec son étiquette s'il en a une : « PP1 p12 (B1-12) ». */
export function portText(doc: NfgDocument, point: { readonly deviceId: string; readonly portId: string }): string {
  const label = doc.topology.devices.find((device) => device.id === point.deviceId)?.portLabels[point.portId];
  const port = label === undefined ? point.portId : fill(c.portWithLabel, { port: point.portId, label });
  return fill(t.endOption, { device: deviceName(doc, point.deviceId), port });
}

/** Extrémité d'un lien : « SW1 ge1 ». */
export function endLabel(doc: NfgDocument, link: Link, end: 0 | 1): string {
  return portText(doc, link.endpoints[end]);
}

/** Câble : « PC1 eth0 ↔ SW1 ge1 ». */
export function cableLabel(doc: NfgDocument, link: Link): string {
  return fill(c.cableLine, { a: endLabel(doc, link, 0), b: endLabel(doc, link, 1) });
}

/** Nombre décimal à la française, une décimale : « 3,8 ». */
export function formatDecimal(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

const formatDb = (value: number) => fill(t.dB, { value: formatDecimal(value) });
/** Distance au dixième de mètre : « 12 m », « 7,5 m ». */
export const formatDistance = (meters: number) => formatMeters(Number(meters.toFixed(1)));

/** Défaut injecté (formateur) : type, paires, extrémité ou position depuis la première extrémité. */
export function copperFaultText(doc: NfgDocument, fault: Fault): string {
  const target = fault.target;
  const link = target.kind === "link" ? doc.topology.links.find((item) => item.id === target.linkId) : undefined;
  if (!link || !isCopperFault(fault.kind)) return fault.kind;
  const key = fault.kind === "pair-short" && fault.otherPair !== null ? "pair-cross-short" : fault.kind;
  return fill(c.faultLines[key], {
    pair: fault.pair ? c.pairs[fault.pair] : "",
    other: fault.otherPair ? c.pairs[fault.otherPair] : "",
    position: fault.positionM === null ? "" : formatDistance(fault.positionM),
    device: endLabel(doc, link, fault.end ?? 0),
  });
}

/** Constat du testeur (symptôme mesuré, jamais le nom de la panne injectée). */
export function findingText(finding: WiringFinding): string {
  switch (finding.kind) {
    case "open":
    case "short":
      return fill(t.findings[finding.kind], { pair: finding.pair, distance: formatDistance(finding.distanceM) });
    case "cross-short":
      return fill(t.findings["cross-short"], { pair: finding.pair, other: finding.otherPair, distance: formatDistance(finding.distanceM) });
    case "reversed":
    case "miswire":
      return fill(t.findings[finding.kind], { pair: finding.pair });
    case "crossed":
      return fill(t.findings.crossed, { pair: finding.pair, other: finding.otherPair });
    case "split":
      return fill(t.findings.split, { pairs: finding.pairs.join(", ") });
    case "anomaly":
      return fill(t.findings.anomaly, { distance: formatDistance(finding.distanceM) });
  }
}

/** Résultat de réflectométrie d'une paire : état, distance ou longueur, anomalies d'impédance. */
export function tdrText(pair: TdrPair): string {
  const distance = formatDistance(pair.distanceM);
  const result = fill(t.tdr[pair.status], { length: distance, distance, other: pair.otherPair ?? "" });
  return pair.anomaliesM.length === 0 ? result : `${result}${fill(t.anomaly, { distances: pair.anomaliesM.map(formatDistance).join(", ") })}`;
}

/** État d'une broche du schéma de câblage. */
export function wiremapStatus(entry: WiremapEntry): string {
  if (entry.status === "open") return t.pinStatus.open;
  if (entry.status === "short") return fill(t.pinStatus.short, { pins: entry.shortedWith.join(", ") });
  return entry.farPin === entry.expectedFarPin ? t.pinStatus.ok : fill(t.pinStatus.wrong, { far: String(entry.farPin ?? "") });
}

/** Colonnes d'un contrôle : mesure, limite et résultat. */
export function checkCells(check: CableCheck, report: CableTestReport): { measured: string; limit: string; result: string } {
  const result = t.checkResults[check.result];
  switch (check.id) {
    case "wiremap":
      return { measured: t.none, limit: t.none, result };
    case "category":
      return { measured: report.category, limit: check.result === "pass" ? t.categoryAdmitted : t.categoryRefused, result };
    case "length":
      return { measured: formatDistance(report.lengthM), limit: fill(t.atMost, { value: formatDistance(check.limit ?? 0) }), result };
    case "insertion-loss":
      return { measured: check.measured === null ? t.none : formatDb(check.measured), limit: fill(t.atMost, { value: formatDb(check.limit ?? 0) }), result };
    case "next":
    case "return-loss":
      return { measured: check.measured === null ? t.none : formatDb(check.measured), limit: check.limit === null ? t.none : fill(t.atLeast, { value: formatDb(check.limit) }), result };
  }
}

/** Hypothèses affichées : formules et coefficients NetForge de la catégorie, limites du profil. */
export function hypothesesLines(report: CableTestReport): string[] {
  const h = t.hypotheses;
  const model = CATEGORY_MODEL[report.category];
  const { profile } = report;
  const number = (value: number) => String(value).replace(".", ",");
  return [
    fill(h.attenuation, { category: report.category, coefficient: number(model.attenuation) }),
    fill(h.next, { category: report.category, next: model.next100Db, cap: NEXT_CAP_DB, split: SPLIT_PAIR_NEXT_DB }),
    fill(h.returnLoss, { category: report.category, returnLoss: model.returnLoss100Db, cap: RETURN_LOSS_CAP_DB, crushed: CRUSHED_RETURN_LOSS_DB }),
    fill(h.limits, {
      profile: profile.id,
      frequency: profile.frequencyMHz,
      insertionLoss: number(profile.insertionLossMaxDb),
      next: profile.nextMinDb,
      returnLoss: profile.returnLossMinDb === null ? h.returnLossNone : fill(h.returnLossLimit, { value: profile.returnLossMinDb }),
    }),
    h.length,
    ...(report.scope === "permanent-link" ? [h.permanent] : report.scope === "channel" ? [h.channel] : []),
    h.alien,
  ];
}

/** Sortie de la commande cable-test : réflectométrie de chaque paire depuis le port. */
export function cableTestLines(doc: NfgDocument, deviceId: string, portId: string): string[] {
  const diagnostics = portCableDiagnostics(doc, deviceId, portId);
  if (!diagnostics) return [fill(c.console.noCable, { port: portId })];
  return [
    fill(c.console.title, { port: portId, device: deviceName(doc, diagnostics.peer.deviceId), peer: diagnostics.peer.portId }),
    ...diagnostics.pairs.map((pair) => fill(c.console.pair, { pair: pair.pair, result: tdrText({ ...pair, anomaliesM: [] }), anomaly: pair.anomaliesM.length === 0 ? "" : fill(t.anomaly, { distances: pair.anomaliesM.map(formatDistance).join(", ") }) })),
    c.console.note,
  ];
}
