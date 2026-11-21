import { describe, expect, it } from "vitest";
import type { EthernetFrame, UdpDatagram } from "./pdu.js";
import { delayImpairment, lossImpairment, mosFromR, voiceScore } from "./quality.js";
import { voiceQosScenario } from "./scenarios.js";
import type { Simulation } from "./simulation.js";
import { command, find, settle, start } from "./test-support/helpers.js";
import type { TraceEntry } from "./trace.js";

/*
 * VLAN voix, QoS et qualité (phase 13, tranche 4) sur voiceQosScenario : TELIP1 (VLAN 20) et PC1 (VLAN 10) sur le site,
 * ligne VDSL2 de 1 km (6 Mbit/s montants) entre BOX1 et DSLAM1, IPBX1, TELIP2 et SRV chez l'opérateur.
 */
function run(sim: Simulation, value: Parameters<typeof command>[1]): TraceEntry[] {
  command(sim, value);
  return sim.run({ until: sim.time, maxEvents: 100_000 }).trace;
}
/** Appel TELIP1 → 202 ; générateur éventuel lancé pendant la sonnerie ; réponse ; échanges calculés jusqu'au bout. */
function call(options: { voicePriority?: boolean; loadMbps?: number } = {}) {
  const sim = start(voiceQosScenario({ voicePriority: options.voicePriority === true }));
  settle(sim);
  run(sim, { type: "phone", deviceId: "telip1", action: "off-hook" });
  run(sim, { type: "phone", deviceId: "telip1", action: "dial", number: "202" });
  settle(sim);
  const before = options.loadMbps === undefined ? [] : run(sim, { type: "traffic", deviceId: "pc1", destination: "172.16.0.100", rateMbps: options.loadMbps, seconds: 8 });
  run(sim, { type: "phone", deviceId: "telip2", action: "off-hook" });
  const trace = [...before, ...sim.run({ stopWhenIdle: true, maxEvents: 5_000_000 }).trace];
  const quality = (id: string) => find(trace, "rtp.quality", id)[0]?.params;
  return { sim, trace, quality };
}
const ipOf = (entry: TraceEntry) => {
  const frame = entry.pdu as EthernetFrame | null;
  return frame?.payload.kind === "ipv4" ? frame.payload : null;
};

describe("Score de qualité (modèle E simplifié, UIT-T G.107)", () => {
  it("valeurs de référence calculées à la main : R = 93,2 sans dégradation, Idd, Ie-eff, MOS", () => {
    expect(voiceScore(0, 0)).toMatchObject({ taMs: 20, idd: 0, ieEff: 0, r: 93.2 });
    // MOS à R = 93,2 : 1 + 0,035 × 93,2 + 93,2 × 33,2 × 6,8 × 7e-6 = 4,4093.
    expect(voiceScore(0, 0).mos).toBeCloseTo(4.4093, 4);
    // Idd nul jusqu'à mT = 100 ms ; à Ta = 200 ms, X = 1 : 25 × (2^(1/6) − 3 × (1 + 3^-6)^(1/6) + 2) = 3,0444.
    expect([delayImpairment(100), delayImpairment(200)].map((value) => Number(value.toFixed(4)))).toEqual([0, 3.0444]);
    // Ie-eff à 1 % de pertes, Ie = 0, Bpl = 4,3, BurstR = 1 : 95 × 1 / (1 + 4,3) = 17,92.
    expect(lossImpairment(1)).toBeCloseTo(17.9245, 4);
    // MOS à R = 50 : 1 + 1,75 + 50 × (−10) × 50 × 7e-6 = 2,575 ; borné à 1 en dessous, 4,5 au-dessus de 100.
    expect([mosFromR(50), mosFromR(2), mosFromR(-5), mosFromR(120)]).toEqual([2.575, 1, 1, 4.5]);
  });
});

describe("Voix sur IP : flux RTP, VLAN voix, marquage", () => {
  it("appel établi : 5 s de G.711 dans chaque sens (250 paquets de 172 octets), marqués EF ; SIP marqué CS5 ; qualité parfaite", () => {
    const { trace, quality, sim } = call();
    expect(find(trace, "rtp.start").map((entry) => [entry.deviceId, entry.params["packets"], entry.params["bytes"], entry.params["dscp"]])).toEqual([
      ["telip1", 250, 172, 46],
      ["telip2", 250, 172, 46],
    ]);
    for (const id of ["telip1", "telip2"]) expect(quality(id)).toMatchObject({ sent: 250, received: 250, lossPercent: 0, r: 93.2 });
    const rtpFrames = find(trace, "eth.transmit").filter((entry) => (ipOf(entry)?.payload as UdpDatagram | undefined)?.payload.kind === "rtp");
    expect(new Set(rtpFrames.map((entry) => ipOf(entry)?.dscp))).toEqual(new Set([46]));
    const sipFrames = find(trace, "eth.transmit").filter((entry) => (ipOf(entry)?.payload as UdpDatagram | undefined)?.payload.kind === "sip");
    expect(new Set(sipFrames.map((entry) => ipOf(entry)?.dscp))).toEqual(new Set([40]));
    // VLAN voix : la voix de TELIP1 est étiquetée VLAN 20 sur le trunk vers R1 (l4).
    expect(new Set(rtpFrames.filter((entry) => entry.params["linkId"] === "l4").map((entry) => entry.params["vlan"]))).toEqual(new Set([20]));
    const view = sim.snapshot().devices.find((device) => device.deviceId === "telip2")?.phone?.quality;
    expect([view?.sent, view?.received, view?.mos.toFixed(3)]).toEqual([250, 250, "4.409"]);
  });

  it("le flux s'arrête au raccroché : rapport sur les paquets réellement émis", () => {
    const sim = start(voiceQosScenario());
    settle(sim);
    run(sim, { type: "phone", deviceId: "telip1", action: "off-hook" });
    run(sim, { type: "phone", deviceId: "telip1", action: "dial", number: "202" });
    settle(sim);
    run(sim, { type: "phone", deviceId: "telip2", action: "off-hook" });
    sim.run({ until: sim.time + 1_000_000_000, maxEvents: 1_000_000 });
    run(sim, { type: "phone", deviceId: "telip1", action: "on-hook" });
    const trace = settle(sim);
    const report = find(trace, "rtp.quality", "telip2")[0]?.params;
    expect(Number(report?.["sent"])).toBeLessThan(250);
    expect(report?.["received"]).toBe(report?.["sent"]);
  });
});

describe("Congestion de la ligne et priorité à la voix", () => {
  it("générateur à 10 Mbit/s sur 6 Mbit/s montants, sans priorité : file pleine (100 trames), voix perdue et retardée, score dégradé", () => {
    const { trace, quality } = call({ loadMbps: 10 });
    const drops = find(trace, "eth.queue-drop");
    expect(drops.every((entry) => entry.deviceId === "box1" && entry.portId === "dsl0" && entry.params["limit"] === 100)).toBe(true);
    expect(drops.some((entry) => entry.params["voice"] === true)).toBe(true);
    const up = quality("telip2");
    expect(Number(up?.["lossPercent"])).toBeGreaterThan(50);
    // Retard de file : au plus 100 trames de 1 292 octets (+ 20 de préambule et intervalle) à 6 Mbit/s, soit 175 ms.
    expect(Number(up?.["delayMs"])).toBeGreaterThan(100);
    expect(Number(up?.["delayMs"])).toBeLessThan(180);
    expect(Number(up?.["mos"])).toBeLessThan(1.5);
    // Sens descendant (30 Mbit/s, non saturé) : intact.
    expect(quality("telip1")).toMatchObject({ received: 250, lossPercent: 0, r: 93.2 });
  });

  it("même charge, priorité à la voix sur BOX1 : la voix passe devant la file, sans perte ; le reste du trafic est toujours écarté", () => {
    const { trace, quality } = call({ loadMbps: 10, voicePriority: true });
    const drops = find(trace, "eth.queue-drop");
    expect(drops.length).toBeGreaterThan(0);
    expect(drops.some((entry) => entry.params["voice"] === true)).toBe(false);
    const up = quality("telip2");
    expect(up).toMatchObject({ sent: 250, received: 250, lossPercent: 0, r: 93.2 });
    // Attente d'au plus une trame en cours d'émission : 1 312 octets à 6 Mbit/s = 1,75 ms.
    expect(Number(up?.["delayMs"])).toBeLessThan(3);
  });

  it("générateur : PC seulement, débit de 0,1 à 20 Mbit/s, durée de 0,1 à 10 s ; datagrammes sans réponse (port 9)", () => {
    const sim = start(voiceQosScenario());
    settle(sim);
    expect(sim.enqueue({ type: "traffic", deviceId: "telip1", destination: "172.16.0.100", rateMbps: 1, seconds: 1 })).toMatchObject({ ok: false, code: "command.not-a-pc" });
    expect(sim.enqueue({ type: "traffic", deviceId: "pc1", destination: "172.16.0.100", rateMbps: 25, seconds: 1 })).toMatchObject({ ok: false, code: "command.invalid-rate" });
    expect(sim.enqueue({ type: "traffic", deviceId: "pc1", destination: "172.16.0.100", rateMbps: 1, seconds: 0 })).toMatchObject({ ok: false, code: "command.invalid-duration" });
    expect(sim.enqueue({ type: "traffic", deviceId: "pc1", destination: "nulle-part", rateMbps: 1, seconds: 1 })).toMatchObject({ ok: false, code: "command.invalid-destination" });
    command(sim, { type: "traffic", deviceId: "pc1", destination: "172.16.0.100", rateMbps: 1, seconds: 1 });
    const trace = settle(sim);
    // 1 250 octets toutes les 10 ms à 1 Mbit/s : 100 datagrammes en 1 s.
    expect(find(trace, "traffic.start")[0]?.params).toMatchObject({ packets: 100, bytes: 1250 });
    expect(find(trace, "traffic.done")[0]?.params).toMatchObject({ packets: 100 });
    expect(find(trace, "udp.no-service", "srv")).toEqual([]);
    expect(find(trace, "eth.queue-drop")).toEqual([]);
  });
});
