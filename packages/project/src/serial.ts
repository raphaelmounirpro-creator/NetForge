import type { Link, NfgDocument } from "./schema.js";

export function isConsoleCable(link: Link): boolean {
  return link.endpoints.some((end) => end.portId === "terminal") && link.endpoints.some((end) => end.portId === "console");
}

/** Une session par câble relie le terminal à un port de console de routeur. */
export function consoleConnection(doc: NfgDocument, terminalId: string): { linkId: string; routerId: string } | null {
  const link = doc.topology.links.find((item) => isConsoleCable(item) && item.endpoints.some((end) => end.deviceId === terminalId && end.portId === "terminal"));
  const peer = link?.endpoints.find((end) => end.deviceId !== terminalId && end.portId === "console");
  return link && peer ? { linkId: link.id, routerId: peer.deviceId } : null;
}
