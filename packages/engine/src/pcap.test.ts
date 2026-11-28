import { describe, expect, it } from "vitest";
import { encodePcap } from "./pcap.js";
import type { EthernetFrame } from "./pdu.js";
import type { TraceEntry } from "./trace.js";

const frame: EthernetFrame = {
  kind: "ethernet",
  source: "02:00:00:00:00:01",
  destination: "02:00:00:00:00:02",
  vlan: 10,
  payload: {
    kind: "ipv4", source: "192.0.2.1", destination: "192.0.2.2", ttl: 64, identification: 0x1234,
    payload: { kind: "icmp", type: "echo-request", identifier: 1, sequence: 2, dataLength: 3 },
  },
};

function transmission(departure: number, pdu: EthernetFrame): TraceEntry {
  return {
    event: 1, parent: null, time: 0, deviceId: "a", portId: "eth0", exchange: null,
    code: "eth.transmit", params: { departure }, pdu,
  };
}

describe("export PCAP", () => {
  it("sérialise un écho étiqueté avec horodatage nanoseconde et sommes de contrôle", () => {
    const capture = encodePcap([transmission(1_000_000_023, frame)]);
    expect(capture.count).toBe(1);
    const view = new DataView(capture.bytes.buffer);
    expect([view.getUint32(24, true), view.getUint32(28, true), view.getUint32(32, true)]).toEqual([1, 23, 60]);
    expect(Array.from(capture.bytes.slice(52, 58))).toEqual([0x81, 0, 0, 10, 8, 0]);
    expect(view.getUint16(60)).toBe(31);
    expect(view.getUint16(68)).toBe(0xe4a6);
    expect(view.getUint16(80)).toBe(0xf7fc);
  });

  it("trie les départs et compte les trames hors périmètre", () => {
    const capture = encodePcap([
      transmission(20, frame),
      transmission(10, frame),
      { ...transmission(15, frame), pdu: null },
    ]);
    expect([capture.count, capture.omitted]).toEqual([2, 1]);
    const view = new DataView(capture.bytes.buffer);
    expect([view.getUint32(28, true), view.getUint32(104, true)]).toEqual([10, 20]);
  });
});
