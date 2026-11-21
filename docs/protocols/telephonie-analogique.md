# Téléphonie analogique élémentaire

Niveau : **élémentaire**, comme l'exige la spécification. Phase 13, tranche 2.

Un poste analogique se raccorde à une ligne d'abonné d'un central téléphonique simulé, directement ou à travers des filtres ADSL. Le central relie deux de ses lignes le temps d'un appel. Le moteur établit :
- au démarrage, le chemin de chaque poste jusqu'à son central ;
- pendant la simulation, la tonalité, la sonnerie, la conversation ou l'échec de l'appel, et l'explique.

Aucune signalisation téléphonique réelle n'est simulée : ni courant de boucle mesuré, ni Q.931, ni SS7.

## Références

Normes non consultées : UIT-T Q.23 et Q.35, STI 3 de France Télécom. Pages publiques consultées le 2026-11-21, texte source téléchargé :

- **Wikipédia (français), « Filtre ADSL »** :
  - trois interfaces : la ligne, l'équipement ADSL (modem) et l'équipement téléphonique ;
  - l'interface de la ligne est le plus souvent reliée directement à celle du modem ;
  - un filtre passe-bas, entre la ligne et le poste, atténue très fortement les signaux ADSL.
- **Wikipédia (anglais), « Plain old telephone service »** : la voix occupe une bande d'environ 300 à 3 300 Hz.
- **Wikipédia (anglais), « On- and off-hook »** : le décroché ferme la boucle de la ligne, et le central le détecte.
- **Wikipédia (français), « Code DTMF »** : la paire de fréquences de chaque touche (UIT-T Q.23).

  |  | 1 209 Hz | 1 336 Hz | 1 477 Hz |
  |---|---|---|---|
  | 697 Hz | 1 | 2 | 3 |
  | 770 Hz | 4 | 5 | 6 |
  | 852 Hz | 7 | 8 | 9 |
  | 941 Hz | * | 0 | # |
- **Tonalités en France**, selon trois pages de Wikipédia (français) :
  - invitation à numéroter (« Tonalité d'invitation à numéroter ») : 440 Hz, continu ;
  - retour d'appel (« Tonalité de retour d'appel », d'après la STI 3) : 440 Hz, 1,5 s de son puis 3,5 s de silence ;
  - occupation (« Tonalité d'occupation ») : 440 Hz, 0,5 s de son et 0,5 s de silence.
- **Wikipédia (français), « Tonalité d'information spéciale »** : trois tons de 950, 1 400 et 1 800 Hz (UIT-T), avant une annonce d'échec de l'appel.
- **Wikipédia (français), « Plan de numérotation en France »** : l'ARCEP réserve des tranches non attribuables aux œuvres audiovisuelles (décision 2019-0954). Ces tranches sont 01 99 00, 02 61 91, 03 53 01, 04 65 71, 05 36 49 et 06 39 98.

## Équipements (catalogue 15)

| Modèle | Rôle | Prises |
|---|---|---|
| TEL-A | poste analogique à clavier | `line` |
| FILTRE-ADSL | filtre passif, jamais simulé | `line` (ligne), `phone` (poste, voix seulement), `dsl` (modem, reliée à la ligne) |
| CENTRAL-24 | central téléphonique simulé | `line1` à `line24`, lignes d'abonnés |

Toutes ces prises sont des prises de ligne RJ11 : les liens qui les relient portent une ligne téléphonique (longueurs en 4/10 et 6/10 mm, voir [xdsl.md](xdsl.md)).

Longueur proposée au raccordement :
- 2 m (cordon) vers la prise `phone` ou `dsl` d'un filtre ;
- 1 km ailleurs.

## Numéros (format v40)

- Chaque ligne d'un central reçoit un numéro à dix chiffres (`configurations.lineNumbers`, par port), ou aucun.
- **Seules les tranches réservées à la fiction sont admises**, pour qu'aucun projet ne contienne le numéro d'une personne réelle.
- Le numéro est unique dans le projet.
- Le formulaire propose le premier numéro libre de 01 99 00 xx xx.
- Refus :
  - `phone.number-not-fictional` : numéro hors des tranches de fiction ;
  - `phone.duplicate-number` : numéro déjà attribué ;
  - `phone.number-not-supported` : numéro sur un autre équipement qu'un central ;
  - `phone.invalid-number` : saisie qui n'est pas un numéro ;
  - `config.unknown-port` : port qui n'est pas une ligne du central.
- Migration v39 → v40 : aucune ligne numérotée ; catalogue 14 → 15.

## Voix et xDSL sur la même paire

- **Bande vocale** : elle traverse un filtre entre ses trois prises.
- **xDSL** : il ne traverse un filtre qu'entre `line` et `dsl`.
- Une chaîne xDSL se prolonge donc à travers les filtres, et son affaiblissement est la somme de ses câbles (cordons compris). Exemple : DSLAM — cordon — filtre du central — ligne — filtre de l'abonné — cordon — modem.
- **Branchements explicables** :
  - modem branché sur la prise `phone` : la chaîne s'arrête sur le filtre passe-bas, sans synchronisation (`phy.no-link`, motif `filtered`) ;
  - poste branché sur la prise `dsl` : la voix passe, mais la chaîne xDSL du DSLAM aboutit au poste (`dsl-ends`).
- Un câble qui ne porte que la voix n'a pas de débit : son voyant indique « ☎ », ou « ✕ » s'il est coupé.

## Chemin d'un poste (établi au démarrage)

Le moteur parcourt la bande vocale depuis la prise du poste, à travers les filtres, jusqu'aux extrémités atteintes. Le poste est desservi si le chemin aboutit à une seule ligne de central, numérotée, sans autre poste et sans coupure. Sinon, au décroché, aucune tonalité, et le motif est expliqué :

| Motif | Explication |
|---|---|
| `no-exchange` | aucun central au bout de la ligne |
| `shared-line` | plusieurs postes ou plusieurs lignes du central sur le même chemin : NetForge ne modélise qu'un poste par ligne |
| `line-cut` | ligne coupée par le formateur, à une distance donnée (masquée en exercice) |
| `no-number` | la ligne du central n'a pas de numéro : le central ne la dessert pas |
| `line-down` | câble du chemin coupé pendant la simulation |

## Appel

Les actions du poste sont décrocher, composer (une fois la tonalité reçue) et raccrocher. Elles s'appliquent tout de suite. Les appels sont des états, sans temporisation : ni délai de numérotation, ni fin de sonnerie.

1. **Décroché** : tonalité d'invitation à numéroter (`phone.dial-tone`), ou silence expliqué (`phone.no-dial-tone`).
2. **Numérotation en bloc** (`phone.dialed`, fréquences DTMF du premier chiffre). Le central cherche le numéro parmi ses lignes :
   - numéro inconnu de ce central : tonalité d'information spéciale, puis message (`call.unknown-number`) ;
   - ligne occupée (décrochée, qui sonne ou en communication, la sienne comprise) : tonalité d'occupation (`call.busy`) ;
   - sinon, le poste appelé sonne (`call.ringing`, `phone.ringing`) et l'appelant entend le retour d'appel ;
   - ligne sans poste joignable (aucun poste, ligne coupée) : la ligne sonne sans réponse possible (`call.ringing-no-phone`).
3. **Décroché du poste appelé** : conversation (`call.connected`).
4. **Raccroché** :
   - pendant la conversation : fin de l'appel (`call.released`), et l'autre poste entend la tonalité d'occupation (choix NetForge) ;
   - pendant la sonnerie : appel abandonné (`call.abandoned`) ;
   - sinon : la ligne redevient libre (`phone.on-hook`).
5. **Câble coupé pendant la simulation** :
   - un poste en conversation perd l'appel (`call.line-lost`) ;
   - un poste qui sonne cesse de sonner, et l'appelant entend toujours le retour d'appel ;
   - un poste décroché sans appel n'entend plus rien (`phone.line-lost`) ;
   - le câble rétabli, le poste doit raccrocher puis décrocher.

## Affichage et console

- **Vue Simulation, panneau « Téléphone »** (postes analogiques et téléphones IP) :
  - choix du poste ;
  - état (crochet, tonalité ou sonnerie, ligne, motif d'absence de service, correspondant) ;
  - boutons Décrocher et Raccrocher, numéro à composer.
- **Console du poste** : `off-hook`, `dial <numéro>` (d'un bloc ou par groupes), `on-hook`, `show phone`.
- **Console du central** :
  - `show lines` : numéro, poste, état et correspondant de chaque ligne ;
  - `configure`, `number set <port> <numéro>`, `number clear <port>` : mêmes commandes que le formulaire ;
  - `show config`.
- **Propriétés du central** : un numéro par ligne. **Propriétés du filtre** : le rôle de chaque prise.

## Simplifications et limites

- Un seul poste par ligne ; pas de postes en parallèle ni de prise gigogne.
- Pas d'interconnexion entre centraux : seul le central du poste est consulté.
- Numérotation en bloc, sans délai entre chiffres ni temporisation de fin de numérotation.
- Aucune temporisation : la sonnerie ne s'arrête qu'au décroché ou à l'abandon ; un poste décroché sans numéroter n'est jamais relancé.
- Pas de signal d'appel, de messagerie, de renvoi, de présentation du numéro, de fax, ni de numérotation décimale (cadran).
- La longueur de la ligne ne limite pas la voix (résistance de boucle non modélisée) ; seule une coupure l'interrompt.
- Sans filtre, un poste ne peut pas partager la paire avec un modem : chaque prise ne reçoit qu'un câble.
- La perturbation de l'ADSL par un poste non filtré n'est donc pas modélisée.

## Tests

- `packages/project/src/telephony.test.ts` :
  - modèles, traversée des filtres par bande, cordons par défaut ;
  - chaîne xDSL à travers les filtres, arrêtée sur la prise téléphone ;
  - numéros : tranches de fiction, forme canonique, unicité, refus ;
  - import refusé (numéro réel, en double, mal placé) ;
  - console identique au formulaire, `show config` rejoué ;
  - migration v39 → v40.
- `packages/engine/src/telephony.test.ts` :
  - chemins des postes, DTMF ;
  - appel complet ;
  - occupé, numéro non attribué, ligne sans poste ;
  - voix et VDSL2 ensemble (ping pendant la conversation) ;
  - ligne coupée, ligne sans numéro, filtre inversé ;
  - câble coupé pendant l'appel ;
  - actions refusées.
- `apps/web/src/i18n/telephony.test.ts` : textes des traces réelles aux deux niveaux, panneau, `show phone`, `show lines`, voyants, noms des câbles.
- `apps/web/e2e/telephony.spec.ts` :
  - appel par le panneau, ping pendant la conversation, `show lines`, `show phone` ;
  - numéro réel refusé puis numéro fictif attribué au formulaire ;
  - occupé, numéro non attribué, ligne sans poste ;
  - ligne coupée par le formateur.
