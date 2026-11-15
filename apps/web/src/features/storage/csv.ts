/**
 * CSV pour un tableur français : séparateur « ; », virgule décimale, UTF-8
 * avec BOM au téléchargement. Partagé par les exports des bilans optiques
 * et du journal du pare-feu.
 */
export type CsvCell = { readonly text: string } | { readonly number: number; readonly digits?: number };

/** Nombre en notation française : virgule décimale, sans séparateur de milliers (trois décimales par défaut). */
export function csvNumber(value: number, digits = 3): string {
  const fixed = value.toFixed(digits);
  const zero = (0).toFixed(digits);
  return (fixed === `-${zero}` ? zero : fixed).replace(".", ",");
}

/** Cellule : guillemets doublés ; un texte commençant par = + - @ est neutralisé (injection de formule). */
export function csvCell(cell: CsvCell): string {
  if ("number" in cell) return csvNumber(cell.number, cell.digits);
  const guarded = /^[=+\-@\t\r]/.test(cell.text) ? `'${cell.text}` : cell.text;
  return /[;"\n\r]/.test(guarded) ? `"${guarded.replaceAll('"', '""')}"` : guarded;
}

/** Document CSV : ligne d'en-têtes puis lignes de cellules, fins de ligne CRLF. */
export function csvDocument(headers: readonly string[], rows: ReadonlyArray<readonly CsvCell[]>): string {
  return [headers.map((text) => csvCell({ text })), ...rows.map((row) => row.map(csvCell))].map((cells) => cells.join(";")).join("\r\n") + "\r\n";
}
