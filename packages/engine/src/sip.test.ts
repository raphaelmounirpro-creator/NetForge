import { describe, expect, it } from "vitest";
import { sipScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { SIP_T1, SIP_TRANSACTION_TIMEOUT, sipBytes, sipText, type SipMessage } from "./sip.js";
import { fromSeconds } from "./time.js";
import { command, find, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * SIP simplifié (phase 13, tranche 3) sur sipScenario : SW1 (SC-24P, PoE) ; IPBX1 10.0.10.1 (extensions 201, 202, 203) ;
 * TELIP1 10.0.10.21 (201), TELIP2 10.0.10.22 (202).
 */
type Action = "off-hook" | "on-hook" | "dial";
function act(sim: Simulation, deviceId: string, action: Action, number?: string): TraceEntry[] {
  command(sim, number === undefined ? { type: "phone", deviceId, action } : { type: "phone", deviceId, action, number });
  return settle(sim);
}
/** Messages SIP émis : « équipement : libellé ». */
const sent = (trace: readonly TraceEntry[]) => find(trace, "sip.sent").map((entry) => `${entry.deviceId ?? ""}: ${String(entry.params["label"])}`);
const decisions = (trace: readonly TraceEntry[]) => trace.filter((entry) => entry.code.startsWith("sip.") && entry.code !== "sip.sent").map((entry) => `${entry.deviceId ?? ""}: ${entry.code}`);
const phone = (sim: Simulation, id: string) => sim.snapshot().devices.find((device) => device.deviceId === id)?.phone;
const pbx = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "ipbx1")?.pbx?.extensions.map((item) => `${item.extension}:${item.contact ?? "-"}:${item.state}:${item.peer ?? "-"}`);
function started(options: Parameters<typeof sipScenario>[0] = {}) {
  const sim = start(sipScenario(options));
  return { sim, trace: settle(sim) };
}

describe("SIP : messages", () => {
  it("texte émis : ligne de départ et en-têtes de la RFC 3261, corps SDP ; taille = longueur du texte", () => {
    const register: SipMessage = {
      kind: "sip",
      method: "REGISTER",
      requestUri: "sip:10.0.10.1",
      status: null,
      via: { address: "10.0.10.21", branch: "z9hG4bK1" },
      from: { uri: "sip:201@10.0.10.1", tag: "t2" },
      to: { uri: "sip:201@10.0.10.1", tag: null },
      callId: "3@10.0.10.21",
      cseq: { sequence: 1, method: "REGISTER" },
      contact: "sip:201@10.0.10.21",
      expires: 3600,
      sdpAddress: null,
    };
    expect(sipText(register).split("\r\n")).toEqual([
      "REGISTER sip:10.0.10.1 SIP/2.0",
      "Via: SIP/2.0/UDP 10.0.10.21:5060;branch=z9hG4bK1",
      "Max-Forwards: 70",
      "From: <sip:201@10.0.10.1>;tag=t2",
      "To: <sip:201@10.0.10.1>",
      "Call-ID: 3@10.0.10.21",
      "CSeq: 1 REGISTER",
      "Contact: <sip:201@10.0.10.21>",
      "Expires: 3600",
      "Content-Length: 0",
      "",
      "",
    ]);
    expect(sipBytes(register)).toBe(sipText(register).length);
    const ringing: SipMessage = { ...register, method: null, requestUri: null, status: 180, to: { uri: register.to.uri, tag: "t9" }, cseq: { sequence: 1, method: "INVITE" }, contact: null, expires: null, sdpAddress: "10.0.10.22" };
    const text = sipText(ringing);
    expect(text.startsWith("SIP/2.0 180 Ringing\r\n")).toBe(true);
    expect(text).toContain("To: <sip:201@10.0.10.1>;tag=t9\r\nCall-ID");
    expect(text).toContain("m=audio 49170 RTP/AVP 0\r\na=rtpmap:0 PCMU/8000");
    const body = text.slice(text.indexOf("\r\n\r\n") + 4);
    expect(text).toContain(`Content-Length: ${String(body.length)}`);
  });
});

describe("SIP : enregistrement", () => {
  it("téléphones alimentés en PoE puis enregistrés : REGISTER et 200 OK, contacts retenus par l'IPBX ; extension sans téléphone", () => {
    const { sim, trace } = started();
    expect(find(trace, "poe.powered").map((entry) => [entry.deviceId, entry.params["demandW"]])).toEqual([
      ["telip1", 7],
      ["telip2", 7],
    ]);
    expect(sent(trace)).toEqual(["telip1: REGISTER", "telip2: REGISTER", "ipbx1: 200 OK", "ipbx1: 200 OK"]);
    expect(decisions(trace)).toEqual(["ipbx1: sip.binding", "ipbx1: sip.binding", "telip1: sip.registered", "telip2: sip.registered"]);
    expect(phone(sim, "telip1")?.sip).toEqual({ server: "10.0.10.1", extension: "201", registration: "registered", failure: null });
    expect(pbx(sim)).toEqual(["201:10.0.10.21:idle:-", "202:10.0.10.22:idle:-", "203:-:idle:-"]);
    // Le message traverse vraiment le réseau simulé : ARP, puis trame vers l'IPBX.
    expect(find(trace, "arp.request-sent", "telip1")).toHaveLength(1);
  });

  it("extension non déclarée : 404, téléphone non enregistré ; au décroché, pas de tonalité, expliqué", () => {
    const { sim, trace } = started({ unknownExtension: true });
    expect(find(trace, "sip.register-refused")[0]?.params).toMatchObject({ extension: "209", address: "10.0.10.22" });
    expect(find(trace, "sip.register-failed")[0]).toMatchObject({ deviceId: "telip2", params: { reason: "not-found", status: 404 } });
    expect(phone(sim, "telip2")).toMatchObject({ service: "not-registered", sip: { registration: "failed", failure: "not-found" } });
    const silent = act(sim, "telip2", "off-hook");
    expect(find(silent, "phone.no-dial-tone")[0]?.params).toMatchObject({ reason: "not-registered", failure: "not-found", extension: "209" });
    expect(sim.enqueue({ type: "phone", deviceId: "telip2", action: "dial", number: "201" })).toMatchObject({ ok: false, code: "command.phone-no-dial-tone" });
  });

  it("IPBX injoignable : REGISTER retransmis à 0,5 s, 1,5 s, 3,5 s… (T1 doublé, plafonné à 4 s), échec à 32 s", () => {
    const { sim, trace } = started({ ipbxUnplugged: true });
    const times = find(trace, "sip.sent", "telip1").map((entry) => entry.time / fromSeconds(1));
    expect(times).toEqual([0, 0.5, 1.5, 3.5, 7.5, 11.5, 15.5, 19.5, 23.5, 27.5, 31.5]);
    expect(find(trace, "sip.register-failed", "telip1")[0]).toMatchObject({ time: SIP_TRANSACTION_TIMEOUT, params: { reason: "timeout" } });
    expect(SIP_TRANSACTION_TIMEOUT).toBe(64 * SIP_T1);
    expect(phone(sim, "telip1")?.sip?.failure).toBe("timeout");
  });

  it("sans PoE (switch S-24) : téléphones éteints, aucun REGISTER ; câble coupé puis rétabli : nouvel enregistrement", () => {
    const off = started({ noPoe: true });
    expect(find(off.trace, "poe.denied").map((entry) => entry.params["reason"])).toEqual(["no-pse", "no-pse"]);
    expect(find(off.trace, "sip.sent")).toEqual([]);
    expect(phone(off.sim, "telip1")?.sip).toMatchObject({ registration: "failed", failure: "no-power" });
    const { sim } = started();
    command(sim, { type: "set-link", linkId: "l2", up: false });
    const lost = settle(sim);
    expect(find(lost, "poe.power-lost").map((entry) => entry.deviceId)).toEqual(["telip1"]);
    expect(phone(sim, "telip1")?.sip?.registration).toBe("failed");
    command(sim, { type: "set-link", linkId: "l2", up: true });
    const back = settle(sim);
    expect(decisions(back)).toEqual(["ipbx1: sip.binding", "telip1: sip.registered"]);
  });
});

describe("SIP : appels par l'IPBX (agent dos à dos)", () => {
  it("appel complet : INVITE, 100 Trying, INVITE relayé, 180 Ringing, 200 OK, ACK ; BYE relayé à l'autre téléphone", () => {
    const { sim } = started();
    expect(decisions(act(sim, "telip1", "off-hook"))).toEqual(["telip1: sip.dial-tone"]);
    const dialing = act(sim, "telip1", "dial", "202");
    expect(sent(dialing)).toEqual(["telip1: INVITE", "ipbx1: 100 Trying", "ipbx1: INVITE", "telip2: 180 Ringing", "ipbx1: 180 Ringing"]);
    expect(decisions(dialing)).toEqual(["telip1: sip.dialed", "ipbx1: sip.routed", "telip2: sip.incoming", "telip1: sip.ringback"]);
    expect([phone(sim, "telip1")?.tone, phone(sim, "telip2")?.ringing, phone(sim, "telip2")?.peer]).toEqual(["ringback", true, { deviceId: null, number: "201" }]);
    expect(pbx(sim)?.slice(0, 2)).toEqual(["201:10.0.10.21:calling:202", "202:10.0.10.22:ringing:201"]);
    // L'offre SDP de l'appelant est relayée : la voix ira directement d'un téléphone à l'autre.
    const relayed = find(dialing, "sip.sent", "ipbx1").find((entry) => entry.params["label"] === "INVITE")?.pdu as SipMessage | null | undefined;
    expect(relayed?.sdpAddress).toBe("10.0.10.21");
    const answer = act(sim, "telip2", "off-hook");
    expect(sent(answer)).toEqual(["telip2: 200 OK", "ipbx1: 200 OK", "telip1: ACK", "ipbx1: ACK"]);
    expect(decisions(answer)).toEqual(["telip1: sip.connected"]);
    expect([phone(sim, "telip1")?.tone, phone(sim, "telip2")?.tone]).toEqual(["conversation", "conversation"]);
    expect(pbx(sim)?.slice(0, 2)).toEqual(["201:10.0.10.21:call:202", "202:10.0.10.22:call:201"]);
    const hangup = act(sim, "telip2", "on-hook");
    expect(sent(hangup)).toEqual(["telip2: BYE", "ipbx1: 200 OK", "ipbx1: BYE", "telip1: 200 OK"]);
    expect(decisions(hangup)).toEqual(["telip1: sip.ended"]);
    expect([phone(sim, "telip1")?.tone, phone(sim, "telip1")?.peer]).toEqual(["busy", null]);
    expect(pbx(sim)?.slice(0, 2)).toEqual(["201:10.0.10.21:idle:-", "202:10.0.10.22:idle:-"]);
  });

  it("refus expliqués : extension inconnue (404), extension non enregistrée (480), téléphone appelé décroché (486)", () => {
    const { sim } = started();
    act(sim, "telip1", "off-hook");
    const unknown = act(sim, "telip1", "dial", "299");
    expect(sent(unknown)).toEqual(["telip1: INVITE", "ipbx1: 100 Trying", "ipbx1: 404 Not Found", "telip1: ACK"]);
    expect(find(unknown, "sip.call-failed")[0]?.params).toMatchObject({ extension: "299", status: 404 });
    expect(phone(sim, "telip1")?.tone).toBe("unobtainable");
    act(sim, "telip1", "on-hook");
    act(sim, "telip1", "off-hook");
    const unavailable = act(sim, "telip1", "dial", "203");
    expect(decisions(unavailable)).toEqual(["telip1: sip.dialed", "ipbx1: sip.unavailable", "telip1: sip.call-failed"]);
    expect(find(unavailable, "sip.call-failed")[0]?.params["status"]).toBe(480);
    act(sim, "telip1", "on-hook");
    act(sim, "telip2", "off-hook");
    act(sim, "telip1", "off-hook");
    const busy = act(sim, "telip1", "dial", "202");
    expect(sent(busy)).toEqual(["telip1: INVITE", "ipbx1: 100 Trying", "ipbx1: INVITE", "telip2: 486 Busy Here", "ipbx1: ACK", "ipbx1: 486 Busy Here", "telip1: ACK"]);
    expect(phone(sim, "telip1")?.tone).toBe("busy");
  });

  it("appelant qui raccroche pendant la sonnerie : CANCEL, 200 OK, 487 relayés et acquittés ; l'appelé cesse de sonner", () => {
    const { sim } = started();
    act(sim, "telip1", "off-hook");
    act(sim, "telip1", "dial", "202");
    const cancel = act(sim, "telip1", "on-hook");
    expect(sent(cancel)).toEqual(["telip1: CANCEL", "ipbx1: 200 OK", "ipbx1: 487 Request Terminated", "ipbx1: CANCEL", "telip1: ACK", "telip2: 200 OK", "telip2: 487 Request Terminated", "ipbx1: ACK"]);
    expect(decisions(cancel)).toEqual(["telip2: sip.cancelled"]);
    expect([phone(sim, "telip2")?.ringing, phone(sim, "telip1")?.peer]).toEqual([false, null]);
    expect(pbx(sim)?.slice(0, 2)).toEqual(["201:10.0.10.21:idle:-", "202:10.0.10.22:idle:-"]);
  });

  it("appelé devenu injoignable après son enregistrement : l'IPBX abandonne à 32 s et répond 408 à l'appelant", () => {
    const { sim } = started();
    command(sim, { type: "set-link", linkId: "l3", up: false });
    settle(sim);
    act(sim, "telip1", "off-hook");
    const dialing = act(sim, "telip1", "dial", "202");
    const relays = find(dialing, "sip.sent", "ipbx1").filter((entry) => entry.params["label"] === "INVITE");
    expect(relays.length).toBeGreaterThan(1);
    expect(find(dialing, "sip.timeout")[0]?.params).toMatchObject({ extension: "202", caller: "201" });
    expect(find(dialing, "sip.call-failed")[0]?.params).toMatchObject({ extension: "202", status: 408 });
  });

  it("actions refusées : PC, téléphone raccroché ; même déroulé à chaque exécution", () => {
    const { sim } = started();
    expect(sim.enqueue({ type: "phone", deviceId: "ipbx1", action: "off-hook" })).toMatchObject({ ok: false, code: "command.not-a-phone" });
    expect(sim.enqueue({ type: "phone", deviceId: "telip1", action: "dial", number: "202" })).toMatchObject({ ok: false, code: "command.phone-on-hook" });
    const run = () => {
      const { sim: other } = started();
      return [...act(other, "telip1", "off-hook"), ...act(other, "telip1", "dial", "202"), ...act(other, "telip2", "off-hook")].map((entry) => `${String(entry.time)} ${entry.code}`);
    };
    expect(run()).toEqual(run());
  });
});
