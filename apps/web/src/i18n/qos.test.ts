import { createSimulation, voiceQosScenario, type EthernetFrame, type SimCommand, type Simulation, type TraceEntry } from "@netforge/engine";
import type { NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { qualityLines, verdictText } from "./quality";
import { buildNameIndex, cableLabels, formatTrace, pduLayers, traceCategory } from "./simulation";
import { showSip } from "./telephony";

/* VLAN voix, QoS et qualité (phase 13, tranche 4) : textes sur de vraies traces et vues du moteur. */
function call(voicePriority: boolean, loadMbps: number | null) {
  const doc: NfgDocument = voiceQosScenario({ voicePriority });
  const created = createSimulation(doc);
  if (!created.ok) throw new Error("document refusé");
  const sim: Simulation = created.simulation;
  const trace: TraceEntry[] = [...sim.run({ stopWhenIdle: true, maxEvents: 5_000_000 }).trace];
  const apply = (command: SimCommand, settle: boolean) => {
    const outcome = sim.enqueue(command);
    if (!outcome.ok) throw new Error(`commande refusée : ${outcome.code}`);
    // Plus de 100 000 décisions sous congestion : ajoutées une à une (une décomposition dépasserait la pile).
    for (const entry of sim.run(settle ? { stopWhenIdle: true, maxEvents: 5_000_000 } : { until: sim.time, maxEvents: 100_000 }).trace) trace.push(entry);
  };
  apply({ type: "phone", deviceId: "telip1", action: "off-hook" }, false);
  apply({ type: "phone", deviceId: "telip1", action: "dial", number: "202" }, true);
  if (loadMbps !== null) apply({ type: "traffic", deviceId: "pc1", destination: "172.16.0.100", rateMbps: loadMbps, seconds: 8 }, false);
  apply({ type: "phone", deviceId: "telip2", action: "off-hook" }, true);
  return { sim, trace, names: buildNameIndex(sim.snapshot().devices, cableLabels(doc)) };
}
const first = (trace: readonly TraceEntry[], code: TraceEntry["code"], deviceId?: string) => trace.find((entry) => entry.code === code && (deviceId === undefined || entry.deviceId === deviceId));

describe("Qualité de la voix : textes", () => {
  it("flux RTP et score sans congestion : textes aux deux niveaux, inspecteur RTP et DSCP, catégorie Téléphonie", () => {
    const { trace, names, sim } = call(false, null);
    const start = first(trace, "rtp.start", "telip1");
    expect(start && formatTrace(start, names)).toBe("TELIP1 envoie sa voix à 172.16.0.21 : 250 paquets RTP de 172 octets, un toutes les 20 ms (G.711), marqués DSCP EF.");
    const report = first(trace, "rtp.quality", "telip2");
    expect(report && formatTrace(report, names)).toBe(
      "Voix reçue par TELIP2 depuis TELIP1 : 250 paquets sur 250 (0,0 % de pertes), retard moyen 0,4 ms, gigue 0,0 ms ; score simulé R = 93,2, MOS 4,41 (très satisfaits).",
    );
    expect(report && formatTrace(report, names, "technical")).toContain("R = 93,2 − Idd − Ie-eff = 93,2. Une estimation de la simulation, pas une mesure de qualité réelle.");
    expect([traceCategory("rtp.quality"), traceCategory("traffic.start"), traceCategory("eth.queue-drop")]).toEqual(["phone", "app", "link"]);
    const frame = trace.find((entry) => entry.code === "eth.transmit" && (entry.pdu as EthernetFrame | null)?.payload.kind === "ipv4" && JSON.stringify(entry.pdu).includes('"kind":"rtp"'))?.pdu;
    if (!frame) throw new Error("trame RTP absente");
    const layers = pduLayers(frame, names);
    expect(Object.fromEntries(layers.find((layer) => layer.id === "ipv4")?.fields ?? [])).toMatchObject({ "DSCP (classe de service)": "46 · EF, téléphonie (RFC 4594)" });
    expect(Object.fromEntries(layers.find((layer) => layer.id === "rtp")?.fields ?? [])).toMatchObject({ "Type de charge": "0 · PCMU (G.711 μ-law)", "Charge utile": "160 octets (20 ms de voix)" });
    const telip2 = sim.snapshot().devices.find((device) => device.deviceId === "telip2");
    if (!telip2) throw new Error("vue absente");
    expect(showSip(telip2).slice(-3)).toEqual(["Qualité de la voix reçue (score simulé)", "250 paquets sur 250 · pertes 0,0 % · retard 0,4 ms · gigue 0,0 ms", "R = 93,2 · MOS 4,41 : très satisfaits"]);
  });

  it("congestion sans priorité puis avec : pertes de file expliquées, score dégradé puis préservé, générateur décrit", () => {
    const congested = call(false, 10);
    const drop = first(congested.trace, "eth.queue-drop");
    expect(drop && formatTrace(drop, congested.names)).toBe("BOX1 perd une trame sur dsl0 : sa file d'émission est pleine (100 trames en attente).");
    const voiceDrop = congested.trace.find((entry) => entry.code === "eth.queue-drop" && entry.params["voice"] === true);
    expect(voiceDrop && formatTrace(voiceDrop, congested.names)).toBe("BOX1 perd un paquet de voix sur dsl0 : la file d'émission est pleine (100 trames en attente) et la voix n'y a aucune priorité.");
    const traffic = first(congested.trace, "traffic.start");
    expect(traffic && formatTrace(traffic, congested.names)).toBe("PC1 lance un générateur de trafic vers 172.16.0.100 : 10,0 Mbit/s pendant 8,0 s (8000 datagrammes UDP de 1250 octets).");
    const bad = first(congested.trace, "rtp.quality", "telip2");
    expect(bad && formatTrace(bad, congested.names)).toMatch(/score simulé R = \d,\d, MOS 1,00 \(en dessous du dernier palier du guide \(R < 50\)\)\.$/);
    const prioritized = call(true, 10);
    const good = first(prioritized.trace, "rtp.quality", "telip2");
    expect(good && formatTrace(good, prioritized.names)).toMatch(/^Voix reçue par TELIP2 depuis TELIP1 : 250 paquets sur 250 \(0,0 % de pertes\), retard moyen 1,\d ms.*MOS 4,41 \(très satisfaits\)\.$/);
    for (const run of [congested, prioritized]) {
      for (const entry of run.trace.filter((item) => item.code.startsWith("rtp.") || item.code.startsWith("traffic.") || item.code === "eth.queue-drop").slice(0, 400)) {
        for (const level of ["beginner", "technical"] as const) expect(formatTrace(entry, run.names, level), `${entry.code} (${level})`).not.toMatch(/\{\w+\}|undefined|NaN|null/);
      }
    }
  });

  it("appréciation d'après le tableau B.1 de G.107 ; lignes du panneau", () => {
    expect([95, 85, 75, 65, 55, 20].map(verdictText)).toEqual([
      "très satisfaits",
      "satisfaits",
      "certains utilisateurs insatisfaits",
      "beaucoup d'utilisateurs insatisfaits",
      "presque tous les utilisateurs insatisfaits",
      "en dessous du dernier palier du guide (R < 50)",
    ]);
    expect(qualityLines({ sent: 250, received: 38, lossPercent: 84.8, delayMs: 146.76, jitterMs: 2.01, r: 2.16, mos: 1 })).toEqual([
      "Qualité de la voix reçue (score simulé)",
      "38 paquets sur 250 · pertes 84,8 % · retard 146,8 ms · gigue 2,0 ms",
      "R = 2,2 · MOS 1,00 : en dessous du dernier palier du guide (R < 50)",
    ]);
  });
});
