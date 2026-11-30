import { broadcastAddress, formatIpv4, formatIpv6, networkAddress, parseIpv4, parseIpv6, parsePrefixOrMask, prefixToMask, type NfgDocument } from "@netforge/project";
import { ENGINEERING_RESERVE_DB, OPTICAL_LOSSES } from "@netforge/engine";

export function ipv4Block(text: string) {
  const [address, prefix, ...extra] = text.trim().split("/");
  const value = parseIpv4(address ?? "");
  const bits = parsePrefixOrMask(prefix ?? "");
  if (value === null || bits === null || extra.length > 0) return null;
  const start = networkAddress(value, bits);
  const end = broadcastAddress(value, bits);
  return {
    start, end, bits,
    cidr: `${formatIpv4(start)}/${String(bits)}`,
    mask: prefixToMask(bits),
    broadcast: bits <= 30 ? formatIpv4(end) : null,
    first: formatIpv4(start + (bits <= 30 ? 1 : 0)),
    last: formatIpv4(end - (bits <= 30 ? 1 : 0)),
    size: end - start + 1,
  };
}

export function ipv6Block(text: string) {
  const match = /^([\da-f:.]+)\/(\d{1,3})$/i.exec(text.trim());
  if (!match?.[1] || !match[2] || Number(match[2]) > 128) return null;
  const prefix = Number(match[2]);
  const value = parseIpv6(match[1]);
  if (value === null) return null;
  const hostBits = BigInt(128 - prefix);
  const network = (value >> hostBits) << hostBits;
  return {
    address: formatIpv6(value),
    cidr: `${formatIpv6(network)}/${String(prefix)}`,
    last: formatIpv6(network + (1n << hostBits) - 1n),
    size: (1n << hostBits).toString(),
  };
}

export function planVlsm(text: string, demand: string) {
  const parent = ipv4Block(text);
  const terms = demand.trim().split(/[\s,;]+/);
  if (!parent || terms.length > 100 || terms.some((term) => !/^[1-9]\d{0,9}$/.test(term) || Number(term) > 2 ** 32 - 2)) return null;
  const requests = terms.map(Number).sort((a, b) => b - a);
  let start = parent.start;
  const blocks = [];
  for (const hosts of requests) {
    const hostBits = Math.ceil(Math.log2(hosts + 2));
    const size = 2 ** hostBits;
    if (start + size - 1 > parent.end) return { fits: false as const };
    blocks.push({ hosts, cidr: `${formatIpv4(start)}/${String(32 - hostBits)}`, capacity: size - 2 });
    start += size;
  }
  return { fits: true as const, blocks, remaining: parent.end - start + 1 };
}

export function convertInteger(text: string) {
  const input = text.trim();
  if (input.length > 130 || !/^(?:0b[01]+|0x[\da-f]+|\d+)$/i.test(input)) return null;
  const value = BigInt(input);
  return { decimal: value.toString(), binary: `0b${value.toString(2)}`, hex: `0x${value.toString(16)}` };
}

export function inventoryIpv4(doc: NfgDocument) {
  return doc.topology.devices.flatMap((device) =>
    Object.entries(doc.configurations[device.id]?.interfaces ?? {}).flatMap(([port, config]) =>
      config.ipv4 ? [{
        key: JSON.stringify([device.id, port]),
        device: device.name,
        port,
        address: `${config.ipv4.address}/${String(config.ipv4.prefixLength)}`,
        ip: config.ipv4.address,
      }] : [],
    ),
  );
}

export function opticalBudget(km: number, connections: number, splices: number, splitter: number, available: number, reserve = ENGINEERING_RESERVE_DB) {
  const splitterLoss = splitter === 1 ? 0 : OPTICAL_LOSSES.coupler[splitter]?.maxDb;
  if (splitterLoss === undefined) return null;
  const loss = km * OPTICAL_LOSSES.fiberDistributionDbPerKm
    + connections * OPTICAL_LOSSES.connectionMaxDb
    + splices * OPTICAL_LOSSES.spliceMaxDb + splitterLoss;
  return { loss, margin: available - loss - reserve };
}
