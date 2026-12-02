import type { PoeView } from "@netforge/engine";
import { fill, messages } from "./index";
import { formatWatts, type NameIndex } from "./simulation";

/** Textes de l'état PoE (source ou équipement alimenté), partagés par le panneau et la console. */
const p = messages.poe;

export function poeLines(view: PoeView, names: NameIndex): { summary: string; ok: boolean; lines: Array<{ label: string; detail: string }> } {
  if (view.role === "pd") {
    const device = view.source ? names.device(view.source.deviceId) : "";
    const port = view.source?.portId ?? "";
    return {
      summary: view.powered
        ? fill(p.pdPowered, { device, port, watts: formatWatts(view.demandW) })
        : fill(p.pdOff, {
            reason: view.reason === null ? "" : fill(view.reason === "budget" ? p.pdBudget : p.reasons[view.reason], { device, port, used: "", budget: "", demand: formatWatts(view.demandW) }),
          }),
      ok: view.powered,
      lines: [],
    };
  }
  return {
    summary: fill(p.pse, { budget: formatWatts(view.budgetW), used: formatWatts(view.usedW) }),
    ok: true,
    lines: [
      ...(view.uplinks ?? []).map(({ portId, source, demandW }) => ({
        label: fill(p.uplink, { port: portId }),
        detail: fill(p.uplinkPower, { device: names.device(source.deviceId), port: source.portId, watts: formatWatts(demandW) }),
      })),
      ...view.ports.map((port) => ({
        label: fill(p.port, { port: port.portId, status: p.statuses[port.status] }),
        detail: fill(p.portDetail, { device: port.deviceId === null ? "" : names.device(port.deviceId), power: port.powerW > 0 ? fill(p.portPower, { watts: formatWatts(port.powerW) }) : "" }),
      })),
    ],
  };
}

/** Sortie de « show poe ». */
export function showPoe(view: PoeView | null, names: NameIndex): string[] {
  if (!view) return [];
  const { summary, lines } = poeLines(view, names);
  return [summary, ...(view.role === "pse" && lines.length === 0 ? [p.pseNone] : lines.map((line) => (line.detail === "" ? line.label : `${line.label} · ${line.detail}`)))];
}
