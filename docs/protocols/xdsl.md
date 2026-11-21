# Accès xDSL : lignes téléphoniques, ADSL2+ et VDSL2 estimés

Niveau : **estimation pédagogique, hypothèses affichées** (exigence de la spécification). Phase 13, tranche 1.

Une ligne téléphonique relie un DSLAM (côté central) à un modem (côté abonné). Le moteur estime la synchronisation d'après l'affaiblissement de la ligne, une fois au démarrage de la simulation. Les trames la traversent ensuite au débit estimé de chaque sens. C'est une estimation affichée comme telle, jamais une mesure, et sans aucune part de hasard.

## Références

Normes ITU-T G.992.5 (ADSL2+) et G.993.2 (VDSL2) non consultées. Pages publiques consultées le 2026-11-21 (texte source téléchargé) :

- Wikipédia (français), « ADSL » :
  - **affaiblissement linéique** : environ 15 dB/km en 4/10 mm et 10,5 dB/km en 6/10 mm ;
  - **tableau d'exemples** affaiblissement → débit descendant (base de données d'Ariase, novembre 2009), repris tel quel pour l'ADSL2+ :

    | Affaiblissement (dB) | 4,1 | 8,4 | 12,5 | 15,5 | 20,3 | 29,7 | 39,6 | 47,6 | 53,0 | 60,8 |
    |---|---|---|---|---|---|---|---|---|---|---|
    | ADSL2+ (Mbit/s) | 19,4 | 18,7 | 18,2 | 16,6 | 14,2 | 11,3 | 7,4 | 5,4 | 4,3 | 3,0 |
  - **débit montant** : 1 024 kbit/s au plus (structure des mots-codes Reed-Solomon, même valeur pour l'ADSL2+) ; en France, typiquement de 128 kbit/s à 1 Mbit/s ;
  - un filtre sépare la voix et l'ADSL sur la même paire ([téléphonie analogique](telephonie-analogique.md), tranche 2).
- Wikipédia (français), « VDSL2 » :
  - profil 17a : 100 Mbit/s au plus ;
  - 100 Mbit/s à 500 m sur une paire de 4/10 ou 6/10 mm ;
  - plus de 30 Mbit/s seulement en dessous d'un kilomètre du central ;
  - à partir de 2 km, performances équivalentes à l'ADSL2+.
- Wikipédia (anglais), « G.992.5 » : ADSL2+ jusqu'à 24 Mbit/s descendant et 1,4 Mbit/s montant selon la distance. Le modèle retient le tableau français, plus prudent.

## Ligne téléphonique (format v39)

- Un lien entre deux prises de ligne (RJ11) porte une ligne : **longueur en 4/10 mm** et **longueur en 6/10 mm** (de 0 à 8 000 m chacune, au moins une non nulle). Ces longueurs réelles sont saisies, jamais déduites du schéma.
- Raccordement automatique : 1 km en 4/10 mm, modifiable.
- **Affaiblissement estimé** = 15 × km en 4/10 + 10,5 × km en 6/10 (dB).
- Défaut (formateur, masqué en exercice) : **ligne coupée** à une distance du premier équipement (`line-cut`).
- Refus :
  - `link.line-missing`, `link.line-unexpected` ;
  - `link.invalid-line` ;
  - ligne coupée hors de la longueur (`fault.position-out-of-range`) ou sans position.
- Migration v38 → v39 : aucun lien n'a de ligne ; catalogue 13 → 14.

## Équipements (catalogue 14)

| Modèle | Rôle | Ports | Technologie |
|---|---|---|---|
| DSLAM-A24 | DSLAM (central) | 24 lignes, 1 port gigabit vers l'opérateur | ADSL2+ |
| DSLAM-V24 | DSLAM (central) | 24 lignes, 1 port gigabit | VDSL2 profil 17a |
| BOX-DSL | modem (abonné) | 1 ligne, 4 ports LAN gigabit | VDSL2 et ADSL2+ |

- DSLAM et modem sont des **ponts de niveau 2** : ni adresse, ni routage, VLAN 1. Le modem en pont est un choix NetForge ; la box routeur (NAT, DHCP) relèvera de l'accès opérateur.
- La synchronisation se fait en VDSL2 si le DSLAM et le modem le prennent en charge, en ADSL2+ sinon.
- **À travers les filtres ADSL (v40)** :
  - une chaîne xDSL se prolonge à travers les filtres, de leur prise `line` à leur prise `dsl` ;
  - son affaiblissement est la somme de ses câbles, cordons compris ;
  - la prise `phone` d'un filtre arrête la chaîne : motif `filtered` ;
  - détail dans [telephonie-analogique.md](telephonie-analogique.md).

## Estimation de la synchronisation

- **ADSL2+, descendant** :
  - interpolation linéaire entre les points du tableau ;
  - 19,4 Mbit/s en dessous de 4,1 dB ;
  - **aucune synchronisation au-delà de 60,8 dB** (dernier point du tableau, hypothèse NetForge prudente).
- **ADSL2+, montant** : 1,024 Mbit/s × (descendant / 19,4), jamais sous 128 kbit/s (hypothèse NetForge).
- **VDSL2 17a, descendant** : repères convertis en affaiblissement à 15 dB/km (4/10 mm), interpolation linéaire entre eux (hypothèse NetForge) :
  - 100 Mbit/s jusqu'à 7,5 dB (500 m) ;
  - 30 Mbit/s à 15 dB (1 km) ;
  - à partir de 30 dB (2 km), la valeur ADSL2+.
- **VDSL2, montant** : 20 % du descendant en dessous de 30 dB (hypothèse NetForge de répartition des bandes, sans source), puis comme l'ADSL2+.
- Le débit décroît toujours avec l'affaiblissement (testé).

## Simulation

- **À 0 s** :
  - chaque ligne synchronisée est expliquée (`dsl.sync` : technologie, débits descendant et montant, affaiblissement) ;
  - une ligne sans synchronisation l'est aussi (`phy.no-link`) :
    - `line-cut` : perte de signal ;
    - `line-attenuation` : affaiblissement trop fort ;
    - `dsl-ends` : la ligne ne relie pas un DSLAM à un modem ;
    - `filtered` (v40) : le modem est branché sur la prise téléphone d'un filtre.
- **Trames** : sérialisées au débit du sens d'émission. Le sens descendant va du DSLAM vers le modem ; un ping est donc plus lent dans le sens montant.
- **Couper la ligne** pendant la simulation coupe le lien, comme un câble.

## Affichage et console

- **Propriétés d'une ligne** :
  - longueurs ;
  - débits estimés ADSL2+ et VDSL2 ;
  - hypothèses et sources dépliables ;
  - ligne coupée, pour le formateur.
- **Canevas** : « Ligne · 1 000 m » au milieu de la ligne ; en simulation, voyant avec les débits (« 30/6M »).
- **Liste des câbles** (vue Simulation) et panneau d'exécution : « VDSL2 (17a) 30,0 ↓ 6,0 ↑ Mbit/s ».
- **Console** `show dsl` (DSLAM, modem) : chaque ligne avec sa longueur, son affaiblissement et ses débits estimés d'après le document.

## Simplifications et limites

- Une seule valeur d'affaiblissement par diamètre, sans dépendance à la fréquence : la mesure réelle se fait à une fréquence de référence, non modélisée.
- Ni bruit, ni diaphonie entre lignes, ni marge de bruit, ni retrain : la même ligne donne toujours le même débit.
- Pas d'ADSL1 ni d'ADSL2 seuls, pas de G.fast, de vectoring ni de bonding.
- Pas de débit IP distinct du débit synchronisé (en-têtes ATM ou PTM non modélisés).
- La voix sur la même paire (filtre, poste analogique) : [telephonie-analogique.md](telephonie-analogique.md).

## Tests

- `packages/project/src/dsl.test.ts` :
  - modèles, raccordement et ligne par défaut ;
  - longueurs et refus ;
  - ligne coupée ;
  - import et migration v38 → v39.
- `packages/engine/src/xdsl.test.ts` :
  - points du tableau, interpolation, plateau et limite ;
  - repères VDSL2 et montants ;
  - débit décroissant ;
  - synchronisation expliquée, ping avec sérialisation mesurée dans chaque sens ;
  - ligne mixte ;
  - ligne coupée, trop longue, deux modems.
- `apps/web/src/i18n/dsl.test.ts` : textes des traces aux deux niveaux, voyants, estimation, hypothèses, `show dsl`.
- `apps/web/src/features/simulation/fingerprint.test.ts` : une ligne coupée rend la simulation périmée.
- `apps/web/e2e/xdsl.spec.ts` :
  - synchronisation expliquée, ping et `show dsl` ;
  - ligne allongée au formulaire, estimation et hypothèses, débit plus faible ;
  - ligne coupée puis rétablie par le formateur.
