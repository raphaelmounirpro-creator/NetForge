# Décisions structurantes

Format : contexte → décision → conséquences. Les informations évolutives sont datées.

## D-001 — Node 26 LTS et pnpm 12 (2026-11-10)

Node 26.13 (LTS « Lithium ») est installé sur le poste de référence. Node 26 ne fournit plus Corepack : pnpm 12.18.0 est installé globalement via npm et épinglé par `packageManager`. `engines` impose Node 26 et pnpm 12.

## D-002 — TypeScript 6.0, pas 7.0 (2026-11-10)

TypeScript 7.0.2 (portage natif) est publié, mais `typescript-eslint` 8.72 exige `typescript <6.1`. TypeScript 6.0.3 est retenu pour conserver le lint avec information de type. À réévaluer quand `typescript-eslint` prendra en charge la 7.

## D-003 — NestJS 12 en modules ES

NestJS 12 est publié en ESM (`"type": "module"`). L'API est donc en ESM (`module: NodeNext`, imports suffixés `.js`). Build et surveillance via la CLI Nest (compilateur `tsc`).

## D-004 — Prisma 7 avec adaptateur `pg`

Prisma 7.10.1 (stable ; la 8.0 est encore en version candidate). Générateur `prisma-client` (ESM), adaptateur `@prisma/adapter-pg`, URL fournie par `prisma.config.ts`. Prisma 7 ne lit plus `.env` : chargement local facultatif par `process.loadEnvFile` (Node natif), sans dépendance `dotenv`. La connexion est paresseuse : l'API démarre sans base.

## D-005 — Zod, mécanisme unique de validation à l'exécution

Zod 4 valide la configuration de l'API et les contrats partagés (`packages/contracts`), consommés par l'API et l'interface. Les futurs imports `.nfg.json`, DTO et messages Worker utiliseront le même mécanisme, sans définitions parallèles (pas de `class-validator`).

## D-006 — Condition d'export `source` pour les paquets internes

Les paquets exposent `src/*.ts` sous la condition `source` et `dist/*.js` par défaut. Vite, Vitest et le typage de l'interface consomment les sources sans build ; Node (API) exécute `dist`. Évite un build préalable pour l'interface et les tests, sans exposer de TypeScript à Node.

## D-007 — PostgreSQL local : Docker Compose et alternative embarquée

Docker est requis par la spécification mais absent du poste de référence (pas de droits d'installation garantis). Deux options équivalentes :
- `docker-compose.yml` (`postgres:18.6-alpine`) ;
- `pnpm db:local` : vrai PostgreSQL 18.6 issu du paquet npm `embedded-postgres` (licence MIT, binaires officiels empaquetés), sans Docker ni administrateur.

Même port, mêmes identifiants. La CI utilise un service `postgres:18.6-alpine`. Divergence assumée : l'option embarquée est un confort de développement, jamais un hébergement.

## D-008 — Temps simulé en nanosecondes entières

Unité interne unique : la nanoseconde, dans un `number` entier sûr. Représente les délais de sérialisation (64 octets à 1 Gb/s = 512 ns) et de propagation. Plage : 0 à `Number.MAX_SAFE_INTEGER` ns ≈ 104 jours simulés, suffisant pour les temporisations pédagogiques (ARP, MAC, baux DHCP de plusieurs jours). Toute conversion arrondit à la nanoseconde et refuse les valeurs hors plage (`RangeError`). Alternative écartée : microsecondes (plage plus large mais délais sub-microseconde perdus).

## D-009 — Vivacité et préparation distinctes

`GET /api/health` ne dépend d'aucun service (200). `GET /api/health/ready` interroge PostgreSQL (`SELECT 1`, connexion ≤ 2 s, requête ≤ 3 s) : 200 `ready` ou 503 `not_ready`. Réponses `Cache-Control: no-store`. Les journaux ne contiennent ni URL de connexion ni pile.

## D-010 — Vitest partout, métadonnées de décorateurs par Oxc

Vitest 5 (sur Vite 8) teste moteur, contrats, interface et API. Le transformeur Oxc de Vite 8 émet les métadonnées de décorateurs nécessaires à l'injection NestJS (`oxc.decorator.legacy` + `emitDecoratorMetadata`) : pas de SWC ni de Jest.

## D-011 — Chaîne d'approvisionnement des dépendances

pnpm 12 refuse les versions publiées depuis moins d'un jour et bloque les scripts d'installation. Politique : versions exactes ; une version trop récente est remplacée par une version plus ancienne, sans exemption ; scripts autorisés un par un après lecture (`allowBuilds`). Seul `@prisma/engines` est autorisé (téléchargement du moteur de migration officiel). Actions GitHub épinglées par SHA.

## D-012 — Faisabilité Vercel / NestJS / PostgreSQL (vérification documentaire du 2026-11-10)

Rien n'a été provisionné ni déployé. Constats :

- **NestJS sur Vercel** : prise en charge sans configuration ; l'application devient une seule Vercel Function sur Fluid compute ; point d'entrée détecté `src/main.ts` ; taille de bundle limitée à 250 Mo ([doc NestJS, mise à jour 2026-08-10](https://vercel.com/docs/frameworks/backend/nestjs)).
- **Offre Hobby** ([limites, mise à jour 2026-09-16](https://vercel.com/docs/limits)) : durée maximale d'une fonction 300 s (défaut et plafond), 2 Go / 1 vCPU, journaux d'exécution conservés 1 h ; un projet Hobby ne peut pas être relié à un dépôt appartenant à une organisation Git (le dépôt prévu est sous un compte personnel). L'offre Hobby est destinée à un usage personnel non commercial : à confirmer dans les conditions Vercel avant publication.
- **PostgreSQL** : Vercel ne fournit plus de base directement ; passage par la Marketplace (Neon notamment). Offre gratuite Neon ([FAQ, mise à jour 2026-11-03](https://neon.com/faqs/free-plan-limits-and-quotas)) : 1 Go par projet, 100 CU-heures par projet et par mois, mise en veille après 5 min d'inactivité (non désactivable), 5 Go de transfert public par mois ; pas de facturation de dépassement — écritures refusées ou calcul suspendu jusqu'au mois suivant. Un compte créé via la Marketplace Vercel peut relever d'une offre historique différente : vérifier au provisionnement.
- **Conséquences pour la phase 5** : interface statique et API dans deux projets Vercel du même dépôt avec réécriture `/api` (même origine pour les cookies) ou projet unique — à trancher et tester ; chaîne de connexion poolée pour les fonctions ; migrations hors fonctions (`prisma migrate deploy`) ; compteurs anti-abus partagés en PostgreSQL ; envoi de courriel attendu avant réponse (pas de tâche en mémoire après réponse) ; mise en veille Neon = latence au premier appel.
- **Projet Vercel existant** : https://netforge-amber.vercel.app (constaté le 2026-11-10) sert une page statique provisoire publiée hors de ce dépôt (« Projet en préparation »), sans API (`/api/health` → 404). À réutiliser lors de la publication, sans créer de doublon ; sa liaison au dépôt GitHub reste à vérifier dans le compte Vercel.
- **Obstacle structurel** : aucun identifié pour conserver la stack. Points à vérifier avant la phase 5 : réécriture vers un autre projet et cookies `__Host-`, fenêtre de 300 s pour l'évaluation serveur bornée (phase 6).

## D-013 — Thème sombre par défaut, jetons `light-dark()`

Le bleu nuit est l'identité ; le thème clair est proposé par un bouton et mémorisé localement (`localStorage`, préférence d'affichage seulement). Chaque couleur est définie une fois avec `light-dark()` et basculée par `color-scheme`. La palette Tailwind par défaut est désactivée pour imposer les jetons sémantiques.

## D-014 — Table `projects` préparée sans exposition

La première migration crée `projects` (UUID, nom, version de schéma, contenu JSONB, révision, horodatages). Aucune route ne l'expose avant les comptes et contrôles d'accès (phase 5), qui ajouteront le propriétaire par migration.

## D-015 — Paquet `@netforge/project` : modèle et commandes partagés (phase 1)

Le format `.nfg.json` (schéma Zod, limites, intégrité, migrations), le catalogue d'équipements, l'IPv4 et les commandes d'édition vivent dans un paquet sans React ni stockage. Les formulaires l'utilisent dès maintenant ; la CLI (phase 3), le moteur (phase 2) et le serveur (validation des imports, phase 5) l'utiliseront. Chaque commande est pure, renvoie un nouveau document ou des erreurs, et valide le document produit : une erreur nouvelle refuse la commande, ce qui garantit qu'un document en mémoire n'a jamais d'erreur d'intégrité. Les problèmes sont des codes stables avec paramètres ; le texte français est produit par l'interface (i18n).

## D-016 — Format `.nfg.json` v1

Sections séparées : `metadata`, `topology` (équipements, liens), `configurations` (par équipement et par port), `layout` (positions). Les ports ne sont pas stockés : ils découlent du modèle (`models.catalog` versionne le catalogue). Objets stricts (champ inconnu refusé), identifiants restreints à `[A-Za-z0-9_-]`, clés `__proto__`/`constructor`/`prototype` refusées partout, 5 Mo, profondeur 16, 200 000 nœuds, 500 équipements, 1 000 liens. Version future refusée explicitement ; les migrations sont une table explicite (vide tant que seule la v1 existe ; la graine de simulation de la phase 2 en sera la première). Exclus : état d'exécution, sélection, zoom, historique d'édition.

## D-017 — Persistance locale : révisions, verrou d'onglet, enregistrement différé

IndexedDB (bibliothèque `idb`) ; chaque enregistrement porte une révision vérifiée dans la même transaction que l'écriture : une version enregistrée ailleurs n'est jamais écrasée (conflit explicite : copie, export ou rechargement). Un verrou Web Locks par projet donne un seul onglet éditeur ; les autres sont en lecture seule avec « Prendre la main ». Enregistrement automatique 400 ms après la dernière modification, immédiat quand l'onglet est masqué ; avertissement du navigateur avant de quitter avec des modifications en attente. Les données relues depuis IndexedDB repassent par la validation (donnée externe). Les onglets ouverts sont mémorisés dans `localStorage` (confort) pour la récupération après fermeture.

## D-018 — Annuler/rétablir par instantanés

Historique d'édition par projet : pile des documents précédents (100 au plus), en mémoire de session. Les documents sont immuables, donc le coût mémoire est partagé entre instantanés. Distinct de l'historique de simulation (phase 2+).

## D-019 — Navigation sans bibliothèque de routage

Deux pages (`/laboratoire`, `/projets`) : un routeur de 40 lignes sur l'API History suffit (liens natifs conservés). `/` ouvre directement le laboratoire (accès invité). À reconsidérer si les pages se multiplient (comptes, parcours).

## D-020 — Compatibilité des connectiques reportée

Avec une seule connectique (RJ45), la règle « même connectique » était toujours vraie (signalé par le lint). Elle est retirée plutôt que conservée comme abstraction anticipée ; les règles de liaison actuelles sont : ports existants, libres, sur deux équipements distincts. La compatibilité reviendra avec la fibre (phase 4, F-01).

## D-021 — Tests navigateur Playwright

Playwright 1.64 (`apps/web/e2e`). En CI : Chromium installé par Playwright. En local, `PLAYWRIGHT_CHANNEL=msedge` (ou `chrome`) réutilise un navigateur déjà installé, sans téléchargement.

## D-022 — Modification du projet pendant la simulation : réinitialisation demandée

La vue Simulation compare l'empreinte du réseau chargé dans le moteur (topologie et configurations, clés triées) à celle du projet. Déplacer un symbole, zoomer ou renommer le projet ne la change pas. Toute autre modification met la simulation en pause, bloque ses commandes et demande « Réinitialiser avec la nouvelle configuration » : le moteur n'est jamais modifié en cours d'exécution et aucun événement devenu invalide n'est repris. La réinitialisation recharge la configuration actuelle (même graine).

## D-023 — Moteur fondé sur `@netforge/project`, adresses MAC dérivées

Le moteur lit le format et le catalogue du paquet `project` (une seule définition des ports, de l'IPv4 et de la validation) ; il refuse un document comportant des erreurs. Le projet ne stocke pas d'adresse MAC : chaque port reçoit une adresse administrée localement dérivée de son identifiant (stable d'une session à l'autre ; collisions résolues dans un ordre trié). La graine de simulation n'est pas enregistrée dans le projet (contrairement à ce qu'envisageait D-016) : elle est fixe dans l'interface (1) et affichée ; elle reste un paramètre du moteur pour les tests et les futures évaluations.

## D-024 — Format `.nfg.json` v2 : routes statiques

Première migration réelle : la v2 ajoute `staticRoutes` (destination, préfixe, prochain saut ; 64 au plus) à chaque configuration. Les fichiers v1 sont migrés à l'import comme à la lecture d'IndexedDB (liste vide), sans modifier la valeur d'origine ; une version 2 sans la liste est refusée. Les routes ne se configurent que sur un routeur ; le prochain saut hors des réseaux connectés est un avertissement (route inactive), pas une erreur, pour permettre les exercices de dépannage.

## D-025 — Commandes appliquées à l'instant courant

Une commande (ping, coupure de câble) est validée puis programmée à l'instant simulé courant ; l'adaptateur traite aussitôt les événements de cet instant. Le clic a donc un effet visible même en pause (sans cela, couper un câble en pause semblait sans effet), tout en restant une frontière d'événements définie : le journal des commandes (instant + commande) permet de rejouer exactement une session.

## D-026 — Adaptateur Web Worker et projection côté interface

Le moteur s'exécute dans un Web Worker ; l'adaptateur (`packages/engine/src/host.ts`) est testé sans navigateur avec une horloge et des minuteurs simulés. Messages versionnés et validés (Zod) ; chaque requête reçoit un accusé ou une erreur corrélés. Les mises à jour ne contiennent que les décisions nouvelles et les tables modifiées ; pendant un calcul intensif, une seule par 100 ms, sans perte (le tampon part avec la mise à jour suivante, quelle qu'elle soit). L'interface conserve une projection (Zustand) qui garde ses références quand rien ne change, construit l'index des noms une fois par chargement et diffère le rendu du journal (`useDeferredValue`, 100 lignes rendues d'emblée, `content-visibility`) : mesuré, ce rendu était la cause principale de blocage du fil principal.

## D-027 — Une seule simulation active

Le moteur est rattaché à un projet ouvert. Changer de projet actif met sa simulation en pause avec un message ; la vue Simulation d'un autre projet propose explicitement de la remplacer. Fermer le projet simulé arrête le Worker. Les sessions de simulation ne sont pas enregistrées (état d'exécution, D-016).

## D-028 — Mini-carte et glisser-déposer reportés en phase 3

E-12 était prévue en phase 2 « pour le scénario de 100 équipements ». La mesure montre que ce scénario s'affiche et se simule sans difficulté avec le zoom et « Ajuster à la topologie » ; la mini-carte sera plus utile avec les animations de la phase 3, qui l'accompagne. Report explicite, inscrit dans la feuille de route.

## D-029 — Mesures de performance séparées des parcours fonctionnels

`pnpm test:perf` (Playwright, configuration `e2e/playwright.perf.config.ts`, build de production servi par `vite preview`, une mesure à la fois) mesure séparément le calcul du moteur dans le Worker, l'intégration des lots et les tâches longues du fil principal (rendu compris) sur le scénario de 100 équipements et sur une tempête de diffusion ; `pnpm perf:engine` mesure le moteur seul dans Node. Les seuils, tirés d'une première mesure sur le poste de référence avec une marge, sont consignés dans `docs/PROGRESS.md`. Ces mesures dépendent de la machine : elles ne font pas partie de `pnpm test:e2e` ni de la CI.

## D-030 — Explications à deux niveaux produites depuis les faits du moteur

Chaque code de trace a deux gabarits français : débutant (ce qui se passe) et technique (mécanisme, valeurs, référence RFC vérifiée). Les deux sont remplis avec les mêmes paramètres du moteur ; aucune IA ni aucun texte libre n'intervient. « Pourquoi ? » sur un écho en échec suit son échange et inspecte la première perte ou erreur rencontrée, à défaut le constat du ping.

## D-031 — Console : interpréteur pur et composant React plutôt que xterm.js

L'interpréteur (`packages/project/src/cli.ts`) est pur et renvoie des intentions : les modifications passent par les commandes métier des formulaires (équivalence testée), les demandes d'exécution par le moteur. L'affichage est un composant React (journal `role="log"`, champ natif) : accessible aux lecteurs d'écran, sans dépendance de 300 ko. xterm.js, envisagé dans la feuille de route, n'est pas nécessaire tant que la console ne gère ni couleurs ANSI ni plein écran. Tab ne complète que sur une ligne non vide, pour ne pas piéger le focus.

## D-032 — Animations : couche visuelle indépendante du temps simulé

Les trames sont animées à partir des seules décisions `eth.transmit` reçues, un « saut » visuel (500 ms) par événement moteur, les copies d'une inondation partant ensemble. Si l'affichage prend plus de 2,5 s de retard, les animations non commencées sont abandonnées : le moteur n'est jamais ralenti et le journal reste complet. En pause, le mouvement s'arrête (un pas à pas anime seulement son propre lot) ; avec `prefers-reduced-motion`, les trames du dernier lot sont affichées immobiles, avec leur sens.

## D-033 — Exercices : format validé, critères comportementaux, progression locale

Format `netforge-exercise` v1 (Zod, `packages/engine/src/exercise.ts`) : énoncé, objectif, topologie initiale (validée comme un `.nfg.json`), étapes (observer, hypothèse, mesure, correction, nouveau test, explication), indices et pénalité. La correction rejoue des critères comportementaux dans des simulations neuves (graine fixe, événements bornés) : toute configuration qui produit le comportement attendu est acceptée. La progression est enregistrée sur l'appareil et relue comme une donnée externe. Entraînement local seulement : le score n'est pas une note vérifiée (phase 6). Le contenu pédagogique des exercices vit avec eux (`apps/web/src/features/exercises/catalog`), pas dans les textes d'interface.

## D-034 — Format `.nfg.json` v3 : annotations

`layout.annotations` (identifiant, texte de 280 caractères au plus, position ; 200 au plus). Migration v2 → v3 (liste vide), testée avec la chaîne v1 → v3. Les annotations font partie de la disposition : l'empreinte du réseau simulé (D-022) les ignore, donc les modifier ne demande jamais de réinitialisation. Texte rendu par Konva comme du texte, jamais interprété.

## D-035 — Format `.nfg.json` v4 : fibres, pannes, catalogue 2

Un lien porte `fiber` : longueur en mètres, type (G.652.D, G.657.A2) et catégorie de câble, ou `null` pour un câble cuivre. Le projet porte `faults` (100 au plus). Le catalogue 2 ajoute les équipements FTTH sans modifier un modèle existant. Migration v3 → v4 explicite et testée (chaîne v1 → v4) : catalogue 2, `fiber: null` sur tous les liens existants, liste de pannes vide. La validation refuse un câble entre ports de natures différentes, une fibre sur un câble cuivre (ou l'inverse) et une panne sur une cible inadaptée.

## D-036 — Réseau optique : calcul statique, hors du moteur à événements

Le bilan optique (`packages/engine/src/optics.ts`) est une fonction pure du document : chemins, contributions, marges, mesures et inspections. Les équipements optiques et les fibres sont exclus du réseau Ethernet simulé (traces identiques avec ou sans eux, testé) et de l'empreinte de simulation : régler une fibre ou injecter une panne optique ne demande jamais de réinitialiser la simulation. Le calcul tourne dans le fil principal : 7 ms pour 448 chemins (456 équipements) sur le poste de référence. Le service PON (enregistrement, bande passante) viendra en phase 9.

## D-037 — Valeurs maximales normatives, mesures au pire cas

Les pertes nominales sont les maximums vérifiés (G.652, G.657, G.671) et les profils d'émission et de réception ceux de G.984.2 annexe A, classe B+ (fiche `docs/protocols/ftth-bilan-optique.md`). Les minimums non spécifiés valent 0 dB, ce qui rend la vérification de surcharge prudente. Le photomètre affiche le pire cas (émission minimale garantie, pertes maximales, pannes comprises) : aucune valeur « typique » ni aléa n'est inventé, et l'écart au bilan de conception égale exactement la perte ajoutée par les pannes en amont. Câbles : la note 1 du tableau 2 de G.652 exclut jarretières, câbles intérieurs et câbles de raccordement de la valeur 0,40 dB/km ; ils forment la catégorie « câble court » à 1,0 dB/km (exemple cité par la note pour un câble intérieur), choix pédagogique documenté. Réserve d'ingénierie : 3 dB, choix pédagogique non normatif. Un polissage incompatible (APC/UPC) est signalé sans pénalité chiffrée.

## D-038 — Pannes : le formateur les voit, l'élève n'en voit que les symptômes

Les pannes sont des données du projet (D-035), injectées et retirées par des commandes. Les interventions de l'élève (nettoyer, remplacer une jarretière, refaire une épissure, remplacer une fibre) sont aussi des commandes : elles retirent la panne correspondante à l'endroit choisi, ou sont refusées avec l'explication « rien corrigé à cet endroit ». Pendant un exercice, l'interface masque l'onglet Pannes et la colonne des pertes de panne : l'élève voit l'état constaté par l'ONT, le bilan de conception, ses mesures et ses inspections. La panne reste lisible dans le fichier exporté : entraînement local, comme D-033.

## D-039 — Format d'exercice v2 : mesures optiques

`netforge-exercise` version 2 ajoute une observation « mesure au photomètre » (port, sens, conforme ou en écart), une réponse en dB avec tolérance (virgule ou point, unité facultative) et le critère « service optique » (tous les chemins vers l'ONT dans les limites de réception, pannes comprises). Un exercice version 1 reste valide sans changement. Le journal des mesures est un état de session, jamais exporté.

## D-040 — Ajustement de la vue à la première ouverture, liens sélectionnables au clavier

À la première ouverture d'un projet dans la session, si la vue n'a jamais été déplacée et qu'un équipement sort de la zone visible, le canevas s'ajuste à la topologie (comme « Ajuster à la topologie »). La vue Configuration permet de sélectionner un lien, donc d'ouvrir sa fiche (fibre comprise) sans le canevas ; la vue Optique propose la liste « Équipement à mesurer » comme alternative au clic sur le canevas.

## D-041 — Comptes : e-mail et mot de passe, Argon2id natif

Parcours de la spécification §14 : inscription, validation explicite de l'adresse avec le mot de passe de l'inscription (reprise possible contre un compte précréé par un tiers), connexion, récupération. Hachage Argon2id par `crypto.argon2` de Node (OpenSSL ≥ 3.2, Node ≥ 24.7) : aucune dépendance compilée ni script d'installation. Paramètres OWASP (19 Mio, 2 passes) ; politique de 12 à 128 caractères sans règle de composition (15 à l'origine, abaissé par D-050). Détail : [securite.md](securite.md).

## D-042 — Sessions opaques en base et CSRF signé lié à la session

Session révocable : secret de 256 bits en cookie `HttpOnly` (`__Host-` et `Secure` en HTTPS), empreinte en base, inactivité 60 min, échéance absolue 12 h. Ces durées dépassent les exemples OWASP pour applications sensibles : un laboratoire pédagogique, sans paiement ni donnée sensible autre que l'adresse, perdrait sinon trop souvent le travail en cours ; elles restent configurables. CSRF : double soumission signée (HMAC) liée à la session ou à une pré-session, plus contrôles `Origin` et `Sec-Fetch-Site`. `GET /api/auth/session` répond 200 avec `account: null` pour un visiteur : demander l'état de la session n'est pas une erreur.

## D-043 — Limites anti-abus dans PostgreSQL, proxys de confiance explicites

Compteurs à fenêtre fixe dans la table `rate_limits` (incrément atomique), communs à toutes les instances, sans service supplémentaire ; aucune limite en mémoire de processus. L'adresse cliente n'est tirée de `X-Forwarded-For` que pour les proxys déclarés (`TRUST_PROXY`).

## D-044 — Courrier : SMTP indépendant du fournisseur, capture locale

`nodemailer` en SMTP : le même code sert la boîte de capture locale (`pnpm mail:local`, `smtp-server` + `mailparser`, développement seulement) et le fournisseur de production. Envoi attendu dans la requête (délais bornés, un nouvel essai), aucun faux succès. Jetons dans le fragment d'URL (`#t=`) : absents des journaux d'accès et du référent.

## D-045 — Projets du compte : même contrat que le stockage local

`RemoteProjectRepository` implémente l'interface de dépôt du stockage local (révisions, conflits) : enregistrement automatique, conflits et reprise fonctionnent à l'identique. Un projet porte son emplacement (« cet appareil » ou « compte ») ; l'enregistrement dans le compte est une copie volontaire, le projet local reste intact. Rien n'est mis en cache dans le navigateur. Contenu en colonne `json` (et non `jsonb`) : le texte, donc l'export, reste identique à l'enregistrement.

## D-046 — Tests d'intégration sur un vrai PostgreSQL embarqué

Les tests de l'API démarrent une grappe `embedded-postgres` (port 54329, base recréée et migrée) ; les parcours de compte une pile isolée (PostgreSQL 54330, courrier 1026/8026, API 3100, interface 4174). `io_method=sync` : sous Windows, les processus `io_worker` de PostgreSQL 18 survivaient à l'arrêt du serveur et bloquaient le démarrage suivant (constaté le 2026-11-11).

## D-047 — Visuel de connexion

D'abord provisoire (fond bleu nuit, lueur ambre), la photo de référence de la spécification n'étant pas fournie. Remplacé le 2026-11-11 par la photo fournie par le propriétaire, dont les marques visibles lui appartiennent selon sa déclaration (exception assumée à la consigne « retirer toute marque tierce »). Conversion en WebP sans dépendance ajoutée (canevas du navigateur, qualité 0,8) en trois largeurs ; image décorative, textes conservés ; contraste des textes assuré par un dégradé (ordinateur) ou un voile uniforme (bandeau mobile). Détail : DESIGN.

## D-048 — Services de production validés (2026-11-11)

Validés par le propriétaire le 2026-11-11, conditions vérifiées le même jour : hébergement sur le projet Vercel existant (formule Hobby, usage personnel non commercial ; dépassement : suspension, jamais de facturation), PostgreSQL Neon formule gratuite (sans carte bancaire ; 1 Go, 100 CU-heures par mois ; dépassement : suspension ou blocage des écritures), courrier par un compte Gmail dédié avec mot de passe d'application (500 envois par jour ; aucun domaine à acheter). Les secrets (connexion Neon, mot de passe d'application) sont saisis directement dans Vercel par le propriétaire ou injectés par l'intégration Neon ; ils ne transitent ni par le dépôt ni par les échanges. Déploiement : fonction unique `api/index.mjs` (NestJS construit) et interface statique sur la même origine, migrations appliquées à la fin du build, en-têtes de sécurité de `vercel.json` identiques à ceux de l'aperçu local (test de synchronisation), `.vercelignore` excluant données locales et fichiers d'environnement.

## D-049 — Mise en production effective (2026-11-11)

- **Région** : fonction à Frankfurt (`"regions": ["fra1"]`), à côté de la base Neon créée en `fra1` ; la formule Hobby permet une seule région au choix (défaut : Washington, `iad1`).
- **Script de build** : `build:vercel`, et non `vercel-build` : le constructeur de fonctions Node de Vercel exécute de lui-même un script nommé `vercel-build`, ce qui doublait le build (migrations comprises, sans effet la seconde fois) ; durée ramenée d'environ 1 min à 29 s.
- **Variables** : `CSRF_SECRET` distinct pour Production et Preview, généré sur le poste et transmis par l'entrée standard à `vercel env add --sensitive` (jamais affiché) ; `ENABLE_EXPERIMENTAL_COREPACK=1` pour pnpm 12.18.0 (`packageManager`). Base reliée en Production et Preview, pas en Development (le développement utilise la base locale).
- **Prévisualisations** : protégées par l'authentification Vercel (réglage existant du projet), vérifiées par `vercel curl` sans modifier cette protection. Elles partagent la base de production (pas de branche Neon par prévisualisation : quota gratuit et simplicité). Conséquence : ne déployer en prévisualisation une nouvelle migration que si elle est destinée à la production ; les migrations restent additives et compatibles avec la version déployée.
- **Installation sous Linux** : `@embedded-postgres/linux-x64` autorisé dans `allowBuilds` après lecture de son script (recréation de liens symboliques internes au paquet, sans réseau), nécessaire aux tests d'API de la CI.
- **Liaison locale** : `vercel link` crée `.vercel/` (ignoré) et un `.env.local` contenant un jeton OIDC temporaire, supprimé car inutile ; l'ajout automatique de `.env*` au `.gitignore` a été annulé, il aurait ignoré les fichiers `.env.example`.
- **Courrier** : Gmail dédié par `SMTP_HOST`/`SMTP_PORT=465`/`SMTP_USER`/`SMTP_PASSWORD` ; premier courrier reçu en indésirables (voir securite.md).

## D-050 — Mot de passe : 12 caractères acceptés, 15 recommandés (2026-11-11)

Décision du propriétaire : 15 caractères minimum est jugé trop contraignant pour les élèves. L'API accepte 12 caractères (`PASSWORD_MIN_LENGTH`) ; l'interface recommande 15 ou plus (`PASSWORD_RECOMMENDED_LENGTH`) sous le champ et dans le message d'erreur, un test vérifiant que ces textes suivent les constantes. Écart assumé : OWASP (fiche « Authentication », consultée le 2026-11-11) et le NIST SP 800-63B-4 jugent faible un mot de passe de moins de 15 caractères sans second facteur. Le reste de la politique est inchangé (128 au plus, longueur en caractères Unicode après NFKC, choix triviaux refusés). Les comptes existants ne sont pas touchés.

## D-051 — Évaluations notées par le serveur (phase 6)

- **Partie publique / partie privée** : l'exercice complet reste en base ; l'élève reçoit `publicExercise` (énoncé, topologie initiale, consignes, questions sans bonne réponse, barème, nombre d'indices). Critères, choix justes, réponses attendues, retours, bilans et texte des indices restent sur le serveur ; un indice est délivré et compté par l'API ; le bilan n'est révélé qu'avec la note. La topologie initiale reste lisible par l'élève : la simulation tourne dans son navigateur (spécification §13 : ne pas prétendre cacher ce qui est distribué).
- **Notation** (`gradeSubmission`, moteur) : simulation neuve à graine fixe pour chaque contrôle ; hypothèse et mesure par la réponse soumise (une seule réponse) ; correction si tous ses critères passent sur le projet soumis ; retest par re-simulation de son contrôle sur le projet soumis ; « observer » non noté (démarche) ; pénalité = indices comptés par le serveur × pénalité. Aucun score n'est reçu : le corps de soumission est strict (projet et réponses seulement).
- **Fonctions autorisées appliquées** : sans « topology », équipements (identifiant, modèle) et liens (extrémités, fibre) inchangés ; sans « addressing », adresses inchangées ; sans « routes », passerelles et routes inchangées ; sans « optics », pannes inchangées ; ajouter ou modifier une panne est toujours refusé. Noms, disposition et notes libres. Sans cette règle, un projet refait de zéro satisferait les pings sans résoudre la panne.
- **Limites** (`EVALUATION_LIMITS`) : 120 équipements, 240 liens, 24 contrôles simulés par soumission (vérifié aussi à la publication), 100 000 événements par contrôle. Une interruption du moteur (événements, événements en attente, temps simulé) donne `evaluation.limit-exceeded` avec la limite, le maximum et l'étape ; aucune note n'est enregistrée et la tentative reste ouverte. Une soumission refusée pour projet invalide ou modification interdite ne consomme pas non plus la tentative. Pas de limite de temps réel : les budgets d'événements sont déterministes (même soumission, même résultat) et bornent le calcul (quelques millisecondes pour les exercices actuels).
- **Versionnement** : une publication est un instantané immuable (révision de l'exercice, empreinte SHA-256 du contenu) ; une tentative enregistre `EVALUATOR_VERSION`, `ENGINE_VERSION`, l'empreinte de la soumission et le détail par étape ; une note n'est jamais recalculée. Republier une nouvelle révision crée un nouvel instantané.
- **Accès** : compte vérifié pour tout ; exercices privés à l'auteur (autre compte → 404) ; publication joignable par un code base32 de 12 caractères (60 bits) ; une tentative ouverte à la fois, reprise plutôt que dupliquée ; nombre de tentatives borné par l'auteur ; fermeture par l'auteur seul. Limites anti-abus en base : 30 tentatives commencées par heure et 30 soumissions par quart d'heure par compte.
- **Format d'exercice** : les références d'équipement (critères, contrôles) acceptent désormais tout identifiant valide de projet (`idSchema`), et non plus seulement les minuscules : un projet importé pouvait sinon être refusé comme topologie d'exercice. Changement rétrocompatible, sans nouvelle version du format.
- **Interface** : éditeur `/exercices/<id>` (validation en direct par le moteur, essai en entraînement par un registre local des exercices essayés), page élève `/evaluation/<code>`, panneau « Évaluation en cours » dans le laboratoire (réponses gardées sur l'appareil, vérification locale des fonctions autorisées avant soumission, diagnostic du serveur en français).

## D-052 — VLAN 802.1Q et format .nfg.json version 5 (phase 7)

- **Format v5** : `switchports` par configuration (ports de switch : accès dans un VLAN, ou trunk avec VLAN natif et VLAN autorisés `all` ou liste triée) ; clés d'interface étendues aux sous-interfaces « port.vlan » (routeurs). Migration v4 → v5 : table vide (tous les ports en accès VLAN 1, comportement inchangé), testée. Un port en accès VLAN 1 n'est pas enregistré (défaut).
- **Moteur** : l'étiquette 802.1Q n'existe que sur le câble (`EthernetFrame.vlan`, absente sans étiquette) ; à l'entrée d'un switch, chaque trame est classée dans un VLAN ; table MAC par VLAN (clé « vlan|mac ») ; diffusion et inondation limitées aux ports du VLAN ; étiquette posée à l'émission (trunk, sauf VLAN natif ; sous-interface). Une sous-interface est un port logique (même MAC et même lien que son port physique) : routage, ARP et routes connectées sans cas particulier. Refus tracés : `vlan.tagged-dropped`, `vlan.not-allowed`, `vlan.no-subinterface`, `nic.tagged-dropped`. Sans configuration VLAN, traces et résultats identiques à la version précédente (tests existants inchangés) ; `ENGINE_VERSION` 0.3.0 (paramètre `vlan` ajouté aux décisions de commutation et d'émission).
- **Simplifications** (docs/protocols/vlan.md) : numéro de sous-interface = VLAN ; VLAN natif toujours transporté ; ni base ni noms de VLAN ; ni PCP/DEI, double étiquetage, VTP, DTP, VLAN voix ; un poste ignore toute trame étiquetée.
- **Évaluations** : fonction autorisée « switching » pour la configuration des switches (ports de switch, puis Spanning Tree ; les sous-interfaces relèvent de l'adressage) ; `EVALUATOR_VERSION` 2, car une même soumission modifiant cette configuration est désormais refusée sans cette fonction.
- **Interface** : formulaire de mode par port de switch, section « Sous-interfaces 802.1Q » des routeurs, console (`access vlan`, `trunk`, `interface ge0.10`, `show vlans`), étiquette de port annotée sur le canevas (`ge1·V10`, `ge24·trunk`, VLAN 1 non annoté), étiquette 802.1Q dans l'inspecteur, VLAN dans la table MAC.

## D-053 — Spanning Tree 802.1D (phase 7)

- **Format** : configuration `stp` (activation, priorité multiple de 4096) des switches, ajoutée au format version 5 (encore non publié en production, donc sans version 6). Migration v4 → v5 : STP **désactivé** sur les switches existants (une boucle reste une tempête, comportement conservé) ; un switch ajouté dans l'éditeur a STP **activé** (32768). Les scénarios de référence antérieurs gardent STP désactivé ; `stpTriangleScenario` et `stpParallelScenario` l'activent.
- **Moteur** : arbre calculé avec les comparaisons de 802.1D (racine, port racine, ports désignés, alternatifs bloqués), sans BPDU simulés ; démarrage convergé ; après une coupure ou un rétablissement, nouvel arbre : blocage immédiat, sinon écoute puis apprentissage (Forward Delay de 15 s chacun, événements actifs : « Terminer les échanges » calcule la convergence) ; table MAC vidée sur changement de topologie. Décisions tracées : `stp.discarded`, `stp.port-state`, `stp.topology-change`.
- **Validation** : l'avertissement `topology.switch-loop` ne vise plus qu'une boucle contenant un switch sans STP.
- **Évaluations** : la fonction autorisée devient « switching » (ports de switch et STP) ; `EVALUATOR_VERSION` 2.
- **Interface** : formulaire STP (onglet Général d'un switch), console (`spanning-tree enable|disable|priority`, `show spanning-tree`), section Spanning Tree du panneau d'exécution, port non transmettant marqué « ⊘ état » sur le canevas de la simulation (symbole neutre : un port bloqué protège, ce n'est pas une panne).

## D-054 — DHCP, format v6 et correcteur v3 (phase 7)

- **Format** : migration explicite v5 → v6 ; interfaces manuelles conservées, clients DHCP désactivés, plages vides. Les fichiers v5 antérieurs restent importables, sans modifier leurs VLAN ou leur Spanning Tree.
- **Moteur** : DHCP sur UDP/IPv4 réel dans la simulation ; baux uniquement dans l'état d'exécution. Plage par interface de routeur, y compris sous-interface VLAN. Serveur et client utilisent le temps virtuel et le générateur à graine. Les renouvellements sont des temporisations de fond : « Terminer les échanges » ne simule pas indéfiniment de nouveaux baux.
- **Bornes pédagogiques** : bail de 60 s à 7 jours ; offre réservée 60 s ; quatre essais initiaux déterministes ; une demande à T1 puis T2. Ni relais, ni détection de conflits, ni DHCPv6. Détails et références vérifiées dans [protocols/dhcp.md](protocols/dhcp.md).
- **Évaluations** : fonction « addressing » pour les clients et les plages DHCP. Les contrôles de ping attendent l'attribution avant d'émettre, dans le même budget global d'événements ; correcteur version 3, moteur version 0.4.0.
- **Interface** : choix manuel/automatique pour les PC ; plage par interface adressée du routeur ; état des clients et baux, actions de renouvellement et de libération ; catégorie de journal DHCP, inspecteur UDP/DHCP. Les formulaires et la console passent par les mêmes commandes.

## D-055 — DNS minimal, format v7 et correcteur v4 (phase 7)

- **Format v7** : `dnsServer` (résolveur d'un PC : adresse d'hôte ou null) et `dnsRecords` (service d'un routeur : null désactivé, sinon enregistrements A par nom canonique, 100 au plus). Migration explicite v6 → v7 : ni résolveur ni service activé ; un fichier v7 doit porter les deux champs. Noms en minuscules, sans point final, dernier label avec une lettre (RFC 1123 §2.1) : un nom ne peut jamais être confondu avec une adresse, ce qui permet à `ping` d'accepter indifféremment l'une ou l'autre.
- **Moteur** : DNS réel dans la simulation, sur UDP/IPv4 (port 53, port source éphémère 49152–65535 tiré par le générateur à graine). Service d'autorité sans récursion ni zone : adresse ou NXDOMAIN. Résolveur sans cache : 5 s d'attente doublée, deux émissions, abandon à 15 s (RFC 1123 §6.1.3.3 : au moins 5 s par défaut, recul exponentiel, abandon obligatoire ; le nombre d'émissions est un choix NetForge). `ping <nom>` résout d'abord, puis vise l'adresse obtenue ; `nslookup` est une commande du moteur (`SimCommand` « nslookup ») avec une vue par résolution. `ENGINE_VERSION` 0.5.0, `PROTOCOL_VERSION` 2 (mises à jour avec résolutions).
- **Serveur DNS du poste saisi à la main**, même en DHCP : l'option DHCP 6 n'est pas modélisée (tranche minimale, documentée dans protocols/dns.md).
- **Évaluations** : résolveur et service relèvent de la fonction « addressing » (services IP de base, comme DHCP). `EVALUATOR_VERSION` 4 : une soumission modifiant le DNS est désormais refusée sans cette fonction. Les critères d'exercice restent des pings vers une adresse.
- **Interface** : champ « Serveur DNS » des PC, section « Service DNS » des routeurs (activation, noms, ajout, retrait), console (`ipconfig dns`, `nslookup`, `dns enable|disable|record|delete`, `show dns`), catégorie de journal DNS, inspecteur DNS, service dans le panneau d'exécution, adresse obtenue dans le titre d'un ping par nom. Le champ de destination des actions de simulation devient « Destination (adresse ou nom) ».

## D-056 — RIP version 2, format v8 et correcteur v5 (phase 8)

- **Format v8** : `ripInterfaces` par configuration (routeurs) : mode « active » ou « passive » de chaque interface participante, port ou sous-interface. Migration explicite v7 → v8 : aucune interface RIP. Activer RIP exige une interface adressée ; retirer ensuite l'adresse reste possible et produit un avertissement (l'interface ne participe plus), comme pour toute configuration devenue inopérante.
- **Activation par interface** plutôt que par déclaration de réseaux : la console reste originale (`rip enable|passive|disable` en mode interface) et le lien entre interface, réseau annoncé et messages émis est direct pour l'élève.
- **Moteur** : RIP réel dans la simulation (UDP 520, groupe 224.0.0.9, TTL 1, MAC de groupe ; switch qui répète la multidiffusion faute de suivi IGMP ; carte qui filtre les groupes qu'elle n'écoute pas). Démarrage par demande de table complète, mises à jour déclenchées actives (convergence calculée par « Terminer les échanges »), annonces périodiques, expiration et suppression en temporisations de fond (lecture ou avance du temps). Attente après une mise à jour déclenchée tirée par le générateur à graine. Valeurs de RFC 2453 ; écarts documentés dans protocols/rip.md (horizon partagé simple, annonces sans décalage aléatoire, demande d'une interface rétablie). `ENGINE_VERSION` 0.6.0.
- **Table de routage** : routes « rip » avec métrique, préférées après connecté et statique à préfixe égal (préférences NetForge 0, 1, 120, la future valeur OSPF se placera entre statique et RIP).
- **Évaluations** : la participation à RIP relève de la fonction « routes » ; `EVALUATOR_VERSION` 5. Les contrôles de ping s'exécutent déjà après la convergence de démarrage (événements actifs).
- **Interface** : section « Routage dynamique RIP » de l'onglet Routes d'un routeur, `show rip`, métrique dans `show routes` et la table de routage, section RIP du panneau d'exécution, catégorie de journal « Routage dynamique », inspecteur RIP, paquets animés étiquetés « RIP ».
- **Canevas** : quand la zone visible change de taille (vue Simulation et son panneau de résultats, panneaux latéraux), le centre de la vue reste en place. Défaut trouvé à l'inspection : la partie basse d'une topologie passait sous le panneau de résultats.


## D-057 — OSPF version 2 en zone unique, format v9 et correcteur v6 (phase 8)

- **Format v9** : `ospfInterfaces` par configuration (routeurs) : mode « active » ou « passive », coût (1 à 65535) et priorité (0 à 255) de chaque interface participante, port ou sous-interface ; zone 0 implicite. Migration explicite v8 → v9 : aucune interface OSPF, RIP conservé. Mêmes règles que RIP pour l'adresse de l'interface (exigée à l'activation, avertissement si elle disparaît ensuite).
- **Valeurs par défaut NetForge** : coût 10 et priorité 1, la RFC 2328 n'en fixant aucune ; identifiant de routeur = plus grande adresse IPv4 du routeur, fixé au démarrage, non configurable (pas d'adresse de bouclage dans le catalogue).
- **Moteur** : OSPF réel dans la simulation (IP protocole 89, 224.0.0.5 et 224.0.0.6, TTL 1, adjacences unicast) : voisinage par Hello, attente de 40 s et élection du DR/BDR de RFC 2328 §9.4, échange de base maître/esclave, inondation, LSA routeur et réseau, Dijkstra. Hello déclenché quand son contenu change (choix NetForge) : découverte, élection, échange et inondation sont des échanges actifs, donc « Terminer les échanges » calcule la convergence ; Hello périodiques, intervalle de mort, rafraîchissement et MaxAge sont des temporisations de fond. Sans accusés de réception ni retransmission des LSA (aucune perte hors coupure) ; seule la description de base du maître est renvoyée (trois renvois actifs, les suivants en fond). Réseaux à diffusion uniquement. Écarts détaillés dans protocols/ospf.md. `ENGINE_VERSION` 0.7.0.
- **Table de routage** : routes « ospf » avec leur coût, préférence NetForge 110 (connecté 0, statique 1, OSPF 110, RIP 120).
- **Évaluations** : mode, coût et priorité OSPF relèvent de la fonction « routes » ; `EVALUATOR_VERSION` 6 (une même soumission peut recevoir une autre note : OSPF configuré change désormais les routes).
- **Interface** : section « Routage à état de liens OSPF » de l'onglet Routes (mode appliqué aussitôt, coût et priorité appliqués ensemble), `show ospf`, `show ospf database`, `ospf enable|passive|disable|cost|priority`, coût dans `show routes` et la table de routage, sections OSPF et base d'états des liens du panneau d'exécution, catégorie « Routage dynamique », inspecteur OSPF, paquets animés étiquetés « OSPF » ; identifiants de routeur suivis du nom de l'équipement dans le journal et l'inspecteur.
- **Inspecteur** : clé des champs par position (défaut trouvé : libellés répétés — liens OSPF, entrées RIP — produisaient des clés React en double).

## D-058 — VRRP version 3, format v10 et correcteur v7 (phase 8)

- **Norme ouverte** : VRRPv3 (RFC 5798) plutôt qu'un protocole de redondance propriétaire, conformément au périmètre de la phase.
- **Format v10** : `vrrpGroups` par configuration (routeurs) : un groupe par interface (VRID 1 à 255, adresse virtuelle, priorité 1 à 254, préemption). Migration explicite v9 → v10 : aucun groupe, OSPF conservé. Adresse virtuelle obligatoirement hôte du réseau de l'interface ; avertissement si deux routeurs d'un même réseau annoncent le même VRID avec des adresses différentes.
- **Propriétaire** : priorité 255 déduite (adresse virtuelle = adresse de l'interface) plutôt que saisie ; la saisie reste limitée à 1–254.
- **Moteur** : VRRP réel dans la simulation (IP protocole 112, 224.0.0.18, TTL 255, MAC virtuelle 00:00:5e:00:01:{VRID} comme source des annonces, de l'ARP gratuit et des réponses ARP). Automate Initialize / Backup / Master, Skew_Time et Master_Down_Interval de RFC 5798 §6.1, préemption, maître concurrent. Première attente au démarrage (et au retour d'une interface) comptée comme échange actif : « Terminer les échanges » calcule l'élection et la préemption ; annonces périodiques et surveillance du maître en temporisations de fond (bascule observée en lecture). Accept_Mode faux, non configurable : un maître non propriétaire refuse les paquets adressés à l'adresse virtuelle. `ENGINE_VERSION` 0.8.0.
- **Évaluations** : les groupes VRRP relèvent de la fonction « routes » (passerelle des postes) ; `EVALUATOR_VERSION` 7.
- **Interface** : section « Passerelle redondante VRRP » de l'onglet Routes (liste des groupes avec retrait, saisie par interface), `vrrp <vrid> <adresse> [priority] [preempt on|off]`, `vrrp clear`, `show vrrp`, section VRRP du panneau d'exécution, inspecteur VRRP, catégorie « Routage dynamique », paquets animés étiquetés « VRRP ».

## D-059 — OSPF multi-zone, format v11 et correcteur v8 (phase 8)

- **Décision du propriétaire (2026-11-13)** : la tranche 4 (OSPF multi-zone puis BGP simplifié) est réalisée dans la phase 8.
- **Format v11** : chaque interface OSPF porte sa zone (notation pointée canonique, « 0.0.0.0 » = dorsale) ; migration explicite v10 → v11 : toutes les interfaces existantes dans la dorsale. Saisie en décimal ou en notation pointée. Avertissements : routeur relié à plusieurs zones sans la dorsale, deux zones sur un même réseau.
- **Moteur** : une base d'états des liens par zone, inondation par zone, LSA routeur par zone avec bit B, LSA de résumé (type 3) des routeurs de bordure selon RFC 2328 §12.4.3, routes inter-zones selon §16.2 (résumés de la dorsale pour un routeur de bordure), préférence intra-zone. Sans liens virtuels, zones terminales, agrégation de plages ni LSA de types 4 et 5. `ENGINE_VERSION` 0.9.0.
- **Table de routage** : type « ospf-inter » (OSPF inter-zones), même préférence que l'intra-zone (110) ; le calcul OSPF choisit déjà l'intra-zone.
- **Évaluations** : la zone relève de la fonction « routes » (déjà couverte par la comparaison des interfaces OSPF) ; `EVALUATOR_VERSION` 8, une même soumission pouvant désormais recevoir une autre note.
- **Interface** : champ « Zone de … » de l'onglet Routes, `ospf area`, zones dans `show ospf` et `show ospf database`, routeur de bordure et zone des LSA dans le panneau d'exécution, résumés et bit B dans l'inspecteur.

## D-060 — BGP-4 simplifié sur TCP réduit, format v12 et correcteur v9 (phase 8)

- **Format v12** : `bgp` par configuration (routeurs) : AS sur 2 octets (1 à 65535, champ de l'OPEN), voisins externes (adresse, AS distant, 16 au plus), réseaux annoncés (CIDR, 32 au plus) ; null sans BGP. Migration explicite v11 → v12 : aucun routeur BGP. Erreurs : voisin du même AS (iBGP non pris en charge), doublons, réseau qui n'est pas une adresse de réseau ; avertissement : voisin hors des réseaux connectés.
- **TCP réduit** plutôt que des messages BGP « hors transport » : poignée de main, numéros de séquence, RST, sans perte ni retransmission ; un seul côté ouvre la connexion (adresse la plus grande), ce qui évite la résolution des collisions.
- **Moteur** : automate de session de RFC 4271 §8.2.2, OPEN/KEEPALIVE/UPDATE/NOTIFICATION, Adj-RIB-In et Adj-RIB-Out par voisin, boucle d'AS, décision réduite (local, AS_PATH, identifiant, adresse), réseaux annoncés seulement s'ils sont dans la table hors BGP. Établissement et convergence actifs (« Terminer les échanges »), KEEPALIVE, Hold Time et ConnectRetryTime en temporisations de fond ; pas de MinRouteAdvertisementInterval. Interface vers le voisin coupée : session fermée aussitôt (choix NetForge). `ENGINE_VERSION` 0.10.0.
- **Table de routage** : routes « bgp » de préférence 20 (avant OSPF 110 et RIP 120, choix NetForge), métrique affichée = nombre d'AS traversés.
- **Évaluations** : BGP relève de la fonction « routes » ; `EVALUATOR_VERSION` 9.
- **Interface** : section « Routage entre systèmes autonomes BGP » de l'onglet Routes, `bgp as|disable|neighbor|network`, `show bgp`, sections BGP et table BGP du panneau d'exécution, inspecteur TCP et BGP, catégorie « Routage dynamique », paquets animés « BGP » ou « TCP ».
- **Disposition** : un poste placé juste au-dessus de son routeur voyait son nom couvert par l'étiquette de port ; placé à droite de R2, il passait ensuite sous la mini-carte de la vue Simulation ; dans les scénarios OSPF et BGP, PC2 est placé à gauche de R2, comme le poste du routeur du haut dans le scénario RIP.

## D-061 — XGS-PON, enregistrement des ONT, format v13, exercices v3 et correcteur v10 (phase 9)

- **Découpage de la phase 9** (spécification §17) : technologies PON et enregistrement des ONT ; services et partage de bande passante ; OTDR pédagogique ; vue arborescente et implantation ; exports CSV et PDF. Chaque tranche est livrée complète avant la suivante.
- **Catalogue 3** : OLT-XGS-8 et ONT-10G (XGS-PON, classe N1) ; aucun modèle existant modifié. La classe N1 est retenue parce qu'elle a la même portée de budget que GPON B+ (29 dB contre 28) : on compare deux technologies, pas deux réseaux de distribution.
- **Bilan** :
  - profils par équipement (longueur d'onde nominale, bande, émission, sensibilité, surcharge, pénalité) ;
  - affaiblissement de la fibre majoré de 0,07 dB/km sous 1 310 nm (G.652, note 2) ;
  - pénalité DD40 au-delà de 20 km en XGS-PON ;
  - état « technologies PON incompatibles », traité comme un défaut de conception (bilan nominal compris), et non comme une panne.
  - Les valeurs GPON de la phase 4 sont inchangées : le calcul reste à la longueur d'onde nominale (1 310 nm). Le bas de la bande GPON montante (1 260 nm) est une limite documentée, pas une révision de la phase 4.
- **Activation** (moteur, `pon.ts`) : calcul statique, comme le bilan, plutôt que des messages PLOAM dans le moteur à événements. Le réseau optique n'y circule pas (phase 4), et la distinction demandée — chemin conforme ou ONT enregistré — se déduit sans chronologie. États et étapes nommés selon chaque recommandation (O3 en GPON, O2-3 en XGS-PON). Numéro de série en double sur un port : aucun identifiant attribué (choix NetForge).
- **Format v13** :
  - `serialNumber` par configuration (ONT seulement) et `ponAuthorizations` par port d'OLT (numéro de série, identifiant d'ONU) ;
  - numéros NetForge « NFGE » + 8 chiffres hexadécimaux, code fabricant fictif ;
  - migration v12 → v13 : numéros attribués dans l'ordre des équipements, aucune autorisation. Les ONT des anciens projets sont donc découverts mais pas enregistrés, tant que le formateur ne les autorise pas.
  - Le scénario FTTH de référence autorise ses trois ONT.
- **Console** : l'OLT et l'ONT ont désormais une console (`ont add|delete`, `serial-number`, `show pon`). Les équipements passifs n'en ont toujours pas. `show pon` ne montre que des symptômes, comme la console d'un équipement réel.
- **Exercices v3** : critère « ONT en fonctionnement » (O5) et fonction autorisée « pon » ; les versions 1 et 2 restent valides telles quelles.
- **Correcteur v10** : autorisations et numéros de série des ONT existants protégés par « pon ». Un ONT ajouté, qui relève de la topologie, n'est pas une modification PON. `ENGINE_VERSION` 0.11.0.

## D-062 — Services PON et partage de bande passante, format v14 et correcteur v11 (phase 9)

- **Format v14** :
  - `ponServices` par OLT : Internet, VoIP, IPTV, avec VLAN et débits garanti/maximal en kbit/s, descendant et montant (aucun montant pour l'IPTV) ;
  - `services` (offre) par ONT autorisé ;
  - migration v13 → v14 : aucun profil, offres vides ;
  - le scénario FTTH de référence reçoit trois profils et trois offres, calculables à la main.
- **Modèle** : profils sur l'OLT et offre par abonné, plutôt que des débits saisis ONT par ONT. Un service se définit une fois et chaque abonné y souscrit ; c'est plus lisible et cela fait apparaître le VLAN partagé par service (modèle N:1).
- **Débit de ligne nominal comme capacité** : majorant documenté du débit utile. Aucun rendement (en-têtes, FEC) n'est inventé.
- **Partage** : partage max-min à l'heure de pointe, plutôt qu'une simulation de l'allocation dynamique de bande. C'est déterministe, calculable à la main et suffisant pour expliquer garantie, maximum, contention et surréservation.
- **IPTV multicast** : comptée une fois par port.
- **Correcteur v11** : profils et offres protégés par « pon ». `ENGINE_VERSION` 0.12.0.
- **Ordre des clés** : une configuration neuve suit l'ordre du schéma, pour que l'aller-retour export/import reste identique octet par octet.

## D-063 — OTDR pédagogique calculé, position des pannes de fibre, format v15 (phase 9)

- **Trace calculée** à partir du chemin optique (événements, distances, pertes nominales maximales et pertes de panne), plutôt qu'une simulation de la rétrodiffusion. C'est déterministe, vérifiable à la main et cohérent avec le bilan. Aucune valeur d'instrument (dynamique, impulsion, zone morte, réflectance) n'est inventée.
- **Longueurs d'onde** 1 310 et 1 550 nm. Affaiblissement maximal de G.652 à 1 550 nm (0,30 dB/km de 1 530 à 1 565 nm) ajouté au moteur. Les longueurs d'onde PON (1 270, 1 310, 1 490, 1 577 nm) sont hors de cette plage : bilans inchangés.
- **Symptômes seulement** : l'OTDR signale une perte au-delà du maximum attendu, une fin de fibre inattendue ou une lecture non représentative, sans nommer la panne, y compris pour le formateur. C'est la même règle qu'en exercice (D-033).
- **Format v15** : `positionM` facultative sur une coupure ou une courbure, mesurée depuis la première extrémité du lien et ramenée au sens de la trace. Une fibre raccourcie en deçà de la panne est refusée. Migration v14 → v15 : aucune position, et une panne sans position est localisée à la section de fibre près, sans distance inventée (règle de la phase 4).
- **Une branche** est suivie après un coupleur ; la superposition réelle est documentée, pas simulée.
- **Onglets** : la barre d'onglets passe à la ligne quand elle est trop longue (panneau Optique à sept onglets), plutôt que de faire défiler la page horizontalement.
- `ENGINE_VERSION` 0.13.0 ; correcteur inchangé (v11) : aucune note ne dépend de l'OTDR.

## D-064 — Arbre du réseau et implantation des équipements, format v16 (phase 9)

- **Arbre construit par le moteur** à partir des chemins du bilan, regroupé par équipement (un PBO à trois entrées reste un seul nœud) : l'interface n'en déduit rien elle-même.
- **Présentation** : une liste imbriquée dans la colonne de gauche de la vue Optique (onglets Chemins, Arbre, Implantation), plutôt qu'un deuxième dessin. Elle donne en texte l'état de chaque branche et sert d'alternative au canevas ; la couleur double le symbole et le texte.
- **Format v16** : `location` (rue, immeuble ou site, logement) sur l'équipement, chaque champ de 80 caractères au plus, implantation vide interdite (null). Migration v15 → v16 : aucune implantation. Elle est libre en évaluation, comme le nom. Formulaire seulement : les équipements passifs n'ont pas de console, et l'implantation ne change pas le comportement du réseau.
- `ENGINE_VERSION` 0.14.0 ; correcteur inchangé (v11).

## D-065 — Exports des bilans en CSV et PDF sans dépendance (phase 9)

- **PDF produit par un petit générateur maison** (`features/optics/pdf.ts`, texte seul, police standard Courier, WinAnsi, A4) plutôt qu'une bibliothèque. Un rapport de bilans aligné en colonnes n'a besoin ni d'image ni de police embarquée, et cela n'ajoute aucune dépendance au poids de l'application. Le générateur est vérifié par tests (structure, décalages, flux) et le fichier téléchargé a été relu par pdftotext.
- **CSV aux conventions françaises** : « ; », virgule décimale, UTF-8 avec marque d'ordre des octets, pour qu'un tableur l'ouvre directement. Trois décimales, comme le tableau des contributions. Garde contre l'injection de formule sur les cellules de texte.
- **Contenu identique à l'écran** : en exercice, bilan de conception sans les pannes, comme la vue Bilan (D-033).
- Pas de nouvelle version du format ni du moteur : les exports ne lisent que le bilan calculé.

## D-066 — Applications de test TCP et UDP, prérequis du pare-feu, format v17 (phase 10)

- **Pourquoi d'abord** : un pare-feu filtre par protocole et par port. Sans trafic TCP ou UDP applicatif, ses politiques ne pourraient être vérifiées qu'avec des pings. La tranche 1 ajoute donc des ports en écoute sur les PC et un test de connexion.
- **Ouverture de connexion, sans contenu** : le test prouve qu'une connexion s'ouvre (poignée de main TCP, réponse UDP), pas qu'un service fonctionne. La requête applicative (nom d'hôte, chemin, fichier) viendra avec les profils de sécurité (tranche 4).
- **Temporisations** : 1 s puis 2 s, abandon à 7 s, d'après le RTO initial et le doublement de RFC 6298. Les trois émissions et l'abandon sont fixés pour rester observables. Ces valeurs sont des choix pédagogiques documentés ([protocols/applications.md](protocols/applications.md)).
- **Erreurs ICMP pour l'UDP et le TCP** : un routeur signale désormais à la source un datagramme UDP ou un segment TCP qu'il ne peut pas relayer. Un équipement sans service UDP répond « port inaccessible » (RFC 1122 §4.1.3.1), jamais pour une diffusion, un groupe ou une source 0.0.0.0. Conséquence : une question DNS adressée à un équipement sans service reçoit cette erreur, et le résolveur attend toujours sa fin de délai. Les pings sont inchangés.
- **RST des routeurs** : un RST part avec le TTL initial de l'équipement, et non plus avec un TTL de 1 réservé aux sessions eBGP. Un test vers un routeur éloigné reçoit donc bien son refus.
- **Ports en écoute protégés par « addressing »** dans les évaluations, avec les autres services IP de base. Il n'y a pas de nouvelle fonction autorisée.
- **Versions** :
  - format v17 (migration : aucun port en écoute) ;
  - moteur 0.15.0 ;
  - exercices v4 (critères « connexion établie » et « connexion impossible ») ;
  - correcteur v12.
- **Texte des traces** : le paramètre numérique « port » d'une décision (port TCP ou UDP) n'est plus remplacé par le nom de l'interface. Cela corrige aussi les traces TCP de BGP, qui affichaient l'interface au lieu du port 179.

## D-067 — Pare-feu NG-100 à états, ordre de traitement, format v18 (phase 10)

- **Équipement générique** : le NG-100 (catalogue 4) est un nouveau type d'équipement, « pare-feu ».
  - Ses interfaces sont routées comme celles d'un routeur : adresses, routes statiques, ARP, TTL et latence de routeur. Le prédicat `isForwarding` remplace les tests « routeur » partout où un pare-feu doit relayer.
  - Ni routage dynamique, ni sous-interface, ni DHCP sur le pare-feu.
  - Il ne copie aucun produit commercial (spécification §5).
- **Ordre de traitement fixé avant le NAT** (spécification §16 E) : accès d'administration, TTL, session existante ou trafic ICMP lié, nouveau flux bien formé, route, zones, première politique active, action.
  - Les emplacements du NAT de destination (avant la route) et de source (après la politique) sont réservés pour la tranche 3.
  - Le refus faute de route précède la politique, comme sur un routeur.
- **Suivi de connexions** : durées de vie de netfilter (Linux), vérifiées à la source plutôt qu'inventées. États TCP réduits (sans contrôle des numéros de séquence), UDP « répondu », écho ICMP.
  - Les politiques ne s'évaluent qu'à l'ouverture d'un flux ; la réponse passe par la session.
  - Un segment TCP sans SYN hors session est refusé.
- **Refuser ou rejeter** : « refuser » abandonne en silence, « rejeter » renvoie ICMP code 13 (RFC 1812 §5.2.7.1). La différence est observable côté client : délai dépassé ou échec immédiat.
- **Zones fixes** (LAN, WAN, DMZ, Invités) plutôt que libres : elles suffisent aux scénarios de la spécification et simplifient les formulaires. Une interface sans zone ne laisse rien passer.
- **Objets** : réseaux, hôtes et services TCP ou UDP, avec des prédéfinis (`all`, `ALL`, `PING`, `HTTP`…). Les groupes ne s'imbriquent pas.
  - Les règles masquées sont calculées sur des plages d'adresses et de ports fusionnées, puis signalées en avertissement : un laboratoire de dépannage peut en contenir.
- **Évaluations** : la fonction autorisée « firewall » protège zones, objets et politiques (exercices v5, correcteur v13). Les critères de connexion de la tranche 1 suffisent à noter une politique.
- **Versions** : format v18 (migration : catalogue 4, aucun pare-feu), moteur 0.16.0.

## D-068 — NAT, publication de serveurs et horaires du pare-feu, format v19 (phase 10)

- **Ordre de netfilter** : NAT de destination avant la route, filtrage sur la destination traduite, NAT source après la politique. Les politiques s'écrivent donc sur l'adresse interne d'un serveur publié, comme une règle FORWARD.
  - La recherche de session (et l'erreur ICMP liée) précède la remise locale : les réponses à un flux traduit sont adressées au pare-feu lui-même.
  - Le comportement de la tranche 2 est inchangé ; ses tests passent sans modification.
- **NAT source par politique** :
  - « interface » ou une plage, avec port conservé si possible, sinon PAT ;
  - l'écho ICMP traduit son identifiant ;
  - les erreurs ICMP liées sont détraduites (adresse et port cités).
- **Adresses virtuelles liées à une interface** : redirection de port ou adresse entière. Le pare-feu répond par ARP mandataire pour les adresses virtuelles et les adresses de plage de son réseau, sans quoi le routeur voisin ne pourrait pas les joindre.
- **Horaires sur une horloge simulée par pare-feu** (jour et heure au démarrage, lundi 9 h 00 par défaut), plutôt qu'une horloge globale du projet : seul le pare-feu en a besoin dans cette phase.
  - Une politique hors horaire est ignorée, et l'explication le dit.
  - Une politique sous horaire ne masque pas les suivantes.
- **Versions** : format v19 (migration : aucun NAT, aucune adresse virtuelle, aucun horaire, horloge lundi 9 h 00), moteur 0.17.0, correcteur v14. Le format d'exercice est inchangé (v5).

## D-069 — Profils de sécurité simulés et requêtes web, format v20 (phase 10)

- **Requête web simulée** plutôt qu'un protocole applicatif réel. Une requête GET porte l'hôte et le chemin, une réponse porte le statut, le fichier et sa taille annoncée. C'est le minimum pour que catégories, IPS et antivirus aient quelque chose à lire. Le client et le serveur de test suivent désormais leurs numéros de séquence ; les tests des tranches précédentes passent sans modification.
- **Métadonnées fictives et documentées** (spécification §16 E : « catégories applicatives d'après des métadonnées simulées documentées ») :
  - sites du domaine réservé « .example » (RFC 2606) ;
  - signatures IPS au format « NF-1xxx », sans lien avec une base réelle ;
  - noms et tailles du fichier de test de l'EICAR, vérifiés sur eicar.org.
- **Visibilité du HTTPS** : le nom d'hôte reste lisible, comme l'indication de nom de serveur en clair, ce qui permet de filtrer par catégorie et par application. Le chemin et le fichier ne sont lisibles qu'avec l'« inspection TLS », pédagogique. Aucune cryptographie n'est revendiquée (règle de docs/protocols/README.md).
- **Blocage visible** : page 403 qui nomme le pare-feu et la cause quand le flux est lisible, sinon RST. Le poste distingue ainsi un refus explicite d'une connexion coupée.
- **Versions** : format v20 (migration : aucun profil), moteur 0.18.0, correcteur v15. Le format d'exercice est inchangé (v5) : pas de critère « requête web » dans cette tranche, les critères de connexion restent disponibles.

## D-070 — SD-WAN à sondes ICMP, format v21 (phase 10)

- **Route par défaut injectée** plutôt qu'un aiguillage par politique : le membre actif fournit une route 0.0.0.0/0 de type « SD-WAN », visible dans la table de routage et dans l'inspecteur. Sa préférence (1) la place avant les routes statiques, désormais à 2 ; aucune autre comparaison de route n'en est changée (les tests de routage antérieurs passent sans modification).
- **Sondes forcées sur l'interface du membre** : la sonde ne suit pas la table de routage, sinon tous les liens seraient testés par le membre actif. Cible configurable ; à défaut, la passerelle de chaque membre — limite montrée par un test (panne lointaine inaperçue).
- **Seuils consécutifs** (pertes, puis réponses) plutôt que des mesures de qualité (latence, gigue, taux de pertes) : l'objectif de la spécification est une bascule observable et expliquée ; les seuils de qualité sont une extension possible.
- **Sessions de l'ancien lien supprimées à la bascule** : sans cela, un flux en cours garderait la traduction vers l'adresse du lien perdu et ne recevrait plus de réponse. Choix NetForge, documenté, sans revendiquer le comportement d'un constructeur.
- **Première série de sondes = échange** (comme le démarrage OSPF) : « Terminer les échanges » calcule l'état initial ; les séries suivantes sont des tâches de fond.
- **Versions** : format v21 (migration : aucun SD-WAN), moteur 0.19.0. Correcteur inchangé (v15) : un document sans SD-WAN reçoit exactement les mêmes résultats. Exercices inchangés (v5).

## D-071 — VPN IPsec site à site pédagogique, format v22 (phase 10)

- **Aucune cryptographie** (règle de la spécification : ne jamais présenter IPsec simulé comme une implémentation réelle). Un « identifiant de clé » remplace la clé partagée : comparer deux libellés suffit à montrer un refus d'authentification, sans stocker de secret dans le projet, ses exports ou ses journaux.
- **Négociation en une demande et une réponse**, qui résume IKE_SA_INIT et IKE_AUTH. Les notions observables sont gardées : UDP 500, sélecteurs de trafic, SPI par sens, notifications de refus aux noms et numéros de la RFC 7296, contrôle de vivacité acquitté. Un seul initiateur par tunnel (l'adresse la plus petite) évite de modéliser les collisions de négociation.
- **Tunnel « par route »** : un tunnel établi fournit une route « VPN » par réseau distant, et la zone de politique « vpn » désigne le passage par un tunnel. L'élève écrit donc des politiques LAN → VPN et VPN → LAN, comme avec les zones existantes. La zone « vpn » ne peut pas être donnée à une interface (zones d'interface : LAN, WAN, DMZ, invités).
- **Pas de fuite en clair** : un réseau distant d'un tunnel non établi est refusé (trace dédiée) au lieu de suivre la route par défaut ; c'est le comportement attendu d'une configuration sûre (route « trou noir »).
- **Valeurs NetForge** : contrôle toutes les 5 s, pair mort après 3 contrôles manqués, nouvelle tentative toutes les 5 s. La RFC 7296 §2.4 n'impose pas de valeurs.
- **Accès distant reporté** à une tranche suivante (poste nomade, adresse attribuée par le pare-feu) : il demande un client VPN sur les PC.
- **Versions** : format v22 (migration : aucun tunnel), moteur 0.20.0. Correcteur inchangé (v15) : un document sans tunnel reçoit les mêmes résultats. Exercices inchangés (v5).
- **Correction de la tranche SD-WAN** : la priorité par défaut de `sdwan member` à la console était 10, contre 1 au formulaire et dans la documentation ; elle est alignée sur 1.

## D-072 — VPN d'accès distant pédagogique, format v23 (phase 10)

- **Client VPN = action de simulation**, comme un ping : un poste nomade se connecte quand l'utilisateur le décide, et la connexion n'a pas de sens hors simulation. Seul le pare-feu reçoit une configuration (format v23 : interface, plage, réseaux, identifiant de clé) ; le format des PC est inchangé.
- **Attribution par la négociation** (CFG_REQUEST / CFG_REPLY de la RFC 7296 §3.15) plutôt que par DHCP : c'est ce que l'élève observe avec un client réel ; refus INTERNAL_ADDRESS_FAILURE quand la plage est épuisée.
- **Une adresse par poste**, reconnue à son adresse publique : une reconnexion reçoit la même adresse. Pas de traduction d'adresse entre le poste et la passerelle (pas de NAT-T).
- **Contrôle mutuel de vivacité** (5 s, 3 manqués), comme pour les tunnels ; la déconnexion annonce la suppression de la SA (charge Delete, §3.11).
- **Paquets de tunnel jamais tunnelés** : les messages IKE et ESP ignorent les routes « VPN » ; cela évite une boucle si la passerelle appartenait aux réseaux protégés.
- **Versions** : format v23 (migration : pas d'accès distant), moteur 0.21.0, protocole du Worker étendu (commandes `vpn-connect` et `vpn-disconnect`, validées par Zod). Correcteur inchangé (v15), exercices inchangés (v5).

## D-073 — Haute disponibilité actif/passif à protocole NetForge, format v24 (phase 10)

- **Protocole propre, documenté** : les constructeurs ont chacun le leur et aucun n'est normalisé ; NetForge simule les notions observables (battements, élection, interfaces surveillées, adresses et MAC virtuelles, ARP gratuit, sessions recopiées) sans prétendre reproduire l'un d'eux. Le port UDP 49999 est fictif.
- **Configuration par membre**, pas de synchronisation de configuration : chaque pare-feu garde ses adresses propres et ses politiques ; seules les adresses virtuelles basculent. L'élève voit ainsi ce qui doit être identique sur les deux membres.
- **Adresses virtuelles** inspirées du principe de VRRP (adresse et MAC partagées, ARP gratuit), mais sans reprendre son format ni sa MAC 00:00:5e : bloc administré localement 02:4e:46.
- **Sessions dans chaque battement** plutôt qu'une synchronisation au fil de l'eau : une seule règle, observable dans l'inspecteur, et un membre déchu transmet une dernière fois ses sessions. Une session créée moins d'une seconde avant une panne brutale peut être perdue, comme le montre la documentation.
- **Lien de battement unique** : sa coupure produit deux actifs, comportement à faire observer plutôt qu'à masquer.
- **Versions** : format v24 (migration : pas de HA), moteur 0.22.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-074 — Pare-feux logiques et export du journal, format v25 (phase 10)

- **Isolement par les interfaces et les routes** : un pare-feu logique possède des interfaces ; il n'utilise que les routes qui sortent par elles. C'est le minimum pour qu'il ait sa propre sortie (une route par défaut chacun) et que rien ne passe de l'un à l'autre. Politiques, objets et services restent communs : dupliquer toute la configuration par pare-feu logique aurait multiplié les formulaires sans nouvelle notion à observer.
- **Refus explicite** : quand une destination est mieux routée par un autre pare-feu logique, NetForge refuse et l'explique, au lieu de laisser le paquet suivre la route par défaut du pare-feu logique d'entrée (ce qu'un vrai routage par domaine ferait, sans message). L'élève voit ainsi l'isolement plutôt qu'un échec lointain.
- **Validation des routes** : le doublon de route est apprécié par pare-feu logique, celui de l'interface du prochain saut ; retirer un pare-feu logique qui rendrait deux routes identiques dans un même pare-feu logique est refusé.
- **Export CSV du journal** dans le navigateur, avec les fonctions CSV de l'export des bilans, désormais partagées (`features/storage/csv.ts`) ; aucune donnée personnelle ni secret.
- **Versions** : format v25 (migration : aucun pare-feu logique), moteur 0.23.0 (le journal et les sessions portent leur pare-feu logique). Correcteur inchangé (v15), exercices inchangés (v5).

## D-075 — Cloud Manager : contrôleur dans le réseau simulé, adoption par numéro de série, format v26 (phase 11)

- **Contrôleur = équipement de la topologie** (CLOUD-1, nouveau type « cloud ») plutôt qu'un service abstrait : c'est l'exigence de la spécification (« le cloud de gestion fait partie du réseau simulé »). Routes, NAT et politiques s'appliquent au canal de gestion, et un pare-feu mal réglé empêche l'adoption.
- **Interface de gestion intégrée** au switch géré SC-24P : un port interne « mgmt », sans câble, relié à la commutation dans le VLAN 1, avec sa propre pile IP (ARP, IPv4, client DHCP existant). Les autres modèles sont inchangés ; le switch non géré S-24 reste sans adresse.
- **Configuration à distance appliquée à l'exécution** : le document garde l'intention (inventaire et ports dans le Cloud Manager du projet) ; l'équipement ne l'applique qu'une fois adopté, pendant la simulation, et la garde si le contrôleur disparaît. Ses ports ne se configurent pas localement, pour qu'il n'y ait qu'une source.
- **Protocole et port fictifs** (UDP 49998), en clair, avec rendez-vous toutes les 10 s et perte au 3e rendez-vous manqué : valeurs NetForge, documentées ; aucun protocole de constructeur n'est reproduit, aucun nom de produit n'est repris.
- **Numéros de série NetForge** « NFS-XXXX-XXXX », distincts des numéros PON des ONT ; le champ `serialNumber` existant accepte désormais les deux formats.
- **Console équivalente** : le Cloud Manager se configure aussi depuis la console du contrôleur (organisation, sites, revendication, ports), avec une configuration rejouable.
- **Vue « Cloud Manager »** affichée seulement si le projet a un contrôleur, un équipement géré ou une organisation ; elle distingue navigateur, application et connectivité simulée.
- **Versions** : format v26 (migration : pas de Cloud Manager), catalogue 5 (CLOUD-1 et SC-24P ajoutés, aucun modèle existant modifié), moteur 0.24.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-076 — Wi-Fi pédagogique sans modèle radio, 802.1X vérifié par le contrôleur, format v27 (phase 11)

- **Point d'accès = pont géré** : nouveau type « ap » (AP-1), adopté comme le switch géré. Un port interne par SSID (son BSSID), en accès dans le VLAN du SSID, et un uplink trunk tous VLAN au réglage d'usine : le VLAN par SSID se lit dans la table MAC et sur le trunk, comme pour un switch.
- **Portable = PC à interface sans fil** (LAPTOP-1, support « wifi ») plutôt qu'un nouveau type : il garde tout ce que fait un PC (ping, DHCP, DNS, applications, VPN). L'interface ne se câble pas ; elle n'est active qu'associée.
- **Sans modèle radio** : le poste choisit le point d'accès le plus proche sur le canevas qui diffuse le SSID. C'est la seule fois où une position compte : les positions des points d'accès et des postes sans fil entrent dans l'empreinte de la simulation (un déplacement demande une réinitialisation). Corrigé au passage : l'empreinte ignorait le Cloud Manager (tranche 1), dont une modification ne signalait pas la simulation périmée.
- **Secrets par empreinte** : les phrases et les mots de passe pédagogiques sont stockés dans le projet (le format ne contient que des données fictives, signalées comme telles), mais seules leurs empreintes circulent dans le réseau simulé et apparaissent dans l'inspecteur. Aucune cryptographie n'est revendiquée.
- **802.1X par le contrôleur** : le contrôleur du Cloud Manager tient le rôle du serveur d'authentification (RFC 3580 §1.1), sur le canal de gestion existant. 802.1X dépend donc du réseau simulé et du contrôleur, contrairement aux SSID ouverts ou personnels, et l'élève l'observe. Délai de 5 s, choix NetForge.
- **Portail captif simplifié** : ARP, DHCP et DNS autorisés avant acceptation (choix NetForge, la RFC 8952 ne fixant pas de liste) ; l'acceptation est une action (`wifi accept`), pas une page web simulée.
- **Configuration figée pendant une exécution** (D-022) : pas de désauthentification sur changement de SSID ; le chemin correspondant n'a pas été écrit, faute de pouvoir se produire.
- **Rapport immédiat** : le point d'accès se signale au contrôleur dès qu'un client s'associe, part ou obtient une adresse (apprise du DHCPACK, comme le suivi DHCP d'un vrai point d'accès), en plus des rendez-vous de 10 s : la liste des clients du Cloud Manager suit le moteur sans attente artificielle.
- **Versions** : format v27 (migration : aucun SSID, aucun compte), catalogue 6 (AP-1 et LAPTOP-1 ajoutés, aucun modèle existant modifié), moteur 0.25.0, protocole du Worker étendu (commandes `wifi-connect`, `wifi-disconnect`, `wifi-accept`, validées par Zod). Correcteur inchangé (v15), exercices inchangés (v5).

## D-077 — État des ports et PoE pédagogique, format v28 (phase 11)

- **Tranche 3 découpée** : 3a (activation des ports, PoE et budget) puis 3b (politiques de groupe et catégories de trafic), chacune livrée complète, comme les tranches de la phase 10.
- **État des ports dans l'inventaire** : deux listes, `disabledPorts` et `poeOff`, triées dans l'ordre des ports du modèle (même configuration, même version). Les ports VLAN restent dans `ports`, inchangés : aucune migration de leur forme.
- **Valeurs** : classes PoE d'après IEEE 802.3-2018 table 33-9 (citée par Wikipédia, consultée le 2026-11-15) ; budget de 60 W du SC-24P propre au modèle NetForge, choisi pour que deux points d'accès de classe 4 l'épuisent et que le refus s'observe vite.
- **Répartition dynamique** plutôt qu'un calcul figé : le courant suit les câbles, les ports désactivés et la configuration appliquée. Ainsi un câble coupé éteint le point d'accès, et un PoE coupé dans le Cloud Manager prend effet à l'adoption. Ordre des ports, sans reprise d'une puissance accordée (seule règle d'attribution trouvée dans la source), choix documenté.
- **Point d'accès éteint = équipement absent** : ses ports tombent aux deux bouts, tout ce qui lui parvient est perdu, il oublie son état et redemande sa configuration au retour. Redémarrage immédiat, sans durée simulée : les mises à jour fictives (tranche 4) pourront y ajouter un délai.
- **Pas de réactivation en cours d'exécution** : la configuration n'arrive qu'une fois par démarrage (D-022), le chemin « port réactivé » n'a pas été écrit.
- **Validation** : un switch géré revendiqué est désormais jugé sur la configuration de ports du Cloud Manager (avertissements VLAN). Avant, un faux « port d'accès » était signalé face aux sous-interfaces d'un routeur, défaut de la tranche 1.
- **Versions** : format v28 (migration : aucun port désactivé, PoE partout activé), catalogue 7 (PoE du SC-24P et de l'AP-1), moteur 0.26.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-078 — Politiques de groupe au point d'accès et trafic par client, format v29 (phase 11)

- **Politique au niveau de l'organisation, référencée par les SSID** : une même politique sert plusieurs SSID et sites (préparation des modèles multi-sites, tranche 5) ; son retrait est refusé tant qu'un SSID l'utilise.
- **Blocage au point d'accès, comme le pare-feu** : même table de sites fictifs, même page 403 ou réinitialisation en HTTPS. L'élève retrouve le comportement de la phase 10, appliqué au bord du réseau sans fil, sans nouveau mécanisme à apprendre.
- **Limite de débit = sérialisation plus lente dans l'air**, mesurable sur les traces (départ et arrivée). Pas de file d'attente ni de seau à jetons : le moteur ne modélise pas les débits soutenus ailleurs non plus.
- **Catégories de trafic apprises comme un vrai point d'accès** : par les réponses DNS remises au client et par les requêtes web, plutôt qu'en lisant directement la table depuis l'adresse. Une connexion à une adresse inconnue reste « autre » jusqu'à sa requête ; ce cas est documenté.
- **Rapport au rythme des rendez-vous** : le trafic change à chaque trame. Le rapporter aussitôt multiplierait les messages de gestion ; l'état en direct reste visible sur le point d'accès.
- **Libellé de statut neutre** : une requête web bloquée s'affiche « bloquée (page de blocage) », puisqu'un point d'accès peut désormais bloquer, pas seulement un pare-feu.
- **Versions** : format v29 (migration : aucune politique, aucun SSID sous politique), catalogue inchangé (7), moteur 0.27.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-079 — Micrologiciels fictifs, redémarrage, alertes et journal du contrôleur, format v30 (phase 11)

- **Tranche 4 découpée** : 4a (micrologiciels, alertes, journal), puis 4b (diagnostic, rôles).
- **Version cible par modèle**, dans le Cloud Manager du projet ; les versions disponibles sont fictives et dans le catalogue (v8). La version installée n'est pas gardée d'une simulation à l'autre : le projet décrit l'intention, et rien de l'exécution n'y est écrit (D-022).
- **Mise à jour = ordre au rendez-vous**, avant la configuration, puis téléchargement en service et redémarrage hors service. Durées NetForge de 10 s et 45 s : le redémarrage dépasse les 30 s du passage hors ligne, pour que l'élève voie l'alerte et la coupure du réseau (un switch entraîne ses points d'accès alimentés en PoE).
- **Redémarrage = équipement hors service**, avec le même mécanisme que l'extinction PoE (`shutDown` et `startUp` communs) : une seule règle, déjà testée, et tout ce qui arrive à l'équipement est perdu.
- **Alertes dérivées de l'état du contrôleur** (hors ligne) plutôt que configurées : ce qu'on observe ne dépend que du réseau simulé. Le journal est tenu par le contrôleur, borné à 200 entrées. Un ordre répété n'est journalisé qu'une fois, pour éviter un doublon trouvé en test.
- **Versions** : format v30 (migration : aucune version cible), catalogue 8 (micrologiciels des modèles gérés), moteur 0.28.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-080 — Diagnostic à distance et rôles pédagogiques du Cloud Manager, format v31 (phase 11)

- **Ping depuis l'équipement**, sur sa propre pile IP (interface de gestion), plutôt qu'un aller-retour par le canal de gestion : l'élève observe les vrais paquets depuis l'équipement. Le Cloud Manager ne le propose que pour un équipement vu en ligne. Le ping devient aussi possible depuis le contrôleur.
- **Ports rapportés au rendez-vous** : le Cloud Manager ne voit que ce que l'équipement lui dit, avec le retard d'un rendez-vous.
- **Rôles dans le projet, pas dans les comptes** : les rôles réels (enseignant, élève…) relèvent de la phase 17. Les opérateurs du Cloud Manager sont des données du projet, et l'opérateur actif un choix de session, non enregistré.
- **Règle pure et testée** : `cloudCanEdit` décide ; l'interface désactive les formulaires et refuse toute modification en lecture seule. La console du contrôleur reste un accès local hors rôles, comme une console série.
- **Toujours un administrateur** dès qu'un opérateur existe, pour qu'aucun projet ne devienne impossible à modifier depuis la vue.
- **Versions** : format v31 (migration : aucun opérateur, tout le monde administre), catalogue inchangé (8), moteur 0.29.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-081 — Modèles de configuration, carte schématique et topologie des sites, format v32 (phase 11)

- **Tranche 5 découpée** : 5a (modèles, carte, topologie) puis 5b (VPN intersites automatique).
- **Modèles = SSID partagés** : c'est ce qui se répète d'un site à l'autre dans un établissement. Les ports dépendent de chaque équipement et ne sont pas dans les modèles. Un site lié garde ses propres SSID, ignorés tant qu'il est lié : se détacher ne perd rien.
- **Même commande pour les SSID** d'un site et d'un modèle : `ssid <site ou modèle> …` et un sélecteur unique dans la vue, d'où l'interdiction des noms partagés entre sites et modèles.
- **Carte sans service externe** : positions abstraites de 0 à 100 dessinées en SVG. Aucune donnée géographique, aucune requête réseau (exclusion de la spécification : fonds de carte externes).
- **Topologie d'un site** déduite du projet (équipements revendiqués et voisins directs, positions du canevas) et de l'état vu par le contrôleur, sans nouvelle donnée.
- **Versions** : format v32 (migration : aucun modèle, sites sans modèle ni position), catalogue inchangé (8), moteur 0.30.0 (SSID effectifs des sites liés). Correcteur inchangé (v15), exercices inchangés (v5).

## D-082 — VPN intersites automatique dérivé du Cloud Manager, format v33 (phase 11)

- **Maillage complet déclaré par site** : un site s'inscrit avec son pare-feu, son WAN et ses réseaux ; tous les sites inscrits sont reliés deux à deux. C'est la promesse de « VPN établi automatiquement » de la spécification, sans saisir de tunnel sur chaque pare-feu.
- **Réutilisation du VPN site à site de la phase 10** : les tunnels automatiques sont des tunnels ordinaires ajoutés au démarrage, avec la même négociation, la même encapsulation et les mêmes traces. Aucun nouveau protocole, aucune nouvelle source.
- **Politiques automatiques en tête** (9001 et 9002, lan ↔ vpn entre réseaux de sites) : le trafic intersites fonctionne sans politique saisie, comme dans les solutions gérées où le VPN automatique ouvre les échanges entre sites. Placées avant les politiques de l'élève, elles se voient (compteurs) et s'expliquent.
- **Rien n'est écrit dans la configuration du pare-feu** : le Cloud Manager reste la seule source ; retirer un site du maillage retire ses tunnels au démarrage suivant.
- **Clé commune dérivée de l'organisation** (empreinte NetForge) : un libellé comparé, cohérent avec le reste du VPN pédagogique.
- **Versions** : format v33 (migration : aucun site dans le maillage), catalogue inchangé (8), moteur 0.31.0. Correcteur inchangé (v15), exercices inchangés (v5).

## D-083 — Phase 12 découpée ; câble cuivre et couche physique établie au démarrage, format v34

- **Découpage** (spécification §17) : 1. câbles cuivre et couche physique ; 2. défauts de paires et testeur ; 3. panneaux, prises, étiquetage et brassage ; 4. vue physique ; 5. modules SFP et fibre Ethernet. Câbles coaxiaux et téléphoniques en phase 13 (téléphonie et xDSL) ; liaisons série et câble console à planifier.
- **Câble décrit, lien calculé** : le projet décrit le câble (catégorie, blindage, brochage de chaque extrémité, longueur réelle) ; le moteur établit le lien et son débit d'après le câble et le profil cuivre de chaque port (débits, MDI ou MDI-X, croisement automatique, comportement hors conditions). L'interface affiche ce que le moteur a établi (voyants, journal, console), elle ne décide jamais.
- **Calcul unique au démarrage**, sans négociation simulée : la configuration est figée par exécution (D-022) ; un lien absent ou limité est expliqué à 0 s. Aucune trace nouvelle pour un projet sans anomalie.
- **Comportement hors conditions fixé par le profil**, jamais par le hasard (exigence de la spécification) : au-delà des conditions de tous les débits, lien au plus bas débit commun signalé hors spécification (matériel gigabit), ou aucun lien (matériel 10/100 ancien). Débit retenu : le plus haut débit commun dont le câble remplit les conditions, règle du profil NetForge, documentée comme telle.
- **Sources** : pages Wikipédia citant IEEE 802.3, ANSI/TIA-568 et ISO/IEC 11801, consultées le 2026-11-20. Les normes elles-mêmes sont payantes (TIA, ISO) ou derrière un compte (IEEE GET) ; même précédent que D-077 (classes PoE).
- **Modèles nouveaux** pour rendre les règles observables : PC-100 et S-8 (10/100, sans croisement automatique), S-24X (quatre ports 10GBASE-T). Tous les modèles existants croisent automatiquement, comme tout port gigabit en pratique : un projet migré garde ses liens et ses débits.
- **Catégorie 7 et 7A en S/FTP seulement** (paires blindées et écran global) ; traitées comme 6A pour les débits, faute de connecteurs de classe F modélisés.
- **Câble hors de « show config »** : il appartient à la topologie, comme le lien lui-même ; la commande `cable` le règle depuis l'une des extrémités configurables.
- **Versions** : format v34 (migration : cordon droit T568B de 2 m, catégorie 6, U/UTP), catalogue 9 (profils cuivre, trois modèles ajoutés), moteur 0.32.0. Correcteur inchangé (v15) : une soumission existante garde le même comportement ; exercices inchangés (v5).

## D-084 — Défauts de paires, effet sur le lien par profil et testeur pédagogique, format v35

- **Valeurs du testeur** : modèle pédagogique NetForge (choix du propriétaire le 2026-11-21, « 2 modèle pédagogique »), plutôt que les limites de la norme.
  - Les normes de câblage (TIA, ISO) sont payantes ; IEEE 802.3 exige un compte.
  - Coefficients de chaque catégorie, effets des défauts et limites de chaque profil sont affichés dans le testeur et documentés ; jamais présentés comme normatifs.
  - Mention permanente : « Ce verdict n'est pas une certification. »
  - Règle de calibrage : tout câble sans défaut qui remplit les conditions de catégorie et de longueur d'un débit réussit son profil. Sans défaut, le lien est donc celui de la tranche 1.
- **Défauts dans les pannes du projet** (`faults`), à côté des pannes optiques :
  - mêmes protections : masqués en exercice, modification interdite dans une évaluation ;
  - champs ajoutés à toute panne : paire, seconde paire, connecteur (vides pour une panne optique) ;
  - six types : paire ouverte, court-circuit (dans une paire ou avec une autre), câble écrasé (à une position), paire inversée, paires croisées, paire dédoublée (à un connecteur).
  - Un défaut de connecteur porte sur une extrémité : la paire dédoublée classique (aux deux connecteurs) est invisible au schéma de câblage ; d'un seul côté, c'est une erreur de brochage.
- **Modèle au niveau des conducteurs** (`engine/wiring.ts`), lu par la couche physique, le PoE et le testeur :
  - raccordement de chaque broche aux deux extrémités ;
  - coupures, courts-circuits et écrasements le long du câble.
- **Effet sur le lien selon le profil** (catalogue 10), règles sourcées :
  - autonégociation par les paires 1-2 et 3-6, droites ou croisées ;
  - la PMA du 1000BASE-T corrige l'ordre des paires et leur polarité ;
  - le repli de débit est une fonction facultative du PHY (ethtool, « downshift ») ;
  - permuter des fils de paires différentes crée de la diaphonie ;
  - le 1000BASE-T est bidirectionnel sur chaque paire, d'où l'exigence de return loss.
- **Choix de profil NetForge**, documentés comme tels :
  - le switch gigabit n'a pas de repli de débit, pour rendre le repli observable ;
  - le matériel 10/100 ne corrige pas la polarité ;
  - les débits à deux paires n'ont pas de limite de return loss.
- **PoE, alternative A** (paires 1-2 et 3-6 de la source), modèle NetForge : coupé si l'une d'elles n'a plus de fil continu ou si un court-circuit les relie ; un court-circuit dans une paire ne le gêne pas.
- **Testeur dans une vue Câblage** (`features/cabling`), sur le modèle de la vue Optique :
  - liste des câbles, onglets « Testeur » et « Défauts » (formateur, masqué en exercice) ;
  - calcul statique du moteur (`testCable`) sur le document courant ;
  - constats qui décrivent des symptômes, jamais la panne injectée ;
  - la commande `cable-test` ne donne que la réflectométrie du PHY du port, comme ethtool.
- **Simulation périmée** : l'empreinte du réseau simulé inclut désormais les défauts cuivre, qui changent la couche physique ; une panne optique ne la change toujours pas (D-036).
- **Versions** :
  - format v35 (migration : champs cuivre vides sur chaque panne) ;
  - catalogue 10 (correction de polarité et repli de débit dans les profils) ;
  - moteur 0.33.0 ;
  - correcteur inchangé (v15) : une soumission existante garde sa note ; exercices inchangés (v5).
- **Reporté** : réparations par l'élève (refaire une terminaison, remplacer un cordon) et critères d'exercice sur le cuivre, avec les panneaux et le brassage.

## D-085 — Panneaux, prises et canal de bout en bout ; étiquettes ; format v36

- **Équipements cuivre passifs** (catalogue 11) : panneau de brassage PP-24 et prise murale PM-2.
  - Prises RJ45 en façade ; raccordements arrière d'un support propre (« idc », connecteur autodénudant) qui n'acceptent qu'un câble d'installation.
  - Chaque prise est reliée broche à broche à son raccordement, par les chemins internes du catalogue (comme les équipements optiques passifs), ce qui réutilise le raccordement automatique « dans le prolongement ».
- **Un canal = un lien d'exécution** :
  - la chaîne de câbles prolongée à travers les passifs (`copperChain`, paquet project, partagée par la validation, le moteur et le testeur) forme un seul lien entre les deux ports actifs ;
  - couche physique établie sur le canal composé (`composeCable`) : conducteurs suivis de câble en câble, défauts à leur distance, longueur totale, catégorie la moins performante, atténuation additionnée ;
  - les passifs ne sont pas simulés.
  - Le lien porte l'identifiant de son plus petit câble : un câble direct garde son comportement, ses traces et ses noms.
  - L'interface reste indexée par câble du document : l'instantané expose chaque câble avec l'état du lien qu'il forme, et la coupure d'un câble est suivie câble par câble.
- **Chaîne interrompue** : aucun lien, expliquée à 0 s si elle part d'un port actif (cause « incomplete ») ; ses câbles restent observables et coupables, sans effet.
- **Lien permanent et canal** (sources datées dans la fiche : 90 m de câble installé, 100 m cordons compris) :
  - le testeur mesure le câble seul ou le canal complet ;
  - limite du lien permanent : celle du canal du débit moins 10 m de cordons, règle NetForge appliquée aussi au 10GBASE-T.
- **Validation des boucles** : suit les chaînes ; une boucle de switches à travers un panneau est signalée.
- **Étiquettes** (format v36) : texte de repérage sur les câbles et les ports (24 caractères imprimables), sans effet sur le réseau ; affichées sur le schéma, dans la liste des câbles et le testeur.
- **Versions** :
  - format v36 (migration : aucune étiquette) ;
  - catalogue 11 (deux modèles ajoutés, aucun modifié) ;
  - moteur 0.34.0 ;
  - correcteur v15 et exercices v5 inchangés : sans passif, un projet existant se comporte à l'identique.
- **Reporté** : longueur maximale d'un cordon, pertes des connecteurs, réparations par l'élève et critères d'exercice sur le cuivre.

## D-086 — Vue physique descriptive, format v37

- **Modèle** (`physical`, au niveau du document) :
  - lieux à plat avec leur parent, de type ville, bâtiment, étage ou local, imbrication vérifiée ;
  - baies d'un local (1 à 52 U) ;
  - placement par équipement, en baie à une unité basse ou dans un local.
- **Description seulement** : ni le moteur ni les longueurs n'en dépendent ; la longueur d'un câble reste celle saisie (exigence de la spécification : jamais déduite de la vue logique, et pas non plus du placement). Pas de calcul de longueur d'après la distance entre baies : un métré relève de la phase 15.
- **Hauteurs en baie** (catalogue 12) : propriété du modèle ; un modèle sans hauteur ne se monte pas en baie et se place dans un local. Valeurs du modèle NetForge, fictif (1 U, 2 U pour l'OLT-16), pas celles d'un produit.
- **Interface** :
  - vue « Physique » autonome (arborescence, élévation, brassage, placement), sans canevas ;
  - le placement proposé par défaut est le placement actuel, pour qu'un clic sur « Placer » ne déplace pas l'équipement par mégarde ;
  - unités libres consécutives regroupées pour garder l'élévation lisible.
- **Implantation v16 conservée** : la rue, l'immeuble et le logement d'un équipement restent une donnée distincte, propre au FTTH (adresse de l'abonné).
- **Versions** : format v37 (migration : vue physique vide), catalogue 12, moteur inchangé (0.34.0), correcteur v15 et exercices v5 inchangés.

## D-087 — Modules SFP, fibre Ethernet multimode et remplacement à chaud par profil, format v38

- **Emplacement = port de support « sfp »** ; son support effectif est celui du module inséré (`effectiveMedium`, paquet project), partagé par les commandes, la validation, la console et le moteur. Les modules sont rangés par équipement (`device.modules`), avec la topologie.
- **Catalogue des modules** : cinq modules, portées par type de fibre issues des pages Wikipédia citant IEEE 802.3, consultées le 2026-11-21.
  - Valeur la plus prudente quand la norme citée s'arrête (SX en OM3 et OM4 : 550 m).
  - Cordon de conditionnement non modélisé.
- **Lien optique** : même type de port aux deux bouts, fibre admise, portée tenue ; sinon aucun lien, cause expliquée, jamais de panne aléatoire.
- **Fibres multimodes OM1 à OM4** ajoutées aux types de fibre : réservées aux liens Ethernet. Le bilan FTTH, qui suppose une fibre monomode, les refuse. L'empreinte de la simulation inclut désormais les fibres entre équipements Ethernet (un changement de fibre rend la simulation périmée), toujours pas celles du réseau FTTH (D-036).
- **Remplacement à chaud selon le profil** (spécification : ne pas imposer l'arrêt à un module remplaçable à chaud) :
  - S-24S : la commande d'exécution `set-module` est admise, et seul le port concerné change d'état ;
  - R-300 : la commande est refusée, et la marche à suivre (modifier le projet, réinitialiser) est affichée ;
  - geste de simulation, sans modification du projet, comme la coupure d'un câble.
- **Versions** :
  - format v38 (migration : aucun module) ;
  - catalogue 13 (S-24S et R-300 ajoutés, aucun modèle modifié) ;
  - moteur 0.35.0 ;
  - correcteur v15 et exercices v5 inchangés.
- **Reporté** :
  - modules série (avec les liaisons série) ;
  - bilan de puissance optique des modules Ethernet (puissances d'émission, sensibilités) ;
  - modules d'autres formats.

## D-088 — Phase 13 découpée en quatre tranches

- **Découpage** (spécification §17) :
  1. lignes téléphoniques et xDSL estimé ;
  2. téléphonie analogique élémentaire ;
  3. SIP simplifié ;
  4. VLAN voix, QoS, congestion et score de qualité.
- **Ordre** : la ligne téléphonique et le modem DSL servent aux deux tranches suivantes (voix et ADSL partagent la paire) ; le score de qualité exige des flux de voix (SIP) et une congestion mesurable.
- **Méthode, comme à la phase 12** : la configuration décrit (ligne, numéros, extensions) ; le moteur établit le résultat (débit synchronisé, appel, qualité) et l'explique ; tout modèle chiffré est sourcé et daté, ou présenté comme un modèle NetForge avec ses hypothèses, jamais comme une mesure réelle.
- **Exclus de la phase** : câble coaxial et DOCSIS (avec l'accès opérateur), G.fast et vectoring, codecs autres que G.711 et G.729, signalisation téléphonique réelle.

## D-089 — Lignes téléphoniques et débit xDSL estimé, format v39

- **Ligne décrite, synchronisation estimée** :
  - le projet décrit la ligne (longueurs en 4/10 et 6/10 mm, les deux diamètres pour lesquels un affaiblissement linéique est sourcé) ;
  - le moteur estime la synchronisation au démarrage d'après l'affaiblissement (D-022), selon la technologie du DSLAM ;
  - l'interface affiche les débits **avec leurs hypothèses et leurs sources**, comme une estimation.
- **Modèle** :
  - ADSL2+ : le tableau publié affaiblissement → débit (Wikipédia « ADSL », base Ariase 2009), interpolé ; aucune synchronisation au-delà du dernier point, choix prudent ;
  - VDSL2 17a : interpolation entre les repères publiés (500 m, 1 km, équivalence ADSL2+ à 2 km) ;
  - débits montants : plafond sourcé pour l'ADSL (1 024 kbit/s), proportion NetForge pour le reste, déclarée comme telle ;
  - sans bruit ni hasard : même ligne, même débit.
- **Asymétrie dans le moteur** : une ligne synchronisée porte un débit par sens ; chaque trame est sérialisée au débit de son sens d'émission (descendant : du DSLAM vers le modem).
- **DSLAM et modem en ponts de niveau 2** (VLAN 1) : le modem en pont suffit pour la voix et les données de la phase ; la box routeur (NAT, DHCP) relève de l'accès opérateur, à planifier.
- **Ligne coupée** : défaut du formateur rangé avec les pannes du projet (masqué en exercice), pris en compte par l'empreinte de simulation.
- **Versions** :
  - format v39 (migration : aucune ligne) ;
  - catalogue 14 (DSLAM-A24, DSLAM-V24, BOX-DSL) ;
  - moteur 0.36.0 ;
  - correcteur v15 et exercices v5 inchangés.

## D-090 — Téléphonie analogique élémentaire, format v40

- **Le projet décrit, le moteur établit** :
  - le projet décrit les postes, les filtres, le central et le numéro de chaque ligne ;
  - au démarrage, le moteur établit le chemin de chaque poste jusqu'à une ligne de central (D-022) ;
  - pendant la simulation, il décide de la tonalité, de la sonnerie, de la conversation ou de l'échec, et l'explique.
- **Numéros des seules tranches réservées à la fiction** (ARCEP, décision 2019-0954, citée par Wikipédia) :
  - un projet ne peut contenir le numéro d'une personne réelle (spécification : aucune donnée personnelle) ;
  - numéro unique dans le projet, refus expliqués.
- **Filtre ADSL passif, par bandes** :
  - la voix traverse ses trois prises ; l'xDSL seulement `line` ↔ `dsl` (Wikipédia « Filtre ADSL ») ;
  - la chaîne xDSL se prolonge à travers les filtres (affaiblissements additionnés), comme un lien Ethernet à travers un panneau (D-085) ;
  - un câble qui ne porte que la voix n'est pas un lien Ethernet : il a son propre état, sans débit.
- **Appels sans temporisation** :
  - décroché, numérotation et raccroché s'appliquent tout de suite ; les appels sont des états ;
  - « Terminer les échanges » n'attend donc jamais une sonnerie.
  - Tonalités françaises (440 Hz et cadences) et DTMF cités dans les explications techniques, sourcés.
- **Simplifications déclarées** (fiche) :
  - un poste par ligne ;
  - numérotation en bloc ;
  - pas d'interconnexion entre centraux ;
  - longueur sans effet sur la voix ;
  - tonalité d'occupation pour le correspondant qui reste en ligne (choix NetForge).
- **Noms des câbles** : la session de simulation désigne chaque câble du document par ses extrémités, pour les câbles vocaux et les tronçons de chaîne qui ne sont pas des liens d'exécution.
- **Versions** :
  - format v40 (migration : aucune ligne numérotée) ;
  - catalogue 15 (TEL-A, FILTRE-ADSL, CENTRAL-24) ;
  - moteur 0.37.0 ;
  - correcteur v15 et exercices v5 inchangés.

## D-091 — SIP simplifié : téléphones IP et IPBX, format v41

- **Messages SIP réels dans le réseau simulé** :
  - chaque message est un datagramme UDP 5060, qui traverse ARP, commutation, VLAN et routage comme tout paquet ;
  - un défaut de réseau se voit donc sur la signalisation (enregistrement sans réponse) ;
  - texte rendu (ligne de départ, en-têtes, SDP), taille comptée sur ce texte : aucun octet inventé.
- **IPBX = registrar et agent dos à dos (B2BUA)** (Wikipédia « Session Initiation Protocol ») :
  - deux dialogues par appel, chacun avec son Call-ID ;
  - l'IPBX décide des refus : 404 extension inconnue, 480 sans contact, 486 occupé, 408 appelé muet ;
  - un téléphone appelé décroché répond lui-même 486.
- **Temporisations de la RFC 3261** pour REGISTER et INVITE : retransmissions T1 doublées (plafond T2 hors INVITE), abandon à 64 × T1. Les autres requêtes ne sont pas retransmises.
- **Téléphone IP alimenté en PoE** (classe 2), comme le point d'accès (D-077) : sans courant, aucun enregistrement ; au retour du courant, nouvel enregistrement.
- **Même interface pour les deux téléphonies** :
  - action « phone » du moteur (décrocher, composer, raccrocher), panneau « Téléphone », commandes `off-hook`, `dial`, `on-hook` ;
  - un téléphone IP non enregistré n'offre pas de tonalité, motif expliqué.
- **Simplifications déclarées** (fiche) :
  - ni authentification par condensé, ni renouvellement de l'enregistrement ;
  - SDP réduit à G.711 μ-law, port 49170 des exemples de la RFC 3264 ;
  - pas de passerelle vers l'analogique ;
  - flux RTP en tranche 4.
- **Versions** :
  - format v41 (migration : aucun compte, aucune extension) ;
  - catalogue 16 (TEL-IP, IPBX-1) ;
  - moteur 0.38.0 ;
  - correcteur v15 et exercices v5 inchangés.

## D-092 — VLAN voix, QoS, congestion et score de qualité simulé, format v42

- **Voix mesurée sur de vrais paquets** :
  - un appel établi fait émettre 5 s de G.711 (250 paquets RTP de 172 octets) dans chaque sens, marqués DSCP EF ; la signalisation SIP est marquée CS5 (RFC 4594) ;
  - le simulateur mesure pertes, retard et gigue (RFC 3550) ; la durée de 5 s est un choix NetForge, pour que « Terminer les échanges » s'arrête.
- **Files d'émission bornées** :
  - 100 trames unicast par port, valeur NetForge ; au-delà, perte expliquée ;
  - diffusion et multicast restent sans limite : une tempête de diffusion reste arrêtée par les limites de calcul, comme avant.
- **Priorité à la voix** (réglage d'un équipement qui achemine des trames) : file prioritaire stricte non préemptive pour EF, avec sa propre limite. Seuls les ports de ces équipements passent par un ordonnanceur à événements ; les autres gardent la file FIFO calculée d'avance (traces inchangées).
- **Score explicitement simulé** : modèle E de l'UIT-T G.107 (06/2015) simplifié.
  - Seuls varient Idd (Ta = retard moyen + 20 ms) et Ie-eff (pertes, Bpl = 4,3) ; R = 93,2 sans dégradation.
  - MOS borné à [1 ; 4,5] ; appréciation du tableau B.1.
  - Affiché avec ses hypothèses et ses sources, jamais comme une mesure.
- **VLAN voix** : VLAN d'accès dédié aux téléphones (un seul port sur TEL-IP), routé par sous-interfaces ; aucun étiquetage par le téléphone.
- **Générateur de trafic** (PC) : UDP sans réponse vers le port 9, débit et durée bornés (20 Mbit/s, 10 s). Le volume de traces reste borné côté interface par l'adaptateur (2 000 décisions par lot).
- **Versions** :
  - format v42 (migration : aucune priorité à la voix) ;
  - catalogue 16 inchangé ;
  - moteur 0.39.0 ;
  - correcteur v15 et exercices v5 inchangés.

## D-093 — Modèle retenu avant la mise en œuvre de la collaboration

- PostgreSQL et le service des projets du compte font autorité sur le document et sa révision. Le propriétaire conserve les droits de partage et de suppression. Un collaborateur doit recevoir un droit d’édition distinct du droit actuel de télécharger une copie.
- Les écritures utilisent la révision attendue. Si elle a changé, le serveur refuse l’écriture. L’interface doit garder les changements en mémoire et permettre à l’utilisateur de relire la version distante ou d’exporter son travail. La fusion automatique est reportée.
- Le premier transport utilise l’API HTTPS authentifiée et une actualisation explicite. La présence et la mise à jour instantanée du canevas seront traitées séparément. Aucun projet du compte n’entre dans le cache hors ligne.
- Le parcours d’acceptation couvre deux éditeurs, un conflit de révision, la préservation de leurs changements et une révocation qui interdit les nouvelles lectures et écritures.

## D-094 — Reprise du contenu de Telecom réseau (2026-12-07)

- NetForge devient la plateforme pédagogique unique. Les leçons, variantes, cas et exercices sont adaptés aux formats NetForge et validés au chargement. Les activités jouées dans le laboratoire sont évaluées par le moteur. Les générateurs utilisent son `Prng` à graine et seront vérifiés sur un corpus de corrections de référence.
- Les phases se succèdent dans cet ordre : préparation, leçons, générateurs, cas et stockage, exercices de console et TP commun, comptes et authentification, puis bascule et archivage. Chaque phase exige `pnpm check`, un commit local et la validation du propriétaire avant le lot suivant. [Suivi de la migration](PROGRESS.md)
- La bascule attend que la reprise soit validée. Telecom réseau reste accessible pendant la migration. Les tentatives feront l’objet d’un export chiffré hors dépôt. Le choix entre réinscription et import des comptes sera pris en phase 5.
- Preview utilise la ressource Neon `netforge-preview`, créée vide avec le plan Free dans la région de Frankfurt. En Preview, l’API exige `NF_PREVIEW_DATABASE_URL` et le script de migration exige `NF_PREVIEW_DATABASE_URL_UNPOOLED`. Production conserve ses variables historiques. Les anciens déploiements Vercel conservent la configuration prise lors de leur création, dont le partage de base décrit en D-049. Le plan Neon Free est annoncé à 0 $ sans carte bancaire. Sources consultées le 7 décembre 2026. [Neon](https://neon.com/pricing) · [Vercel](https://vercel.com/docs/environment-variables)

## D-095 — Énoncés publics et fiches formateur des cas professionnels (2026-12-07)

- Le catalogue du navigateur contient les relevés fournis, les consignes, les choix et les topologies pédagogiques. Les fiches regroupent les réponses attendues, leurs explications, les barèmes et les pièges. Elles sont chargées par l’API seule.
- L’API sert les fiches au propriétaire de la classe authentifié et exige l’identifiant d’une classe qu’il possède. Les réponses privées portent `Cache-Control: no-store`. Les visiteurs peuvent ouvrir les énoncés du catalogue hors ligne.
- La progression locale des leçons passe de la version 1 à la version 2. La migration transfère les réponses lorsqu’elles correspondent au quiz resté public et retire les réponses aux variantes passées dans les cas. Le format des exercices publiés et la version de leur évaluateur restent les mêmes.

## D-096 — Correction du TP Wi-Fi invités par le moteur (2026-12-08)

- Les critères v6 rejouent l’association Wi-Fi avec le SSID et la sécurité de l’exercice dans une simulation neuve. L’association doit aboutir dans le VLAN attendu. L’évaluation vérifie le refus explicite du pare-feu IPv4 sur l’échange concerné. Les critères existants conservent leur interprétation et l’évaluateur reste à la version 22.
- Le TP mesure HTTPS en IPv4 et ICMPv6. L’accès IPv6 du VLAN 30 utilise le routeur WAN. Le VLAN 10 reste séparé en IPv6. Le journal distingue la diffusion bloquée par un trunk d’un refus de la politique IPv4. [Topologie et commandes](protocols/tp-telecom.md)

## D-097 — Double authentification des comptes NetForge (2026-12-08)

- L’activation, le défi de connexion et la consommation des codes sont vérifiés par l’API. L’activation est nécessaire pour créer ou administrer une classe. Les secrets TOTP restent chiffrés et les codes de secours sont à usage unique. La clé de chiffrement doit être propre à chaque environnement déployé. [Sécurité des comptes](securite.md#double-authentification)
- Le propriétaire a choisi la réinscription le 8 décembre 2026 pour les cinq utilisateurs actifs recensés en lecture seule. Cette décision écarte le transfert des comptes, des empreintes de mot de passe, des secrets TOTP et des données de classe. Les formateurs recréent leurs classes dans NetForge.
- Le format PHC et les paramètres Argon2id concordent. L’essai avec des empreintes synthétiques a montré qu’un transfert direct des mots de passe dont la forme change avec NFKC aurait échoué.

## D-098 — Conservation des données de Telecom réseau lors de la bascule (2026-12-08)

- Exporter en lecture seule les tentatives de cours, les documents et tentatives d’atelier, et la progression agrégée par compte et module. Les CSV restent chiffrés hors de Git. La clé de l’archive est protégée par le compte Windows qui l’a créée. Un outil de lecture local vérifie l’archive et permet d’extraire les CSV depuis ce compte.
- L’ancien site doit expliquer où retrouver les cours et ce qu’il advient de la bibliothèque de l’atelier avant d’inviter à ouvrir NetForge. Les données de cette bibliothèque restent liées à l’origine et au profil du navigateur.
- La bascule attend la recette et une réinscription témoin réussie en production. La période de conservation de trois mois commence à la bascule. [Suivi](PROGRESS.md)
