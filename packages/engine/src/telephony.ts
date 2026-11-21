import { filterPassThrough, getModel, isLineFilter, lineIndex, type NfgDocument } from "@netforge/project";

/**
 * Téléphonie analogique (v40), figée pour une exécution comme le reste de la
 * configuration (D-022) : chemin en bande vocale de chaque poste jusqu'à une
 * ligne de central, à travers les filtres ADSL (la voix les traverse entre
 * leurs trois prises). Les appels eux-mêmes sont l'état de la simulation.
 * Sources et simplifications : docs/protocols/telephonie-analogique.md.
 */

/**
 * Pourquoi un poste décroché n'entend aucune tonalité (motifs établis au démarrage) :
 * - no-exchange : aucune ligne de central au bout du chemin ;
 * - shared-line : plusieurs postes ou plusieurs lignes du central sur le même chemin (non modélisé) ;
 * - line-cut : la ligne est coupée entre le central et le poste ;
 * - no-number : la ligne du central n'a pas de numéro, le central ne la dessert pas.
 */
export type PhoneServiceReason = "no-exchange" | "shared-line" | "line-cut" | "no-number";

/** Ligne d'abonné d'un central (prise et numéro configuré). */
export interface RuntimeSubscriberLine {
  /** « central/port ». */
  readonly key: string;
  readonly exchangeId: string;
  readonly portId: string;
  readonly number: string | null;
}

export interface RuntimePhone {
  readonly deviceId: string;
  /** Ligne du central jointe en bande vocale (null : aucune, ou plusieurs). */
  readonly line: RuntimeSubscriberLine | null;
  /** Câbles du chemin, du poste vers le central. */
  readonly segments: readonly string[];
  /** Motif d'absence de service établi au démarrage (null : le central dessert le poste). */
  readonly reason: PhoneServiceReason | null;
  /** Ligne coupée sur le chemin (défaut du formateur) : câble, distance depuis sa première extrémité et nom de celle-ci. */
  readonly cut: { readonly linkId: string; readonly positionM: number | null; readonly fromName: string } | null;
}

export interface RuntimeTelephony {
  /** Postes analogiques, par identifiant. */
  readonly phones: ReadonlyMap<string, RuntimePhone>;
  /** Lignes numérotées de tous les centraux, par numéro. */
  readonly numbers: ReadonlyMap<string, RuntimeSubscriberLine>;
  /** Poste raccordé à chaque ligne (clé « central/port »). */
  readonly phoneOfLine: ReadonlyMap<string, string>;
  /** Lignes de chaque central (numérotées ou raccordées), dans l'ordre des ports du modèle. */
  readonly linesOf: ReadonlyMap<string, readonly RuntimeSubscriberLine[]>;
}

interface PortRef {
  readonly deviceId: string;
  readonly portId: string;
}

const keyOf = (end: PortRef) => `${end.deviceId}/${end.portId}`;

export function buildTelephony(doc: NfgDocument): RuntimeTelephony {
  const { devices, lineAt } = lineIndex(doc);
  const kindOf = (deviceId: string) => {
    const device = devices.get(deviceId);
    return device ? getModel(device.model).kind : null;
  };
  const cuts = new Map<string, number | null>();
  for (const fault of doc.faults) if (fault.kind === "line-cut" && fault.target.kind === "link" && !cuts.has(fault.target.linkId)) cuts.set(fault.target.linkId, fault.positionM);

  /** Extrémités jointes en bande vocale depuis un port (hors filtres), avec les câbles traversés depuis ce port. */
  const reach = (start: PortRef) => {
    const seen = new Set([keyOf(start)]);
    const queue: Array<{ at: PortRef; path: readonly string[] }> = [{ at: start, path: [] }];
    const found: Array<{ end: PortRef; path: readonly string[] }> = [];
    for (let index = 0; index < queue.length; index += 1) {
      const item = queue[index];
      if (!item) break;
      const link = lineAt.get(keyOf(item.at));
      if (!link) continue;
      const [a, b] = link.endpoints;
      const other = a.deviceId === item.at.deviceId && a.portId === item.at.portId ? b : a;
      if (seen.has(keyOf(other))) continue;
      seen.add(keyOf(other));
      const path = [...item.path, link.id];
      if (!isLineFilter(kindOf(other.deviceId) ?? "pc")) {
        found.push({ end: other, path });
        continue;
      }
      for (const portId of filterPassThrough(other.portId, "voice")) {
        const next = { deviceId: other.deviceId, portId };
        if (seen.has(keyOf(next))) continue;
        seen.add(keyOf(next));
        queue.push({ at: next, path });
      }
    }
    return found;
  };

  const lineOf = (exchangeId: string, portId: string): RuntimeSubscriberLine => ({
    key: `${exchangeId}/${portId}`,
    exchangeId,
    portId,
    number: doc.configurations[exchangeId]?.lineNumbers[portId] ?? null,
  });

  const phones = new Map<string, RuntimePhone>();
  const phoneOfLine = new Map<string, string>();
  for (const device of [...devices.values()].sort((x, y) => (x.id < y.id ? -1 : 1))) {
    const model = getModel(device.model);
    if (model.kind !== "analog-phone") continue;
    const found = model.ports.flatMap((port) => reach({ deviceId: device.id, portId: port.id }));
    const exchanges = found.filter((item) => kindOf(item.end.deviceId) === "exchange");
    const others = found.filter((item) => kindOf(item.end.deviceId) === "analog-phone");
    const [only] = exchanges;
    const line = exchanges.length === 1 && only ? lineOf(only.end.deviceId, only.end.portId) : null;
    const segments = only?.path ?? [];
    const cutLink = exchanges.length === 1 ? segments.find((id) => cuts.has(id)) : undefined;
    const reason: PhoneServiceReason | null =
      exchanges.length === 0 ? "no-exchange" : exchanges.length > 1 || others.length > 0 ? "shared-line" : cutLink !== undefined ? "line-cut" : line?.number === null ? "no-number" : null;
    const from = cutLink === undefined ? undefined : doc.topology.links.find((item) => item.id === cutLink)?.endpoints[0].deviceId;
    const cut = cutLink === undefined ? null : { linkId: cutLink, positionM: cuts.get(cutLink) ?? null, fromName: (from === undefined ? undefined : devices.get(from)?.name) ?? "" };
    phones.set(device.id, { deviceId: device.id, line, segments, reason, cut });
    // Ligne partagée : le dernier poste (par identifiant) est retenu, pour expliquer pourquoi la ligne ne répond pas.
    if (line) phoneOfLine.set(line.key, device.id);
  }

  const numbers = new Map<string, RuntimeSubscriberLine>();
  const linesOf = new Map<string, readonly RuntimeSubscriberLine[]>();
  for (const device of devices.values()) {
    const model = getModel(device.model);
    if (model.kind !== "exchange") continue;
    const lines = model.ports
      .filter((port) => port.medium === "rj11")
      .map((port) => lineOf(device.id, port.id))
      .filter((line) => line.number !== null || lineAt.has(line.key));
    for (const line of lines) if (line.number !== null) numbers.set(line.number, line);
    linesOf.set(device.id, lines);
  }
  return { phones, numbers, phoneOfLine, linesOf };
}

/**
 * Paires de fréquences des touches d'un clavier téléphonique (DTMF, UIT-T Q.23, citée par Wikipédia
 * « Code DTMF », consultée le 2026-11-21) : fréquence basse (rangée) et haute (colonne), en Hz.
 */
export const DTMF_FREQUENCIES: Readonly<Record<string, readonly [number, number]>> = {
  "1": [697, 1209],
  "2": [697, 1336],
  "3": [697, 1477],
  "4": [770, 1209],
  "5": [770, 1336],
  "6": [770, 1477],
  "7": [852, 1209],
  "8": [852, 1336],
  "9": [852, 1477],
  "*": [941, 1209],
  "0": [941, 1336],
  "#": [941, 1477],
};

/** Numéro composé : chiffres seuls (séparateurs retirés), 1 à 15 chiffres ; null sinon. */
export function dialedDigits(text: string): string | null {
  const digits = text.trim().replace(/[\s.-]/g, "");
  return /^\d{1,15}$/.test(digits) ? digits : null;
}
