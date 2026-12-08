import { EXERCISE_FORMAT, EXERCISE_VERSION, ScenarioBuilder, type Criterion, type Exercise } from "@netforge/engine";
import type { NfgDocument } from "@netforge/project";

const gateway = "192.168.10.1";
const firstLan = "192.168.10.0/24";
const firstHost = "192.168.10.10";
const otherHost = "192.168.20.10";

export function ciscoGatewayProject(tagged: boolean, corrected = false): NfgDocument {
  const project = new ScenarioBuilder(tagged ? "cisco-vlan" : "cisco-passerelle", tagged ? "Relier un VLAN au routeur" : "Activer une passerelle")
    .device("pc1", "PC", 120, 200).device("sw1", "S-24", 320, 200).device("r1", "R-200", 520, 200)
    .link("pc1", "eth0", "sw1", "ge1").link("sw1", "ge24", "r1", "ge0")
    .ip("pc1", "eth0", `${firstHost}/24`).gateway("pc1", gateway);
  if (tagged) {
    project.access("sw1", "ge1", 10).trunk("sw1", "ge24", corrected ? [10, 20] : [20]);
    if (corrected) project.ip("r1", "ge0.10", `${gateway}/24`);
  } else if (corrected) project.ip("r1", "ge0", `${gateway}/24`);
  return project.build();
}

export function ciscoRoutingProject(corrected = false): NfgDocument {
  const project = new ScenarioBuilder("cisco-routage", "Router entre deux réseaux")
    .device("pc1", "PC", 100, 200).device("r1", "R-200", 300, 200)
    .device("r2", "R-200", 500, 200).device("pc2", "PC", 700, 200)
    .link("pc1", "eth0", "r1", "ge0").link("r1", "ge1", "r2", "ge0").link("r2", "ge1", "pc2", "eth0")
    .ip("pc1", "eth0", `${firstHost}/24`).gateway("pc1", gateway)
    .ip("r1", "ge0", `${gateway}/24`).ip("r1", "ge1", "10.0.0.1/30").ip("r2", "ge0", "10.0.0.2/30")
    .ip("r2", "ge1", "192.168.20.1/24").ip("pc2", "eth0", `${otherHost}/24`).gateway("pc2", "192.168.20.1");
  if (corrected) project.route("r1", "192.168.20.0/24", "10.0.0.2").route("r2", firstLan, "10.0.0.1");
  return project.build();
}

interface CiscoLesson {
  project: NfgDocument;
  statement: string;
  hypothesis: readonly [question: string, right: string, wrong: string];
  network: readonly [question: string, cidr: string];
  target: string;
  correction: string;
  debrief: string;
  hints: string[];
  additionalCriteria?: Criterion[];
}

function guided({ project, statement, hypothesis, network, target, correction, debrief, hints, additionalCriteria = [] }: CiscoLesson): Exercise {
  const title = project.metadata.name;
  return {
    format: EXERCISE_FORMAT, version: EXERCISE_VERSION, revision: 1, id: project.metadata.id,
    title, summary: statement, statement, objective: correction, level: "beginner",
    project, allowed: ["simulation", "console", "addressing", "switching", "routes"], hints, hintPenalty: 5,
    steps: [
      { kind: "observe", title: "Observer la panne", instruction: `Depuis PC1, lancez ping ${target}. Terminez les échanges, puis vérifiez le résultat.`, check: { kind: "ping-observed", from: "pc1", to: target, outcome: "failure" }, points: 10 },
      { kind: "hypothesis", title: "Formuler une hypothèse", question: hypothesis[0], choices: [
        { id: "reseau", text: hypothesis[1], correct: true, feedback: "Cette piste correspond au plan et au résultat du ping." },
        { id: "autre", text: hypothesis[2], correct: false, feedback: "Reprenez les adresses et le chemin que doit suivre la trame ou le paquet." },
      ], points: 15, retryPoints: 5 },
      { kind: "measure", title: "Relever le préfixe", question: network[0], answer: { kind: "network", value: network[1] }, wrongFeedback: "Calculez l’adresse de réseau en gardant le préfixe indiqué dans l’énoncé.", points: 15 },
      { kind: "fix", title: "Corriger dans la console", instruction: correction, criteria: [{ kind: "ping-succeeds", from: "pc1", to: target }, ...additionalCriteria], points: 45 },
      { kind: "retest", title: "Refaire le test", instruction: `Réinitialisez la simulation et relancez ping ${target} depuis PC1. Terminez les échanges.`, check: { kind: "ping-observed", from: "pc1", to: target, outcome: "success" }, points: 15 },
      { kind: "debrief", title: "Expliquer le résultat", text: debrief },
    ],
  };
}

export const ciscoLessons = [
  guided({ project: ciscoGatewayProject(false), target: gateway,
    statement: "PC1 utilise 192.168.10.10/24. Le routeur R1 est raccordé au switch et son port ge0 doit fournir la passerelle 192.168.10.1/24.",
    hypothesis: ["Que vérifier en premier sur R1 ?", "L’adresse du port relié au switch.", "L’existence d’un DNS sur le réseau distant."],
    network: ["Quel réseau contient l’adresse 192.168.10.10/24 ?", firstLan],
    correction: "Configurez l’adresse de ge0 sur R1. Le projet enregistre la configuration dans NetForge.",
    debrief: "PC1 résout par ARP l’adresse de la passerelle du même sous-réseau. Une fois l’interface adressée, R1 répond au ping.",
    hints: ["Sur R1, consultez show interfaces.", "Sur R1, utilisez configure terminal, interface ge0, puis address 192.168.10.1/24."],
  }),
  guided({ project: ciscoGatewayProject(true), target: gateway,
    statement: "PC1 est sur ge1 de SW1 dans le VLAN 10. SW1 ge24 rejoint R1 ge0. La sous-interface du VLAN 10 doit prendre 192.168.10.1/24.",
    hypothesis: ["Qu’est-ce qui doit correspondre sur les deux équipements ?", "Le VLAN autorisé sur le trunk et le tag de la sous-interface.", "Le nom des deux équipements."],
    network: ["Quel est le réseau IPv4 des postes du VLAN 10 ?", firstLan],
    correction: "Sur SW1, autorisez le VLAN 10 sur ge24 sans retirer le VLAN 20. Sur R1, configurez l’adresse de ge0.10.",
    debrief: "Le port d’accès associe le trafic de PC1 au VLAN 10. La sous-interface ge0.10 reçoit les trames de ce VLAN sur le trunk.",
    hints: ["Sur SW1, comparez le port d’accès et le trunk avec show vlans.", "Dans interface ge24, saisissez trunk allowed 10,20. Sur R1, interface ge0.10 sélectionne le tag 10, puis address 192.168.10.1/24."],
  }),
  guided({ project: ciscoRoutingProject(), target: otherHost,
    statement: "PC1 (192.168.10.10/24) et PC2 (192.168.20.10/24) ont leurs passerelles. Le transit de R1 à R2 utilise 10.0.0.1/30 et 10.0.0.2/30. Les routes entre LAN sont absentes.",
    hypothesis: ["Que faut-il pour recevoir la réponse de PC2 ?", "Une route vers le LAN distant sur chaque routeur.", "Un masque /30 sur les deux postes."],
    network: ["Quel est le réseau de transit de l’adresse 10.0.0.2/30 ?", "10.0.0.0/30"],
    correction: "Ajoutez les routes statiques entre les deux réseaux. Vérifiez le ping dans les deux sens.",
    debrief: "Les routes connectées conduisent jusqu’au transit. Sur chaque routeur, la route statique indique le prochain saut vers le LAN opposé.",
    hints: ["Utilisez show routes sur R1 puis sur R2 pour comparer les réseaux connus.", "En mode configuration, saisissez route add 192.168.20.0/24 via 10.0.0.2 sur R1 et route add 192.168.10.0/24 via 10.0.0.1 sur R2."],
    additionalCriteria: [{ kind: "ping-succeeds", from: "pc2", to: firstHost }],
  }),
];
