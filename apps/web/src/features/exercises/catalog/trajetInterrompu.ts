import { EXERCISE_FORMAT, EXERCISE_VERSION, tracerouteScenario } from "@netforge/engine";

const document = tracerouteScenario({ missingRoute: true });

export const trajetInterrompu = {
  format: EXERCISE_FORMAT,
  version: EXERCISE_VERSION,
  id: "trajet-interrompu",
  revision: 1,
  title: "Le trajet interrompu",
  summary: "Suivez les sauts IPv4 de PC1 à PC2 et rétablissez une route manquante.",
  level: "beginner",
  objective: "Distinguer une réponse de routeur, une absence de réponse et une destination inaccessible.",
  statement: "PC1 ne joint plus PC2 (10.0.3.10). Trois routeurs séparent les deux postes. Utilisez traceroute pour identifier lequel signale que la destination est inaccessible.",
  allowed: ["simulation", "routes", "console"],
  project: { ...document, metadata: { ...document.metadata, id: "exercice-trajet-interrompu", name: "Exercice — Le trajet interrompu" } },
  steps: [
    {
      kind: "observe",
      title: "Observer le trajet",
      instruction: "Depuis PC1, lancez d’abord un ping d’un écho vers 10.0.3.10 et terminez les échanges. Lancez ensuite traceroute vers la même adresse, terminez les échanges et repérez la dernière adresse affichée.",
      check: { kind: "ping-observed", from: "pc1", to: "10.0.3.10", outcome: "failure" },
      points: 10,
    },
    {
      kind: "hypothesis",
      title: "Identifier le routeur",
      question: "Quel équipement renvoie « réseau inaccessible » dans le résultat de traceroute ?",
      choices: [
        { id: "r1", text: "R1 (10.0.1.1)", correct: false, feedback: "R1 répond lorsque le TTL expire au premier saut. La dernière réponse vient de plus loin." },
        { id: "r2", text: "R2 (10.0.12.2)", correct: true, feedback: "R2 reçoit la sonde destinée à PC2 et signale qu’il ne sait pas joindre son réseau." },
        { id: "r3", text: "R3 (10.0.23.2)", correct: false, feedback: "La sonde n’atteint pas encore R3. Regardez l’adresse de la dernière réponse." },
      ],
      points: 30,
      retryPoints: 15,
    },
    {
      kind: "measure",
      title: "Relever le réseau manquant",
      question: "Quelle route de destination manque sur R2 pour joindre PC2 ? Répondez en notation CIDR.",
      answer: { kind: "network", value: "10.0.3.0/24" },
      wrongFeedback: "PC2 a l’adresse 10.0.3.10 et son masque est /24.",
      points: 20,
    },
    {
      kind: "fix",
      title: "Rétablir la route",
      instruction: "Ajoutez sur R2 une route vers le réseau de PC2, via R3 (10.0.23.2). Vérifiez la correction.",
      criteria: [{ kind: "ping-succeeds", from: "pc1", to: "10.0.3.10" }],
      points: 30,
    },
    {
      kind: "retest",
      title: "Confirmer le rétablissement",
      instruction: "Réinitialisez la simulation avec la nouvelle configuration. Relancez traceroute et vérifiez que PC2 répond au quatrième saut. Confirmez par un ping réussi.",
      check: { kind: "ping-observed", from: "pc1", to: "10.0.3.10", outcome: "success" },
      points: 10,
    },
    {
      kind: "debrief",
      title: "À retenir",
      text: "Traceroute augmente le TTL à chaque sonde. Un routeur peut répondre lorsque le TTL expire. Un délai dépassé indique une absence de réponse à cette sonde. Une réponse « réseau inaccessible » donne un indice explicite pour chercher la route qui manque.",
    },
  ],
  hints: ["L’adresse 10.0.12.2 appartient à R2.", "Depuis R2, le prochain saut vers le réseau de PC2 est R3 (10.0.23.2)."],
  hintPenalty: 5,
};
