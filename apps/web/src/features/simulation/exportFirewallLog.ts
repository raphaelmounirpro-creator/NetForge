import type { FirewallLogView } from "@netforge/engine";
import { messages } from "../../i18n";
import { csvDocument, type CsvCell } from "../storage/csv";

const t = messages.firewall;

/**
 * Journal du trafic d'un pare-feu en CSV (phase 10) : une ligne par entrée,
 * de la plus ancienne à la plus récente. Adresses et décisions simulées
 * uniquement : aucune donnée personnelle ni secret.
 */
export function firewallLogCsv(entries: readonly FirewallLogView[]): string {
  const rows = entries.map((entry): CsvCell[] => [
    { number: entry.time / 1e9, digits: 6 },
    { text: t.actions[entry.action] },
    { text: entry.policyId === 0 ? t.runtime.implicitPolicy : String(entry.policyId) },
    { text: entry.protocol.toUpperCase() },
    { text: entry.source },
    { text: entry.destination },
    { text: entry.port === null ? "" : String(entry.port) },
    { text: entry.fromZone ? t.zones[entry.fromZone] : "" },
    { text: entry.toZone ? t.zones[entry.toZone] : "" },
    { text: entry.domain },
    { text: t.events[entry.event] },
    { text: entry.detail ?? "" },
  ]);
  return csvDocument(t.logColumns, rows);
}

/** « fw1-journal.csv » : nom de l'équipement réduit aux lettres, chiffres, tirets et soulignés. */
export function firewallLogFileName(deviceName: string): string {
  // Accents retirés (forme décomposée), puis tout autre caractère remplacé par un tiret.
  const safe = deviceName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `${safe === "" ? "pare-feu" : safe}-journal.csv`;
}
