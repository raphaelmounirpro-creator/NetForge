import { broadcastAddress, formatIpv4, formatIpv6, ipv6Network, networkAddress, parseIpv4, parseIpv6, parseIpv6Prefix, prefixToMask } from "@netforge/project";
import { Prng } from "../prng.js";
import type { Ipv4Block, Ipv6Block, PracticeIpv4, PracticeIssue, PracticePlan, PracticeSubject } from "./types.js";

const blockSize = (prefix: number) => 2 ** (32 - prefix);
const endOf = (block: Ipv4Block) => block.address + blockSize(block.prefix);
const within = (inner: Ipv4Block, outer: Ipv4Block) => inner.address >= outer.address && endOf(inner) <= endOf(outer);
const PRIVATE_BLOCKS = [{ address: 0x0a000000, prefix: 8 }, { address: 0xac100000, prefix: 12 }, { address: 0xc0a80000, prefix: 16 }];
const LAN6_SIZE = 1n << 64n;

export function practiceIpv4Block(text: string): Ipv4Block | null {
  const found = /^([^/]+)\/(\d{1,2})$/.exec(text);
  const address = parseIpv4(found?.[1] ?? "");
  const prefix = Number(found?.[2]);
  if (address === null || prefix < 8 || prefix > 30 || networkAddress(address, prefix) !== address) return null;
  const block = { address, prefix };
  return PRIVATE_BLOCKS.some((outer) => within(block, outer)) ? block : null;
}

export function practiceIpv6Block(text: string): Ipv6Block | null {
  const block = parseIpv6Prefix(text);
  const address = parseIpv6(block?.address ?? "");
  if (!block || address === null || block.prefixLength < 32 || block.prefixLength > 63 || ipv6Network(address, block.prefixLength) !== address) return null;
  if (address >> 125n !== 1n && address >> 121n !== 0x7en) return null;
  return { address: block.address, prefix: block.prefixLength };
}

export function minimumPrefix(hosts: number): number {
  return 32 - Math.ceil(Math.log2(hosts + 2));
}

function ipv4Row(address: number, prefix: number, vlan: number, dynamic: boolean, clientOffset: number): PracticeIpv4 {
  const last = broadcastAddress(address, prefix);
  return {
    network: formatIpv4(address), prefix, mask: prefixToMask(prefix), broadcast: formatIpv4(last),
    first: formatIpv4(address + 1), last: formatIpv4(last - 1), capacity: last - address - 1,
    gateway: formatIpv4(address + 1), client: dynamic ? null : formatIpv4(address + clientOffset), vlan,
  };
}

function allocate4(subject: PracticeSubject, rng: Prng): Pick<PracticePlan, "ipv4" | "transits4"> | null {
  const base = subject.ipv4Block;
  if (!base) return { ipv4: [], transits4: [] };
  const ordered = subject.needs.map((need, index) => ({ ...need, index })).sort((a, b) => a.prefix - b.prefix || a.index - b.index);
  const used = ordered.reduce((total, row) => total + blockSize(row.prefix), subject.transits4 * 4);
  if (ordered.some(({ prefix, hosts }) => prefix > 30 || prefix < base.prefix || blockSize(prefix) - 2 < hosts) || used > blockSize(base.prefix)) return null;
  const { theme } = subject.request;
  const largest = blockSize(ordered[0]?.prefix ?? base.prefix);
  const quantum = ["acl", "troubleshoot", "fortigate"].includes(theme) ? 64 : largest;
  const choices = Math.floor((blockSize(base.prefix) - used) / quantum) + 1;
  let cursor = base.address + (theme === "ipv4" ? 0 : rng.nextInt(choices)) * quantum;
  const offset = theme === "dns" ? 4 : theme === "fortigate" ? 10 : 2;
  const ipv4 = ordered.map(({ index, prefix, vlan }) => {
    const row = ipv4Row(cursor, prefix, vlan, theme === "dhcp", offset);
    cursor += blockSize(prefix);
    return { index, row };
  }).sort((a, b) => a.index - b.index).map(({ row }) => row);
  const transits4 = Array.from({ length: subject.transits4 }, (_, index) => {
    const address = cursor + index * 4;
    return { network: formatIpv4(address), prefix: 30, first: formatIpv4(address + 1), last: formatIpv4(address + 2) };
  });
  return { ipv4, transits4 };
}

function allocate6(subject: PracticeSubject, rng: Prng): Pick<PracticePlan, "ipv6" | "transit6"> | null {
  const base = subject.ipv6Block;
  if (!base) return { ipv6: [], transit6: null };
  const address = parseIpv6(base.address);
  const choices = 2 ** (64 - base.prefix) - subject.needs.length;
  if (address === null || choices < 1 || (subject.request.subnetStart ?? 0) >= choices) return null;
  const start = BigInt(subject.request.subnetStart ?? rng.nextInt(choices));
  const network = (index: number) => address + (start + BigInt(index)) * LAN6_SIZE;
  const ipv6 = subject.needs.map(({ vlan }, index) => {
    const value = network(index);
    return { prefix: `${formatIpv6(value)}/64`, gateway: formatIpv6(value + 1n), client: formatIpv6(value + 16n), vlan };
  });
  const transit = network(ipv6.length);
  return { ipv6, transit6: { prefix: `${formatIpv6(transit)}/64`, first: formatIpv6(transit + 1n), last: formatIpv6(transit + 2n) } };
}

export function allocatePracticePlan(subject: PracticeSubject, rng: Prng): PracticePlan | null {
  const ipv4 = allocate4(subject, rng);
  const ipv6 = allocate6(subject, rng);
  return ipv4 && ipv6 ? { ...ipv4, ...ipv6 } : null;
}

function validate4(subject: PracticeSubject, plan: PracticePlan, issues: PracticeIssue[]) {
  if (plan.ipv4.length !== (subject.ipv4Block ? subject.needs.length : 0) || plan.transits4.length !== subject.transits4) issues.push({ code: "count" });
  if (!subject.ipv4Block) return;
  const base = subject.ipv4Block;
  const ranges: Ipv4Block[] = [];
  function checkNetwork(text: string, prefix: number, index: number, expected: number): number | null {
    if (!Number.isInteger(prefix) || prefix !== expected || prefix < base.prefix || prefix > 30) {
      issues.push({ code: "prefix", index });
      return null;
    }
    const address = parseIpv4(text);
    if (address === null || networkAddress(address, prefix) !== address || !within({ address, prefix }, base)) {
      issues.push({ code: "network", index });
      return null;
    }
    ranges.push({ address, prefix });
    return address;
  }
  plan.ipv4.forEach((row, index) => {
    const need = subject.needs[index];
    if (!need) return;
    if (row.vlan !== need.vlan) issues.push({ code: "vlan", index });
    const address = checkNetwork(row.network, row.prefix, index, need.prefix);
    if (address === null) return;
    const last = broadcastAddress(address, row.prefix);
    if (row.mask !== prefixToMask(row.prefix)) issues.push({ code: "mask", index });
    if (parseIpv4(row.broadcast) !== last || parseIpv4(row.first) !== address + 1 || parseIpv4(row.last) !== last - 1) issues.push({ code: "range", index });
    if (row.capacity !== last - address - 1 || row.capacity < need.hosts) issues.push({ code: "capacity", index });
    if (parseIpv4(row.gateway) !== address + 1) issues.push({ code: "gateway", index });
    const client = row.client === null ? null : parseIpv4(row.client);
    const theme = subject.request.theme;
    const fixedClient = theme === "dns" ? address + 4 : theme === "fortigate" ? address + 10 : theme === "nat" ? address + 2 : null;
    if (theme === "dhcp" ? row.client !== null : client === null || client <= address + 1 || client >= last || (fixedClient !== null && client !== fixedClient)) {
      issues.push({ code: "client", index });
    }
  });
  plan.transits4.forEach((row, index) => {
    const address = checkNetwork(row.network, row.prefix, subject.needs.length + index, 30);
    if (address !== null && (parseIpv4(row.first) !== address + 1 || parseIpv4(row.last) !== address + 2)) issues.push({ code: "transit", index });
  });
  ranges.sort((a, b) => a.address - b.address);
  if (ranges.some((row, index) => index > 0 && endOf(ranges[index - 1] ?? row) > row.address)) issues.push({ code: "overlap" });
}

function validate6(subject: PracticeSubject, plan: PracticePlan, issues: PracticeIssue[]) {
  if (plan.ipv6.length !== (subject.ipv6Block ? subject.needs.length : 0) || (plan.transit6 === null) === (subject.ipv6Block !== null)) issues.push({ code: "count" });
  if (!subject.ipv6Block) return;
  const base = subject.ipv6Block;
  const baseAddress = parseIpv6(base.address);
  const used = new Set<bigint>();
  function rowNetwork(input: string, index: number): bigint | null {
    const prefix = parseIpv6Prefix(input);
    const value = parseIpv6(prefix?.address ?? "");
    if (value === null || prefix?.prefixLength !== 64 || ipv6Network(value, 64) !== value || ipv6Network(value, base.prefix) !== baseAddress) {
      issues.push({ code: "network", index });
      return null;
    }
    if (used.has(value)) issues.push({ code: "overlap", index });
    used.add(value);
    return value;
  }
  plan.ipv6.forEach((row, index) => {
    if (row.vlan !== subject.needs[index]?.vlan) issues.push({ code: "vlan", index });
    const value = rowNetwork(row.prefix, index);
    if (value === null) return;
    if (parseIpv6(row.gateway) !== value + 1n) issues.push({ code: "gateway", index });
    const client = parseIpv6(row.client);
    if (client === null || client <= value + 1n || client >= value + LAN6_SIZE) issues.push({ code: "client", index });
  });
  if (plan.transit6) {
    const value = rowNetwork(plan.transit6.prefix, plan.ipv6.length);
    if (value !== null && (parseIpv6(plan.transit6.first) !== value + 1n || parseIpv6(plan.transit6.last) !== value + 2n)) issues.push({ code: "transit" });
  }
}

export function validatePracticePlan(subject: PracticeSubject, plan: PracticePlan): PracticeIssue[] {
  const issues: PracticeIssue[] = [];
  validate4(subject, plan, issues);
  validate6(subject, plan, issues);
  return issues;
}
