import { formatIpv6, ipv6Network, isIpv6LinkLocal, parseIpv6, type DeviceConfig } from "@netforge/project";
import type { Ipv6RuntimeRoute } from "./ipv6-lan.js";
import type { MacAddress } from "./mac.js";
import type { RuntimeDevice, RuntimePort } from "./network.js";

export const OSPFV3_ALL_ROUTERS_MAC = "33:33:00:00:00:05";

export interface Ospfv3Neighbor {
  readonly deviceId: string;
  readonly portId: string;
  readonly routerId: string;
  readonly area: number;
  readonly address: string;
  readonly mac: MacAddress;
  readonly expiresAt: number;
}

export function ospfv3Port(config: DeviceConfig["ospfv3"], port: RuntimePort, isUp: (port: RuntimePort) => boolean) {
  const area = config?.areas[port.portId];
  if (!config?.ipv6Unicast || !config.routerId || area === undefined || !isUp(port)) return null;
  const address = port.ipv6?.find((item) => isIpv6LinkLocal(item.address))?.address;
  return address ? { routerId: config.routerId, area, address } : null;
}

export interface Ospfv3DatabaseRow {
  readonly area: number;
  readonly routerId: string;
  readonly neighbors: readonly string[];
  readonly prefixes: readonly string[];
}

/** SPF intrazone, à coût unitaire par lien. Chaque arête exige deux Hellos reçus. */
export function ospfv3Topology(
  device: RuntimeDevice,
  knownRoutes: readonly Ipv6RuntimeRoute[],
  neighbors: readonly Ospfv3Neighbor[],
  devices: ReadonlyMap<string, RuntimeDevice>,
  configurations: Readonly<Record<string, DeviceConfig>>,
  isUp: (port: RuntimePort) => boolean,
): { routes: Ipv6RuntimeRoute[]; database: Ospfv3DatabaseRow[] } {
  const config = configurations[device.id]?.ospfv3;
  if (!config?.ipv6Unicast || !config.routerId) return { routes: [], database: [] };
  const endpoints = new Map<string, Ospfv3Neighbor>();
  for (const neighbor of neighbors) {
    const peerPort = devices.get(neighbor.deviceId)?.portById.get(neighbor.portId);
    if (peerPort && ospfv3Port(configurations[neighbor.deviceId]?.ospfv3, peerPort, isUp)) {
      endpoints.set(peerPort.mac + "/" + neighbor.mac, neighbor);
    }
  }

  const adjacency = new Map<string, { link: Ospfv3Neighbor; peer: RuntimeDevice }[]>();
  for (const neighbor of endpoints.values()) {
    const local = devices.get(neighbor.deviceId)?.portById.get(neighbor.portId);
    const reverse = local && endpoints.get(neighbor.mac + "/" + local.mac);
    const peer = reverse && reverse.area === neighbor.area ? devices.get(reverse.deviceId) : undefined;
    if (!peer) continue;
    const links = adjacency.get(neighbor.deviceId) ?? [];
    links.push({ link: neighbor, peer });
    adjacency.set(neighbor.deviceId, links);
  }

  const known = new Set(knownRoutes.map((route) => route.destination + "/" + String(route.prefixLength)));
  const learned: Ipv6RuntimeRoute[] = [];
  const database: Ospfv3DatabaseRow[] = [];
  for (const area of new Set(Object.values(config.areas))) {
    const visited = new Set<string>();
    const queue: { peer: RuntimeDevice; nextHop: Ospfv3Neighbor | null }[] = [{ peer: device, nextHop: null }];
    for (let index = 0; index < queue.length; index++) {
      const path = queue[index];
      if (!path || visited.has(path.peer.id)) continue;
      visited.add(path.peer.id);
      const peerConfig = configurations[path.peer.id]?.ospfv3;
      const prefixes = new Set<string>();
      for (const port of path.peer.ports) {
        if (ospfv3Port(peerConfig, port, isUp)?.area !== area) continue;
        for (const { address, prefixLength } of port.ipv6 ?? []) {
          const parsed = parseIpv6(address);
          if (parsed === null || isIpv6LinkLocal(address)) continue;
          const destination = formatIpv6(ipv6Network(parsed, prefixLength));
          const key = destination + "/" + String(prefixLength);
          prefixes.add(key);
          if (!path.nextHop || known.has(key)) continue;
          known.add(key);
          learned.push({ kind: "ospfv3", destination, prefixLength, portId: path.nextHop.portId, nextHop: path.nextHop.address });
        }
      }
      const links = (adjacency.get(path.peer.id) ?? []).filter(({ link }) => link.area === area);
      if (peerConfig?.routerId && path.peer.ports.some((port) => ospfv3Port(peerConfig, port, isUp)?.area === area)) {
        database.push({
          area, routerId: peerConfig.routerId,
          neighbors: [...new Set(links.map(({ link }) => link.routerId))].sort(),
          prefixes: [...prefixes].sort(),
        });
      }
      for (const { link, peer } of links) {
        if (!visited.has(peer.id)) queue.push({ peer, nextHop: path.nextHop ?? link });
      }
    }
  }
  return { routes: learned, database };
}
