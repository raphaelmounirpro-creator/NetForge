import { describe, expect, it } from "vitest";
import { phoneScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { buildTelephony, dialedDigits, DTMF_FREQUENCIES } from "./telephony.js";
import { codes, command, find, ping, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * Téléphonie analogique (phase 13, tranche 2) sur phoneScenario :
 * CENTRAL1 line1 (01 99 00 00 01) — FLT1 — ligne l2 — FLT2 — TEL1, DSLAM1 et BOX1 sur les prises modem des filtres ;
 * CENTRAL1 line2 (01 99 00 00 02) — l8 — TEL2 ; line3 (01 99 00 00 03) sans poste.
 */
type Action = "off-hook" | "on-hook" | "dial";
/** Action sur un poste, appliquée tout de suite (comme l'adaptateur du Worker) ; renvoie la trace produite. */
function act(sim: Simulation, deviceId: string, action: Action, number?: string): TraceEntry[] {
  command(sim, number === undefined ? { type: "phone", deviceId, action } : { type: "phone", deviceId, action, number });
  return sim.run({ until: sim.time, maxEvents: 10_000 }).trace;
}
const phone = (sim: Simulation, deviceId: string) => sim.snapshot().devices.find((device) => device.deviceId === deviceId)?.phone;
const lines = (sim: Simulation) => sim.snapshot().devices.find((device) => device.deviceId === "central1")?.exchange?.lines.map((line) => `${line.portId}:${line.number ?? "-"}:${line.state}`);
const params = (trace: readonly TraceEntry[], code: TraceEntry["code"]) => find(trace, code)[0]?.params;
function started(options: Parameters<typeof phoneScenario>[0] = {}) {
  const sim = start(phoneScenario(options));
  const trace = settle(sim);
  return { sim, trace };
}

describe("Téléphonie : chemins des postes", () => {
  it("la voix traverse les filtres entre toutes leurs prises : TEL1 rejoint line1 par FLT2, la ligne et FLT1 ; TEL2 rejoint line2 en direct", () => {
    const telephony = buildTelephony(phoneScenario());
    expect([...telephony.phones.values()].map((item) => [item.deviceId, item.line?.key, item.line?.number, item.segments, item.reason])).toEqual([
      ["tel1", "central1/line1", "0199000001", ["l3", "l2", "l1"], null],
      ["tel2", "central1/line2", "0199000002", ["l8"], null],
    ]);
    expect(telephony.linesOf.get("central1")?.map((line) => line.portId)).toEqual(["line1", "line2", "line3"]);
    expect(buildTelephony(phoneScenario({ unnumbered: true })).phones.get("tel2")?.reason).toBe("no-number");
    expect(buildTelephony(phoneScenario({ cutAtM: 300 })).phones.get("tel2")).toMatchObject({ reason: "line-cut", cut: { linkId: "l8", positionM: 300, fromName: "CENTRAL1" } });
  });

  it("DTMF : paires de fréquences de la recommandation Q.23 ; numéro composé réduit à ses chiffres", () => {
    expect([DTMF_FREQUENCIES["1"], DTMF_FREQUENCIES["0"], DTMF_FREQUENCIES["9"], DTMF_FREQUENCIES["#"]]).toEqual([
      [697, 1209],
      [941, 1336],
      [852, 1477],
      [941, 1477],
    ]);
    expect([dialedDigits("01 99 00 00 02"), dialedDigits("01.99"), dialedDigits("+33"), dialedDigits("")]).toEqual(["0199000002", "0199", null, null]);
  });
});

describe("Téléphonie : appels par le central", () => {
  it("appel complet : tonalité, numérotation, sonnerie et retour d'appel, conversation, raccroché (le correspondant entend l'occupation)", () => {
    const { sim } = started();
    expect(codes(act(sim, "tel1", "off-hook"))).toEqual(["phone.dial-tone"]);
    expect(phone(sim, "tel1")).toMatchObject({ hook: "off", tone: "dial", number: "0199000001", service: null });
    const dialing = act(sim, "tel1", "dial", "01 99 00 00 02");
    expect(codes(dialing)).toEqual(["phone.dialed", "call.ringing", "phone.ringing"]);
    expect(params(dialing, "phone.dialed")).toMatchObject({ number: "0199000002", digits: 10, firstDigit: "0", low: 941, high: 1336 });
    expect(find(dialing, "phone.ringing")[0]).toMatchObject({ deviceId: "tel2", exchange: "call-1", params: { callerNumber: "0199000001", toDeviceId: "tel1" } });
    expect([phone(sim, "tel1")?.tone, phone(sim, "tel2")?.ringing]).toEqual(["ringback", true]);
    expect(lines(sim)).toEqual(["line1:0199000001:calling", "line2:0199000002:ringing", "line3:0199000003:idle"]);
    const answer = act(sim, "tel2", "off-hook");
    expect(codes(answer)).toEqual(["call.connected"]);
    expect([phone(sim, "tel1")?.tone, phone(sim, "tel2")?.tone, phone(sim, "tel2")?.peer]).toEqual(["conversation", "conversation", { deviceId: "tel1", number: "0199000001" }]);
    expect(lines(sim)?.slice(0, 2)).toEqual(["line1:0199000001:call", "line2:0199000002:call"]);
    expect(codes(act(sim, "tel1", "on-hook"))).toEqual(["call.released"]);
    expect([phone(sim, "tel1")?.tone, phone(sim, "tel2")?.tone, phone(sim, "tel2")?.peer]).toEqual(["none", "busy", null]);
    expect(lines(sim)?.slice(0, 2)).toEqual(["line1:0199000001:idle", "line2:0199000002:off-hook"]);
    expect(codes(act(sim, "tel2", "on-hook"))).toEqual(["phone.on-hook"]);
    expect(lines(sim)?.slice(0, 2)).toEqual(["line1:0199000001:idle", "line2:0199000002:idle"]);
    // Aucune temporisation : les appels sont des états, pas des événements en attente.
    expect(sim.pendingEvents).toBe(0);
  });

  it("occupé : poste appelé décroché, ou son propre numéro ; numéro non attribué : tonalité d'information spéciale, plus de numérotation possible", () => {
    const { sim } = started();
    act(sim, "tel2", "off-hook");
    act(sim, "tel1", "off-hook");
    const busy = act(sim, "tel1", "dial", "0199000002");
    expect(codes(busy)).toEqual(["phone.dialed", "call.busy"]);
    expect(params(busy, "call.busy")).toMatchObject({ number: "0199000002", toDeviceId: "tel2", own: false });
    expect(phone(sim, "tel1")?.tone).toBe("busy");
    act(sim, "tel1", "on-hook");
    act(sim, "tel1", "off-hook");
    expect(params(act(sim, "tel1", "dial", "0199000001"), "call.busy")).toMatchObject({ own: true });
    act(sim, "tel1", "on-hook");
    act(sim, "tel1", "off-hook");
    const unknown = act(sim, "tel1", "dial", "0199000099");
    expect(codes(unknown)).toEqual(["phone.dialed", "call.unknown-number"]);
    expect(params(unknown, "call.unknown-number")).toMatchObject({ number: "0199000099", exchangeName: "CENTRAL1" });
    expect(phone(sim, "tel1")?.tone).toBe("unobtainable");
    expect(sim.enqueue({ type: "phone", deviceId: "tel1", action: "dial", number: "0199000002" })).toMatchObject({ ok: false, code: "command.phone-no-dial-tone" });
  });

  it("ligne sans poste : le central la fait sonner, personne ne répond ; l'appelant raccroche : appel abandonné ; un appel qui sonne est abandonné aussi", () => {
    const { sim } = started();
    act(sim, "tel1", "off-hook");
    const nobody = act(sim, "tel1", "dial", "0199000003");
    expect(codes(nobody)).toEqual(["phone.dialed", "call.ringing-no-phone"]);
    expect(params(nobody, "call.ringing-no-phone")).toMatchObject({ number: "0199000003", toDeviceId: null, reason: "no-phone" });
    expect(lines(sim)?.[2]).toBe("line3:0199000003:ringing");
    expect(codes(act(sim, "tel1", "on-hook"))).toEqual(["call.abandoned"]);
    expect(lines(sim)?.[2]).toBe("line3:0199000003:idle");
    act(sim, "tel1", "off-hook");
    act(sim, "tel1", "dial", "0199000002");
    expect(params(act(sim, "tel1", "on-hook"), "call.abandoned")).toMatchObject({ toDeviceId: "tel2", connected: false });
    expect(phone(sim, "tel2")).toMatchObject({ ringing: false, peer: null });
  });

  it("voix et VDSL2 sur la même paire grâce aux filtres : synchronisation à 0 s et ping pendant la conversation", () => {
    const { sim, trace } = started();
    expect(find(trace, "dsl.sync")[0]?.params).toMatchObject({ linkId: "l2", technology: "vdsl2" });
    // Chaîne xDSL l4, l2, l5 (1 004 m en 4/10) : 15,06 dB.
    expect(find(trace, "dsl.sync")[0]?.params["attenuationDb"]).toBeCloseTo(15.06, 10);
    act(sim, "tel1", "off-hook");
    act(sim, "tel1", "dial", "0199000002");
    act(sim, "tel2", "off-hook");
    const result = ping(sim, "srv", "10.0.0.2");
    settle(sim);
    expect(result()?.attempts.map((attempt) => attempt.status)).toEqual(["reply"]);
    expect(phone(sim, "tel1")?.tone).toBe("conversation");
    // Câbles qui ne portent que la voix : paire continue, sans débit.
    expect(sim.snapshot().links.filter((link) => link.phy.voice === true).map((link) => [link.linkId, link.phy.status])).toEqual([
      ["l1", "ok"],
      ["l3", "ok"],
      ["l8", "ok"],
    ]);
  });

  it("ligne coupée par le formateur : pas de tonalité, expliqué ; appeler ce poste fait sonner une ligne sans poste joignable", () => {
    const { sim } = started({ cutAtM: 300 });
    const silent = act(sim, "tel2", "off-hook");
    expect(codes(silent)).toEqual(["phone.no-dial-tone"]);
    expect(params(silent, "phone.no-dial-tone")).toMatchObject({ reason: "line-cut", positionM: 300, fromName: "CENTRAL1", number: "0199000002" });
    expect(phone(sim, "tel2")).toMatchObject({ tone: "none", service: "line-cut" });
    expect(sim.snapshot().links.find((link) => link.linkId === "l8")?.phy).toMatchObject({ status: "no-link", reason: "line-cut", voice: true });
    act(sim, "tel1", "off-hook");
    expect(params(act(sim, "tel1", "dial", "0199000002"), "call.ringing-no-phone")).toMatchObject({ toDeviceId: "tel2", reason: "line-cut" });
  });

  it("ligne sans numéro : le central ne la dessert pas ; poste et modem inversés sur le filtre : la voix passe, l'xDSL est arrêté par le filtre", () => {
    const unnumbered = started({ unnumbered: true });
    expect(params(act(unnumbered.sim, "tel2", "off-hook"), "phone.no-dial-tone")).toMatchObject({ reason: "no-number", exchangeName: "CENTRAL1", linePortId: "line2", number: null });
    const swapped = started({ swapped: true });
    expect(find(swapped.trace, "dsl.sync")).toEqual([]);
    expect(find(swapped.trace, "phy.no-link").map((entry) => [entry.deviceId, entry.params["reason"], entry.params["otherDeviceName"], entry.params["otherPortId"]])).toEqual([
      // Le poste branché sur la prise modem reçoit la chaîne xDSL du DSLAM : elle ne relie pas un DSLAM à un modem.
      ["dslam1", "dsl-ends", "TEL1", "line"],
      ["box1", "filtered", "FLT2", "phone"],
    ]);
    expect(codes(act(swapped.sim, "tel1", "off-hook"))).toEqual(["phone.dial-tone"]);
  });

  it("câble coupé pendant la conversation : l'appel est perdu, le correspondant entend l'occupation ; le VDSL2 tombe aussi", () => {
    const { sim } = started();
    act(sim, "tel1", "off-hook");
    act(sim, "tel1", "dial", "0199000002");
    act(sim, "tel2", "off-hook");
    command(sim, { type: "set-link", linkId: "l2", up: false });
    const cut = sim.run({ until: sim.time, maxEvents: 10_000 }).trace;
    expect(find(cut, "call.line-lost")[0]).toMatchObject({ deviceId: "tel1", params: { toDeviceId: "tel2", connected: true } });
    expect([phone(sim, "tel1")?.tone, phone(sim, "tel1")?.service, phone(sim, "tel2")?.tone]).toEqual(["none", "line-down", "busy"]);
    expect(sim.snapshot().links.find((link) => link.linkId === "l2")?.up).toBe(false);
    // Poste qui sonne quand sa ligne est coupée : il ne sonne plus, l'appelant entend toujours le retour d'appel.
    const ringing = started();
    act(ringing.sim, "tel1", "off-hook");
    act(ringing.sim, "tel1", "dial", "0199000002");
    command(ringing.sim, { type: "set-link", linkId: "l8", up: false });
    expect(codes(ringing.sim.run({ until: ringing.sim.time, maxEvents: 10_000 }).trace)).toEqual(["command.link-down", "call.line-lost"]);
    expect([phone(ringing.sim, "tel2")?.ringing, phone(ringing.sim, "tel1")?.tone]).toEqual([false, "ringback"]);
  });

  it("actions refusées : équipement qui n'est pas un poste, crochet déjà dans l'état demandé, numéro invalide", () => {
    const { sim } = started();
    expect(sim.enqueue({ type: "phone", deviceId: "pc1", action: "off-hook" })).toMatchObject({ ok: false, code: "command.not-a-phone" });
    expect(sim.enqueue({ type: "phone", deviceId: "tel1", action: "on-hook" })).toMatchObject({ ok: false, code: "command.phone-on-hook" });
    expect(sim.enqueue({ type: "phone", deviceId: "tel1", action: "dial", number: "0199000002" })).toMatchObject({ ok: false, code: "command.phone-on-hook" });
    act(sim, "tel1", "off-hook");
    expect(sim.enqueue({ type: "phone", deviceId: "tel1", action: "off-hook" })).toMatchObject({ ok: false, code: "command.phone-off-hook" });
    expect(sim.enqueue({ type: "phone", deviceId: "tel1", action: "dial", number: "01 99 abc" })).toMatchObject({ ok: false, code: "command.invalid-number" });
    expect(sim.commandLog.map((entry) => entry.command)).toEqual([{ type: "phone", deviceId: "tel1", action: "off-hook" }]);
  });
});
