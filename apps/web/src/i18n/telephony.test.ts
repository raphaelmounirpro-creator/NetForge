import { createSimulation, phoneScenario, type SimCommand, type Simulation, type TraceEntry } from "@netforge/engine";
import type { NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { ledShort, ledText } from "./copper";
import { buildNameIndex, cableLabels, formatTrace } from "./simulation";
import { formatPhoneNumber, phoneStatusLines, showLines, showPhone } from "./telephony";

/* Téléphonie analogique (phase 13, tranche 2) : textes sur de vraies traces et sur les vues réelles du moteur. */
function started(doc: NfgDocument) {
  const created = createSimulation(doc);
  if (!created.ok) throw new Error("document refusé");
  const sim = created.simulation;
  const trace: TraceEntry[] = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
  return { sim, trace, doc };
}
/** Actions appliquées tout de suite, comme l'adaptateur du Worker. */
function act(sim: Simulation, trace: TraceEntry[], commands: readonly SimCommand[]) {
  for (const command of commands) {
    const outcome = sim.enqueue(command);
    if (!outcome.ok) throw new Error(`commande refusée : ${outcome.code}`);
    trace.push(...sim.run({ until: sim.time, maxEvents: 10_000 }).trace);
  }
}
const phone = (deviceId: string, action: "off-hook" | "on-hook" | "dial", number?: string): SimCommand =>
  number === undefined ? { type: "phone", deviceId, action } : { type: "phone", deviceId, action, number };
const names = (sim: Simulation, doc: NfgDocument) => buildNameIndex(sim.snapshot().devices, cableLabels(doc));

describe("Téléphonie analogique : textes", () => {
  it("appel complet expliqué aux deux niveaux : tonalité, numérotation DTMF, sonnerie, conversation, raccroché", () => {
    const { sim, trace, doc } = started(phoneScenario());
    act(sim, trace, [phone("tel1", "off-hook"), phone("tel1", "dial", "01 99 00 00 02"), phone("tel2", "off-hook"), phone("tel1", "on-hook"), phone("tel2", "on-hook")]);
    const index = names(sim, doc);
    const texts = trace.filter((entry) => entry.code.startsWith("phone.") || entry.code.startsWith("call.")).map((entry) => formatTrace(entry, index));
    expect(texts).toEqual([
      "TEL1 décroche : CENTRAL1 détecte la boucle fermée sur la ligne 01 99 00 00 01 et envoie la tonalité d'invitation à numéroter.",
      "TEL1 compose le 01 99 00 00 02.",
      "Le central fait sonner TEL2 (01 99 00 00 02) ; TEL1 entend la tonalité de retour d'appel.",
      "TEL2 sonne : appel du 01 99 00 00 01.",
      "TEL2 décroche : le central relie les deux lignes, la conversation entre TEL1 (01 99 00 00 01) et TEL2 (01 99 00 00 02) commence.",
      "TEL1 raccroche : le central libère la communication ; TEL2 entend la tonalité d'occupation jusqu'à ce qu'il raccroche.",
      "TEL2 raccroche : la ligne redevient libre.",
    ]);
    const dialed = trace.find((entry) => entry.code === "phone.dialed");
    expect(dialed && formatTrace(dialed, index, "technical")).toContain("0 = 941 Hz + 1336 Hz");
    const ringing = trace.find((entry) => entry.code === "call.ringing");
    expect(ringing && formatTrace(ringing, index, "technical")).toContain("440 Hz pendant 1,5 s puis 3,5 s de silence");
  });

  it("occupé, numéro non attribué, ligne sans poste, ligne coupée, sans numéro, câble coupé pendant l'appel : expliqués, sans paramètre manquant", () => {
    const runs = [
      (() => {
        const run = started(phoneScenario());
        act(run.sim, run.trace, [phone("tel2", "off-hook"), phone("tel1", "off-hook"), phone("tel1", "dial", "0199000002"), phone("tel1", "on-hook"), phone("tel1", "off-hook"), phone("tel1", "dial", "0199000001")]);
        act(run.sim, run.trace, [phone("tel1", "on-hook"), phone("tel1", "off-hook"), phone("tel1", "dial", "0199000099"), phone("tel1", "on-hook"), phone("tel1", "off-hook"), phone("tel1", "dial", "0199000003"), phone("tel1", "on-hook")]);
        return run;
      })(),
      (() => {
        const run = started(phoneScenario({ cutAtM: 300 }));
        act(run.sim, run.trace, [phone("tel2", "off-hook"), phone("tel1", "off-hook"), phone("tel1", "dial", "0199000002")]);
        return run;
      })(),
      (() => {
        const run = started(phoneScenario({ unnumbered: true }));
        act(run.sim, run.trace, [phone("tel2", "off-hook")]);
        return run;
      })(),
      (() => {
        const run = started(phoneScenario());
        act(run.sim, run.trace, [phone("tel1", "off-hook"), phone("tel1", "dial", "0199000002"), phone("tel2", "off-hook"), { type: "set-link", linkId: "l2", up: false }]);
        return run;
      })(),
      (() => {
        const run = started(phoneScenario());
        act(run.sim, run.trace, [phone("tel1", "off-hook"), phone("tel1", "dial", "0199000002"), { type: "set-link", linkId: "l8", up: false }]);
        return run;
      })(),
      started(phoneScenario({ swapped: true })),
    ];
    const seen = new Map<string, string>();
    for (const { sim, trace, doc } of runs) {
      const index = names(sim, doc);
      for (const entry of trace) {
        for (const level of ["beginner", "technical"] as const) {
          const text = formatTrace(entry, index, level);
          expect(text, `${entry.code} (${level})`).not.toMatch(/\{\w+\}|undefined|NaN|null/);
          if (level === "beginner") seen.set(text, text);
        }
      }
    }
    const texts = [...seen.values()];
    expect(texts).toEqual(
      expect.arrayContaining([
        "Le 01 99 00 00 02 est occupé : TEL1 entend la tonalité d'occupation.",
        "TEL1 compose son propre numéro (01 99 00 00 01) : sa ligne est occupée, puisqu'il est décroché ; il entend la tonalité d'occupation.",
        "Le 01 99 00 00 99 n'est attribué à aucune ligne de CENTRAL1 : TEL1 entend la tonalité d'information spéciale, puis un message de numéro non attribué.",
        "Le central fait sonner la ligne du 01 99 00 00 03, mais aucun poste ne peut répondre (aucun poste n'est raccordé à cette ligne) ; TEL1 entend le retour d'appel, sans réponse.",
        "TEL1 raccroche avant la réponse : le central cesse de faire sonner la ligne du 01 99 00 00 03.",
        "TEL2 décroche, mais n'entend aucune tonalité : la ligne est coupée à 300 m de CENTRAL1.",
        "Le central fait sonner la ligne du 01 99 00 00 02, mais aucun poste ne peut répondre (la ligne de TEL2 est coupée) ; TEL1 entend le retour d'appel, sans réponse.",
        "TEL2 décroche, mais n'entend aucune tonalité : la ligne line2 de CENTRAL1 n'a pas de numéro, le central ne la dessert pas.",
        "La ligne de TEL1 est coupée : la communication avec TEL2 est perdue ; TEL2 entend la tonalité d'occupation.",
        "TEL2 ne sonne plus, sa ligne est coupée ; TEL1 entend toujours le retour d'appel, sans réponse possible.",
        "Aucun lien sur le câble BOX1 dsl0 ↔ FLT2 phone : le modem est branché sur la prise téléphone du filtre, qui ne laisse passer que la voix.",
        // Câble qui ne porte que la voix : désigné par ses extrémités dans le document.
        "Panne injectée : le câble CENTRAL1 line2 ↔ TEL2 line est coupé.",
      ]),
    );
  });

  it("panneau, « show phone » et « show lines » d'après les vues du moteur ; voyants des câbles vocaux ; numéros par groupes", () => {
    const { sim, trace, doc } = started(phoneScenario());
    act(sim, trace, [phone("tel1", "off-hook"), phone("tel1", "dial", "0199000002")]);
    const index = names(sim, doc);
    const view = (id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);
    const tel1 = view("tel1")?.phone;
    const tel2 = view("tel2")?.phone;
    const central = view("central1")?.exchange;
    if (!tel1 || !tel2 || !central) throw new Error("vues absentes");
    expect(phoneStatusLines("TEL1", tel1, index)).toEqual(["TEL1 : décroché, retour d'appel", "Ligne 01 99 00 00 01 de CENTRAL1 (line1)", "Correspondant : 01 99 00 00 02"]);
    expect(phoneStatusLines("TEL2", tel2, index)).toEqual(["TEL2 sonne : appel du 01 99 00 00 01", "Ligne 01 99 00 00 02 de CENTRAL1 (line2)"]);
    expect(showPhone("TEL1", tel1, index)).toEqual(["Poste TEL1 : décroché, retour d'appel", "Ligne : 01 99 00 00 01 de CENTRAL1 (line1)", "Appel : appelle le 01 99 00 00 02 (TEL2)"]);
    expect(showLines(central, index)).toEqual([
      "line1  01 99 00 00 01  TEL1  appelle le 01 99 00 00 02",
      "line2  01 99 00 00 02  TEL2  sonne : appel du 01 99 00 00 01",
      "line3  01 99 00 00 03  —  libre",
    ]);
    const cut = started(phoneScenario({ cutAtM: 300 }));
    const cutView = cut.sim.snapshot().devices.find((device) => device.deviceId === "tel2")?.phone;
    expect(cutView && phoneStatusLines("TEL2", cutView, names(cut.sim, cut.doc))).toEqual(["TEL2 : raccroché, aucune tonalité", "Ligne 01 99 00 00 02 de CENTRAL1 (line2)", "Pas de service : la ligne est coupée à 300 m de CENTRAL1."]);
    const voice = sim.snapshot().links.find((link) => link.linkId === "l1")?.phy;
    const cutVoice = cut.sim.snapshot().links.find((link) => link.linkId === "l8")?.phy;
    if (!voice || !cutVoice) throw new Error("câbles absents");
    expect([ledText(voice, true), ledShort(voice, true), ledText(cutVoice, true), ledShort(cutVoice, true), ledText(voice, false)]).toEqual([
      "ligne téléphonique (voix)",
      "☎",
      "ligne téléphonique coupée",
      "✕",
      "câble coupé",
    ]);
    expect(index.link("l1")).toBe("CENTRAL1 line1 ↔ FLT1 phone");
    expect([formatPhoneNumber("0199000002"), formatPhoneNumber("0199")]).toEqual(["01 99 00 00 02", "0199"]);
  });
});
