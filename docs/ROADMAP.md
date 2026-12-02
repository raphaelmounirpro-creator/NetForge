# Feuille de route et matrice de couverture

Statuts : **prévu**, **en cours**, **disponible**, **disponible avec limites**, **retiré par décision explicite**. Une exigence reportée reste ici ; rien n'est supprimé silencieusement. Avant chaque phase : préciser dépendances, inclusions, exclusions, scénarios d'acceptation et données.

## Phases

| Phase | Contenu | Dépend de |
|---|---|---|
| 0 | Socle technique, documentation, CI | — |
| 1 | Éditeur de topologie et persistance locale (invité) | 0 |
| 2 | Moteur LAN (Ethernet/ARP/IPv4/ICMP) puis routage statique | 1 |
| 3 | Observation, explications, CLI, outils PC, premier exercice | 2 |
| 4 | Premier laboratoire FTTH (bilan optique, photomètre, pannes) | 2 |
| 5 | Comptes, projets privés, sécurité, déploiement | 1 |
| 6 | Exercices éditables et notes vérifiées côté serveur | 3, 5 |
| 7 | Services IP et commutation avancée (DHCP, DNS, VLAN, STP…) | 3 |
| 8 | Routage dynamique et redondance | 7 |
| 9 | FTTH/PON avancé et OTDR | 4 |
| 10 | NG Firewall | 8 |
| 11 | Cloud Manager simulé | 7, 10 |
| 12 | Cuivre et câblage physique | 3 |
| 13 | Téléphonie et xDSL | 7, 12 |
| 14 | Supervision, captures, PCAP, calculateurs | 3 |
| 15 | Documentation technique et métré | 12, 9 |
| 16 | Automatisation et cybersécurité défensive | 7, 10 |
| 17 | Classes, partage et collaboration | 6 |
| 18 | PWA hors ligne, accessibilité, tutoriel, licence | toutes |

## Suite après la phase 18

Plan proposé le 30 novembre 2026. Les corrections Windows, traceroute IPv4, le découpage des routes web, le remplacement du câble et IPv6 avec OSPFv3 sont intégrés dans la révision `a9a63ea`. Le temps du premier ping a augmenté dans le benchmark de référence malgré un transfert initial réduit. La couverture des constructeurs se poursuit par profils. [Audit et résultats](audit-post-livraison.md) · [Suivi](PROGRESS.md)

### Prochain cycle

| Ordre | Travail | Validation |
| --- | --- | --- |
| 1 | **Établir une référence.** Sur le build de production, mesurer dans Edge avec un profil vierge le JavaScript transféré à l’ouverture de `/projets`, les transferts de préchargement du service worker et le délai jusqu’au premier ping réussi dans le laboratoire. | Consigner les conditions et la médiane de cinq essais. Les 590 kB gzip du build actuel servent de repère pour la taille du paquet principal. |
| 2 | **Livrer traceroute IPv4 et un exercice local.** Développer le diagnostic dans le moteur, le brancher au Worker, à la console et à la vue Simulation, puis terminer le parcours guidé. [Routage IPv4](protocols/ipv4-routage.md) | La console et la vue Simulation affichent les mêmes sauts. L’élève distingue un saut silencieux d’un réseau inaccessible, corrige la route et confirme le rétablissement. Le parcours fonctionne hors ligne. |
| 3 | **Alléger le chargement web.** Charger le laboratoire, les classes et les évaluations à la demande. Mesurer de nouveau juste avant le découpage pour comparer la même version fonctionnelle. Adapter le manifeste aux dépendances du laboratoire hors ligne. [Routage](../apps/web/src/App.tsx) · [Manifeste hors ligne](../apps/web/offline/build.ts) | Cible proposée de **−25 % de JavaScript compressé requis pour ouvrir `/projets`**. Mesurer à part le préchargement et vérifier que le délai du premier ping ne se dégrade pas. Après installation, recharger hors ligne, importer un projet, lancer un ping et avancer dans l’exercice VLAN au clavier. Vérifier l’exclusion des réponses API et des projets privés du cache. |

### Premier incrément · Traceroute IPv4

1. **Moteur.** Depuis un PC simulé, émettre une sonde ICMP par TTL croissant dans la file d’événements. Corréler les réponses aux sondes et borner le nombre de sauts et les délais en temps simulé. Produire des résultats distincts pour un saut silencieux, une destination inaccessible et une destination atteinte. Ce diagnostic d’exécution s’appuie sur le format projet v52. [Simulation](../packages/engine/src/simulation.ts) · [Contrat Worker](../packages/engine/src/protocol.ts)
2. **Console et interface.** Accepter une destination IPv4 dans les deux entrées. Afficher les mêmes résultats issus du moteur, reliés aux décisions du journal. Annoncer le bilan aux technologies d’assistance et signaler l’attente si la simulation est en pause. [Console](../packages/project/src/cli.ts) · [Actions de simulation](../apps/web/src/features/simulation/SimulationActions.tsx)
3. **Exercice.** Créer un trajet à trois routeurs avec une route manquante. L’élève observe le dernier saut, propose une hypothèse, rétablit la route et vérifie la destination par traceroute et ping. Tester le trajet complet, le saut silencieux suivi d’une réponse, la destination inaccessible et la limite de sauts. Valider le parcours Edge et la non-régression du ping. [Critères d’exercice](../packages/engine/src/exercise.ts) · [Catalogue](../apps/web/src/features/exercises/catalog/index.ts)

### Incréments suivants

| Ordre | Travail | Validation |
| --- | --- | --- |
| 4 | **Réparation cuivre par l’élève.** Relier le testeur à une action de réparation d’un défaut de paire via les commandes d’édition. | L’élève mesure le défaut, effectue la réparation et confirme le rétablissement au testeur et par ping. Le correcteur s’appuie sur le résultat observable. [Testeur](../apps/web/src/features/cabling/CableTester.tsx) |
| 5 | **IPv6.** Adressage statique, découverte des voisins, ping LAN, routage statique et SVI Campus. OSPFv3 intra-zone couvre les commandes IPv6 du document CCNA fourni. | Scénario hors ligne, tests des routes et migration v52 vers v53. [Commandes](cli.md#ipv6-et-ospfv3) · [Modèle](protocols/ipv6.md) |
| 6 | **Profils Cisco, Meraki et Fortinet.** Choisir une référence et une version documentées par gamme, puis réutiliser les comportements génériques disponibles. | Vérifier le scénario VLAN Campus, l’adoption suivie d’une reconnexion Cloud Manager, puis un trajet LAN–WAN avec NAT source et retour de session. [Périmètre constructeur](constructeurs.md) |

Les mesures à 250 et 500 équipements, la génération de Prisma et l’agrégation des notes passent après le chargement web. Pour chaque sujet, chiffrer le coût avant de modifier le code. La spécification du parcours DOCSIS définit les états du modem et les tests d’acceptation. Le parcours reste à implémenter. [Optimisations et reports](audit-post-livraison.md) · [Parcours DOCSIS](protocols/docsis.md)

Chaque incrément se termine par ses tests ciblés et ses critères d’acceptation. La validation d’une phase s’appuie sur `pnpm check` et les parcours navigateur concernés, puis suit les règles du dépôt pour la validation du propriétaire et le commit local. [Règles de reprise](../AGENTS.md)

## Couverture par constructeur

Le [bilan Cisco, Meraki et Fortinet](constructeurs.md) recense les fonctions génériques déjà disponibles et les parcours à vérifier pour les futurs profils constructeur.

## Matrice de couverture

### Socle (phase 0)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| S-01 | Monorepo pnpm, TypeScript strict, lint/typecheck/test/build | 0 | disponible | — | `pnpm check` réussit depuis un clone propre |
| S-02 | CI minimale (vérifications + migrations sur PostgreSQL) | 0 | disponible | S-01 | Trois tâches GitHub validées sur la révision de livraison `6601b6f`. [Résultats](https://github.com/raphaelmounirpro-creator/NetForge/actions/runs/46256432238) |
| S-03 | API `/api/health` (vivacité) et `/api/health/ready` (préparation) | 0 | disponible | S-01 | 200 / 503 selon la base, tests e2e |
| S-04 | PostgreSQL local (Docker Compose ou embarqué) + première migration utile | 0 | disponible avec limites | S-03 | `pnpm db:migrate` puis `db:status` à jour ; Docker non testé sur le poste de référence |
| S-05 | Interface lancée sans API ni base | 0 | disponible | S-01 | `pnpm dev:web` seul ; le laboratoire invité n'appelle pas l'API |
| S-06 | Jetons de design, composants de base, `docs/DESIGN.md` | 0 | disponible | — | Contrastes mesurés, rendu vérifié à 1440/768/360 px |
| S-07 | Faisabilité documentaire Vercel/NestJS/PostgreSQL | 0 | disponible | — | `docs/DECISIONS.md` D-012 |
| S-08 | Temps simulé : unité unique documentée | 0 | disponible | — | Tests de conversion et de bornes |

### Éditeur et persistance locale (phase 1)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| E-01 | Placer PC, switch, routeur (PC, S-24, R-200) avec ports explicites | 1 | disponible | S-06 | Ports issus du catalogue (eth0 ; ge1–ge24 ; ge0–ge3) |
| E-02 | Liens valides uniquement (port existant, libre, deux équipements distincts) | 1 | disponible | E-01 | Refus expliqué ; compatibilité de connectique ajoutée en phase 4 (E-13) |
| E-03 | Configuration IPv4 validée (adresse, masque, passerelle) | 1 | disponible | E-01 | Erreurs bloquantes et avertissements pédagogiques (docs/protocols/ipv4-adressage.md) |
| E-04 | Déplacer, supprimer, zoomer, annuler/rétablir d'édition | 1 | disponible | E-01 | Historique d'édition distinct, 100 étapes |
| E-05 | Sauvegarde automatique IndexedDB, états visibles, récupération | 1 | disponible | E-01 | Rechargement sans perte ; quota et stockage indisponible signalés |
| E-06 | Export/import `.nfg.json` versionné, validé, atomique, migrations | 1 | disponible | S-01 | Import invalide sans perte ; version future refusée ; aller-retour identique |
| E-07 | Édition concurrente entre onglets | 1 | disponible | E-05 | Un onglet éditeur (Web Locks) + contrôle de révision ; conflit explicite |
| E-08 | Navigation principale, onglets de projets, vues Topologie/Simulation/Configuration | 1–2 | disponible avec limites | S-06 | État conservé entre vues ; fermeture sûre ; vue Simulation (phase 2). Parcours/Ressources absents faute de contenu |
| E-09 | Liste structurée des équipements/liens et alternative clavier du canevas | 1 | disponible | E-01 | Ajout, sélection, liaison, configuration, suppression et déplacement sans souris |
| E-10 | Tests Playwright des parcours front essentiels | 1 | disponible avec limites | E-05 | 8 parcours ; exécution CI après le push de fin de projet |
| E-11 | Annotations libres sur le canevas | 3 | disponible | E-01 | Texte affiché comme texte, exporté, sans effet sur le réseau (format v3 ; annotations.test.ts, e2e « notes libres ») |
| E-12 | Mini-carte et glisser-déposer depuis la palette | 3 | disponible | M-11 | Glisser-déposer et recentrage par la mini-carte (e2e) ; mini-carte masquée sous 640 px de canevas, le clavier garde zoom, ajustement et liste |
| E-13 | Compatibilité des connectiques (cuivre/fibre, modules) | 4, 12 | disponible avec limites | F-01 | Liaison incompatible refusée avec explication. Les modules SFP, SFP+ et SFP28 pris en charge dépendent des emplacements. [Câblage](protocols/cuivre.md) · [Profils Campus](constructeurs-cisco-9200.md) |
| E-14 | Routes statiques des routeurs (format v2, migration v1 → v2) | 2 | disponible | E-03 | Destination réseau, doublon et prochain saut validés ; sous-onglet Routes et vue Configuration |
| E-15 | Avertissement de boucle de commutation | 2 | disponible | E-02 | Cycle de switches signalé (topology.test.ts, e2e « boucle de commutation ») |

### Moteur (phase 2)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| M-01 | Horloge virtuelle, file d'événements stable, PRNG à graine | 2 | disponible | S-08 | Même entrée + même graine = même trace (determinism.test.ts : rejeu, ordre du document, graines) |
| M-02 | Pause, reprise, réinitialisation, prochain événement, lots | 2 | disponible | M-01 | Réinitialisation vide caches et paquets, conserve la configuration (host.test.ts, e2e « lecture continue ») |
| M-03 | Limites d'événements/file/calcul avec diagnostic | 2 | disponible | M-01 | Interruption propre expliquée (tempête de diffusion : unitaire et e2e ; budget de calcul : host.test.ts) |
| M-04 | Ethernet, apprentissage et vieillissement MAC, destination inconnue | 2 | disponible | M-01 | Tables observables, expiration en temps virtuel ([fiche](protocols/ethernet-commutation.md)) |
| M-05 | ARP avec cache et expiration | 2 | disponible | M-04 | Réutilisation avant expiration ([fiche](protocols/arp.md)) |
| M-06 | IPv4 et ICMP écho (unions discriminées réelles) | 2 | disponible | M-05 | Ping même sous-réseau ([fiche](protocols/icmp-ping.md)) |
| M-07 | Routage statique, passerelle, TTL | 2 | disponible | M-06 | Destination distante, échec sans route, retour manquant identifiable ([fiche](protocols/ipv4-routage.md) ; format v2) |
| M-08 | Lien déconnecté | 2 | disponible | M-04 | Aucune transmission (câble absent, ou coupé pendant la simulation) |
| M-09 | Adaptateur Web Worker : messages typés, validés, versionnés, par lots | 2 | disponible | M-01 | Interface fluide pendant le calcul (aucune tâche longue du fil principal mesurée sur le build de production, D-026) |
| M-10 | Trace structurée avec codes de raison stables | 2 | disponible | M-01 | Chaque décision porte événement, cause, instant, équipement, port, échange, raison et unité de données ; texte français pour chaque code |
| M-11 | Scénario de performance de 100 équipements, mesures séparées | 2 | disponible | M-09 | Seuils chiffrés issus d'une première mesure (`pnpm test:perf`, `pnpm perf:engine`, docs/PROGRESS.md) |

### Observation, CLI et premier exercice (phase 3)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| O-01 | Pas à pas, progression continue, filtres, inspection | 2–3 | disponible | M-10 | Suivi d'un écho de bout en bout : journal filtré par échange, inspecteur, chemin en surbrillance (e2e « suivre un échange ») |
| O-02 | Animations issues des événements, arrêt en pause, mouvement réduit | 3 | disponible | O-01 | Une trame animée par décision « eth.transmit » ; croix « perdu » sur abandon ; arrêt en pause ; rendu statique avec mouvement réduit (animation.test.ts) |
| O-03 | Inspecteur limité aux champs modélisés, correspondance OSI documentée | 3 | disponible | O-01 | Couches Ethernet/ARP/IPv4/ICMP avec leur couche OSI ; aucun octet inventé (docs/protocols/README.md) |
| O-04 | Explications débutant et technique générées depuis les faits du moteur | 3 | disponible | M-10 | Deux gabarits par code de trace ; « Pourquoi ? » mène à la décision qui explique un écho en échec (e2e) |
| O-05 | CLI originale à modes, aide, historique, complétion | 3 | disponible | M-07 | Même document par console et formulaire (cli.test.ts) ; console React accessible plutôt que xterm.js (D-031) ; [référence](cli.md) |
| O-06 | Outils PC : ping, configuration IP, table ARP | 3 | disponible avec limites | M-06 | `ping`, `ipconfig`, `arp -a`/`-d` ; sorties issues du moteur ; traceroute IPv4 disponible pour les PC depuis la console et la vue Simulation |
| O-07 | Exercice local guidé (observer, hypothèse, mesure, correction) | 3 | disponible | O-04 | « Le retour manquant » terminé de bout en bout ; plusieurs corrections acceptées (exercise.test.ts, e2e) |

### FTTH (phase 4 puis phase 9)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| F-01 | OLT, ONT, ODF, PBO, PTO, coupleurs à ports explicites, épissures, fibres, jarretières | 4 | disponible | E-01 | Chemins OLT–ONT identifiés, boucles signalées (optics.test.ts) ; [fiche](protocols/ftth-bilan-optique.md) |
| F-02 | Bilan par direction, longueur d'onde et profil, contributions par composant | 4 | disponible | F-01 | Chemin calculé à la main retrouvé à 10⁻⁹ dB près, contributions dans l'ordre de chaque sens (optics.test.ts, e2e) |
| F-03 | Règle de comptage des connexions appariées | 4 | disponible | F-02 | Une connexion par extrémité de câble sur un connecteur, une épissure par équipement : aucun élément compté deux fois (optics.test.ts) |
| F-04 | Marges, sensibilité, surcharge, réserve d'ingénierie | 4 | disponible | F-02 | Sensibilité insuffisante, surcharge et marge faible testées ; réserve de 3 dB pédagogique et réglable (D-037) |
| F-05 | Photomètre/source | 4 | disponible avec limites | F-02 | Mesure au pire cas égale au bilan sans panne, écart égal à la perte de panne (optics.test.ts) ; source séparée non modélisée |
| F-06 | Pannes simples (coupure, courbure, connecteur sale, épissure) | 4 | disponible | F-02 | Cinq pannes (dont polissage APC/UPC sans pénalité inventée) ; symptômes seuls pendant un exercice (e2e) |
| F-07 | Exercice local de dépannage FTTH | 4 | disponible | F-06 | « L'abonné sans service » terminé à 100/100 (e2e) ; nettoyage au mauvais endroit refusé (catalog.test.ts) |
| F-08 | GPON/XGS-PON pédagogiques, enregistrement par numéro de série | 9 | disponible avec limites | F-04 | Chemin optique OK distinct d'un ONT enregistré (pon.test.ts, pon.spec.ts, [pon.md](protocols/pon.md)) ; activation déduite, sans messages PLOAM ni allocation de bande |
| F-09 | VLAN de service Internet/VoIP/IPTV, partage de bande passante | 9 | disponible avec limites | F-08, P-01 | Débits partagés expliqués (pon.test.ts, pon.spec.ts, [pon.md](protocols/pon.md)) ; partage max-min à l'heure de pointe, sans DBA ni trames |
| F-10 | OTDR pédagogique (événements, pertes, limites documentées) | 9 | disponible avec limites | F-02 | Trace approximative documentée (otdr.test.ts, otdr.spec.ts, [otdr.md](protocols/otdr.md)) ; une branche après un coupleur, sans bruit ni zone morte |
| F-11 | Vue arborescente colorée + alternative textuelle, implantation rue/immeuble/PBO | 9 | disponible | F-01 | Lisible sans couleur (tree.test.ts, tree.spec.ts, [fiche](protocols/ftth-bilan-optique.md)) |
| F-12 | Export des bilans CSV/PDF | 9 | disponible | F-02 | Fichiers ouverts et cohérents (exportBudget.test.ts, pdf.test.ts, exports.spec.ts ; PDF relu par pdftotext) |

### Comptes, sécurité, déploiement (phase 5)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| A-01 | Inscription e-mail + mot de passe, Argon2id, politique documentée | 5 | disponible | S-03 | Argon2id natif (D-041), politique testée ; [securite.md](securite.md) |
| A-02 | Validation d'adresse : jetons hachés, finalité, expiration, consommation atomique | 5 | disponible | A-01 | Trois validations simultanées : une seule réussit (auth.e2e.test.ts) |
| A-03 | Protection contre l'activation par un tiers (mot de passe demandé à la confirmation) | 5 | disponible | A-02 | Reprise par le titulaire, identifiants du tiers invalidés (auth.e2e.test.ts) |
| A-04 | Mot de passe oublié, révocation des sessions, notification | 5 | disponible | A-02 | API et parcours navigateur (accounts.spec.ts) |
| A-05 | Sessions opaques révocables, cookie `HttpOnly`/`Secure`/`SameSite=Lax`, `__Host-` | 5 | disponible | A-01 | Attributs vérifiés en test (origine HTTPS) et sur l'adresse déployée (`__Host-`, `Secure`, `HttpOnly`, `SameSite=Lax`, sans `Domain`) |
| A-06 | CSRF, XSS, CSP, en-têtes, autorisations par ressource | 5 | disponible | A-05 | Tests §14.7 ; CSP de l'interface identique en aperçu local et sur Vercel (test de synchronisation), production sans violation dans Edge |
| A-07 | Limites anti-abus partagées en PostgreSQL, proxys de confiance | 5 | disponible | A-01 | Deuxième instance et `X-Forwarded-For` falsifié sans effet (auth.e2e.test.ts) |
| A-08 | Courrier : capture SMTP locale, fournisseur de production validé | 5 | disponible avec limites | A-02 | Capture locale et absence de faux succès vérifiées ; Gmail dédié en production, courrier réel reçu, mais classé en indésirables (expéditeur neuf, domaine partagé) |
| A-09 | Projets privés avec révisions, import volontaire des projets locaux | 5 | disponible | A-05, E-06 | Conflit, isolation, relecture en base et depuis un navigateur vierge (projects.e2e.test.ts, accounts.spec.ts) |
| A-10 | Page connexion/inscription, accès invité, mobile, clavier | 5 | disponible | A-01, S-06 | 360 px sans défilement, clavier, erreurs annoncées (accounts.spec.ts) ; photo du propriétaire intégrée (D-047), captures 1440/1024/360 |
| A-11 | Déploiement Vercel vérifié (local, prévisualisation, production distingués) | 5 | disponible | S-07 | Local, prévisualisation protégée et production vérifiés séparément (santé, base, CSRF, cookies, en-têtes, navigateur réel) ; voir PROGRESS |

### Exercices et notes (phase 6)

| ID | Exigence | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| X-01 | Éditeur d'exercices (énoncé, topologie, fonctions autorisées, barème, indices) | 6 | disponible avec limites | O-07 | Exercice créé, essayé, publié et passé (evaluations.spec.ts) ; compte requis, pas d'édition en invité ni d'échange de fichiers d'exercice |
| X-02 | Critères comportementaux acceptant plusieurs solutions | 6 | disponible | X-01 | Route exacte et route par défaut notées au maximum (evaluation.test.ts, exercises.e2e.test.ts) |
| X-03 | Évaluation serveur bornée et versionnée | 6 | disponible | X-02, A-05 | Score déclaré refusé, note recalculée ; limites → diagnostic sans note ; versions et empreintes enregistrées (exercises.e2e.test.ts) |
| X-04 | Critères privés jamais envoyés au navigateur | 6 | disponible | X-03 | Toutes les réponses destinées à l'élève inspectées (exercises.e2e.test.ts) ; topologie initiale publique par nature (simulation dans le navigateur) |

### Familles du produit (section 16)

| ID | Famille | Phase | Statut | Dépend | Critère vérifiable |
|---|---|---|---|---|---|
| A-EQ-01 | Équipements étendus : L3, hubs, ponts, laptops, serveurs, imprimantes, téléphones IP, mobiles, AP, contrôleur Wi-Fi, routeur domestique, nuage opérateur, modems, IoT | 7, 12, 13, 16 | en cours (phase 11 : portable LAPTOP-1, point d'accès AP-1, contrôleur CLOUD-1, switch géré SC-24P ; phase 12 : poste PC-100 et switch S-8 10/100, switch S-24X à ports 10GBASE-T, panneau de brassage PP-24, prise murale PM-2, switch S-24S et routeur R-300 à emplacements SFP ; phase 13 : DSLAM ADSL2+ et VDSL2, modem DSL, poste analogique, filtre ADSL, central téléphonique, téléphone IP, IPBX ; les autres prévus) | E-01 | Chaque type avec profil de ports documenté |
| A-EQ-02 | Modules cuivre/SFP/série, remplacement à chaud selon profil | 12 | en cours ([fiche](protocols/cuivre.md) : emplacements SFP/SFP+ du S-24S, remplaçables à chaud, et du R-300, qui ne le sont pas ; modules SFP-T, SX, LX, SR, LR ; modules série à planifier avec les liaisons série) | A-EQ-01 | Contraintes par profil testées |
| A-EQ-03 | Câbles (droit/croisé, catégories, fibre mono/multimode, série, console, coaxial, téléphone), choix automatique, voyants | 12 | en cours ([fiche](protocols/cuivre.md) : câble cuivre droit ou croisé, catégories, blindages, longueur réelle, choix automatique, voyants et débit établi par profil disponibles, défauts de paires et testeur ; fibre multimode OM1 à OM4 pour les liens Ethernet optiques ; coaxial et téléphone en phase 13 ; série et console à planifier) | E-02 | Comportement par profil, pas de panne aléatoire |
| A-EQ-04 | Vue physique ville/bâtiment/étage/baie/brassage, longueurs réelles | 12 | atteint ([fiche](protocols/cuivre.md) : lieux ville › bâtiment › étage › local, baies et unités, placement des équipements, élévation et brassage de la baie ; longueur des câbles indépendante du schéma et du placement) | A-EQ-03 | Longueur indépendante de la vue logique |
| P-01 | VLAN, trunks, STP/RSTP, agrégation, LLDP, sécurité de port | 7, 16 | disponible avec limites | M-04 | VLAN, trunks 802.1Q, STP 802.1D, convergence RSTP pédagogique, agrégation statique par paire MAC, découverte LLDP avec expiration et limite MAC par port. [VLAN](protocols/vlan.md) · [STP](protocols/stp.md) · [Agrégation](protocols/agregation.md) · [LLDP](protocols/lldp.md) |
| P-02 | IPv6 | 7 | disponible avec limites | M-06 | IPv6 statique, découverte de voisins, ping, routes statiques, SVI Campus, OSPFv3 intra-zone, SLAAC et DHCPv6 à attribution d’adresse sur le LAN. DAD vérifie les adresses dynamiques. [Modèle](protocols/ipv6.md) |
| P-03 | DHCP serveur/relais, DNS, HTTP/HTTPS, FTP/TFTP, SMTP/POP3, Syslog, NTP, SSH, SNMP | 7 | disponible avec limites | M-07 | Serveur et relais DHCP, DNS minimal, requêtes web, mesure NTP et lecture de `sysUpTime.0` en SNMP simulés. Les autres services restent ouverts. [DHCP](protocols/dhcp.md) · [DNS](protocols/dns.md) · [Applications](protocols/applications.md) |
| P-04 | Inter-VLAN, RIP, OSPF mono/multi-zone, BGP simplifié, redondance de passerelle | 8 | disponible avec limites | P-01 | Convergence observable ; routage inter-VLAN par sous-interfaces déjà disponible (phase 7) ; découpage dans PROGRESS (RIP, OSPF, VRRP, puis multi-zone et BGP) ; RIP version 2 disponible (rip.test.ts, rip.spec.ts, [rip.md](protocols/rip.md)) ; OSPF version 2 en zone unique puis multi-zone disponible (ospf.test.ts, ospf-areas.test.ts, ospf.spec.ts, [ospf.md](protocols/ospf.md)) ; redondance de passerelle VRRPv3 disponible (vrrp.test.ts, vrrp.spec.ts, [vrrp.md](protocols/vrrp.md)) ; BGP-4 simplifié disponible (bgp.test.ts, bgp.spec.ts, [bgp.md](protocols/bgp.md)) |
| P-05 | ACL, NAT/PAT, IPsec, GRE, QoS, AAA RADIUS/TACACS+ | 8, 10, 13 | disponible avec limites | P-04 | Politiques du pare-feu, NAT, VPN IPsec simulé et priorité voix disponibles. Les ACL de routeur, GRE et AAA RADIUS/TACACS+ restent ouverts. [Pare-feu](protocols/pare-feu.md) · [Voix et qualité](protocols/voix-qualite.md) |
| P-06 | Bureau PC étendu : traceroute, DNS, console, Wi-Fi, clients applicatifs | 7 | disponible avec limites | O-06 | Sorties issues du moteur ; résolution DNS (nslookup, ping par nom), console et tests de connexion TCP/UDP vers des ports en écoute disponibles (phase 10, [fiche](protocols/applications.md)) , requêtes web simulées (phase 10) ; Wi-Fi des portables (phase 11, [fiche](protocols/wifi.md)) ; [traceroute IPv4](protocols/ipv4-routage.md#diagnostic-par-traceroute-ipv4) et exercice « Le trajet interrompu » disponibles |
| CM-01 | Cloud Manager : organisation/sites, adoption, modèles, carte, clients | 11 | disponible avec limites ([fiche](protocols/cloud-manager.md) : organisation, sites, adoption par numéro de série, configuration des ports, clients Wi-Fi, modèles de configuration, carte schématique et topologie des sites disponibles) | P-03 | Adoption par numéro de série |
| CM-02 | SSID, WPA2/WPA3, 802.1X pédagogiques, portail captif, VLAN, limites, PoE | 11 | disponible avec limites ([fiche](protocols/wifi.md) : point d'accès géré, SSID ouvert, WPA2, WPA3 et 802.1X pédagogiques, VLAN par SSID, portail captif et liste des clients disponibles ; ports désactivés, PoE et budget disponibles ([fiche](protocols/cloud-manager.md)) ; politiques de groupe (catégories bloquées, limite de débit) et trafic par client disponibles) | CM-01 | Niveau pédagogique documenté |
| CM-03 | VPN intersites, alertes, journaux, mises à jour fictives, diagnostic, rôles | 11 | disponible avec limites ([fiche](protocols/cloud-manager.md) : alertes, journal du contrôleur, mises à jour fictives avec redémarrage, diagnostic à distance, rôles pédagogiques et VPN intersites automatique disponibles) | CM-01 | Perte du contrôleur sans arrêt du plan de données |
| FW-01 | Zones, objets, politiques ordonnées, compteurs, règles masquées, états de connexion | 10 | disponible avec limites | P-05 | Ordre politique/routage/NAT défini et testé ([fiche](protocols/pare-feu.md), firewall.test.ts, firewall.spec.ts) ; horaires disponibles (tranche 3), accès d'administration limité au ping |
| FW-02 | NAT source/destination, publication de serveurs | 10 | disponible avec limites | FW-01 | Scénarios de référence (natScenario, firewall-nat.test.ts, nat.spec.ts) ; pas de hairpin ni de NAT statique bidirectionnel automatique |
| FW-03 | IPS fictif, catégories web, contrôle applicatif, antivirus de test, inspection TLS pédagogique | 10 | disponible avec limites | FW-01 | Métadonnées simulées documentées ([fiche](protocols/pare-feu.md), firewall-security.test.ts, security.spec.ts) ; requêtes web simulées seulement, aucun critère d'exercice dédié |
| FW-04 | VPN, SD-WAN, sondes, bascule, HA actif/passif, pare-feux logiques | 10 | disponible avec limites | FW-01 | Bascule observable ([fiche](protocols/pare-feu.md)) : SD-WAN, VPN site à site et d'accès distant, HA actif/passif, pare-feux logiques isolés, export CSV du journal (firewall-sdwan, firewall-vpn, firewall-remote-access, firewall-ha, firewall-domains ; sdwan, vpn, remote-access, ha, domains .spec.ts) ; aucune cryptographie, protocole de HA propre à NetForge, politiques communes aux pare-feux logiques |
| CU-01 | Cuivre Cat 5e à 7A, blindages, T568A/B, panneaux, étiquetage | 12 | atteint ([fiche](protocols/cuivre.md) : catégories 5e à 7A, blindages et brochages T568A/B ; panneau de brassage PP-24 et prise murale PM-2, canal de bout en bout, mesure du lien permanent et du canal ; étiquettes des câbles et des ports) | A-EQ-03 | Verdicts par profil, pas de certification réelle |
| CU-02 | Défauts de paires, atténuation, NEXT, return loss pédagogiques | 12 | atteint ([fiche](protocols/cuivre.md) : paire ouverte, court-circuit, câble écrasé, paire inversée, paires croisées, paire dédoublée ; effet sur le lien selon le profil, repli de débit ; testeur de la vue Câblage — schéma de câblage, distance au défaut, atténuation, NEXT, return loss d'un modèle NetForge affiché, verdict par profil, pas une certification ; `cable-test` à la console ; remplacement du câble sélectionné et exercice « La paire ouverte » disponibles) | CU-01 | Valeurs et hypothèses affichées |
| TEL-01 | ADSL2+/VDSL2 estimés, téléphonie analogique | 13 | atteint ([fiche xDSL](protocols/xdsl.md) : lignes 4/10 et 6/10 mm, DSLAM ADSL2+ et VDSL2, modem en pont, débits estimés avec hypothèses et sources, sérialisation au débit de chaque sens, ligne coupée ; [téléphonie analogique](protocols/telephonie-analogique.md) : poste, filtre ADSL et central simulé, numéros des tranches de fiction, tonalités, sonnerie, conversation, occupé, numéro non attribué, voix et VDSL2 sur la même paire) | CU-01 | Hypothèses affichées |
| TEL-02 | SIP simplifié, extensions, VLAN voix, PoE, QoS, score de qualité simulé | 13 | atteint ([SIP](protocols/sip.md) : téléphones IP alimentés en PoE, IPBX registrar et agent dos à dos, enregistrement, appels, 404, 480, 486, CANCEL, 408, messages SIP dans la trace et l'inspecteur ; [voix et qualité](protocols/voix-qualite.md) : VLAN voix, RTP marqué EF, files bornées et priorité stricte, générateur de trafic, score simulé du modèle E simplifié avec hypothèses) | P-01 | Score explicitement simulé |
| SUP-01 | État, débits, compteurs, alertes, flux, captures sur lien | 14 | disponible avec limites | M-10 | État et débit établi issus du moteur ; débit observé, compteurs, alertes, flux Ethernet et capture JSON bornés à la fenêtre du journal conservé |
| SUP-02 | Calculateurs IPv4/IPv6/VLSM, binaire/hexa, IPAM, calculateur optique | 14 | disponible avec limites | — | Références calculées indépendamment et parcours Edge ; IPAM en lecture des configurations statiques du projet, calcul optique simplifié |
| SUP-03 | Export PCAP des unités correctement sérialisées (journal JSON avant) | 14 | atteint | SUP-01 | Ethernet et VLAN, ARP et échos ICMPv4, ouverture vérifiée avec libpcapng ; trames hors périmètre comptées |
| DOC-01 | Exports PNG/SVG/PDF, plan d'adressage, synoptique FTTH, brassage | 15 | disponible | A-EQ-04 | Plan topologique SVG/PNG et dossier PDF vérifiés sur le projet VLAN |
| DOC-02 | Nomenclature CSV/Excel, quantités, longueurs, prix modifiables, dossier technique | 15 | disponible | A-EQ-04 | CSV et SpreadsheetML issus du modèle, prix de session validés dans Excel |
| AUT-01 | API de configuration, scénarios de scripts déclaratifs, IoT, SDN simplifié | 16 | disponible avec limites | O-05 | Lots atomiques locaux et par API de compte, politique VLAN commune à plusieurs switches, capteur Ethernet et collecteur HTTP sur VLAN 30. |
| SEC-01 | Attaques simulées (usurpation ARP, DHCP pirate, saturation MAC, scan, DoS) | 16 | prévu | P-03 | Aucun paquet réel émis |
| SEC-02 | Protections (port security, DHCP snooping, inspection ARP, IPS) et rapports | 16 | disponible avec limites | SEC-01 | Limite MAC, réponses DHCP et associations ARP statiques à l’entrée du switch. IPS sur requêtes web simulées, avec motif vérifié dans le diagnostic et l’export JSON. |
| J-01 | Bibliothèque d'exercices (LAN, VLAN, OSPF, NAT, FTTH, Wi-Fi, DMZ, SD-WAN), quiz | 17 | disponible avec limites | X-01 | Exercices corrigés par le moteur, Wi-Fi et SD-WAN sous forme de quiz |
| J-02 | Classes, attributions, scores, progression, export des notes | 17 | disponible avec limites | X-03 | Export CSV des meilleures notes depuis les tentatives du moteur |
| J-03 | Projets partagés, galerie publique sur action explicite, révocation | 17 | disponible avec limites | A-09 | Partages privés révocables et fiches publiques séparées du fichier projet |
| J-04 | Collaboration (décision dédiée : autorité, conflits, transport) | 17 | disponible avec limites | J-03 | D-093, droit d’édition révocable et conflits de révision, actualisation explicite |
| K-01 | PWA installable, laboratoire hors ligne, fonctions indisponibles signalées | 18 | disponible avec limites | E-05 | Manifeste et service worker de production, parcours Edge hors ligne avec calcul dans le worker |
| K-02 | Accessibilité complète, documentation intégrée, tutoriel | 18 | disponible avec limites | toutes | Tutoriel intégré, parcours hors ligne au clavier, annonces du focus, du ping et de l’étape vérifiées dans Edge avec NVDA |
| K-03 | CI étendue, tests E2E, politique de données | 18 | disponible | S-02 | Suites générale, hors ligne et compte validées par la CI GitHub sur 6601b6f |
| K-04 | Choix explicite d'une licence avant publication sous licence | 18 | disponible | — | Licence MIT choisie par le propriétaire et consignée dans le fichier LICENSE |
