import { formatIpv6, isIpv6LinkLocal, ipv6Network, parseIpv6, type DeviceConfig, type Ipv6Interface } from "@netforge/project";
import type { MacAddress } from "./mac.js";
import type { RuntimePort } from "./network.js";

export function ipv6InterfaceIdentifier(mac: MacAddress): bigint {
  const parts = mac.split(":");
  const iid = (Number.parseInt(parts[0] ?? "00", 16) ^ 2).toString(16).padStart(2, "0") +
    parts.slice(1, 3).join("") + "fffe" + parts.slice(3).join("");
  return BigInt("0x" + iid);
}

export function ipv6Addresses(config: NonNullable<DeviceConfig["ipv6Interfaces"]>[string], mac: MacAddress): Ipv6Interface[] {
  const linkLocal = config.linkLocal ?? formatIpv6(0xfe80n << 112n | ipv6InterfaceIdentifier(mac));
  const global = config.global;
  return [
    ...(global ? [{ ...global, address: formatIpv6(parseIpv6(global.address) ?? 0n) }] : []),
    { address: formatIpv6(parseIpv6(linkLocal) ?? 0n), prefixLength: 64 },
  ];
}

export function ipv6SolicitedNode(address: string) {
  const low = (parseIpv6(address) ?? 0n) & 0xffffffn;
  const bytes = low.toString(16).padStart(6, "0");
  return {
    address: formatIpv6(0xff0200000000000000000001ff000000n | low),
    mac: "33:33:ff:" + bytes.slice(0, 2) + ":" + bytes.slice(2, 4) + ":" + bytes.slice(4),
  };
}

export interface Ipv6RuntimeRoute {
  readonly kind: "connected" | "static" | "ospfv3" | "slaac";
  readonly destination: string;
  readonly prefixLength: number;
  readonly nextHop: string | null;
  readonly portId: string;
}

export function ipv6RoutingTable(ports: readonly RuntimePort[], config: DeviceConfig | undefined, isUp: (port: RuntimePort) => boolean): Ipv6RuntimeRoute[] {
  const connected = ports.filter(isUp).flatMap((port) => (port.ipv6 ?? []).map((address) => ({
    kind: "connected" as const,
    destination: formatIpv6(ipv6Network(parseIpv6(address.address) ?? 0n, address.prefixLength)),
    prefixLength: address.prefixLength,
    nextHop: null,
    portId: port.portId,
  })));
  const staticRoutes = (config?.ipv6Routes ?? []).flatMap((route) => {
    const nextHop = parseIpv6(route.nextHop);
    if (nextHop === null) return [];
    const matches = connected.filter((network) => (route.outPort === undefined || route.outPort === network.portId) &&
      ipv6Network(nextHop, network.prefixLength) === parseIpv6(network.destination));
    const best = matches.sort((a, b) => b.prefixLength - a.prefixLength)[0];
    if (!best || (isIpv6LinkLocal(route.nextHop) && route.outPort === undefined && new Set(matches.map((row) => row.portId)).size > 1)) return [];
    return [{ kind: "static" as const, destination: formatIpv6(parseIpv6(route.destination) ?? 0n), prefixLength: route.prefixLength,
      portId: best.portId, nextHop: formatIpv6(nextHop) }];
  });
  return [...connected, ...staticRoutes].sort((a, b) => b.prefixLength - a.prefixLength);
}
