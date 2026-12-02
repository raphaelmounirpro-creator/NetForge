# Câblage physique : cuivre, défauts, testeur, brassage, vue physique, modules SFP et fibre Ethernet

Niveau : pédagogique simplifié.
- **Tranche 1 de la phase 12** : câble à paires torsadées décrit dans le projet (catégorie, blindage, brochage, longueur réelle) et profil cuivre de chaque port RJ45. L'établissement du lien et son débit sont calculés une fois au démarrage de la simulation.
- **Tranche 2** : défauts de paires injectés par le formateur, leur effet sur le lien selon le profil des ports, et un testeur de câble pédagogique.
- **Tranche 3** : panneau de brassage et prise murale passifs, canal de bout en bout à travers eux, mesure du lien permanent ou du canal, étiquettes des câbles et des ports.
- **Tranche 4** : vue physique (ville, bâtiment, étage, local, baie), placement des équipements, brassage visible ; longueurs issues des câbles, indépendantes de la vue logique.
- **Tranche 5** : emplacements de modules SFP/SFP+, modules cuivre et optiques, fibre multimode pour les liens Ethernet optiques, incompatibilités module/fibre, remplacement à chaud selon le profil.

Aucune part de hasard. Les mesures de transmission sont celles d'un **modèle NetForge**, ni normatives ni une certification.

## Références

Les normes IEEE 802.3 (Ethernet), ANSI/TIA-568 et ISO/IEC 11801 (câblage) n'ont pas été consultées :
- les deux dernières sont payantes ;
- IEEE 802.3 est gratuite par le programme IEEE GET, mais après ouverture d'un compte IEEE ; sa page est refusée aux clients automatisés (vérifié le 2026-11-20).

Le propriétaire a choisi le 2026-11-21 un modèle pédagogique aux valeurs affichées pour l'atténuation, le NEXT et la return loss, plutôt que les limites de la norme (D-084).

Pages publiques consultées le 2026-11-20 (texte source téléchargé), qui citent ces normes :

- Wikipédia (anglais), « Medium-dependent interface » :
  - MDI et MDI-X ; un câble droit relie un port MDI à un port MDI-X ;
  - il faut un nombre impair de croisements entre deux équipements ;
  - croisement automatique (auto-MDIX) : il suffit qu'il soit actif à une extrémité, et tout câble convient ;
  - par convention, les switches sont en MDI-X et les autres équipements en MDI ;
  - en pratique, tout équipement gigabit croise automatiquement ;
  - 1000BASE-T n'exige jamais de câble croisé (IEEE 802.3-2012, 40.8.2) ;
  - la sous-couche PMA du 1000BASE-T identifie chaque paire et fonctionne en général même si les paires sont permutées de façon inhabituelle ou si la polarité d'une paire est inversée (IEEE 802.3-2012, 40.1.4).
- Wikipédia (anglais), « Ethernet crossover cable » : le 1000BASE-T n'exige un câble droit ou l'une des variantes croisées que pour la phase d'autonégociation ; la PMA continue ensuite de fonctionner sur des paires permutées.
- Wikipédia (anglais), « ANSI/TIA-568 » :
  - brochages T568A et T568B : les paires 2 et 3 (orange et verte) sont permutées ;
  - un câble T568A d'un côté et T568B de l'autre est un câble croisé pour 10BASE-T et 100BASE-TX, qui n'utilisent que ces deux paires ;
  - permuter deux fils de paires différentes crée de la diaphonie et annule l'intérêt de la torsade (source de la « paire dédoublée ») ;
  - câblage horizontal : 90 m au plus de câble installé, 100 m au total cordons compris, aucun cordon de plus de 5 m ; au poste de travail, l'équipement se branche par un cordon sur la prise où aboutit le câblage horizontal.
- Wikipédia (anglais), « Ethernet over twisted pair » :
  - pour chaque débit, les paires utilisées, la distance et la catégorie minimale (tableau ci-dessous) ;
  - le 1000BASE-T utilise les quatre paires dans les deux sens, avec des circuits hybrides et des annuleurs d'écho (IEEE 802.3, 40.1.3).

  | Débit | Paires | Distance | Catégorie minimale |
  |---|---|---|---|
  | 10BASE-T | 2 | 100 m | 3 |
  | 100BASE-TX | 2 | 100 m | 5 |
  | 1000BASE-T | 4 | 100 m | 5 |
  | 2.5GBASE-T | 4 | 100 m | 5e |
  | 5GBASE-T | 4 | 100 m | 6 |
  | 10GBASE-T | 4 | 100 m | 6A |
- Wikipédia (anglais), « Category 6 cable » :
  - en 10GBASE-T, la catégorie 6 est limitée à 55 m ; la catégorie 6A permet 100 m ;
  - pour le 5GBASE-T, NetForge retient la catégorie 6 au minimum. Le cas de la catégorie 5e à 5 Gb/s dépend notamment de la diaphonie exogène et reste hors du modèle. [Objectifs IEEE 802.3bz, consultés le 28 novembre 2026](https://www.ieee802.org/3/bz/public/mar16/diminico_3bz_01_0316.pdf)
  - en 10/100/1000BASE-T, 100 m au plus : un lien permanent de 90 m, câble d'installation rigide entre deux connecteurs (souvent le panneau de brassage et la prise murale), plus 10 m de cordons au total.
- Wikipédia (anglais), « Category 5 cable » : 100 m entre équipements actifs, soit 90 m de câblage permanent, deux connecteurs et deux cordons de 5 m, un à chaque bout.
- Wikipédia (anglais), « ISO/IEC 11801 » :
  - classes D (catégorie 5e, 100 MHz), E (6, 250 MHz), EA (6A, 500 MHz), F (7, 600 MHz) et FA (7A, 1 000 MHz) ;
  - la catégorie 7 ajoute un blindage de chaque paire et un écran global ;
  - désignations des blindages (U/UTP, F/UTP, U/FTP, S/FTP…).
- Wikipédia (anglais), « Cable tester » : un testeur vérifie que chaque liaison prévue existe (sinon « ouvert ») et qu'aucune liaison imprévue n'existe (« court-circuit ») ; un fil qui arrive au mauvais endroit est « mal câblé ». Les testeurs de signal mesurent aussi l'atténuation et la diaphonie.
- Wikipédia (anglais), « Time-domain reflectometer » : la réflectométrie localise un défaut par le temps d'aller-retour de l'impulsion réfléchie et la vitesse de propagation.
- Pages consultées le 2026-11-21 (texte source téléchargé) :
  - Wikipédia (anglais), « Gigabit Ethernet » :
    - 1000BASE-SX : multimode, 770 à 860 nm ; 220 m (62,5 µm, 160 MHz·km), 275 m (62,5 µm, 200 MHz·km), 500 m (50 µm, 400 MHz·km), 550 m (50 µm, 500 MHz·km) (IEEE 802.3, tableau 38-2) ;
    - 1000BASE-LX : 1 270 à 1 355 nm ; 5 km en monomode ; 550 m sur les fibres multimodes courantes, avec un cordon de conditionnement au-delà de 300 m.
  - Wikipédia (anglais), « 10 Gigabit Ethernet » :
    - 10GBASE-SR : 850 nm ; 33 m (OM1), 82 m (OM2), 300 m (OM3), 400 m (OM4) ;
    - 10GBASE-LR : 1 310 nm, monomode OS2, 10 km ;
    - un lien peut avoir des formats de module différents à ses extrémités, pourvu que le type de port (par exemple 10GBASE-SR) soit identique.
  - Wikipédia (anglais), « Small Form-factor Pluggable » :
    - module enfichable à chaud (hot-pluggable) ;
    - un module SFP 1000BASE-T ne fonctionne en général pas à 100 Mb/s.
  - Wikipédia (anglais), « Multi-mode optical fiber » : classes OM1 à OM4 (ISO/IEC 11801, TIA-492-AAAD pour OM4), cœur de 62,5 µm (OM1) ou 50 µm.
- Noyau Linux, documentation de l'interface ethtool netlink et outil `ethtool` (fichiers source téléchargés) :
  - le test de câble d'un PHY donne, par paire (A à D), un code OK, OPEN, SAME_SHORT (court-circuit dans la paire) ou CROSS_SHORT (avec une autre paire), et la distance du défaut ;
  - réglage `downshift` : « Link speed downshift after N failed 1000BASE-T auto-negotiation attempts. Downshift is useful where cable does not have the 4 pairs instance. » Le repli de débit est une fonction facultative du PHY.

## Câble cuivre (format v34)

Chaque lien entre deux ports RJ45 porte un câble :
- **catégorie** : 5e, 6, 6A, 7 ou 7A ;
- **blindage** : U/UTP, F/UTP, U/FTP ou S/FTP. Les catégories 7 et 7A n'existent qu'en S/FTP (paires blindées et écran global) : formulaire, console et import refusent les autres (`link.copper-shielding`) ;
- **brochage de chaque extrémité** : T568A ou T568B. Deux brochages identiques font un câble droit, deux différents un câble croisé ;
- **longueur réelle** : de 0,5 m à 300 m, saisie, jamais déduite de la position des symboles.

Choix automatique à la création d'un lien (modifiable ensuite) :
- cordon de 2 m, non blindé ;
- croisé si aucun des deux ports ne croise automatiquement et que leurs brochages (MDI, MDI-X) sont identiques, droit sinon ;
- catégorie 6A si le plus haut débit commun est 10GBASE-T, 6 sinon.

Migration v33 → v34 : chaque lien cuivre reçoit un cordon droit T568B de 2 m, catégorie 6, U/UTP. Tous les ports des modèles existants croisent automatiquement : liens et débits restent ceux d'avant.

## Profils de ports (catalogue 10)

| Profil | Modèles | Débits | Brochage | Croisement automatique | Correction de polarité | Repli de débit | Hors conditions |
|---|---|---|---|---|---|---|---|
| Poste gigabit | PC, CLOUD-1, R-200, NG-100, AP-1 | 10, 100, 1 000 Mb/s | MDI | oui | oui | oui | plus bas débit commun, hors spécification |
| Switch gigabit | S-24, SC-24P, ports ge de S-24X | 10, 100, 1 000 Mb/s | MDI-X | oui | oui | non | plus bas débit commun, hors spécification |
| Poste 10/100 | PC-100 | 10, 100 Mb/s | MDI | non | non | sans objet | aucun lien |
| Switch 10/100 | S-8 | 10, 100 Mb/s | MDI-X | non | non | sans objet | aucun lien |
| Port 10GBASE-T | ports te de S-24X | 100 Mb/s, 1 et 10 Gb/s | MDI-X | oui | oui | oui | plus bas débit commun, hors spécification |
| Port multigigabit | ports 17–24 du Campus 24PXG-4X, 37–48 du Campus 48PXG-4X | 100 Mb/s, 1, 2,5, 5 et 10 Gb/s | MDI-X | oui | oui | oui | plus bas débit commun, hors spécification |

- Les modèles PC-100, S-8 et S-24X (tranche 1) rendent observables le croisement et la catégorie.
- Le switch gigabit sans repli de débit est un choix du profil NetForge : il rend le repli observable (poste ↔ switch : repli ; switch ↔ switch : aucun lien).
- L'absence de correction de polarité du matériel 10/100 est aussi un choix du profil NetForge.
- Catalogue 10 : sans défaut de câble, aucun lien ni débit ne change.

## Défauts de paires (format v35)

Le formateur injecte des défauts sur un câble cuivre, dans l'onglet « Défauts » de la vue Câblage (masqué pendant un exercice). Ils sont rangés avec les pannes du projet et protégés comme elles dans une évaluation.

| Défaut | Paramètres | Effet sur les conducteurs |
|---|---|---|
| Paire ouverte | paire, position | les deux fils de la paire coupés à cette distance |
| Court-circuit | paire, position ; seconde paire facultative | dans la paire : ses deux fils reliés ; avec une autre paire : fil rayé avec fil rayé, fil uni avec fil uni |
| Câble écrasé | position | variation d'impédance à cette distance, sans coupure |
| Paire inversée | paire, connecteur | les deux fils de la paire permutés à ce connecteur |
| Paires croisées | deux paires, connecteur | les deux paires échangent leurs broches à ce connecteur |
| Paire dédoublée | connecteur | conducteurs des broches 4 et 6 permutés (couleurs posées dans l'ordre 1 à 8) |

- Les **paires** sont désignées par leur couleur (bleue, orange, verte, marron). La position est mesurée depuis la première extrémité du lien et ne dépasse pas la longueur du câble.
- **Paire dédoublée aux deux connecteurs** : la continuité est correcte broche à broche, mais les broches 3-6 et 4-5 portent chacune deux fils de paires différentes. **D'un seul connecteur**, c'est une erreur de brochage visible.
- **Validation** (`fault.invalid-parameters`, `fault.invalid-target`, `fault.position-out-of-range`, `fault.duplicate`) :
  - paramètres conformes au type, et aucun pour une panne optique ;
  - cible : un câble cuivre ;
  - position comprise dans la longueur du câble, même après l'avoir raccourci ;
  - pas deux fois le même défaut sur les mêmes paires et le même connecteur, quel que soit l'ordre des paires.
- **Migration v34 → v35** : chaque panne optique reçoit une paire, une seconde paire et un connecteur vides ; catalogue 9 → 10.

## Établissement du lien

Calculé une fois au démarrage (la configuration est figée par exécution, D-022), à partir des conducteurs du câble (brochage, défauts) :

1. **Autonégociation**, par les paires 1-2 et 3-6 :
   - elles doivent être continues, sans court-circuit. Sinon, aucun lien (`phy.no-link`, cause « pairs ») ;
   - elles doivent arriver, droites ou croisées, sur les paires 1-2 et 3-6 de l'autre extrémité. Sinon, aucun lien, cause « wiring ».
2. **Croisement** : sans croisement automatique aux deux extrémités, il faut un nombre impair de croisements (paire 1-2 arrivant sur 3-6, port MDI-X). Sinon, aucun lien, cause « crossing ».
3. **Polarité** : une paire 1-2 ou 3-6 inversée exige la correction de polarité aux deux ports. Sinon, aucun lien, cause « polarity ».
4. **Quatre paires** : à partir de 1000BASE-T, les paires 4-5 et 7-8 doivent aussi être continues, chaque paire arrivant sur une paire. L'ordre des paires et leur polarité sont corrigés par le récepteur. Sinon :
   - si le plus haut débit commun est à quatre paires, le lien n'existe que si l'un des ports a le **repli de débit**. L'autonégociation, qui passe par les paires 1-2 et 3-6, a convenu de ce débit sans voir le défaut. Sans repli, aucun lien, cause « four-pairs » ;
   - avec repli, seuls les débits à deux paires restent ; un lien limité a pour cause « four-pairs ».
5. **Débit** : le plus haut débit restant dont le câble remplit les conditions. S'il est inférieur au plus haut débit commun, le lien est limité (`phy.limited`). Les conditions vérifiées :
   - catégorie et longueur. Pour 10, 100 et 1 000 Mb/s : 100 m au plus, toutes catégories modélisées. Pour 10 Gb/s : catégorie 6 jusqu'à 55 m, 6A, 7 et 7A jusqu'à 100 m, jamais en 5e. Cause « cable » ;
   - atténuation, NEXT et return loss du profil de test de ce débit, mesurés depuis chaque extrémité sur les paires utilisées (modèle NetForge, ci-dessous). Causes « cable », « next » et « return-loss ».
6. **Hors conditions** (aucun débit restant ne les remplit) : le profil décide.
   - Si l'un des ports a le profil « aucun lien », il n'y a pas de lien.
   - Sinon, le lien s'établit au plus bas débit restant, signalé hors spécification (`phy.out-of-spec`).

Exemples observables :
- paire marron ouverte :
  - matériel 10/100 : aucun effet (deux paires utilisées) ;
  - poste gigabit : repli à 100 Mb/s ;
  - deux switches gigabit : aucun lien ;
- paire inversée : lien à 1 Gb/s en gigabit, aucun lien en 10/100 ;
- paires orange et verte croisées à un connecteur :
  - câble croisé, sans effet en gigabit ;
  - aucun lien entre PC-100 et S-8 ;
  - un câble droit entre deux S-8 devient utilisable ;
- paire dédoublée : NEXT hors limites pour tous les débits. Lien hors spécification à 10 Mb/s en gigabit, aucun lien en 10/100 ;
- câble écrasé : return loss hors limites en 1000BASE-T, lien limité à 100 Mb/s même sans repli de débit ; sans effet en 10/100.

Effets d'un lien établi ou non :
- **Sans lien** : l'interface est inactive aux deux extrémités. Aucune route ne passe par elle, un switch ne diffuse pas vers ce port, rien n'est émis.
- **Avec lien** : la durée de sérialisation de chaque trame suit le débit établi ; le coût STP du port aussi (802.1D : 2 à 10 Gb/s, 4 à 1 Gb/s, 19 à 100 Mb/s).

## Panneaux, prises et brassage (format v36, catalogue 11)

Deux équipements cuivre **passifs** :
- **PP-24**, panneau de brassage : 24 prises RJ45 en façade (p1 à p24) et 24 raccordements arrière (r1 à r24) où le câble d'installation est serti ;
- **PM-2**, prise murale : 2 prises RJ45 (p1, p2) et leurs raccordements arrière (r1, r2).

Règles :
- **Raccordement arrière** (support « idc », connecteur autodénudant) : il ne reçoit qu'un câble d'installation, venant d'un autre raccordement arrière. Un cordon venant d'un poste ou d'un switch y est refusé (`link.incompatible-media`).
- Chaque prise pN est reliée **broche à broche** à son raccordement rN. Le brochage T568A ou T568B est celui des extrémités de chaque câble.
- **Raccordement automatique** : un cordon va en façade ; entre panneau et prise, le lien permanent prend les raccordements arrière qui prolongent un cordon déjà branché.
- Les câbles cuivre ont tous un câble décrit (catégorie, blindage, brochages, longueur), cordons comme liens permanents.

**Canal** : une chaîne de câbles prolongée à travers panneaux et prises, par exemple :
- cordon (switch → panneau) ;
- lien permanent (panneau → prise) ;
- cordon (prise → poste).

Effets dans la simulation :
- **Une chaîne complète**, entre deux ports actifs, forme **un seul lien** :
  - sa couche physique est établie sur le canal entier : longueur totale, catégorie la moins performante, défauts de chaque câble à leur distance dans le canal ;
  - il porte le nom de son câble de plus petit identifiant ;
  - chaque câble du document affiche l'état de ce lien (voyants, liste des câbles) ;
  - couper un câble de la chaîne coupe le lien, qui n'est rétabli que lorsque tous ses câbles sont rebranchés.
- **Une chaîne interrompue** (prise ou panneau dont l'autre côté est libre) ne forme aucun lien. Si elle part d'un port actif, ce port reste sans lien et le journal l'explique à 0 s (`phy.no-link`, cause « incomplete »).
- Les panneaux et prises **ne sont pas simulés** : ni adresse, ni console, ni trame émise. Le PoE et le diagnostic `cable-test` traversent la chaîne.
- **Boucle de switches** : la validation suit les chaînes ; une boucle qui passe par un panneau est signalée comme une boucle directe.

**Étiquettes** (format v36), repérage de l'installation sans effet sur le réseau :
- de 1 à 24 caractères imprimables, sans espace en tête ni en fin ; vide pour retirer ;
- **câble** : formulaire « Étiquette du câble » de ses propriétés ; elle s'écrit sur le schéma (« B1-12 · Cat 6 · 85 m ») et dans la liste des câbles ;
- **port** : champ « Étiquette de pN » de chaque port de l'équipement ; elle s'écrit à côté du port sur le schéma (« p1·B1-12 ») et dans le testeur (« PP1 p1 (B1-12) »).
- Refus : `label.invalid`, `label.unknown-port` (aussi à l'import).
- **Migration v35 → v36** : aucune étiquette ; catalogue 10 → 11.

## Vue physique (format v37, catalogue 12)

Description de l'installation, **sans effet sur le réseau simulé** :
- **lieux** imbriqués : ville › bâtiment › étage › local. Une ville est à la racine, un bâtiment dans une ville, un étage dans un bâtiment, un local dans un étage ;
- **baies** dans un local, de 1 à 52 unités (42 par défaut) ;
- **placement** de chaque équipement :
  - en baie, à partir d'une unité basse et sur sa hauteur du catalogue (1 U pour les switches, routeurs, pare-feu, contrôleur, panneau de brassage, ODF et OLT-XGS-8 ; 2 U pour l'OLT-16) ;
  - ou dans un local, hors baie : postes, portables, prises murales, points d'accès, ONT et autres équipements non montables ;
  - ou non placé.

Vue **Physique** :
- à gauche, l'arborescence des lieux et des baies, avec ajout et retrait (un lieu ou une baie ne se retire que vide) ;
- au centre :
  - pour une baie : son **élévation** (unités du haut vers le bas, unités libres consécutives regroupées) et son **brassage**, c'est-à-dire chaque câble d'un équipement de la baie avec ses extrémités et étiquettes, son support et sa **longueur saisie** ;
  - pour un local : ses baies (occupation) et ses équipements hors baie ;
- à droite, le placement d'un équipement : la destination proposée est son placement actuel, l'unité proposée est la plus basse libre où il tient.

La longueur d'un câble est toujours celle du câble, saisie : ni la position des symboles en vue logique ni le placement physique ne la changent (tests).

Validation :
- `physical.invalid-parent`, `physical.duplicate-name` (entre lieux frères, entre baies d'un local) ;
- `physical.unknown-place`, `physical.unknown-rack` ;
- `physical.not-rackable`, `physical.unit-out-of-range`, `physical.overlap` ;
- `physical.not-empty`, `physical.invalid-name`, `physical.invalid-units`.

Retirer un équipement retire son placement. **Migration v36 → v37** : vue physique vide ; catalogue 11 → 12 (hauteurs en baie).

## Modules SFP et fibre Ethernet (format v38, catalogue 13)

Emplacements de modules (port de support « sfp ») :
- **S-24S** : switch à 24 ports gigabit et 4 emplacements SFP/SFP+ (sfp1 à sfp4), **remplaçables à chaud** ;
- **R-300** : routeur à 2 ports gigabit et 2 emplacements (sfp0, sfp1), **non remplaçables à chaud** (choix du profil NetForge, pour rendre la différence observable).

Modules (`device.modules`, par emplacement) :

| Module | Type de port | Support | Fibres admises et portée |
|---|---|---|---|
| SFP-T | 1000BASE-T | RJ45 | câble cuivre ; 1 Gb/s seulement (aucun débit commun avec un port 10/100) |
| SFP-SX | 1000BASE-SX, 850 nm | LC | OM1 275 m ; OM2, OM3, OM4 550 m |
| SFP-LX | 1000BASE-LX, 1 310 nm | LC | monomode 5 km ; OM1 à OM4 550 m |
| SFP+-SR | 10GBASE-SR, 850 nm | LC | OM1 33 m, OM2 82 m, OM3 300 m, OM4 400 m |
| SFP+-LR | 10GBASE-LR, 1 310 nm | LC | monomode 10 km |
| SFP28-SR | 25GBASE-SR, 850 nm | LC | OM3 70 m, OM4 100 m |
| SFP28-LR | 25GBASE-LR, 1 310 nm | LC | monomode 10 km |

Les modules SFP28 sont réservés aux emplacements à 25 Gb/s. Les profils génériques simulent un débit fixe par module. Les portées à 25 Gb/s supposent une correction d’erreurs RS-FEC opérationnelle. Sa configuration et la négociation entre modules à plusieurs débits restent hors du modèle. [Fiche Cisco SFP28, consultée le 28 novembre 2026](https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/datasheet-c78-736950.html)

- La portée OM3 et OM4 du 1000BASE-SX est celle de la fibre 50 µm à 500 MHz·km (550 m), valeur la plus prudente : les fabricants annoncent davantage, la norme citée non.
- Le cordon de conditionnement du 1000BASE-LX en multimode n'est pas modélisé.

Support effectif d'un emplacement : celui de son module (câble cuivre pour SFP-T, fibre pour un module optique). Règles :
- un câble branché sur un emplacement vide est refusé (`module.missing`) ;
- un module dont le support ne convient pas au câble branché est refusé (`link.incompatible-media`) ;
- un module ne s'insère que dans un emplacement (`module.not-a-cage`).
- Raccordement automatique : jarretière multimode **OM3** de 2 m entre deux modules qui n'admettent pas le monomode, fibre monomode par défaut sinon.

**Fibres** : G.652.D et G.657.A2 (monomodes), et désormais **OM1 à OM4** (multimodes). Le multimode est réservé aux liens Ethernet entre modules : sur le réseau FTTH, dont le bilan suppose une fibre monomode, il est refusé (`link.multimode-ftth`).

**Lien Ethernet optique** (établi par le moteur au démarrage) : les deux modules doivent être du même type de port. La fibre doit être admise par ce type et ne pas dépasser sa portée. Sinon, aucun lien, expliqué à 0 s :
- `no-module` : emplacement vide ;
- `module-mismatch` : par exemple SX d'un côté, LX de l'autre ;
- `fiber-mode` : par exemple SX sur une fibre monomode ;
- `fiber-reach` : par exemple 10GBASE-SR sur 100 m d'OM2.

Au-delà de la portée, il n'y a aucun lien (profil NetForge, sans panne aléatoire). Le module cuivre SFP-T suit les règles du câble cuivre (tranches 1 à 3).

**Remplacement à chaud** (vue Simulation, panneau d'exécution de l'équipement, section « Modules ») :
- **S-24S** :
  - le module se retire ou se remplace pendant la simulation ;
  - seul ce port perd son lien, puis le rétablit d'après le nouveau module (ou l'explique s'il est incompatible) ;
  - le reste du switch continue (`module.removed`, `module.inserted`).
- **R-300** :
  - aucun remplacement proposé pendant la simulation ; la commande est refusée (`command.not-hot-swappable`) ;
  - l'équipement doit être arrêté : on change le module dans le projet (propriétés de l'emplacement), puis on réinitialise la simulation.
- Un remplacement à chaud est un geste physique de la simulation, comme couper un câble : il ne modifie pas le projet.

## PoE (alternative A, modèle NetForge)

Pour les classes 0 à 4, la source alimente par ses paires 1-2 et 3-6. Les classes 5 à 8 utilisent aussi 4-5 et 7-8. L’alimentation est refusée (`poe.denied`, cause « pairs » ou « four-pairs » selon la classe) lorsqu’une paire requise ne comporte plus aucun conducteur continu ou qu’un court-circuit relie les deux polarités d’un même circuit d’alimentation.

Un court-circuit à l'intérieur d'une paire ne gêne pas l'alimentation : ses deux fils sont au même potentiel. Le point d'accès accepte l'alimentation quelle que soit la paire d'arrivée et sa polarité (hypothèse NetForge). L'alimentation reste indépendante du lien de données : un point d'accès peut être alimenté sans lien.

Les classes 5, 6, 7 et 8 réservent respectivement 45, 60, 75 et 90 W côté source. NetForge vérifie la limite par port et le budget partagé. La palette **Équipements de test PoE** fournit une source à 90 W par port (180 W partagés) et les quatre postes de test. [Tableau 1 du livre blanc Cisco Catalyst 9200CX](https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-9200-series-switches/catalyst-9200cx-architecture-wp.html)

## Testeur de câble (vue Câblage)

La vue **Câblage** liste les câbles cuivre avec leur catégorie, leur blindage et leur longueur réelle ; elle surligne sur le schéma le câble choisi. Le **testeur** se branche à une extrémité, et son boîtier distant à l'autre. Il affiche toujours la mention : « Testeur pédagogique NetForge : modèle, valeurs et limites NetForge, non normatifs. Ce verdict n'est pas une certification. »

Résultats, calculés par le moteur (`testCable`) :
- **Constats** : symptômes mesurés, jamais le nom de la panne injectée :
  - paire ouverte ou court-circuit, avec sa distance au testeur ;
  - paire inversée (le testeur ne dit pas à quel connecteur) ;
  - paires croisées ;
  - erreur de brochage ;
  - paire dédoublée, révélée par la diaphonie ;
  - anomalie d'impédance.
- **Schéma de câblage** : pour chaque broche du testeur, la broche d'arrivée, la broche attendue d'après les brochages déclarés, et un court-circuit éventuel.
- **Longueur et distance au défaut** (réflectométrie de chaque paire) : le premier défaut franc renvoie l'impulsion ; au-delà, rien n'est vu. Les anomalies d'impédance qui le précèdent sont signalées. Une paire conforme mesure la longueur du câble.
- **Contrôles du profil choisi** :
  - schéma de câblage, sur les paires du profil ;
  - catégorie admise ;
  - longueur ;
  - atténuation de la pire paire ;
  - NEXT du pire couple de paires ;
  - return loss de la pire paire.
- **Verdict** : réussi si tous les contrôles réussissent. Le profil proposé est le plus haut débit commun aux deux ports.
- **Hypothèses** du modèle, affichées : coefficients de la catégorie, limites du profil.

Le verdict juge le câble par rapport à sa description et aux limites du profil. Il peut différer de l'état du lien :
- une paire inversée échoue au testeur, mais un port gigabit la corrige ;
- une paire marron ouverte réussit le profil 100BASE-TX, qui n'utilise pas cette paire.

### Câble seul, lien permanent ou canal

Quand le câble choisi fait partie d'une chaîne, le testeur propose la **mesure** :
- **câble seul** :
  - un câble entre deux raccordements arrière est un **lien permanent** ; sa limite de longueur est celle du canal du débit moins 10 m réservés aux cordons, soit 90 m pour un canal de 100 m (règle NetForge déduite de la répartition 90 m + 10 m citée plus haut) ;
  - un autre câble est un cordon, ou un câble direct, et suit la limite du canal ;
- **canal complet** :
  - testeur et boîtier distant aux deux extrémités de la chaîne (en général les ports des équipements actifs, débranchés) ;
  - limite de longueur du canal ;
  - câbles mesurés listés avec leurs étiquettes, et surlignés sur le schéma.

Dans un canal :
- l'atténuation s'additionne tronçon par tronçon, chacun selon sa catégorie ;
- le NEXT et la return loss sont ceux de la catégorie la moins performante ;
- les connecteurs n'ajoutent pas de perte (simplification).

### Profils de test (valeurs NetForge)

| Profil | Fréquence | Paires | Atténuation | NEXT | Return loss |
|---|---|---|---|---|---|
| 10BASE-T | 10 MHz | 1-2, 3-6 | ≤ 6,5 dB | ≥ 45 dB | sans limite |
| 100BASE-TX | 100 MHz | 1-2, 3-6 | ≤ 20,5 dB | ≥ 32 dB | sans limite |
| 1000BASE-T | 100 MHz | les quatre | ≤ 20,5 dB | ≥ 32 dB | ≥ 9 dB |
| 2.5GBASE-T | 100 MHz | les quatre | ≤ 20,5 dB | ≥ 32 dB | ≥ 9 dB |
| 5GBASE-T | 200 MHz | les quatre | ≤ 28 dB | ≥ 38 dB | ≥ 10 dB |
| 10GBASE-T | 500 MHz | les quatre | ≤ 40,5 dB | ≥ 33 dB | ≥ 6 dB |

- Les deux profils à deux paires n'ont pas de limite de return loss : ces débits ont une paire par sens de transmission.
- Le 1000BASE-T et le 10GBASE-T transmettent dans les deux sens sur chaque paire, avec des circuits hybrides : ils sont sensibles aux réflexions.

### Modèle de mesure (valeurs NetForge)

| Catégorie | Atténuation (dB pour 100 m, × √f) | NEXT à 100 MHz | Return loss à 100 MHz |
|---|---|---|---|
| 5e | 2,0 | 35 dB | 12 dB |
| 6 | 1,9 | 44 dB | 14 dB |
| 6A | 1,8 | 47 dB | 16 dB |
| 7 | 1,75 | 62 dB | 17 dB |
| 7A | 1,7 | 65 dB | 18 dB |

- Atténuation = coefficient × √f × longueur / 100 m.
- NEXT : moins 15 dB par décade de fréquence, plafonné à 70 dB. Entre une paire dédoublée et une autre paire : 20 dB à 100 MHz.
- Return loss : moins 10 dB par décade, plafonnée à 30 dB. Câble écrasé : 7 dB à 100 MHz.
- Ces valeurs ont été choisies pour que tout câble sans défaut qui remplit les conditions de catégorie et de longueur d'un débit réussisse son profil. Sans défaut, le lien est donc celui de la tranche 1, et chaque défaut fait échouer le contrôle attendu.

### Remplacer un câble mesuré

Dans la vue Câblage, le testeur permet de remplacer le câble cuivre sélectionné par un équivalent sain. L’intervention retire les défauts de ce câble et conserve ses raccordements, sa catégorie, son blindage, sa longueur et son brochage. Le verdict se recalcule sur le document modifié. Si la mesure porte sur un canal, les autres segments gardent leurs défauts.

L’exercice « La paire ouverte » demande de relever un défaut à 30 m depuis SW1, puis de remplacer le câble et de vérifier le ping de PC1 à PC2 après réinitialisation du moteur. La même paire se mesure à 10 m depuis SW2. Le barème utilise le résultat du ping simulé et la réponse à la question de mesure. Le panneau des défauts reste réservé au formateur.

### Console : `cable-test <port>`

En mode exécution ou configuration (routeur, switch, pare-feu, contrôleur) : diagnostic du câble par le PHY du port, comme le test de câble d'ethtool. La commande donne la réflectométrie de chaque paire depuis ce port (conforme et longueur, ouverte, court-circuit dans la paire ou avec une autre paire, distance, anomalie d'impédance). Elle n'a ni schéma de câblage, ni mesures de transmission.

## Affichage

- **Journal, à 0 s** : seuls les câbles sans lien, limités ou hors spécification sont expliqués, aux deux niveaux. La cause est écrite en clair : paires coupées, brochage, polarité, repli de débit ou son absence, diaphonie, réflexions. Un projet sans anomalie n'a aucune trace nouvelle.
- **Voyants (vue Simulation)** : à chaque extrémité, un voyant et le débit écrit à côté du port (« 1G », « 100M », « ✕ » sans lien). Le voyant est vert si le lien est établi, ambre s'il est limité ou hors spécification, éteint sans lien. La couleur n'est jamais seule à porter l'information.
- **Panneau d'exécution d'un câble**, liste des câbles et « show interfaces » : état physique écrit en toutes lettres.
- **Canevas** : catégorie et longueur écrites au milieu de chaque câble cuivre, et la mention « croisé » pour un câble croisé.
- **Simulation périmée** : ajouter ou retirer un défaut cuivre change la couche physique ; la simulation propose de se réinitialiser (une panne optique ne le fait pas).

## Formulaire et console

- **Formulaire « Câble cuivre »** d'un lien sélectionné (vue Configuration) : catégorie, blindage (S/FTP seul en catégorie 7 ou 7A), brochage de chaque extrémité nommée, longueur. Le texte « câble droit » ou « câble croisé » suit le choix.
- **Console**, en mode configuration (routeur, switch, pare-feu, contrôleur) : `cable <port> <catégorie> <blindage> <brochage local> <brochage distant> <longueur>`. Le brochage local s'applique à l'extrémité de l'équipement. Même document que le formulaire (testé).
  - Un poste se règle par le formulaire ou depuis l'autre extrémité.
  - Le câble fait partie de la topologie : il n'apparaît pas dans « show config ».
- **Défauts** : formulaire de l'onglet « Défauts » de la vue Câblage (formateur), sans commande console, comme les pannes optiques.

## Simplifications et limites

- **Pas de négociation simulée** :
  - aucune impulsion d'autonégociation, aucun délai de résolution du croisement automatique ni de repli, aucun demi-duplex ;
  - le lien existe dès 0 s, au débit calculé.
- **Repli de débit** :
  - les équipements réels négocient le plus haut débit annoncé, puis peuvent échouer ou se replier selon leur fabricant ;
  - le choix du plus haut débit dont le câble remplit les conditions est une règle du profil NetForge ;
  - le réglage « repli de débit » ne concerne que les paires 4-5 et 7-8.
- **Mesures** :
  - atténuation, NEXT et return loss viennent d'un modèle NetForge simple (tableaux ci-dessus), ni des limites normatives ni d'un appareil ;
  - une seule fréquence par profil ;
  - toutes les paires ont la longueur du câble ;
  - distance au défaut exacte : vitesse de propagation (NVP) non réglable ni modélisée ;
  - pas de diaphonie exogène : la limite de 55 m de la catégorie 6 en 10GBASE-T reste une règle de longueur.
- **Défauts** :
  - une paire ouverte coupe ses deux fils ;
  - un court-circuit entre paires relie fil rayé à fil rayé et fil uni à fil uni ;
  - la paire dédoublée modélisée est celle des broches 4 et 6 ;
  - aucun défaut intermittent ;
  - avec plusieurs défauts au même connecteur, ordre d'application fixe : paires croisées, paire inversée, paire dédoublée.
- **Brassage** :
  - la longueur maximale d'un cordon (5 m) n'est pas contrôlée ;
  - les prises et connecteurs traversés n'ajoutent ni perte ni diaphonie ;
  - la limite du lien permanent est déduite de celle du canal (10 m de cordons), y compris en 10GBASE-T ;
  - un cordon entre deux panneaux (brassage croisé) est un tronçon comme un autre.
- **Au-delà de 100 m**, la norme ne définit pas de comportement. Le profil fixe le résultat (lien hors spécification ou aucun lien), sans panne aléatoire.
- **Connecteurs** : la classe F (catégorie 7) suppose des connecteurs dédiés (GG45, TERA) que NetForge ne modélise pas ; un câble de catégorie 7 ou 7A est traité comme une catégorie 6A pour les débits.
- **Hors de ces tranches** :
  - réparations par l'élève (refaire une terminaison, remplacer un cordon) et critères d'exercice sur le cuivre ;
  - câbles coaxiaux et téléphoniques (phase 13) ;
  - liaisons série et câble console (à planifier).

## Tests

- `packages/project/src/copper.test.ts` :
  - profils de ports, règles du câble, croisement ;
  - choix automatique, modification et refus ;
  - console équivalente au formulaire ;
  - migration v33 → v34, refus à l'import.
- `packages/project/src/cable-faults.test.ts` :
  - paramètres de chaque défaut, refus (paramètres, cible, position, perte), doublons ;
  - migration v34 → v35 ;
  - commande `cable-test`.
- `packages/engine/src/phy.test.ts` (scénario `copperScenario`) :
  - projets existants inchangés ;
  - câble droit entre deux S-8 : aucun lien, ping en échec ; câble croisé : 100 Mb/s mesurés sur la trace ;
  - deux PC-100 en direct ;
  - un seul port à croisement automatique suffit ;
  - 10GBASE-T selon la catégorie et la longueur, débits mesurés ;
  - au-delà de 100 m : 10 Mb/s hors spécification, ou aucun lien selon le profil, sans hasard ;
  - coût STP selon le débit ; coupure d'un câble sans lien.
- `packages/engine/src/cabling.test.ts` (scénario `cableFaultScenario`) :
  - réflectométrie et schéma de câblage depuis chaque extrémité ;
  - effet de chaque défaut selon le profil, débit de repli mesuré sur la trace ;
  - PoE ;
  - verdicts et mesures du testeur recalculés ;
  - diagnostic du port.
- `apps/web/src/i18n/simulation.test.ts` et `apps/web/src/i18n/cabling.test.ts` : textes des traces sur de vraies traces, aux deux niveaux ; voyants, « show interfaces », ports d'un modèle ; constats, contrôles, hypothèses, défauts et sortie de `cable-test` sur de vrais rapports.
- `packages/project/src/patching.test.ts` :
  - panneau et prise, raccordement automatique, cordon refusé à l'arrière ;
  - chaîne d'un câble ;
  - boucle de switches à travers un panneau ;
  - étiquettes et refus ;
  - migration v35 → v36.
- `packages/engine/src/patching.test.ts` (scénario `patchingScenario`) :
  - canal de bout en bout, ping et débit mesuré ;
  - coupure d'un câble de la chaîne ;
  - longueur du canal ;
  - défaut du lien permanent localisé depuis chaque port ;
  - lien permanent croisé ;
  - mesure du lien permanent et du canal.
- `packages/project/src/physical.test.ts` :
  - lieux, baie, placements, hauteurs du catalogue ;
  - refus ;
  - longueur indépendante du symbole et du placement ;
  - migration v36 → v37.
- `apps/web/src/features/physical/format.test.ts` : chemins et placements en clair.
- `packages/project/src/modules.test.ts` :
  - emplacements, support et débit effectifs ;
  - raccordement automatique et refus ;
  - multimode refusé en FTTH ;
  - migration v37 → v38.
- `packages/engine/src/modules.test.ts` (scénario `moduleScenario`) :
  - lien optique, ping et débit mesuré ;
  - incompatibilités expliquées ;
  - portées par type de fibre ;
  - module SFP-T ;
  - remplacement à chaud sur S-24S, refus sur R-300.
- `apps/web/src/features/simulation/fingerprint.test.ts` : un défaut cuivre rend la simulation périmée, une panne optique non.
- `apps/web/e2e/copper.spec.ts` :
  - aucun lien expliqué, câble croisé au formulaire, ping réussi, voyant à 100 Mb/s ;
  - catégorie 6A à la console, blindage refusé, 10 Gb/s établis.
- `apps/web/e2e/cabling.spec.ts` :
  - défaut localisé depuis chaque extrémité, verdict selon le profil, mention « pas une certification » ;
  - repli de débit et absence de lien dans la vue Simulation ;
  - `cable-test` à la console ;
  - retrait du défaut et ping réussi ;
  - paire dédoublée ajoutée au formulaire ; position hors du câble refusée.
- `apps/web/e2e/patching.spec.ts` :
  - ping de bout en bout à travers prise, lien permanent, panneau et cordons ;
  - canal incomplet expliqué ; panneau absent de la console ; `cable-test` sur tout le canal ;
  - mesure du lien permanent puis du canal ;
  - étiquette modifiée ;
  - panneau ajouté depuis la palette.
- `apps/web/e2e/physical.spec.ts` :
  - lieux et baie créés aux formulaires ;
  - switch et panneau placés en baie, poste dans le local, poste refusé en baie ;
  - élévation et brassage de la baie ;
  - longueurs inchangées après déplacement du symbole.
- `apps/web/e2e/modules.spec.ts` :
  - module multimode sur fibre monomode : aucun lien expliqué ;
  - fibre OM3 au formulaire et ping ;
  - module retiré puis remis à chaud sur S-24S ;
  - aucun remplacement proposé sur R-300 ;
  - module réglé dans les propriétés, câble incompatible refusé.
