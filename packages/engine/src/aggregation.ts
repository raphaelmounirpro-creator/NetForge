import { DEFAULT_SWITCHPORT, type NfgDocument, type Switchport } from "@netforge/project";
import type { PortRef, RuntimeDevice, RuntimeLink, RuntimePort } from "./network.js";

export interface AggregatePort {
  readonly leader: RuntimePort;
  readonly members: readonly RuntimePort[];
}

export interface Aggregation {
  readonly ports: ReadonlyMap<string, AggregatePort>;
  readonly suspended: ReadonlySet<string>;
}

export function aggregatePortKey(port: PortRef): string {
  return port.deviceId + "/" + port.portId;
}

function vlanKey(config: Switchport | null): string {
  const port = config ?? DEFAULT_SWITCHPORT;
  return port.mode === "access" ? "access/" + String(port.vlan)
    : "trunk/" + String(port.nativeVlan) + "/" + (port.allowedVlans === "all" ? "all" : [...port.allowedVlans].sort((a, b) => a - b).join(","));
}

/** Un groupe statique relie un seul voisin. Les membres incompatibles sont suspendus. */
export function buildAggregation(doc: NfgDocument, devices: ReadonlyMap<string, RuntimeDevice>, links: ReadonlyMap<string, RuntimeLink>): Aggregation {
  const groups = new Map<string, Set<string>>();
  const pairs = new Map<string, Array<readonly [RuntimeLink, RuntimePort, RuntimePort]>>();
  const suspended = new Set<string>();
  const ports = new Map<string, AggregatePort>();
  for (const link of links.values()) {
    const [a, b] = [...link.ends].sort((x, y) => x.deviceId.localeCompare(y.deviceId));
    if (!a || !b) continue;
    const groupA = doc.configurations[a.deviceId]?.linkAggregation?.[a.portId];
    const groupB = doc.configurations[b.deviceId]?.linkAggregation?.[b.portId];
    if (groupA === undefined && groupB === undefined) continue;
    suspended.add(link.id);
    if (groupA === undefined || groupB === undefined) continue;
    const portA = devices.get(a.deviceId)?.portById.get(a.portId);
    const portB = devices.get(b.deviceId)?.portById.get(b.portId);
    if (!portA || !portB || portA.role !== "physical" || portB.role !== "physical" || link.line) continue;
    const keyA = a.deviceId + "/" + String(groupA);
    const keyB = b.deviceId + "/" + String(groupB);
    const neighborsA = groups.get(keyA) ?? new Set<string>();
    const neighborsB = groups.get(keyB) ?? new Set<string>();
    neighborsA.add(keyB);
    neighborsB.add(keyA);
    groups.set(keyA, neighborsA);
    groups.set(keyB, neighborsB);
    const key = keyA + "|" + keyB;
    const pair = pairs.get(key) ?? [];
    pair.push([link, portA, portB]);
    pairs.set(key, pair);
  }
  for (const [key, pair] of pairs) {
    const [left = "", right = ""] = key.split("|");
    const first = pair[0];
    if (!first || groups.get(left)?.size !== 1 || groups.get(right)?.size !== 1) continue;
    const vlan = vlanKey(first[1].switchport);
    const speed = first[1].speedMbps;
    if (pair.some(([, a, b]) => a.speedMbps !== speed || b.speedMbps !== speed ||
      vlanKey(a.switchport) !== vlan || vlanKey(b.switchport) !== vlan)) continue;
    for (const side of [1, 2] as const) {
      const members = pair.map((entry) => entry[side]).sort((a, b) => a.portId.localeCompare(b.portId, "fr", { numeric: true }));
      const leader = members[0];
      if (!leader) continue;
      const bundle: AggregatePort = { leader, members };
      for (const member of members) ports.set(aggregatePortKey(member), bundle);
    }
    for (const [link] of pair) suspended.delete(link.id);
  }
  return { ports, suspended };
}

export function selectAggregateMember(members: readonly RuntimePort[], source: string, destination: string): RuntimePort | undefined {
  // FNV-1a maintient une paire d’adresses sur le même membre jusqu’à un changement des liens disponibles.
  let hash = 0x811c9dc5;
  for (const character of source + destination) hash = Math.imul(hash ^ character.charCodeAt(0), 0x01000193);
  return members[(hash >>> 0) % members.length];
}
