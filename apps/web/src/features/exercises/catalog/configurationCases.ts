import { EXERCISE_FORMAT, EXERCISE_VERSION, firewallScenario, lanScenario, natScenario, ospfScenario, sdwanScenario, wifiScenario, type Exercise } from "@netforge/engine";
import { setInterfaceIpv4 } from "@netforge/project";

type Content = Pick<Exercise, "id" | "title" | "project" | "objective" | "summary" | "level" | "allowed" | "steps">;

function caseExercise({ id, title, project, objective, summary, level, allowed, steps }: Content): Exercise {
  return {
    format: EXERCISE_FORMAT, version: EXERCISE_VERSION, id, revision: 1,
    title, objective, summary, statement: summary, level, allowed, steps,
    project: { ...project, metadata: { ...project.metadata, id: `exercice-${id}`, name: `Exercice — ${title}` } },
    hints: [], hintPenalty: 0,
  };
}

const missingAddress = setInterfaceIpv4(lanScenario(), { deviceId: "pc2", portId: "eth0", ipv4: null });
if (!missingAddress.ok) throw new Error("Le scénario LAN exige le retrait de l’adresse de PC2.");

export const configurationCases = [
  caseExercise({
    id: "lan-sans-adresse", title: "Deux postes sur le même LAN", project: missingAddress.document,
    level: "beginner", summary: "PC2 est câblé au switch, mais il lui manque sa configuration IP.",
    objective: "Rétablir un échange IPv4 entre deux postes reliés au même switch.", allowed: ["simulation", "addressing", "console"],
    steps: [
      {
        kind: "fix", title: "Configurer le second poste",
        instruction: "PC1 utilise 192.168.1.10/24. Donnez à PC2 l’adresse 192.168.1.11/24 et vérifiez la connectivité dans les deux sens.",
        criteria: [{ kind: "ping-succeeds", from: "pc1", to: "192.168.1.11" }, { kind: "ping-succeeds", from: "pc2", to: "192.168.1.10" }],
        points: 100,
      },
      { kind: "debrief", title: "À retenir", text: "Pour joindre un poste du même réseau, le PC résout son adresse MAC et envoie directement la trame sur le LAN." },
    ],
  }),
  caseExercise({
    id: "ospf-sans-voisins", title: "Former les voisinages OSPF", project: ospfScenario({ ospf: false }),
    level: "intermediate", summary: "Trois réseaux de postes sont reliés par des routeurs sans échange OSPF.",
    objective: "Établir des voisinages OSPF et annoncer les réseaux des postes dans l’aire 0.", allowed: ["simulation", "routes", "console"],
    steps: [
      {
        kind: "fix", title: "Annoncez les trois réseaux",
        instruction: "Activez OSPF sur les liaisons entre routeurs. Activez OSPF en mode passif sur ge0 de chaque routeur pour annoncer le réseau du poste sans y chercher de voisin.",
        criteria: [{ kind: "ping-succeeds", from: "pc1", to: "10.2.0.10" }, { kind: "ping-succeeds", from: "pc2", to: "10.3.0.10" }],
        points: 100,
      },
      { kind: "debrief", title: "À retenir", text: "Un voisinage s’établit sur une liaison entre routeurs. Une interface passive annonce son réseau sans envoyer de Hello sur le LAN." },
    ],
  }),
  caseExercise({
    id: "nat-retour", title: "La réponse bloquée côté WAN", project: natScenario({ sourceNat: false }),
    level: "intermediate", summary: "Le pare-feu laisse sortir les demandes de PC1, mais le trafic de retour n’atteint pas le LAN.",
    objective: "Utiliser la traduction d’adresse source sur la politique de sortie LAN vers WAN.", allowed: ["simulation", "firewall", "console"],
    steps: [
      {
        kind: "fix", title: "Activez le NAT de sortie",
        instruction: "R1 ne connaît pas l’adresse privée de PC1. Sur la politique 10 de FW1, choisissez le NAT source sur l’interface de sortie. Vérifiez que PC1 joint 198.51.100.10.",
        criteria: [{ kind: "ping-succeeds", from: "pc1", to: "198.51.100.10" }], points: 100,
      },
      { kind: "debrief", title: "À retenir", text: "Le serveur distant répond à l’adresse WAN du pare-feu. L’état de session associe la réponse au poste du LAN." },
    ],
  }),
  caseExercise({
    id: "dmz-sans-zone", title: "La DMZ sans zone", project: firewallScenario({ dmzZone: false }),
    level: "intermediate", summary: "Un serveur Web est raccordé au pare-feu. Sa politique existe déjà, mais son port a perdu sa zone.",
    objective: "Associer le port du serveur à la bonne zone et vérifier les limites de la politique.", allowed: ["simulation", "firewall", "console"],
    steps: [
      {
        kind: "fix", title: "Rattachez ge1 à la DMZ",
        instruction: "Sur FW1, associez ge1 à la zone DMZ. La politique Web doit laisser passer TCP 80 depuis PC1 vers 10.0.0.10, tout en refusant UDP 123.",
        criteria: [
          { kind: "connection-succeeds", from: "pc1", to: "10.0.0.10", port: 80, protocol: "tcp" },
          { kind: "connection-fails", from: "pc1", to: "10.0.0.10", port: 123, protocol: "udp" },
        ],
        points: 100,
      },
      { kind: "debrief", title: "À retenir", text: "La zone du port de sortie détermine quelles politiques peuvent traiter la session. Une règle Web n’autorise pas tous les services du serveur." },
    ],
  }),
  caseExercise({
    id: "wifi-ssid-et-vlan", title: "Du SSID au VLAN", project: wifiScenario(),
    level: "beginner", summary: "Un portable voit plusieurs réseaux sans fil. À quel moment le point d’accès décide-t-il de son VLAN ?",
    objective: "Distinguer la découverte d’un SSID, l’authentification et l’acheminement des données.", allowed: ["simulation"],
    steps: [
      {
        kind: "hypothesis", title: "Choisissez l’explication",
        question: "Un portable voit un SSID en recherchant les réseaux. Que faut-il vérifier avant de conclure qu’il peut échanger des données ?",
        choices: [
          { id: "association", text: "L’association au bon réseau, l’authentification puis l’adressage sur le VLAN associé.", correct: true, feedback: "La découverte annonce un réseau. L’association et l’adressage ouvrent ensuite la communication." },
          { id: "portee", text: "La seule présence du nom du réseau dans la liste.", correct: false, feedback: "Un réseau peut être visible et refuser l’accès." },
        ],
        points: 100, retryPoints: 40,
      },
      { kind: "debrief", title: "À retenir", text: "Le SSID identifie le réseau Wi-Fi. Le VLAN détermine le segment Ethernet dans lequel le trafic est injecté après association." },
    ],
  }),
  caseExercise({
    id: "sdwan-sondes", title: "Que mesure la sonde SD-WAN ?", project: sdwanScenario(),
    level: "intermediate", summary: "Deux liens WAN sont disponibles. Une panne située au-delà de la passerelle peut rendre un lien inutilisable.",
    objective: "Choisir un point de mesure qui représente réellement le service à surveiller.", allowed: ["simulation", "firewall"],
    steps: [
      {
        kind: "hypothesis", title: "Choisissez une cible",
        question: "La passerelle d’un lien répond, mais le serveur distant ne répond plus par ce lien. Quelle sonde révèle le mieux la panne ?",
        choices: [
          { id: "service-distant", text: "Une sonde vers une cible distante pertinente, envoyée sur chaque lien.", correct: true, feedback: "Cette mesure inclut le chemin situé au-delà de la passerelle." },
          { id: "passerelle-locale", text: "Une sonde vers la seule passerelle immédiatement raccordée.", correct: false, feedback: "La passerelle peut continuer à répondre alors que le service en aval est inaccessible." },
        ],
        points: 100, retryPoints: 40,
      },
      { kind: "debrief", title: "À retenir", text: "Le choix de la cible conditionne ce que mesure la sonde. Les seuils évitent de basculer à chaque perte isolée." },
    ],
  }),
] as const;
