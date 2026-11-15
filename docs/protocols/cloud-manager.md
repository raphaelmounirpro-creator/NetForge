# Cloud Manager simulé

Niveau : pédagogique simplifié. Contrôleur de gestion dans le réseau simulé, équipements gérés adoptés par numéro de série, configuration appliquée sans intervention locale (tranche 1 de la phase 11).

## Références

Aucune norme ne décrit la gestion d'équipements par un contrôleur infonuagique ; chaque constructeur a son protocole. NetForge en simule les notions observables avec un protocole à lui, décrit ici, sans reprendre celui d'un constructeur ni ses noms de produits.

Le seul protocole normalisé utilisé est DHCP (déjà simulé, [dhcp.md](dhcp.md)) pour l'adresse de gestion.

## Principe

Le contrôleur fait partie du réseau simulé. C'est un équipement **CLOUD-1** placé sur la topologie (sur « Internet », par exemple), avec son adresse et sa passerelle. Les équipements gérés le joignent par leurs câbles, leurs routes, le NAT et les pare-feux, comme tout autre trafic.

Le Cloud Manager du projet (vue « Cloud Manager », ou console du contrôleur) contient :

- une **organisation** ;
- le **contrôleur** : l'équipement CLOUD-1 désigné ;
- des **sites** ;
- un **inventaire** : numéros de série revendiqués, chacun dans un site, avec la configuration de ses ports.

## Équipement géré : switch SC-24P

- **Numéro de série** d'usine, attribué à la création : « NFS- » puis deux groupes de 4 chiffres hexadécimaux (NFS-0000-0001…). Format propre à NetForge.
- **Interface de gestion « mgmt »** intégrée, sans câble : elle est reliée à la commutation du switch, en accès dans le VLAN 1. Elle a sa propre pile IP (ARP, IPv4, client DHCP) : DHCP par défaut à la sortie d'usine, ou adresse fixe et passerelle.
- **Ports** : ils ne se configurent pas sur l'équipement (formulaire et console refusés). Avant adoption, ils restent au réglage d'usine : accès VLAN 1.

## Canal de gestion et adoption

- **Rendez-vous** toutes les 10 s : datagramme UDP de l'interface de gestion vers le port 49998 du contrôleur. Ce port est fictif, pris dans la plage dynamique : un vrai service passerait par un tunnel chiffré.
  - Le message porte le numéro de série, le modèle, la version de configuration appliquée et l'adresse de gestion.
  - Le premier rendez-vous part dès que l'adresse de gestion existe : à 0 s pour une adresse fixe, dès le bail DHCP sinon.
- **Adresse du contrôleur** : celle de l'équipement CLOUD-1 désigné, connue de l'équipement géré (simplification : pas de résolution DNS du contrôleur).
- **Réponse du contrôleur**, selon l'inventaire :
  - numéro non revendiqué : « non revendiqué », l'équipement garde sa configuration d'usine et attend ;
  - version différente de celle de l'inventaire : la configuration complète des ports ;
  - version identique : « configuration à jour ».
- **Version de configuration** : empreinte FNV-1a 32 bits du site et des ports (8 chiffres hexadécimaux). Deux configurations identiques ont la même version.
- **Application** : la configuration reçue remplace celle des ports ; un port absent revient au réglage d'usine. Elle agit aussitôt sur le plan de données (VLAN d'accès, trunks).
- Le contrôleur note l'**adresse publique vue** (après NAT), l'adresse de gestion annoncée et la version appliquée.

## Pertes et états

- **Côté équipement** :
  - sans adresse de gestion ;
  - recherche du contrôleur ;
  - non revendiqué ;
  - adopté ;
  - contrôleur injoignable : au 3e rendez-vous sans réponse. Le plan de données n'en dépend pas : l'équipement continue avec la dernière configuration appliquée. Il redevient adopté à la première réponse.
- **Côté contrôleur** : en ligne dès un rendez-vous ; hors ligne après 30 s sans rendez-vous (vérifié toutes les 10 s). Cela ne dit rien du plan de données de l'équipement.
- **Trois notions distinctes**, affichées séparément dans la vue Cloud Manager :
  - la connexion du **navigateur** (événements `online` et `offline`), sans effet sur le laboratoire, qui fonctionne en local ;
  - l'**application**, toujours disponible localement, sans service distant ;
  - la **connectivité simulée** des équipements, issue du moteur.

Exemple (scénario `cloudScenario`) : SW1 (gestion 192.168.10.2) joint CLOUD (198.51.100.10) à travers FW1, qui le traduit en 203.0.113.2. Revendiqué dans « Lyon » avec ge4 en VLAN 20, il applique cette configuration : PC3 (ge4) devient injoignable depuis PC1. Câble CLOUD–R2 coupé : SW1 déclare le contrôleur injoignable à 40 s, le contrôleur le voit hors ligne à 40 s, et PC3 reste isolé.

## Simplifications et limites

- Protocole de gestion propre à NetForge, en clair, sans authentification de l'équipement ni du contrôleur.
- Configurés à distance : les ports (accès, trunk) d'un switch géré, et les SSID d'un point d'accès (tranche 2, [wifi.md](wifi.md)). PoE, politiques et mises à jour viennent dans les tranches suivantes.
- La configuration est celle du projet au lancement de la simulation : la modifier demande une réinitialisation, comme toute modification (spécification §8).
- Un seul contrôleur ; pas de redondance du contrôleur.
- L'interface de gestion est toujours dans le VLAN 1.

## Correspondance OSI (pédagogique)

| Unité | Couche | Champs |
|---|---|---|
| Message de gestion | 7 · application (UDP 49998, canal simulé) | type, numéro de série, modèle, version, adresse de gestion, site, ports configurés ; point d'accès : SSID envoyés, clients rapportés, vérification 802.1X ([wifi.md](wifi.md)) |

## Tests de référence

- `packages/engine/src/cloud-manager.test.ts` (scénario `cloudScenario`) :
  - adoption à travers le NAT, adresse publique vue, configuration appliquée ;
  - effet sur le plan de données, confirmation au rendez-vous suivant ;
  - équipement non revendiqué ;
  - gestion en DHCP ;
  - perte du contrôleur et retour, plan de données conservé ;
  - canal bloqué par une politique de pare-feu ;
  - déterminisme.
- `packages/project/src/cloud.test.ts` : numéros de série, ports locaux refusés, version de configuration, organisation, sites, inventaire, refus, adressage de gestion pris en compte, console équivalente et rejouable, migration v25 → v26.
- `apps/web/src/i18n/simulation.test.ts` : chaque code expliqué aux deux niveaux sur des traces réelles, message de gestion dans l'inspecteur.
- `apps/web/e2e/cloud.spec.ts` : vue Cloud Manager, adoption pendant la simulation, effet sur le ping, `show cloud`, formulaires et console équivalents.
