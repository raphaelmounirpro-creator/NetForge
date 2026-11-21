import { createSimulation, sipScenario, type SimCommand, type Simulation, type SipMessage, type TraceEntry } from "@netforge/engine";
import type { NfgDocument } from "@netforge/project";
import { describe, expect, it } from "vitest";
import { buildNameIndex, cableLabels, formatTrace, pduLayers, traceCategory } from "./simulation";
import { phoneStatusLines, showSip } from "./telephony";

/* SIP simplifié (phase 13, tranche 3) : textes sur de vraies traces et sur les vues réelles du moteur. */
function started(doc: NfgDocument) {
  const created = createSimulation(doc);
  if (!created.ok) throw new Error("document refusé");
  const sim = created.simulation;
  const trace: TraceEntry[] = [...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace];
  return { sim, trace, doc };
}
function act(sim: Simulation, trace: TraceEntry[], commands: readonly SimCommand[]) {
  for (const command of commands) {
    const outcome = sim.enqueue(command);
    if (!outcome.ok) throw new Error(`commande refusée : ${outcome.code}`);
    trace.push(...sim.run({ stopWhenIdle: true, maxEvents: 200_000 }).trace);
  }
}
const phone = (deviceId: string, action: "off-hook" | "on-hook" | "dial", number?: string): SimCommand =>
  number === undefined ? { type: "phone", deviceId, action } : { type: "phone", deviceId, action, number };
const names = (sim: Simulation, doc: NfgDocument) => buildNameIndex(sim.snapshot().devices, cableLabels(doc));
const sipTexts = (sim: Simulation, trace: readonly TraceEntry[], doc: NfgDocument) => {
  const index = names(sim, doc);
  return trace.filter((entry) => entry.code.startsWith("sip.") || entry.code === "phone.no-dial-tone").map((entry) => formatTrace(entry, index));
};

describe("SIP : textes", () => {
  it("enregistrement et appel complet expliqués : chaque message émis, décisions de l'IPBX et des téléphones", () => {
    const { sim, trace, doc } = started(sipScenario());
    act(sim, trace, [phone("telip1", "off-hook"), phone("telip1", "dial", "202"), phone("telip2", "off-hook"), phone("telip1", "on-hook")]);
    expect(sipTexts(sim, trace, doc)).toEqual([
      "TELIP1 envoie REGISTER à 10.0.10.1.",
      "TELIP2 envoie REGISTER à 10.0.10.1.",
      "IPBX1 envoie 200 OK à 10.0.10.21.",
      "IPBX1 enregistre l'extension 201 : elle est jointe à l'adresse 10.0.10.21.",
      "IPBX1 envoie 200 OK à 10.0.10.22.",
      "IPBX1 enregistre l'extension 202 : elle est jointe à l'adresse 10.0.10.22.",
      "TELIP1 est enregistré sur l'IPBX 10.0.10.1 sous l'extension 201.",
      "TELIP2 est enregistré sur l'IPBX 10.0.10.1 sous l'extension 202.",
      "TELIP1 décroche : enregistré sous l'extension 201, il produit lui-même la tonalité d'invitation à numéroter.",
      "TELIP1 compose le 202 : il envoie une requête INVITE à l'IPBX 10.0.10.1.",
      "TELIP1 envoie INVITE à 10.0.10.1.",
      "IPBX1 envoie 100 Trying à 10.0.10.21.",
      "IPBX1 trouve l'extension 202 à l'adresse 10.0.10.22 : il relaie l'appel du 201 par une nouvelle requête INVITE.",
      "IPBX1 envoie INVITE à 10.0.10.22.",
      "TELIP2 envoie 180 Ringing à 10.0.10.1.",
      "TELIP2 sonne : appel du 201.",
      "IPBX1 envoie 180 Ringing à 10.0.10.21.",
      "TELIP1 reçoit 180 Ringing : le 202 sonne, il fait entendre le retour d'appel.",
      "TELIP2 envoie 200 OK à 10.0.10.1.",
      "IPBX1 envoie 200 OK à 10.0.10.21.",
      "TELIP1 envoie ACK à 10.0.10.1.",
      "TELIP1 reçoit 200 OK et l'acquitte (ACK) : la communication avec le 202 est établie.",
      "IPBX1 envoie ACK à 10.0.10.22.",
      "TELIP1 envoie BYE à 10.0.10.1.",
      "IPBX1 envoie 200 OK à 10.0.10.21.",
      "IPBX1 envoie BYE à 10.0.10.22.",
      "TELIP2 envoie 200 OK à 10.0.10.1.",
      "TELIP2 reçoit BYE : le 201 a raccroché, la communication est terminée.",
    ]);
    const index = names(sim, doc);
    // Journal : les messages et décisions SIP sont rangés dans la catégorie « Téléphonie ».
    expect([traceCategory("sip.sent"), traceCategory("sip.registered"), traceCategory("phone.dial-tone")]).toEqual(["phone", "phone", "phone"]);
    const register = trace.find((entry) => entry.code === "sip.sent");
    expect(register && formatTrace(register, index, "technical")).toBe(
      "Requête REGISTER (RFC 3261 §10) : le téléphone demande au registrar, ici l'IPBX, d'associer son extension (To) à son adresse (Contact) pour la durée Expires. Texte de 267 octets, sur UDP, port 5060.",
    );
    // Inspecteur : couche « Message SIP » avec les en-têtes modélisés.
    const invite = trace.find((entry) => entry.code === "sip.sent" && entry.params["label"] === "INVITE")?.pdu as SipMessage | null | undefined;
    if (!invite) throw new Error("INVITE absent");
    const fields = Object.fromEntries(pduLayers(invite, index)[0]?.fields ?? []);
    expect(fields).toMatchObject({ "Ligne de départ": "INVITE sip:202@10.0.10.1 SIP/2.0", CSeq: "1 INVITE", "Corps SDP": "audio vers 10.0.10.21, port RTP 49170, G.711 μ-law (PCMU)" });
  });

  it("refus, annulation, retransmissions et téléphone non enregistré : textes complets aux deux niveaux", () => {
    const runs = [
      (() => {
        const run = started(sipScenario());
        act(run.sim, run.trace, [phone("telip1", "off-hook"), phone("telip1", "dial", "299"), phone("telip1", "on-hook"), phone("telip1", "off-hook"), phone("telip1", "dial", "203"), phone("telip1", "on-hook")]);
        act(run.sim, run.trace, [phone("telip2", "off-hook"), phone("telip1", "off-hook"), phone("telip1", "dial", "202"), phone("telip1", "on-hook"), phone("telip2", "on-hook")]);
        act(run.sim, run.trace, [phone("telip1", "off-hook"), phone("telip1", "dial", "202"), phone("telip1", "on-hook")]);
        return run;
      })(),
      (() => {
        const run = started(sipScenario({ unknownExtension: true }));
        act(run.sim, run.trace, [phone("telip2", "off-hook")]);
        return run;
      })(),
      started(sipScenario({ ipbxUnplugged: true })),
      (() => {
        const run = started(sipScenario());
        act(run.sim, run.trace, [{ type: "set-link", linkId: "l3", up: false }, phone("telip1", "off-hook"), phone("telip1", "dial", "202")]);
        return run;
      })(),
    ];
    const texts = new Set<string>();
    for (const { sim, trace, doc } of runs) {
      const index = names(sim, doc);
      for (const entry of trace) {
        for (const level of ["beginner", "technical"] as const) {
          const text = formatTrace(entry, index, level);
          expect(text, `${entry.code} (${level})`).not.toMatch(/\{\w+\}|undefined|NaN|null/);
          if (level === "beginner" && (entry.code.startsWith("sip.") || entry.code === "phone.no-dial-tone")) texts.add(text);
        }
      }
    }
    expect([...texts]).toEqual(
      expect.arrayContaining([
        "IPBX1 ne connaît pas l'extension 299 : il répond 404 Not Found au 201.",
        "TELIP1 n'a pas pu joindre le 299 : extension inconnue de l'IPBX (404 Not Found).",
        "L'extension 203 existe, mais aucun téléphone n'y est enregistré : IPBX1 répond 480 Temporarily Unavailable au 201.",
        "TELIP2 est occupé (décroché ou déjà en appel) : il répond 486 Busy Here à l'appel du 201.",
        "TELIP1 n'a pas pu joindre le 202 : le correspondant est occupé (486 Busy Here).",
        "TELIP1 envoie CANCEL à 10.0.10.1.",
        "TELIP2 cesse de sonner : le 201 a raccroché avant la réponse.",
        "IPBX1 refuse d'enregistrer l'extension 209 : elle n'est pas déclarée (404 Not Found).",
        "TELIP2 n'a pas pu s'enregistrer sous l'extension 209 : extension inconnue de l'IPBX (404 Not Found).",
        "TELIP2 décroche, mais n'entend aucune tonalité : il n'est pas enregistré sur son IPBX (extension inconnue de l'IPBX (404 Not Found)).",
        "TELIP1 retransmet REGISTER à 10.0.10.1 (essai 2) : aucune réponse pour l'instant.",
        "TELIP1 n'a pas pu s'enregistrer sous l'extension 201 : l'IPBX ne répond pas (abandon après 32 s).",
        "Le téléphone de l'extension 202 ne répond pas depuis 32 s : IPBX1 abandonne et répond 408 Request Timeout au 201.",
        "TELIP1 n'a pas pu joindre le 202 : pas de réponse (408 Request Timeout).",
      ]),
    );
  });

  it("panneau et « show sip » d'après les vues du moteur : téléphone enregistré, non enregistré, IPBX", () => {
    const { sim, trace } = started(sipScenario());
    act(sim, trace, [phone("telip1", "off-hook"), phone("telip1", "dial", "202")]);
    const view = (id: string) => sim.snapshot().devices.find((device) => device.deviceId === id);
    const tel1 = view("telip1");
    const ipbx = view("ipbx1");
    if (!tel1?.phone || !ipbx) throw new Error("vues absentes");
    expect(phoneStatusLines("TELIP1", tel1.phone, buildNameIndex(sim.snapshot().devices))).toEqual([
      "TELIP1 : décroché, retour d'appel",
      "Extension 201 sur l'IPBX 10.0.10.1 : enregistré",
      "Correspondant : 202",
    ]);
    expect(showSip(tel1)).toEqual(["Téléphone TELIP1 : extension 201 sur l'IPBX 10.0.10.1, enregistré", "Crochet : décroché, retour d'appel", "Appel : appelle le 202"]);
    expect(showSip(ipbx)).toEqual(["201  10.0.10.21  appelle le 202", "202  10.0.10.22  sonne : appel du 201", "203  non enregistrée  libre"]);
    const refused = started(sipScenario({ unknownExtension: true }));
    const tel2 = refused.sim.snapshot().devices.find((device) => device.deviceId === "telip2");
    if (!tel2) throw new Error("vue absente");
    expect(showSip(tel2).slice(0, 2)).toEqual([
      "Téléphone TELIP2 : extension 209 sur l'IPBX 10.0.10.1, non enregistré",
      "Pas de service : il n'est pas enregistré sur son IPBX (extension inconnue de l'IPBX (404 Not Found)).",
    ]);
  });
});
