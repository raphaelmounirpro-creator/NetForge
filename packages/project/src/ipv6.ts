import { findPort, getModel, type DeviceModelId } from "./catalog.js";
import { parseIpv4 } from "./ipv4.js";

export function ipv6Vlan(portId: string): number | null {
  if (!/^vlan[1-9][0-9]{0,3}$/.test(portId)) return null;
  const vlan = Number(portId.slice(4));
  return vlan <= 4094 ? vlan : null;
}

export function canRouteIpv6(model: DeviceModelId): boolean {
  return getModel(model).kind === "router" || model.startsWith("CAMPUS-");
}

export function supportsIpv6Port(model: DeviceModelId, portId: string): boolean {
  if (model.startsWith("CAMPUS-")) return ipv6Vlan(portId) !== null;
  const kind = getModel(model).kind;
  const medium = findPort(model, portId)?.medium;
  return (kind === "pc" && medium === "wifi") ||
    ((kind === "pc" || kind === "router") && (medium === "rj45" || medium === "sfp"));
}

export interface Ipv6Interface {
  readonly address: string;
  readonly prefixLength: number;
}

export function parseIpv6(text: string): bigint | null {
  let input = text.trim();
  if (input.length > 45 || !input.includes(":")) return null;
  if (input.includes(".")) {
    const colon = input.lastIndexOf(":");
    const ipv4 = parseIpv4(input.slice(colon + 1));
    if (ipv4 === null) return null;
    input = input.slice(0, colon + 1) + (ipv4 >>> 16).toString(16) + ":" + (ipv4 & 0xffff).toString(16);
  }
  const parts = input.split("::");
  const [left = "", right = ""] = parts;
  const head = left ? left.split(":") : [];
  const tail = right ? right.split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (parts.length > 2 || (parts.length === 2 ? missing < 1 : missing !== 0) ||
      [...head, ...tail].some((part) => !/^[\da-f]{1,4}$/i.test(part))) return null;
  return BigInt("0x" + [...head, ...Array<string>(missing).fill("0"), ...tail].map((part) => part.padStart(4, "0")).join(""));
}

export function formatIpv6(value: bigint): string {
  const groups = value.toString(16).padStart(32, "0").match(/.{4}/g) ?? [];
  const parts = groups.map((group) => Number.parseInt(group, 16).toString(16));
  let bestStart = -1;
  let bestLength = 1;
  for (let index = 0; index < parts.length;) {
    if (parts[index] !== "0") { index++; continue; }
    const start = index;
    while (parts[index] === "0") index++;
    if (index - start > bestLength) {
      bestStart = start;
      bestLength = index - start;
    }
  }
  return bestStart < 0 ? parts.join(":") :
    parts.slice(0, bestStart).join(":") + "::" + parts.slice(bestStart + bestLength).join(":");
}

export function parseIpv6Prefix(input: string): Ipv6Interface | null {
  const match = /^([\da-f:.]+)\/(\d{1,3})$/i.exec(input.trim());
  const value = parseIpv6(match?.[1] ?? "");
  const prefixLength = Number(match?.[2]);
  return value !== null && prefixLength <= 128 ? { address: formatIpv6(value), prefixLength } : null;
}

export function isIpv6LinkLocal(address: string): boolean {
  const value = parseIpv6(address);
  return value !== null && value >> 118n === 0x3fan;
}

/** Adresses modélisées sur le LAN : unicast global, ULA et lien local. */
export function isIpv6Unicast(address: string): boolean {
  const value = parseIpv6(address);
  return value !== null && (value >> 125n === 1n || value >> 121n === 0x7en || value >> 118n === 0x3fan);
}

export function ipv6Network(value: bigint, prefixLength: number): bigint {
  const hostBits = BigInt(128 - prefixLength);
  return value >> hostBits << hostBits;
}
