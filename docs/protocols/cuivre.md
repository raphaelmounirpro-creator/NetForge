# Câblage cuivre : câbles, profils de ports et couche physique

Niveau : pédagogique simplifié. Câble à paires torsadées décrit dans le projet (catégorie, blindage, brochage, longueur réelle), profil cuivre de chaque port RJ45, établissement du lien et débit calculés une fois au démarrage de la simulation (tranche 1 de la phase 12). Aucune mesure électrique, aucun hasard.

## Références

Les normes IEEE 802.3 (Ethernet), ANSI/TIA-568 et ISO/IEC 11801 (câblage) n'ont pas été consultées :
- les deux dernières sont payantes ;
- IEEE 802.3 est gratuite par le programme IEEE GET, mais après ouverture d'un compte IEEE ; sa page est refusée aux clients automatisés (vérifié le 2026-11-20).

Pages publiques consultées le 2026-11-20 (texte source téléchargé), qui citent ces normes :

- Wikipédia (anglais), « Medium-dependent interface » :
  - MDI et MDI-X ; un câble droit relie un port MDI à un port MDI-X ;
  - il faut un nombre impair de croisements entre deux équipements ;
  - croisement automatique (auto-MDIX) : il suffit qu'il soit actif à une extrémité, et tout câble convient ;
  - par convention, les switches sont en MDI-X et les autres équipements en MDI ;
  - en pratique, tout équipement gigabit croise automatiquement ;
  - 1000BASE-T n'exige jamais de câble croisé (IEEE 802.3-2012, 40.8.2).
- Wikipédia (anglais), « ANSI/TIA-568 » :
  - brochages T568A et T568B : les paires 2 et 3 (orange et verte) sont permutées ;
  - un câble T568A d'un côté et T568B de l'autre est un câble croisé pour 10BASE-T et 100BASE-TX, qui n'utilisent que ces deux paires.
- Wikipédia (anglais), « Ethernet over twisted pair » (tableau des variantes), qui donne pour chaque débit les paires utilisées, la distance et la catégorie minimale :

  | Débit | Paires | Distance | Catégorie minimale |
  |---|---|---|---|
  | 10BASE-T | 2 | 100 m | 3 |
  | 100BASE-TX | 2 | 100 m | 5 |
  | 1000BASE-T | 4 | 100 m | 5 |
  | 10GBASE-T | 4 | 100 m | 6A |
- Wikipédia (anglais), « Category 6 cable » : en 10GBASE-T, la catégorie 6 est limitée à 55 m ; la catégorie 6A permet 100 m.
- Wikipédia (anglais), « ISO/IEC 11801 » :
  - classes D (catégorie 5e, 100 MHz), E (6, 250 MHz), EA (6A, 500 MHz), F (7, 600 MHz) et FA (7A, 1 000 MHz) ;
  - la catégorie 7 ajoute un blindage de chaque paire et un écran global ;
  - désignations des blindages (U/UTP, F/UTP, U/FTP, S/FTP…).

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

## Profils de ports (catalogue 9)

| Profil | Modèles | Débits | Brochage | Croisement automatique | Hors conditions |
|---|---|---|---|---|---|
| Poste gigabit | PC, CLOUD-1, R-200, NG-100, AP-1 | 10, 100, 1 000 Mb/s | MDI | oui | plus bas débit commun, hors spécification |
| Switch gigabit | S-24, SC-24P, ports ge de S-24X | 10, 100, 1 000 Mb/s | MDI-X | oui | plus bas débit commun, hors spécification |
| Poste 10/100 | PC-100 | 10, 100 Mb/s | MDI | non | aucun lien |
| Switch 10/100 | S-8 | 10, 100 Mb/s | MDI-X | non | aucun lien |
| Port 10GBASE-T | ports te de S-24X | 100 Mb/s, 1 et 10 Gb/s | MDI-X | oui | plus bas débit commun, hors spécification |

Les modèles PC-100, S-8 et S-24X sont nouveaux : ils rendent observables le croisement et la catégorie.

## Établissement du lien

Calculé une fois au démarrage (la configuration est figée par exécution, D-022) :
1. **Croisement** : sans croisement automatique aux deux extrémités, il faut un nombre impair de croisements (câble croisé, port MDI-X). Sinon, aucun lien (`phy.no-link`, cause « crossing »).
2. **Débit** : le plus haut débit commun aux deux ports dont le câble remplit les conditions :
   - 10, 100 et 1 000 Mb/s : 100 m au plus, toutes catégories modélisées ;
   - 10 Gb/s : catégorie 6 jusqu'à 55 m, 6A, 7 et 7A jusqu'à 100 m, jamais en 5e.

   S'il est inférieur au plus haut débit commun, le lien est limité (`phy.limited`).
3. **Hors conditions** (aucun débit commun dont le câble remplit les conditions, en pratique plus de 100 m) : le profil décide.
   - Si l'un des ports a le profil « aucun lien », il n'y a pas de lien (`phy.no-link`, cause « cable »).
   - Sinon, le lien s'établit au plus bas débit commun, signalé hors spécification (`phy.out-of-spec`).

Effets :
- **Sans lien** : l'interface est inactive aux deux extrémités. Aucune route ne passe par elle, un switch ne diffuse pas vers ce port, rien n'est émis. Couper ou rebrancher ce câble ne change rien au réseau.
- **Avec lien** : la durée de sérialisation de chaque trame suit le débit établi ; le coût STP du port aussi (802.1D : 2 à 10 Gb/s, 4 à 1 Gb/s, 19 à 100 Mb/s).

## Affichage

- **Journal, à 0 s** : seuls les câbles sans lien, limités ou hors spécification sont expliqués, aux deux niveaux. Un projet sans anomalie n'a aucune trace nouvelle.
- **Voyants (vue Simulation)** : à chaque extrémité, un voyant et le débit écrit à côté du port (« 1G », « 100M », « ✕ » sans lien). Le voyant est vert si le lien est établi, ambre s'il est limité ou hors spécification, éteint sans lien ; la couleur n'est jamais seule à porter l'information.
- **Panneau d'exécution d'un câble** et liste des câbles : état physique écrit en toutes lettres.
- **« show interfaces »** : colonne « Lien physique ».
- **Canevas** : catégorie et longueur écrites au milieu de chaque câble cuivre, et la mention « croisé » pour un câble croisé.

## Formulaire et console

- **Formulaire « Câble cuivre »** d'un lien sélectionné : catégorie, blindage (S/FTP seul en catégorie 7 ou 7A), brochage de chaque extrémité nommée, longueur. Le texte « câble droit » ou « câble croisé » suit le choix.
- **Console**, en mode configuration (routeur, switch, pare-feu, contrôleur) : `cable <port> <catégorie> <blindage> <brochage local> <brochage distant> <longueur>`. Le brochage local s'applique à l'extrémité de l'équipement. Même document que le formulaire (testé).
  - Un poste se règle par le formulaire ou depuis l'autre extrémité.
  - Le câble fait partie de la topologie : il n'apparaît pas dans « show config ».

## Simplifications et limites

- **Pas de négociation simulée** :
  - aucune impulsion d'auto-négociation, aucun délai de résolution du croisement automatique, aucun demi-duplex ;
  - le lien existe dès 0 s, au débit calculé.
- **Repli de débit** : les équipements réels négocient le plus haut débit annoncé, puis peuvent échouer ou se replier selon leur fabricant. Le choix du plus haut débit dont le câble remplit les conditions est une règle du profil NetForge.
- **PoE** : l'alimentation ne dépend que du câble intact, pas du lien de données ; un câble sans lien physique (croisement, longueur) alimente toujours le point d'accès. Les défauts de paires de la tranche 2 pourront l'interrompre.
- **Au-delà de 100 m**, la norme ne définit pas de comportement. Le profil fixe le résultat (lien hors spécification ou aucun lien), sans panne aléatoire.
- **Connecteurs** : la classe F (catégorie 7) suppose des connecteurs dédiés (GG45, TERA) que NetForge ne modélise pas ; un câble de catégorie 7 ou 7A est traité comme une catégorie 6A pour les débits.
- **Hors de cette tranche** : défauts de paires, mesures (atténuation, NEXT, return loss) et testeur (tranche 2) ; panneaux, prises et brassage (tranche 3) ; vue physique (tranche 4) ; modules SFP et fibre Ethernet (tranche 5). Câbles coaxiaux et téléphoniques en phase 13 ; liaisons série et câble console à planifier.

## Tests

- `packages/project/src/copper.test.ts` :
  - profils de ports, règles du câble, croisement ;
  - choix automatique, modification et refus ;
  - console équivalente au formulaire ;
  - migration v33 → v34, refus à l'import.
- `packages/engine/src/phy.test.ts` (scénario `copperScenario`) :
  - projets existants inchangés ;
  - câble droit entre deux S-8 : aucun lien, ping en échec ; câble croisé : 100 Mb/s mesurés sur la trace ;
  - deux PC-100 en direct ;
  - un seul port à croisement automatique suffit ;
  - 10GBASE-T selon la catégorie et la longueur, débits mesurés ;
  - au-delà de 100 m : 10 Mb/s hors spécification, ou aucun lien selon le profil, sans hasard ;
  - coût STP selon le débit ; coupure d'un câble sans lien.
- `apps/web/src/i18n/simulation.test.ts` : textes des traces sur de vraies traces, aux deux niveaux ; voyants, « show interfaces », ports d'un modèle.
- `apps/web/e2e/copper.spec.ts` :
  - aucun lien expliqué, câble croisé au formulaire, ping réussi, voyant à 100 Mb/s ;
  - catégorie 6A à la console, blindage refusé, 10 Gb/s établis.
