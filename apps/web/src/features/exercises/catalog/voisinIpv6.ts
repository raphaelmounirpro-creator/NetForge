import { EXERCISE_FORMAT, EXERCISE_VERSION, lanScenario } from "@netforge/engine";
import { configureIpv6Interface } from "@netforge/project";

const lan = lanScenario();
const first = configureIpv6Interface(lan, { deviceId: "pc1", portId: "eth0", input: "2001:db8:1::10/64" });
const second = first.ok ? configureIpv6Interface(first.document, { deviceId: "pc2", portId: "eth0", input: "2001:db8:2::20/64" }) : first;
const document = second.ok ? second.document : lan;
const target = "2001:db8:1::20";

export const voisinIpv6 = {
  format: EXERCISE_FORMAT,
  version: EXERCISE_VERSION,
  id: "voisin-ipv6",
  revision: 1,
  title: "Le voisin IPv6 introuvable",
  summary: "Corrigez l’adresse de PC2 et observez sa découverte dans le LAN.",
  level: "beginner",
  objective: "Faire correspondre deux adresses IPv6 au préfixe du LAN et confirmer la découverte du voisin.",
  statement: "Les deux postes sont reliés au même switch. Le LAN utilise le préfixe 2001:db8:1::/64. PC2 devrait répondre à l’adresse 2001:db8:1::20.",
  allowed: ["simulation", "addressing", "console"],
  project: { ...document, metadata: { ...document.metadata, id: "exercice-voisin-ipv6", name: "Exercice — Le voisin IPv6 introuvable" } },
  steps: [
    {
      kind: "observe",
      title: "Tester la destination IPv6",
      instruction: "Depuis PC1, lancez un ping vers 2001:db8:1::20 et terminez les échanges. Dans le journal, repérez la sollicitation de voisin sans réponse.",
      check: { kind: "ping-observed", from: "pc1", to: target, outcome: "failure" },
      points: 20,
    },
    {
      kind: "fix",
      title: "Corriger l’adresse de PC2",
      instruction: "Dans les propriétés de PC2, configurez 2001:db8:1::20/64 sur eth0, puis vérifiez la correction.",
      criteria: [{ kind: "ping-succeeds", from: "pc1", to: target }],
      points: 50,
    },
    {
      kind: "retest",
      title: "Confirmer la découverte et le ping",
      instruction: "Rechargez la simulation et refaites le ping. Vérifiez dans la console de PC1 avec show ipv6 neighbors que 2001:db8:1::20 est associé à une adresse MAC.",
      check: { kind: "ping-observed", from: "pc1", to: target, outcome: "success" },
      points: 30,
    },
    {
      kind: "debrief",
      title: "À retenir",
      text: "PC1 a envoyé une Neighbor Solicitation au groupe multicast de PC2. La Neighbor Advertisement lui a donné l’adresse MAC à utiliser pour envoyer le ping.",
    },
  ],
  hints: ["Comparez le troisième groupe des deux adresses IPv6."],
  hintPenalty: 5,
};
