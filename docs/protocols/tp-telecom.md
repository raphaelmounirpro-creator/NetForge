# Console, pare-feu et Wi-Fi invités

Les exercices de migration reprennent les situations de `web/cisco-lessons.ts`, `web/security-engine.ts` et `web/common-engine.ts` sur le commit gelé `f26e444` de Telecom réseau. Le moteur NetForge exécute les échanges utilisés pour corriger les exercices.

## Correspondances de la console

`node scripts/compare-telecom-cli.mjs "D:/Telecom réseau"` relit `web/cisco-reference.ts` depuis le tag `archive-avant-migration`. Il compare les préfixes des syntaxes à ceux déclarés dans `packages/project/src/cli.ts`. Sur 94 syntaxes du fichier, 78 ont un préfixe différent ou absent. Cette liste décrit les écarts de syntaxe. Le tableau indique les équivalences nécessaires aux trois leçons.

| Dans le scénario source | Dans NetForge |
|---|---|
| `enable`, `configure terminal` | `configure terminal` depuis le mode opération |
| `hostname R1` | `hostname R1`. Le nom est fourni dans les projets |
| `interface g0/0`, `ip address …`, `no shutdown` | `interface ge0`, `address <adresse>/<préfixe>`. Les ports câblés démarrent actifs |
| `switchport access vlan 10`, `switchport trunk allowed vlan 10` | `access vlan 10`, `trunk allowed 10,20` dans la leçon qui conserve le VLAN 20 |
| `interface g0/0.10`, `encapsulation dot1Q 10` | `interface ge0.10` sélectionne le tag 10, puis `address` crée la sous-interface IPv4 |
| `ip route <réseau> <masque> <saut>` | `route add <réseau>/<préfixe> via <saut>` |
| `show ip interface brief`, `show ip route` | `show interfaces`, `show routes` |
| `write memory` | Enregistrement du projet NetForge |

## Topologie du TP commun

SW1 ge1 relie PC-LAN au VLAN 10. SW1 ge2 transporte les VLAN 10 et 30 vers MR1. SW1 ge24 rejoint le commutateur de raccordement SW2 et transporte les deux VLAN. SW2 les remet aux ports de zone distincts du pare-feu IPv4. Cloud Manager configure le SSID WPA2 Invites et les ports de SW1. Un service DHCP de laboratoire attribue les adresses IPv4 et les passerelles. Le WAN et les adresses de documentation désignent des machines simulées.

- **IPv4** — Le moteur associe le portable au SSID, vérifie le VLAN 30 puis établit TCP 443 vers le serveur. PC-LAN doit aussi atteindre ce serveur par ping. Pour l’isolement du LAN, le ping de l’invité doit échouer et sa trace doit contenir un refus explicite de la politique du pare-feu correspondant à cet échange. Une coupure, un mauvais VLAN, un refus implicite ou une adresse absente ne suffisent pas.
- **IPv6** — Le routeur WAN a une interface dans le VLAN 30 et achemine les échos vers le serveur. Le VLAN 10 possède un lien IPv6 séparé sans routage vers le VLAN 30 dans ce TP. Le moteur vérifie l’accès au serveur, l’isolement et la réponse de PC-LAN à un ping depuis son propre VLAN. NetForge simule ici ICMPv6 et le routage, avec le pare-feu du TP réservé aux flux IPv4. Les tests de port TCP/UDP restent en IPv4.
- **Journal** — `vlan.egress-not-allowed` identifie le port trunk qui n’émet pas la trame du VLAN lors d’une diffusion. `fw.deny` avec la cause `policy` signale un paquet parvenu à une règle explicite du pare-feu. Les deux traces sont vérifiées sur les échanges du laboratoire.
- **Notation** — Les indices de la version 6 s’ouvrent dans l’ordre et coûtent cinq points chacun dans ces exercices. Le chargement migre les versions antérieures et préserve leurs indices et leur pénalité. NetForge vérifie les comportements simulés sur le projet soumis.
