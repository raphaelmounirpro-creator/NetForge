# DOCSIS sur réseau HFC

## Parcours pédagogique à implémenter

L’élève rétablit l’accès d’un abonné. Un poste est relié en Ethernet au modem câble, qui rejoint le CMTS par la branche coaxiale d’un réseau HFC. Le CMTS donne accès au réseau opérateur et à une cible IP. L’exercice affiche le chemin fibre/coaxial. Le premier modèle utilise un tronçon d’accès coaxial abstrait entre le CMTS et le modem, avec un nœud optique dans le schéma pédagogique. [Architecture HFC de CableLabs](https://www.cablelabs.com/technologies/hfc-networks) · [Architecture DOCSIS, section 1.2.2](https://account.cablelabs.com/server/alfresco/89d76969-5a0a-487f-878e-d29d52b5535f#page=10)

Le moteur doit distinguer trois états observables.

| État | Condition du modèle | Effet sur le parcours |
|---|---|---|
| Coaxial indisponible | Câble absent ou coupé | Aucun échange entre modem et CMTS |
| Liaison physique disponible | Câble rétabli, modem non enregistré | Ethernet local disponible, trafic abonné encore bloqué |
| Modem enregistré | Liaison disponible et modem accepté par le CMTS | Trafic abonné transmis, ping possible si l’adressage est valide |

Un premier scénario commence avec une coupure coaxiale. L’élève vérifie que la liaison Ethernet locale reste active, rétablit le câble, consulte l’enregistrement puis relance un ping vers la cible opérateur. Un second scénario conserve le câble intact et retire l’autorisation du modem. L’élève doit pouvoir distinguer ces deux causes depuis les voyants et le journal. Le modèle d’enregistrement s’inspire des étapes de démarrage décrites par CableLabs. [MAC et couches supérieures, section 5.2.5.1](https://account.cablelabs.com/server/alfresco/cce8943e-b49b-4c24-bc83-107acd636001#page=60)

## Critères de validation

- Le modem expose un port coaxial et un port Ethernet. Le CMTS expose une interface vers le réseau opérateur et une interface d’accès coaxiale.
- Le moteur bloque le trafic abonné tant que le modem est inactif. Il distingue dans le journal la perte du support et l’absence d’enregistrement.
- Une coupure en cours de simulation retire l’état enregistré du modem. Une fois la liaison rétablie, le modem passe à nouveau par l’enregistrement.
- Le parcours et les tests vérifient un ping réussi, chacun des deux échecs et le rétablissement après réparation.

Les étapes radio, les canaux, la modulation, l’atténuation RF et les échanges cryptographiques restent hors du premier modèle. Les débits éventuels devront être des paramètres de scénario, avec une indication claire de leur origine.
