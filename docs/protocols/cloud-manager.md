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

## État des ports et PoE (tranche 3a)

Références consultées le 2026-11-15 : article « Power over Ethernet » de Wikipédia (https://en.wikipedia.org/wiki/Power_over_Ethernet). Il cite IEEE 802.3-2018 table 33-9 pour les classes et la règle « la source ne reprend pas une puissance déjà accordée ». La norme IEEE, payante, n'a pas été consultée directement.

- **Ports désactivés** : le Cloud Manager peut désactiver un port d'un équipement revendiqué.
  - L'équipement l'applique une fois adopté. Le lien tombe aux deux extrémités : la table MAC oublie les adresses du port, le Spanning Tree est recalculé, les protocoles voisins voient l'interface tomber.
  - Comme toute configuration, un port n'est réactivé qu'après réinitialisation de la simulation.
- **Source PoE** : le switch géré SC-24P fournit 60 W au total. C'est une valeur du modèle NetForge, fictif, et non celle d'un produit.
  - Le PoE est activé par défaut sur tous ses ports ; le Cloud Manager peut le couper port par port.
- **Équipement alimenté** : le point d'accès AP-1 annonce la classe 4. Sa source lui réserve donc 30 W, la puissance maximale de la classe (classes 0 à 4 : 15,4 ; 4 ; 7 ; 15,4 ; 30 W).
- **Répartition** (choix NetForge, la norme ne la fixant pas), recalculée au démarrage, à chaque câble coupé ou rétabli et à chaque configuration appliquée :
  - un point d'accès est alimenté si son câble est en place, le port de la source actif, son PoE activé et le budget restant suffisant ;
  - les équipements déjà alimentés passent d'abord : la source ne retire jamais une puissance accordée ;
  - les autres sont servis dans l'ordre des ports de la source.
- **Sans courant**, un point d'accès est éteint :
  - ni interface de gestion, ni SSID ; ses ports sont inactifs aux deux bouts du câble ;
  - les trames qui lui parviennent sont perdues, y compris celles déjà en route ;
  - à l'extinction, ses clients perdent leur association, et il oublie bail, tables et configuration reçue ;
  - au retour du courant, il redémarre aussitôt (pas de durée de démarrage simulée) et redemande sa configuration au contrôleur.
- **Causes affichées** : aucun câble, câble coupé, pas de PoE en face (switch non géré, routeur…), port désactivé, PoE coupé, budget insuffisant.
- **Affichage** : vue Simulation (section « PoE » de la source et du point d'accès), `show poe`, formulaire « État des ports » du Cloud Manager.

## Exploitation : micrologiciels, alertes, journal (tranche 4a)

La vue **Supervision des équipements gérés** présente les états connus du contrôleur pour l’inventaire courant, ainsi que l’adresse de gestion et le nombre de ports actifs au dernier contact lorsqu’ils sont disponibles. Le site et l’équipement filtrent cette vue et le journal. Le type et la période simulée filtrent uniquement le journal et ses compteurs. Le site d’un événement est déterminé par l’affectation actuelle de son équipement. Les entrées hors inventaire restent consultables lorsque les filtres de site et d’équipement sont désactivés.

- **Micrologiciels fictifs** (aucun micrologiciel réel) :
  - versions 1.0.0 (usine), 1.1.0 et 1.2.0 pour le SC-24P et l'AP-1 ;
  - chaque simulation démarre avec le micrologiciel d'usine : comme toute configuration, la version installée n'est pas gardée d'une exécution à l'autre ;
  - le Cloud Manager fixe une version cible par modèle (formulaire « Micrologiciels », console `firmware`).
- **Mise à jour** :
  - le rendez-vous annonce la version installée ;
  - si elle diffère de la cible de son modèle, le contrôleur répond par un ordre de mise à jour, avant toute configuration ; il le répète à chaque rendez-vous, sans le journaliser de nouveau ;
  - l'équipement télécharge pendant 10 s en restant en service, puis redémarre pendant 45 s (durées NetForge) ;
  - pendant le redémarrage, il est hors service comme un équipement sans courant : ports et interface de gestion tombés, trames perdues, configuration oubliée, et les points d'accès qu'il alimente s'éteignent ;
  - au démarrage, il annonce sa nouvelle version et redemande sa configuration.
  - Une extinction (PoE) pendant le téléchargement annule la mise à jour, que le rendez-vous suivant réordonnera.
- **Alertes** : un équipement que le contrôleur voit hors ligne (plus de 30 s sans rendez-vous) fait l'objet d'une alerte active, levée à son retour. Une mise à jour en déclenche donc une, puisque le redémarrage dure 45 s.
- **Journal des événements** du contrôleur (200 au plus) :
  - en ligne, hors ligne ;
  - non revendiqué (premier rendez-vous) ;
  - configuration envoyée ;
  - mise à jour ordonnée ;
  - micrologiciel installé (nouvelle version annoncée).

## Diagnostic et rôles (tranche 4b)

- **Ping depuis un équipement** :
  - un équipement géré lance le ping depuis son interface de gestion, et le contrôleur depuis la sienne ;
  - la section « Diagnostic » du Cloud Manager le demande à un équipement que le contrôleur voit en ligne, la console de l'équipement l'accepte aussi (`ping`) ;
  - simplification : la demande ne transite pas par le canal de gestion, elle part de l'équipement lui-même.
- **État des ports** : chaque rendez-vous rapporte les ports actifs de l'équipement ; le Cloud Manager affiche ceux du dernier rendez-vous (jusqu'à 10 s de retard).
- **Opérateurs et rôles** (pédagogiques, sans lien avec les comptes NetForge, prévus en phase 17) :
  - les opérateurs du Cloud Manager du projet sont « administration » ou « lecture seule » ;
  - sans opérateur déclaré, tout le monde administre (projets antérieurs inchangés) ;
  - dès qu'un opérateur existe, il reste au moins un administrateur ;
  - l'opérateur actif se choisit en tête de la vue (connexion simulée, non enregistrée) ;
  - en lecture seule, tous les formulaires sont désactivés et toute modification est refusée ; alertes, journal et diagnostic restent consultables ;
  - la console du contrôleur est un accès local, hors de ces rôles.

## Plusieurs sites : modèles, carte, topologie (tranche 5a)

- **Modèles de configuration** (8 au plus) :
  - un modèle porte des SSID, déclarés comme ceux d'un site (`ssid <modèle> …`) ;
  - un site lié à un modèle fait diffuser par ses points d'accès les SSID du modèle à la place des siens, qu'il garde pour le jour où il en sera détaché ;
  - modifier le modèle modifie tous les sites liés : leur version de configuration change ;
  - un modèle utilisé ne peut pas être retiré, et sites et modèles ne peuvent pas porter le même nom.
  - Limite : les ports, propres à chaque équipement, ne sont pas dans les modèles.
- **Carte schématique des sites** : chaque site peut recevoir une position (entiers de 0 à 100).
  - La carte est dessinée par NetForge, sans fond de carte ni service externe.
  - Chaque site y porte son nom et, simulation lancée, ses équipements en ligne sur le total ; un texte complète la couleur.
- **Topologie d'un site** : les équipements revendiqués dans le site et leurs voisins directs, disposés comme sur le canevas, avec l'état vu par le contrôleur (en ligne, hors ligne, voisin).

## VPN intersites automatique (tranche 5b)

- **Participation** : un site entre dans le maillage avec trois données :
  - le pare-feu NG-100 qui le relie à Internet (un pare-feu par site) ;
  - son interface WAN, adressée ;
  - les réseaux du site (1 à 8, écrits adresse/préfixe).
- **Au démarrage de la simulation**, chaque pare-feu du maillage reçoit automatiquement :
  - un tunnel IPsec pédagogique « AUTO-<site> » vers le WAN de chaque autre site, avec les réseaux des deux sites et une clé commune dérivée du nom de l'organisation (un libellé comparé, jamais une clé) ;
  - deux politiques « VPN-AUTO » (9001 : zone lan → zone vpn, 9002 : vpn → lan), placées avant les politiques saisies, pour le trafic entre ses réseaux et ceux des autres sites.
- La négociation, l'encapsulation ESP, le contrôle de vivacité et les pannes sont ceux du VPN site à site de la phase 10 ([pare-feu.md](pare-feu.md)).
- **Affichage** :
  - section « VPN intersites » du Cloud Manager : sites du maillage, état de chaque paire de sites (établi, en négociation, coupé, refusé) d'après le pare-feu du premier site ;
  - lignes de la carte entre les sites placés, avec un texte d'état, pleines quand le tunnel est établi et en pointillés sinon.
- **Limites** :
  - le maillage relie les zones lan seulement ;
  - les WAN doivent être joignables directement (pas de traversée de NAT) ;
  - tous les sites du maillage sont reliés deux à deux, sans topologie en étoile ;
  - les tunnels et politiques automatiques ne s'écrivent pas dans la configuration du pare-feu : ils dérivent du Cloud Manager à chaque démarrage.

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
- `packages/engine/src/cloud-operations.test.ts` : mise à jour d'AP1 (téléchargement en service, redémarrage hors service, retour en 1.1.0 avec sa configuration, journal du contrôleur) ; redémarrage de SW1 (réseau et PoE coupés, alertes des deux équipements, retour) ; alerte à la perte d'un équipement, levée à son retour.
- `packages/engine/src/cloud-operations.test.ts` (diagnostic) : ping depuis SW1 et depuis le contrôleur, refus pour un routeur, ports actifs rapportés (port désactivé absent).
- `packages/project/src/operators.test.ts` : règle d'édition par rôle, dernier administrateur gardé, refus, console équivalente et rejouable, ping accepté par la console d'un équipement géré, migration v30 → v31.
- `packages/engine/src/cloud-sites.test.ts` :
  - modèle lié à deux sites (SSID du modèle diffusés par AP1 à Lyon et AP2 à Paris, association), sites non liés ;
  - VPN intersites (scénario `multiSiteScenario`) : tunnels établis seuls, ping de PC1 à PC2 par ESP sans NAT, politiques automatiques en tête, switches adoptés à travers le NAT ; hors maillage, aucun tunnel et PC2 injoignable.
- `packages/project/src/site-vpn.test.ts` : participation au maillage, refus (pare-feu, WAN, pare-feu partagé, réseaux), console équivalente et rejouable, migration v32 → v33.
- `apps/web/e2e/cloud.spec.ts` (plusieurs sites) : maillage affiché, ping traversant le tunnel, état « établi » dans le Cloud Manager et sur la carte, retrait d'un site.
- `packages/project/src/templates.test.ts` : modèles, liaison et détachement, SSID effectifs, refus, position sur la carte, console équivalente et rejouable, migration v31 → v32.
- `packages/project/src/firmware.test.ts` : versions du catalogue, version cible (refus), console équivalente et rejouable, migration v29 → v30.
- `packages/engine/src/poe.test.ts` (scénario `wifiScenario`, options `thirdAp`, `poeOff`, `disabled`) :
  - budget épuisé (AP3 éteint, invisible du contrôleur) ;
  - câble coupé : client perdu, budget libéré pour AP3 ; câble rétabli sans reprise de puissance ;
  - PoE coupé et port désactivé appliqués à l'adoption ;
  - point d'accès sur un switch sans PoE.
- `packages/project/src/poe.test.ts` : modèles et classes, état des ports (ordre, refus), console équivalente et rejouable, `show poe`, migration v27 → v28.
- `apps/web/e2e/wifi.spec.ts` (PoE) : budget et classe dans les propriétés, source et point d'accès dans la vue Simulation, PoE coupé au formulaire, point d'accès éteint après réinitialisation.
