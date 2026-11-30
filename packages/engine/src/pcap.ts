import { parseIpv4 } from "@netforge/project";
import { etherType, type ArpPacket, type EthernetFrame, type Ipv4Packet } from "./pdu.js";
import type { TraceEntry } from "./trace.js";

function writeMac(view: DataView, offset: number, mac: string): void {
  mac.split(":").forEach((octet, index) => { view.setUint8(offset + index, Number.parseInt(octet, 16)); });
}

function arpBytes(packet: ArpPacket): Uint8Array<ArrayBuffer> | null {
  const sender = parseIpv4(packet.senderIp);
  const target = parseIpv4(packet.targetIp);
  if (sender === null || target === null) return null;
  const bytes = new Uint8Array(28);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 1);
  view.setUint16(2, 0x0800);
  view.setUint8(4, 6);
  view.setUint8(5, 4);
  view.setUint16(6, packet.operation === "request" ? 1 : 2);
  writeMac(view, 8, packet.senderMac);
  view.setUint32(14, sender);
  writeMac(view, 18, packet.targetMac);
  view.setUint32(24, target);
  return bytes;
}

function checksum(view: DataView, start: number, end: number): number {
  let sum = 0;
  for (let offset = start; offset < end; offset += 2) {
    sum += offset + 1 < end ? view.getUint16(offset) : view.getUint8(offset) << 8;
    sum = (sum & 0xffff) + (sum >>> 16);
  }
  return ~sum & 0xffff;
}

function ipv4EchoBytes(packet: Ipv4Packet): Uint8Array<ArrayBuffer> | null {
  const echo = packet.payload;
  if (echo.kind !== "icmp" || (echo.type !== "echo-request" && echo.type !== "echo-reply")) return null;
  const source = parseIpv4(packet.source);
  const destination = parseIpv4(packet.destination);
  const length = 28 + echo.dataLength;
  if (source === null || destination === null || !Number.isInteger(echo.dataLength) || echo.dataLength < 0 || length > 65535) return null;
  // Le modèle conserve la longueur de l’écho ; le contenu est représenté par des zéros.
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, 0x45);
  view.setUint8(1, (packet.dscp ?? 0) << 2);
  view.setUint16(2, length);
  view.setUint16(4, packet.identification);
  view.setUint8(8, packet.ttl);
  view.setUint8(9, 1);
  view.setUint32(12, source);
  view.setUint32(16, destination);
  view.setUint16(10, checksum(view, 0, 20));
  view.setUint8(20, echo.type === "echo-request" ? 8 : 0);
  view.setUint16(24, echo.identifier);
  view.setUint16(26, echo.sequence);
  view.setUint16(22, checksum(view, 20, length));
  return bytes;
}

function ethernetBytes(frame: EthernetFrame): Uint8Array<ArrayBuffer> | null {
  const payload = frame.payload.kind === "arp" ? arpBytes(frame.payload) : frame.payload.kind === "ipv4" ? ipv4EchoBytes(frame.payload) : null;
  if (!payload) return null;
  const tagged = frame.vlan !== undefined;
  const header = tagged ? 18 : 14;
  const bytes = new Uint8Array(Math.max(60, header + payload.length));
  const view = new DataView(bytes.buffer);
  writeMac(view, 0, frame.destination);
  writeMac(view, 6, frame.source);
  if (frame.vlan !== undefined) {
    view.setUint16(12, 0x8100);
    view.setUint16(14, frame.vlan);
  }
  view.setUint16(header - 2, etherType(frame));
  bytes.set(payload, header);
  return bytes;
}

/** Capture Ethernet PCAP 2.4, sans FCS, datée en nanosecondes simulées. */
export function encodePcap(entries: readonly TraceEntry[]) {
  const records = entries.flatMap((entry) => {
    const ns = entry.params["departure"];
    if (entry.code !== "eth.transmit" || entry.pdu?.kind !== "ethernet" || typeof ns !== "number" || !Number.isSafeInteger(ns) || ns < 0) return [];
    const bytes = ethernetBytes(entry.pdu);
    return bytes ? [{ ns, bytes }] : [];
  }).sort((a, b) => a.ns - b.ns);
  const bytes = new Uint8Array(24 + records.reduce((total, record) => total + 16 + record.bytes.length, 0));
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0xa1b23c4d, true);
  view.setUint16(4, 2, true);
  view.setUint16(6, 4, true);
  view.setUint32(16, 65553, true);
  view.setUint32(20, 1, true);
  let offset = 24;
  for (const record of records) {
    view.setUint32(offset, Math.floor(record.ns / 1_000_000_000), true);
    view.setUint32(offset + 4, record.ns % 1_000_000_000, true);
    view.setUint32(offset + 8, record.bytes.length, true);
    view.setUint32(offset + 12, record.bytes.length, true);
    bytes.set(record.bytes, offset + 16);
    offset += 16 + record.bytes.length;
  }
  return { bytes, count: records.length, omitted: entries.length - records.length };
}
