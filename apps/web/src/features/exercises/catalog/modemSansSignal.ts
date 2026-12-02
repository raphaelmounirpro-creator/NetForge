import { docsisScenario, EXERCISE_FORMAT, EXERCISE_VERSION } from "@netforge/engine";

const project = docsisScenario({ initialCut: true });

export const modemSansSignal = {
  format: EXERCISE_FORMAT,
  version: EXERCISE_VERSION,
  id: "modem-sans-signal",
  revision: 1,
  title: "Le modem sans signal",
  summary: "Distinguez une perte du signal coaxial d’un refus d’enregistrement DOCSIS.",
  level: "beginner",
  objective: "Rétablir l’accès DOCSIS et vérifier la connectivité de l’abonné.",
  statement: "PC1 est relié au modem câble par Ethernet. PC2 (192.0.2.20) représente une cible du réseau opérateur. Localisez la panne sur le chemin HFC.",
  allowed: ["topology", "simulation"],
  project,
  steps: [
    {
      kind: "observe",
      title: "Tester l’accès de l’abonné",
      instruction: "Lancez un ping de PC1 vers 192.0.2.20, terminez les échanges, puis ouvrez le Journal.",
      check: { kind: "ping-observed", from: "pc1", to: "192.0.2.20", outcome: "failure" },
      points: 20,
    },
    {
      kind: "hypothesis",
      title: "Identifier la cause",
      question: "Le lien Ethernet local reste actif. Que signale le journal du modem ?",
      choices: [
        { id: "signal", text: "Le modem ne reçoit plus de signal coaxial.", correct: true, feedback: "La continuité du tronçon d’accès doit être rétablie." },
        { id: "refus", text: "Le CMTS reçoit le modem mais refuse son enregistrement.", correct: false, feedback: "Un refus suppose que le signal du CMTS arrive jusqu’au modem." },
      ],
      points: 30,
      retryPoints: 15,
    },
    {
      kind: "fix",
      title: "Rétablir le tronçon coaxial",
      instruction: "Dans Configuration, sélectionnez le lien CM1 rf0 ↔ CMTS1 rf0. Dans Propriétés, cliquez sur « Rebrancher le câble coaxial », puis vérifiez la correction.",
      criteria: [{ kind: "ping-succeeds", from: "pc1", to: "192.0.2.20" }],
      points: 35,
    },
    {
      kind: "retest",
      title: "Confirmer l’enregistrement et le ping",
      instruction: "Réinitialisez la simulation et terminez les échanges. Vérifiez l’enregistrement du modem dans le Journal, puis relancez le ping.",
      check: { kind: "ping-observed", from: "pc1", to: "192.0.2.20", outcome: "success" },
      points: 15,
    },
    {
      kind: "debrief",
      title: "À retenir",
      text: "Le lien Ethernet local peut rester actif pendant une coupure coaxiale. Quand le signal revient, le modem doit s’enregistrer auprès du CMTS avant de transmettre le trafic abonné.",
    },
  ],
  hints: ["Vérifiez la liaison entre le modem câble et le CMTS.", "Cherchez l’état DOCSIS dans le Journal."],
  hintPenalty: 5,
};
