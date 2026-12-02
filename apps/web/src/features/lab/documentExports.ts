import { isConsoleCable, type NfgDocument } from "@netforge/project";
import { analyzeOptics } from "@netforge/engine";
import { messages } from "../../i18n";
import { inventoryIpv4 } from "../simulation/networkCalculations";
import { csvDocument, type CsvCell } from "../storage/csv";
import { textPdf } from "../optics/pdf";

const t = messages.projectDocuments;

function xml(value: string): string {
  let printable = "";
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code < 0xd800) ||
      (code >= 0xe000 && code < 0xfffe) || code >= 0x10000) printable += character;
  }
  return printable.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function projectPlan(doc: NfgDocument) {
  const nodes = doc.topology.devices.flatMap((device) => {
    const position = doc.layout.devices[device.id];
    return position ? [{ ...device, ...position }] : [];
  });
  const byId = new Map(nodes.map((device) => [device.id, device]));
  const left = Math.min(0, ...nodes.map(({ x }) => x - 20));
  const top = Math.min(0, ...nodes.map(({ y }) => y - 20));
  const width = Math.max(360, ...nodes.map(({ x }) => x + 150)) - left;
  const height = Math.max(160, ...nodes.map(({ y }) => y + 76)) - top;
  const lines = doc.topology.links.flatMap((link) => {
    const first = byId.get(link.endpoints[0].deviceId);
    const second = byId.get(link.endpoints[1].deviceId);
    if (!first || !second) return [];
    const color = link.fiber ? "#6441a5" : link.line ? "#7a4b1a" : "#335b87";
    const dash = link.fiber ? ' stroke-dasharray="7 3"' : link.line ? ' stroke-dasharray="2 4"' : "";
    return [`<line x1="${String(first.x + 60)}" y1="${String(first.y + 23)}" x2="${String(second.x + 60)}" y2="${String(second.y + 23)}" stroke="${color}" stroke-width="2"${dash}><title>${xml(link.label ?? link.id)}</title></line>`];
  });
  const boxes = nodes.map(({ x, y, name, model }) =>
    `<g transform="translate(${String(x)} ${String(y)})"><rect width="120" height="46" rx="6" fill="#edf3f8" stroke="#335b87"/><title>${xml(name)} · ${xml(model)}</title><text x="8" y="18" font-size="12"${name.length > 14 ? ' textLength="104" lengthAdjust="spacingAndGlyphs"' : ""}>${xml(name)}</text><text x="8" y="35" font-size="10"${model.length > 16 ? ' textLength="104" lengthAdjust="spacingAndGlyphs"' : ""}>${xml(model)}</text></g>`,
  );
  const factor = Math.min(1, 4096 / Math.max(width, height));
  const size = { width: Math.ceil(width * factor), height: Math.ceil(height * factor) };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(size.width)}" height="${String(size.height)}" viewBox="${String(left)} ${String(top)} ${String(width)} ${String(height)}" font-family="sans-serif" fill="#14283b"><title>${xml(doc.metadata.name)}</title><rect x="${String(left)}" y="${String(top)}" width="${String(width)}" height="${String(height)}" fill="white"/>${lines.join("")}${boxes.join("")}</svg>`;
  return { svg, ...size };
}

export async function planPng(plan: ReturnType<typeof projectPlan>): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([plan.svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = window.document.createElement("canvas");
    canvas.width = plan.width;
    canvas.height = plan.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(t.exportError);
    context.drawImage(image, 0, 0);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => { if (blob) resolve(blob); else reject(new Error(t.exportError)); }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface MaterialRow {
  key: string;
  kind: string;
  reference: string;
  count: number;
  meters: number | null;
}

export function projectMaterials(doc: NfgDocument): MaterialRow[] {
  const rows = new Map<string, MaterialRow>();
  function add(kind: string, reference: string, meters: number | null = null) {
    const key = JSON.stringify([kind, reference]);
    const previous = rows.get(key);
    rows.set(key, { key, kind, reference, count: (previous?.count ?? 0) + 1, meters: meters === null ? null : (previous?.meters ?? 0) + meters });
  }
  for (const device of doc.topology.devices) {
    add(t.device, device.model);
    for (const module of Object.values(device.modules)) add(t.module, module);
  }
  for (const link of doc.topology.links) {
    if (link.copper) add(t.copper, `${link.copper.category} ${link.copper.shielding} ${link.copper.ends.join("/")}`, link.copper.length);
    else if (link.fiber) add(t.fiber, `${link.fiber.type} · ${messages.properties.fiberCables[link.fiber.cable]}`, link.fiber.length);
    else if (link.line) {
      if (link.line.length04 > 0) add(t.line, "4/10", link.line.length04);
      if (link.line.length06 > 0) add(t.line, "6/10", link.line.length06);
    }
    else if (link.serial) add(t.serial, "DCE/DTE");
    else if (link.docsis) add(t.docsis, "DOCSIS");
    else if (isConsoleCable(link)) add(t.console, "9600 8N1");
  }
  return [...rows.values()];
}

export function materialsCells(rows: readonly MaterialRow[], prices: Readonly<Record<string, number | undefined>>): CsvCell[][] {
  return rows.map((row) => {
    const price = prices[row.key];
    return [
      { text: row.kind }, { text: row.reference }, { number: row.count, digits: 0 },
      row.meters === null ? { text: "" } : { number: row.meters },
      price === undefined ? { text: "" } : { number: price, digits: 2 },
      price === undefined ? { text: "" } : { number: Math.round(price * (row.meters ?? row.count) * 100) / 100, digits: 2 },
    ];
  });
}

export function materialsCsv(rows: readonly (readonly CsvCell[])[]): string {
  return "\ufeff" + csvDocument(t.columns, rows);
}

/** SpreadsheetML avec valeurs numériques natives et cellules texte sans formule. */
export function materialsExcel(rows: readonly (readonly CsvCell[])[]): string {
  const contents = [t.columns.map((text) => ({ text })), ...rows].map((row) =>
    `<Row>${row.map((cell) => "number" in cell
      ? `<Cell><Data ss:Type="Number">${String(cell.number)}</Data></Cell>`
      : `<Cell><Data ss:Type="String">${xml(cell.text)}</Data></Cell>`).join("")}</Row>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${t.materials}"><Table>${contents.join("")}</Table></Worksheet></Workbook>`;
}

export function dossierPdf(doc: NfgDocument, rows: readonly (readonly CsvCell[])[]) {
  const names = new Map(doc.topology.devices.map(({ id, name }) => [id, name]));
  const endpoint = (deviceId: string, portId: string) => `${names.get(deviceId) ?? deviceId} ${portId}`;
  const addressing = inventoryIpv4(doc).map((row) => `${row.device} ${row.port} : ${row.address}`);
  const wiring = doc.topology.links.map((link) => {
    const [first, second] = link.endpoints;
    const length = link.copper?.length ?? link.fiber?.length ?? (link.line ? link.line.length04 + link.line.length06 : null);
    return `${link.label ?? link.id} : ${endpoint(first.deviceId, first.portId)} ↔ ${endpoint(second.deviceId, second.portId)}${length === null ? "" : ` · ${String(length)} m`}`;
  });
  const paths = analyzeOptics(doc).paths.map((path) => `${endpoint(path.olt.deviceId, path.olt.portId)} → ${names.get(path.ont.deviceId) ?? path.ont.deviceId}`);
  const section = (label: string, lines: readonly string[]) => ["", label, ...(lines.length ? lines : [t.empty])];
  return textPdf(`${t.dossier} · ${doc.metadata.name}`, [
    ...section(t.addressing, addressing),
    ...section(t.wiring, wiring),
    ...section(t.pon, paths),
    ...section(t.materials, [t.columns.join(" | "), ...rows.map((row) => row.map((cell) => "number" in cell ? cell.number.toFixed(cell.digits ?? 3) : cell.text).join(" | "))]),
  ]);
}
