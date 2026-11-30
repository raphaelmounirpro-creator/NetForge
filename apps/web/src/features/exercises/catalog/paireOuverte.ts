import { cableFaultScenario, EXERCISE_FORMAT, EXERCISE_VERSION } from "@netforge/engine";

const project = cableFaultScenario([{ id: "paire-ouverte", kind: "pair-open", linkId: "l2", pair: "blue", positionM: 30 }]);

export const paireOuverte = {
  format: EXERCISE_FORMAT,
  version: EXERCISE_VERSION,
  id: "paire-ouverte",
  revision: 1,
  title: "La paire ouverte",
  summary: "Localisez le défaut du câble entre deux switches, remplacez-le et retestez le réseau.",
  level: "beginner",
  objective: "Relier la mesure d’une paire ouverte à la perte du lien entre les switches.",
  statement: "PC1 ne joint plus PC2 (192.168.30.2). Les deux switches sont reliés par un câble de 40 m. Mesurez ce câble depuis SW1 et confirmez votre réparation de bout en bout.",
  allowed: ["topology", "simulation"],
  project: { ...project, metadata: { ...project.metadata, id: "exercice-paire-ouverte", name: "Exercice — La paire ouverte" } },
  steps: [
    {
      kind: "observe",
      title: "Confirmer la panne",
      instruction: "Depuis PC1, lancez un ping vers 192.168.30.2 et terminez les échanges. Vérifiez que PC2 ne répond pas.",
      check: { kind: "ping-observed", from: "pc1", to: "192.168.30.2", outcome: "failure" },
      points: 20,
    },
    {
      kind: "hypothesis",
      title: "Lire la mesure du testeur",
      question: "Dans Câblage, sélectionnez le lien SW1 ge24 ↔ SW2 ge24. Quel défaut le testeur branché côté SW1 indique-t-il avec le profil 1000BASE-T ?",
      choices: [
        { id: "paire-ouverte", text: "La paire 4-5 est ouverte à 30 m.", correct: true, feedback: "Le testeur localise l’interruption de la paire à 30 m de SW1." },
        { id: "autre-extremite", text: "La paire 4-5 est ouverte à 10 m.", correct: false, feedback: "Vérifiez le côté du testeur. Depuis SW2, le même défaut se trouve à 10 m." },
        { id: "bon-verdict", text: "Les quatre paires sont conformes.", correct: false, feedback: "Consultez le détail des paires sous le verdict du profil 1000BASE-T." },
      ],
      points: 30,
      retryPoints: 15,
    },
    {
      kind: "fix",
      title: "Remplacer le câble défectueux",
      instruction: "Dans le testeur, cliquez sur « Remplacer le câble sélectionné ». Contrôlez le nouveau verdict du profil 1000BASE-T, puis vérifiez la correction.",
      criteria: [{ kind: "ping-succeeds", from: "pc1", to: "192.168.30.2" }],
      points: 35,
    },
    {
      kind: "retest",
      title: "Valider le retour de la connectivité",
      instruction: "Dans Simulation, réinitialisez le moteur avec la nouvelle configuration, relancez le ping de PC1 et terminez les échanges. Vérifiez la réponse de PC2.",
      check: { kind: "ping-observed", from: "pc1", to: "192.168.30.2", outcome: "success" },
      points: 15,
    },
    {
      kind: "debrief",
      title: "À retenir",
      text: "La distance au défaut est mesurée depuis l’extrémité où le testeur est branché. Sur un câble de 40 m, 30 m depuis SW1 correspondent à 10 m depuis SW2. Le testeur confirme la réparation du câble et le ping confirme la connectivité de bout en bout.",
    },
  ],
  hints: ["Vérifiez que le testeur est branché côté SW1 ge24.", "Le profil 1000BASE-T utilise les quatre paires du câble."],
  hintPenalty: 5,
};
