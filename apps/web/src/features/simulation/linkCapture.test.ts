import type { EthernetFrame, TraceEntry } from "@netforge/engine";
import { describe, expect, it } from "vitest";
import { captureLink, LINK_CAPTURE_LIMIT, observedMbps } from "./linkCapture";

const frame: EthernetFrame = {
  kind: "ethernet",
  source: "02:00:00:00:00:01",
  destination: "ff:ff:ff:ff:ff:ff",
  payload: { kind: "arp", operation: "request", senderMac: "02:00:00:00:00:01", senderIp: "192.0.2.1", targetMac: "00:00:00:00:00:00", targetIp: "192.0.2.2" },
};

function transmit(event: number, linkId: string, pdu: TraceEntry["pdu"] = frame) {
  const entry: TraceEntry = {
    event, parent: null, time: event, deviceId: "sw1", portId: "ge1", exchange: null,
    code: "eth.transmit", params: { linkId, bytes: 64 }, pdu,
  };
  return { key: event, entry };
}

describe("capture Ethernet d’un lien", () => {
  it("compte toutes les trames du lien présentes dans le journal et ne conserve que les plus récentes", () => {
    const journal = Array.from({ length: LINK_CAPTURE_LIMIT + 2 }, (_, index) => transmit(index, "l1"));
    const result = captureLink([...journal, transmit(1000, "l2"), transmit(1001, "l1", null)], "l1");
    expect(result.frameCount).toBe(LINK_CAPTURE_LIMIT + 2);
    expect(result.bytes).toBe((LINK_CAPTURE_LIMIT + 2) * 64);
    expect(result.frames.map(({ event }) => event)).toEqual(journal.slice(2).map(({ key }) => key));
    expect(captureLink(journal, "l3")).toMatchObject({ frameCount: 0, bytes: 0, frames: [] });
  });

  it("distingue les VLAN et associe uniquement les alertes attribuées au lien", () => {
    const alert = transmit(4, "l1");
    const result = captureLink([
      transmit(1, "l1", { ...frame, vlan: 10 }),
      transmit(2, "l1", { ...frame, vlan: 20 }),
      transmit(3, "l1", { ...frame, vlan: 20 }),
      { ...alert, entry: { ...alert.entry, code: "vlan.not-allowed" } },
      { ...alert, entry: { ...alert.entry, code: "eth.link-down", params: { linkId: "l2" } } },
    ], "l1");
    expect(result.flows.map(({ vlan, bytes }) => [vlan, bytes])).toEqual([[20, 128], [10, 64]]);
    expect(result.alerts.map(({ entry }) => entry.code)).toEqual(["vlan.not-allowed"]);
  });

  it("convertit les octets rapportés au temps simulé en Mbit/s", () => {
    expect(observedMbps(125_000, 100, 1_000_000_100)).toBe(1);
    expect(observedMbps(64, 100, 100)).toBeNull();
  });
});
