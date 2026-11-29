import { EXERCISE_FORMAT, EXERCISE_VERSION, VLAN_SCENARIO, vlanScenario } from "@netforge/engine";

const project = vlanScenario({ trunkAllowed: [20] });

export const vlanAbsent = {
  format: EXERCISE_FORMAT,
  version: EXERCISE_VERSION,
  id: "vlan-absent",
  revision: 1,
  title: "Le VLAN absent du trunk",
  summary: "Deux postes du VLAN 10 ne se joignent plus entre deux switches.",
  level: "intermediate",
  objective: "Distinguer le VLAN d’accès d’un poste de la liste de VLAN autorisés sur un trunk.",
  statement: "PC1 et PC3 sont dans le même sous-réseau et sur deux switches. Le lien entre SW1 et SW2 est établi. Identifiez le blocage à partir du journal et rétablissez le passage du VLAN 10.",
  allowed: ["simulation", "switching", "console"],
  project: { ...project, metadata: { ...project.metadata, id: "exercice-vlan-absent", name: "Exercice — Le VLAN absent du trunk" } },
  steps: [
    {
      kind: "observe",
      title: "Observer",
      instruction: "Depuis PC1, lancez un ping vers 192.168.10.13. Terminez les échanges, puis vérifiez le résultat.",
      check: { kind: "ping-observed", from: "pc1", to: VLAN_SCENARIO.pc3, outcome: "failure" },
      points: 15,
    },
    {
      kind: "hypothesis",
      title: "Identifier le blocage",
      question: "Le journal signale un refus de transmission sur le port ge24. Que faut-il comparer à chaque extrémité du lien ?",
      choices: [
        { id: "liste-vlan", text: "Les VLAN autorisés sur les ports trunk.", correct: true, feedback: "Le VLAN du poste doit être autorisé sur chaque extrémité du trunk." },
        { id: "passerelle", text: "La passerelle par défaut des deux postes.", correct: false, feedback: "Les deux adresses sont dans le même réseau. L’échange local passe d’abord par la commutation." },
      ],
      points: 25,
      retryPoints: 10,
    },
    {
      kind: "fix",
      title: "Rétablir le passage du VLAN 10",
      instruction: "Dans Topologie, ouvrez le port ge24 de chaque switch. Conservez le mode trunk et le VLAN 20, puis autorisez aussi le VLAN 10. Vérifiez la correction.",
      criteria: [
        { kind: "ping-succeeds", from: "pc1", to: VLAN_SCENARIO.pc3 },
        { kind: "ping-succeeds", from: "pc3", to: VLAN_SCENARIO.pc1 },
        { kind: "ping-fails", from: "pc1", to: VLAN_SCENARIO.pc4 },
      ],
      points: 45,
    },
    {
      kind: "retest",
      title: "Retester",
      instruction: "Réinitialisez la simulation avec la nouvelle configuration, puis relancez le ping de PC1 vers 192.168.10.13.",
      check: { kind: "ping-observed", from: "pc1", to: VLAN_SCENARIO.pc3, outcome: "success" },
      points: 15,
    },
    {
      kind: "debrief",
      title: "À retenir",
      text: "Un port d’accès associe les trames du poste à un VLAN. Le trunk transporte ce VLAN uniquement s’il est autorisé aux deux extrémités. PC4 conserve son isolement car son port d’accès appartient au VLAN 20.",
    },
  ],
  hints: ["Comparez la liste des VLAN autorisés sur ge24 de SW1 et de SW2 dans les propriétés ou avec show vlans."],
  hintPenalty: 5,
};
