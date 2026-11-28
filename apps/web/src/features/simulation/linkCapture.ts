import type { TraceEntry } from "@netforge/engine";
import { isLossOrError } from "../../i18n/simulation";
import type { JournalEntry } from "./store";

export const LINK_CAPTURE_LIMIT = 200;
export const LINK_ALERT_LIMIT = 20;
export const LINK_FLOW_LIMIT = 20;

interface LinkFlow {
  key: string;
  source: string;
  destination: string;
  vlan: number | undefined;
  frames: number;
  bytes: number;
}

/** Les compteurs couvrent la fenêtre du journal et la capture en retient la fin. */
export function captureLink(journal: readonly JournalEntry[], linkId: string) {
  let bytes = 0;
  const frames: TraceEntry[] = [];
  const alerts: JournalEntry[] = [];
  const flows = new Map<string, LinkFlow>();
  for (const item of journal) {
    const { entry } = item;
    if (entry.params["linkId"] !== linkId) continue;
    if (isLossOrError(entry)) alerts.push(item);
    const size = entry.params["bytes"];
    const frame = entry.pdu;
    if (entry.code !== "eth.transmit" || frame?.kind !== "ethernet" || typeof size !== "number") continue;
    bytes += size;
    frames.push(entry);
    const { source, destination, vlan } = frame;
    const key = JSON.stringify([source, destination, vlan]);
    const flow = flows.get(key) ?? { key, source, destination, vlan, frames: 0, bytes: 0 };
    flow.frames++;
    flow.bytes += size;
    flows.set(key, flow);
  }
  return {
    frameCount: frames.length,
    bytes,
    frames: frames.slice(-LINK_CAPTURE_LIMIT),
    alertCount: alerts.length,
    alerts: alerts.slice(-LINK_ALERT_LIMIT),
    flowCount: flows.size,
    flows: [...flows.values()].sort((a, b) => b.bytes - a.bytes).slice(0, LINK_FLOW_LIMIT),
  };
}

/** Mbit/s cumulés dans les deux sens sur la fenêtre de temps simulée. */
export function observedMbps(bytes: number, fromNs: number, toNs: number): number | null {
  return toNs > fromNs ? bytes * 8_000 / (toNs - fromNs) : null;
}
