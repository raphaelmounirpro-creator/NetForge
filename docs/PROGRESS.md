# Suivi d'avancement

## Reprise de Telecom réseau — phase 6, bascule en production · 2026-12-08

- Le propriétaire a confirmé une réinscription témoin réussie en production, de la réception du lien à la connexion. Le rappel sur les courriers indésirables est visible sur le déploiement `dpl_4MXMSrU1Pim1eTbZeHR8XVKGkBey`. [Confirmation par e-mail](https://netforge-amber.vercel.app/verifier-email)
- Les CSV des tentatives, des ateliers et de la progression ont été exportés en lecture seule. Les quatre fichiers contiennent leurs en-têtes et aucune ligne de données. Le déchiffrement de l’archive hors dépôt a été vérifié avec le compte Windows propriétaire. Le ZIP du code gelé et le bundle de son historique Git ont également été vérifiés. [Conservation des données](DECISIONS.md#d-098--conservation-des-données-de-telecom-réseau-lors-de-la-bascule-2026-12-08)
- La recette en production confirme 14 leçons, 14 thèmes d’atelier, cinq cas pratiques et une API prête. Les 126 parcours généraux Edge ont réussi, dont cinq en relance isolée. Les sept parcours hors ligne et les sept parcours de comptes ont réussi. La relance séquentielle de `pnpm check` a validé 1 205 tests et les builds. [Parcours NetForge](https://netforge-amber.vercel.app/parcours)
- Le 8 décembre 2026, l’ancien domaine a basculé sur le déploiement statique `dpl_2N5q8y2SJFLzxT5yAickB5LfVW8f`. L’accueil et l’ancienne route Atelier affichent la page de transition. Edge a vérifié la note sur la bibliothèque, l’affichage à 360 px et le lien vers les Parcours au clavier. [Ancien site Telecom réseau](https://telecom-r-seau.vercel.app)
- La base PostgreSQL historique est en lecture seule par défaut, état confirmé sur une nouvelle connexion après la bascule. L’export chiffré était encore à jour au moment du gel. La suppression de la base historique est prévue à partir du 8 mars 2027, après trois mois de conservation.
- Les 23 variables de production du projet Vercel Telecom réseau ont été retirées. La liste Vercel a confirmé qu’il n’en reste aucune dans ce projet. La clé Brevo « Telecom Vercel », utilisée pour la dernière fois le 14 octobre 2026 selon Brevo, a été supprimée le 8 décembre 2026 après contrôle des huit configurations Vercel. Le tableau de bord a confirmé la disparition de la clé après rechargement.
- Le commit `3ba25c0` publie la page de transition et le bandeau d’archive sur la branche `main` de Telecom réseau. Après la réussite de la CI historique, GitHub a confirmé que le dépôt est archivé en lecture seule. [Dépôt archivé](https://github.com/raphaelmounirprivate-dot/Telecom-R-seau) · [CI Telecom réseau](https://github.com/raphaelmounirprivate-dot/Telecom-R-seau/actions/runs/47999602433)

## Reprise de Telecom réseau — phase 5 en production · 2026-12-08

- Inventaire de l’ancienne base effectué en transaction en lecture seule. Cinq comptes sont actifs, tous en Argon2id. Le propriétaire a choisi la réinscription dans NetForge le 8 décembre 2026.
- **Sécurité du compte** permet de configurer le TOTP et de conserver ou de remplacer les huit codes de secours. La gestion des classes exige l’activation. Les inscriptions et récupérations par e-mail conservent leurs parcours dans NetForge. [Détails et configuration](securite.md#double-authentification)
- `pnpm check` a réussi avec 1 205 tests. Les sept parcours de comptes dans Edge et les sept parcours hors ligne ont réussi. Un compte témoin local s’est inscrit, a validé son adresse dans la boîte de courrier de test, a activé le TOTP et s’est reconnecté avec un code de secours avant de gérer une classe.
- Les utilisateurs qui possèdent déjà un compte NetForge peuvent le conserver. Les autres créent un compte, confirment leur adresse par e-mail et se connectent. Les formateurs activent la double authentification, recréent leurs classes et ajoutent leurs élèves.
- En Preview protégée, un compte synthétique a activé le TOTP après le refus de créer une classe sans second facteur. Il a créé une classe, utilisé un code de secours puis constaté le refus de réutiliser ce code. Le compte et sa classe ont ensuite été supprimés de la base de test. [Preview protégée](https://netforge-7xkwtnony-raphael-4462.vercel.app/securite-compte)
- Le déploiement initial de phase 5 `dpl_HdEg28C22RAovMpgaBmUCJNNk3BP` a publié le commit `d73cc9e`. La production a appliqué cinq migrations en attente, dont celle de la double authentification. Les deux environnements ont une clé de chiffrement distincte. Le domaine public sert l’écran MFA, l’API confirme que PostgreSQL répond et refuse l’activation sans session. Le propriétaire a ensuite confirmé une réinscription réelle lors de la phase 6. [Inscription NetForge](https://netforge-amber.vercel.app/inscription)

## Reprise de Telecom réseau — phase 4 validée localement · 2026-12-08

- **Parcours** accueille trois leçons Cisco guidées, les laboratoires FortiGate et Meraki MX, le TP Wi-Fi invités et sa variante de dépannage. Chaque leçon Cisco demande d’observer, d’émettre une hypothèse, de relever le préfixe, de corriger dans la console, de retester puis d’expliquer.
- Le TP vérifie l’association au VLAN 30, HTTPS sur TCP 443 en IPv4, le ping en IPv6, l’accès Internet du LAN et l’isolement. La variante combine le VLAN absent du trunk, le SSID associé au LAN et la règle permissive. Le journal distingue le refus sur le trunk du refus par la politique IPv4.
- Le format d’exercice v6 reprend les indices progressifs et leur pénalité. Le moteur 0.45.0 rejoue l’association Wi-Fi avant les contrôles qui en dépendent. [Comparaison des commandes et limites du TP](protocols/tp-telecom.md)
- Edge a validé 126 parcours généraux, dont trois relancés après des rechargements pendant le développement. Les sept parcours hors ligne et les sept parcours de compte ont réussi. Les nouveaux parcours obtiennent 100/100 pour la passerelle, 90/100 pour le TP après deux indices et 100/100 pour la variante après les trois corrections.
- `pnpm check` a réussi avec 1 195 tests et les builds, dont le build API relancé après l’arrêt du serveur de comptes sur Windows.

## Reprise de Telecom réseau — phase 3 validée en prévisualisation protégée · 2026-12-08

- Les introductions RJ45, PoE, fibre/FTTH, caméras IP et alarmes/accès présentent chacune un cas fictif avec des relevés, des mesures à effectuer et quatre variantes. Les cas RJ45, PoE et FTTH ouvrent un projet de laboratoire qui reproduit respectivement une passerelle hors sous-réseau, un budget de 240 W dépassé et une perte optique mesurable.
- Depuis **Classes**, le lien **Ouvrir les fiches formateur** donne accès aux corrigés, aux barèmes sur 10 et aux pièges fréquents. L’API vérifie à chaque demande que le compte possède la classe. [Décision D-095](DECISIONS.md#d-095--énoncés-publics-et-fiches-formateur-des-cas-professionnels-2026-12-07)
- Le stockage DAS, NAS et SAN devient la quatorzième leçon avec quatre questions corrigées, les deux PDF et un exercice de connectivité vers un NAS. L’en-tête des PDF porte le nom NetForge. [Sources et limites de la simulation](protocols/stockage.md)
- `pnpm check` a réussi avec 1 181 tests et les builds. Les 123 parcours généraux Edge et les 7 parcours hors ligne ont réussi. Les deux PDF se téléchargent depuis le build et restent disponibles hors ligne. Les 75 explications et les pièges des fiches formateur sont absents des fichiers JavaScript distribués au navigateur.
- Six parcours de compte ont réussi au premier passage. Le parcours des fiches a réussi après ajustement du sélecteur au titre visible. Le propriétaire voit le barème et l’élève qui ouvre la même adresse reçoit « Classe introuvable. ».
- Le commit `6c340f5` est déployé en Preview avec authentification Vercel. La route directe du cours répond et le fichier JavaScript du cours ainsi que les deux PDF ont les mêmes empreintes que le build local. L’API confirme que la base de Preview répond. Les huit migrations sont déjà appliquées. La route des fiches répond `401 auth.unauthenticated` sans session NetForge. [Cours en prévisualisation](https://netforge-fb772t706-raphael-4462.vercel.app/parcours/cours/stockage-das-nas-san)

## Reprise de Telecom réseau — phase 2 validée · 2026-12-07

- **Parcours → Ouvrir l’atelier** propose les 14 thèmes. Un sujet est reproductible à partir de sa graine et de ses paramètres. Les variantes passent par le `Prng` du moteur, avec un barème sur 20 adapté à chaque thème.
- Le corpus de référence contient 50 sujets par thème, soit 700 couples sujet-corrigé capturés sur le commit gelé `f26e444`. Les tests confrontent leurs plans et paramètres corrigés au nouveau validateur. Ils vérifient aussi des contre-exemples de masque, de passerelle, de VLAN et de chevauchement.
- L’atelier propose le schéma SVG, un PDF de sujet et un PDF de correction et de configuration. La bibliothèque IndexedDB peut enregistrer jusqu’à 100 sujets et exporter ou restaurer leurs paramètres dans un fichier JSON versionné.
- IPv4, VLSM, VLAN, routage statique et DHCP ouvrent un projet de départ `.nfg.json` avec contrôle des pings par le moteur. Ces exercices sont des entraînements locaux et ne peuvent pas être publiés depuis l’atelier. L’évaluateur des comptes reste à la version 22. [Modèle de l’atelier](protocols/atelier-exercices.md)
- `pnpm check` a réussi avec 1 177 tests et les builds. Les 121 parcours Edge et les 7 parcours hors ligne ont réussi. L’atelier génère un sujet et une variante à 360 px sans réseau. Les deux parcours ciblés ont aussi confirmé les exports, la restauration de bibliothèque et la séparation des essais de l’atelier et des essais d’auteur après rechargement.

## Reprise de Telecom réseau — phase 1 validée · 2026-12-07

- La section **Cours** est en tête de Parcours. Elle propose 7 leçons de base et 6 introductions, chacune avec ses prérequis, sa théorie, un exemple, une correction expliquée et une activité. Le catalogue au format `LESSON_VERSION = 1` est validé par Zod au chargement.
- Les 39 questions publiées, les 156 occurrences de questions des variantes et les 12 questions d’introduction que le site source avait remplacées sont conservées. Les questions issues de situations fictives gardent leur contexte d’origine. Un choix IPv4 invalide (`192.168.40.256/25`) a été remplacé par le réseau adjacent pour conserver une proposition plausible. Le test du catalogue compare les quantités de chaque leçon à l’[inventaire](telecom-inventory.json).
- Les réponses et l’état de progression sont enregistrés dans le navigateur. Les variantes sont tirées avec le `Prng` du moteur et le tirage exclut la dernière variante utilisée. Le moteur vérifie chaque réponse, sans note de cours. Chaque activité ouvre une copie locale de sa topologie.
- Les activités réutilisent les exercices NetForge. Trois projets modèles couvrent le VLSM, le bail DHCP suivi d’un ping par nom et l’observation des watts PoE. Dans le modèle DHCP/DNS, le serveur DNS est configuré directement sur le poste, car le moteur DHCP ne distribue pas ce paramètre. Les cours sur les caméras et les accès utilisent un exercice de filtrage réseau.
- `pnpm check` a réussi avec 1 142 tests et les builds. Edge a validé 117 parcours généraux au premier passage, dont les deux nouveaux parcours des cours. Les deux parcours restants (exercice guidé et pare-feu) ont réussi en relance isolée. Les 6 parcours hors ligne ont réussi, dont l’ouverture d’une leçon à 360 px avant sa première consultation.
- La prévisualisation protégée du commit `b552615` sert la page Parcours et la route directe du premier cours. Les fichiers du catalogue et de la page ont les mêmes empreintes que le build testé localement. `/api/health/ready` confirme la connexion à la base dédiée. [Cours en prévisualisation](https://netforge-ccyorv9xz-raphael-4462.vercel.app/parcours)

## Reprise de Telecom réseau — phase 0 validée · 2026-12-07

- Inventaire recalculé sur le commit de gel `f26e444` : 7 leçons de base et 6 introductions, 39 questions publiées (3 par leçon), 4 variantes de 3 questions par leçon, 14 thèmes d’atelier et 4 cas professionnels de 3 questions. Les variantes donnent 156 occurrences de questions, avec des répétitions. La phase 1 vérifiera aussi les questions d’introduction que l’ancien catalogue remplaçait par celles des cas. [Inventaire détaillé](telecom-inventory.json)
- La source contient quatre fiches de cas (RJ45, fibre/FTTH, caméra IP, alarme et accès). La phase 3 devra adapter le scénario de budget PoE existant dans les variantes pour obtenir le cinquième cas prévu.
- Les deux fichiers `.env` désignés et les répertoires de build ou de cache ignorés ont été supprimés sur D: après confirmation. Les fichiers suivis de `services/backend` sont conservés. Le propriétaire n’a connaissance d’aucune copie du dossier.
- Les exports locaux de NetForge restent dans `output/`, ignoré par Git. Le PDF de schémas est déjà versionné dans `apps/web/public/parcours/` et son empreinte est identique à la copie locale. Les captures et le bundle de reprise restent à disposition sur le poste.
- La prévisualisation Vercel utilise la ressource Neon Free `netforge-preview`. Les huit migrations se sont appliquées sur la nouvelle base, puis `/api/health/ready` a confirmé sa disponibilité. [Déploiement protégé](https://netforge-hp7fpl1mz-raphael-4462.vercel.app)
- `pnpm check` a réussi avec 1 137 tests et les builds, dont 59 tests API sur PostgreSQL embarqué hors bac à sable.
- Le gel de Telecom réseau a été publié après autorisation. Les 22 commits distants sont intégrés et la note d’archive constitue le seul changement de contenu par rapport à la branche distante. La branche `main` et le tag `archive-avant-migration` pointent tous deux vers `f26e444` sur GitHub. [Tag de gel](https://github.com/raphaelmounirprivate-dot/Telecom-R-seau/tree/archive-avant-migration)
- La ressource historique est toujours exposée dans les variables du projet pour Production et Preview. Les nouveaux déploiements NetForge utilisent exclusivement les variables dédiées en Preview. Les anciens déploiements conservent leurs variables Vercel d’origine.

Recalculer l’inventaire depuis la racine NetForge avec `node scripts/inventory-telecom.mjs "D:/Telecom réseau"`.

### PoE quatre paires et alimentations Campus · 2026-12-02

Le format v64 et le catalogue 30 ajoutent les classes PoE 5 à 8 et des équipements de test. Le moteur distingue le refus par limite du port, le budget épuisé et une paire requise interrompue. Le compact 8UXG alimente une classe 6 sur un port à 60 W et refuse une classe 8. Les châssis modulaires compatibles acceptent un bloc secteur avec un bloc continu, avec un budget calculé dans NetForge. Le compact 8PT reçoit une contribution des liaisons montantes lorsqu’un adaptateur externe est en place. Le moteur réserve la puissance en amont et recalcule le budget à la coupure et au rétablissement. Les deux parcours PoE ciblés ont réussi dans Edge. [Profils et limites](constructeurs-cisco-9200.md#premiers-modèles-intégrés)

`pnpm check` a réussi avec 1 136 tests, dont 58 sur PostgreSQL, et les builds. Edge a validé 117 parcours généraux, dont trois relancés après deux délais dépassés et l’actualisation d’un libellé de palette attendu. Les cinq parcours du build hors ligne ont réussi.

### Accès DOCSIS · 2026-12-02

Le format v63 et le catalogue 29 ajoutent un CMTS, un modem câble et le tronçon coaxial abstrait. Le moteur distingue la perte de signal, l’attente, le refus et l’enregistrement du modem. Une coupure annule l’enregistrement et le rétablissement relance la procédure. Le parcours **Le modem sans signal** se termine à 100/100 dans Edge. Un second parcours confirme qu’un câble intact peut refuser l’enregistrement et que le ping revient après correction de l’autorisation. Cinq tests moteur couvrent aussi la coupure pendant l’enregistrement et la reprise. Les 115 parcours Edge généraux ont réussi. [Parcours et limites](protocols/docsis.md)

### Supervision des équipements Meraki · 2026-12-02

La vue Cloud Manager affiche les équipements revendiqués, leur état connu du contrôleur, leur adresse de gestion et le nombre de ports actifs au dernier contact. Le journal de 200 entrées au plus est filtrable par site, équipement, type et période simulée. La chronologie et les compteurs par type sont calculés à partir des entrées filtrées. Dix parcours Edge Cloud Manager et Wi-Fi ont réussi, dont l’adoption, la perte d’un point d’accès, la consultation en lecture seule et les filtres à 360 px. [Fonctionnement](protocols/cloud-manager.md#exploitation--micrologiciels-alertes-journal-tranche-4a)

### Catalogue Cisco, Meraki et Fortinet · 2026-12-02

Le format v62 et le catalogue 28 ajoutent 36 profils. Les variantes documentées de Catalyst 1000 et MS120, le point d’accès MR46, six FortiSwitch et un profil de pare-feu dix ports rejoignent la palette. Les tests vérifient un trajet à 10 Gbit/s, la répartition des ports PoE, l’adoption du switch géré et le NAT. [Correspondances et sources](constructeurs.md#gammes-étendues-dans-le-catalogue-28)

Le lint, le typage et les builds ont réussi. Les 1 122 tests automatisés sont passés en deux passes, dont 58 tests API après relance isolée de PostgreSQL. Les 113 parcours généraux Edge et les cinq parcours hors ligne ont ensuite réussi. La relance Edge a validé l’attente de chargement dans le parcours SNMP et la sélection du bon message d’état dans le parcours série.

### Câbles série et console · 2026-12-02

Le format v61 et le catalogue 27 ajoutent un routeur WAN série et un terminal de console. Le moteur transporte IPv4 sur une liaison point à point cadencée par l’extrémité DCE. Les tests comparent les délais à deux débits et vérifient le comportement sans horloge. Le terminal ouvre la console du routeur par câble dédié. [Configuration et limites](protocols/serie-console.md)

`pnpm check` a réussi avec 1 117 tests, dont 58 sur PostgreSQL. Sept parcours Edge ont aussi réussi. Le parcours série règle l’horloge depuis le terminal, vérifie le ping WAN et confirme que la coupure de la console bloque la saisie.

### Agrégation statique Ethernet · 2026-12-02

Le format v60 ajoute les groupes Ethernet statiques sur les switches. Les tests moteur vérifient la répartition des flux sur deux câbles, la suspension si les extrémités sont incompatibles et le maintien du trafic après une coupure. Spanning Tree traite le groupe comme un seul segment. [Configuration et limites](protocols/agregation.md)

`pnpm check` a réussi avec 1 112 tests, dont 58 sur PostgreSQL. Six parcours Edge ont aussi réussi. Le parcours d’agrégation constate le passage de 2 Gbit/s à 1 Gbit/s et vérifie que le ping traverse le membre restant.

### DHCPv6 avec attribution d’adresse · 2026-12-02

Le format v59 ajoute un client et un serveur DHCPv6 sur le même LAN. Le poste obtient une adresse après Solicit, Advertise, Request, Reply et DAD. Le moteur vérifie l’épuisement de la plage, le renouvellement et le retrait de l’adresse expirée. Le journal affiche le bail et la console permet de vérifier l’adresse. [Configuration et limites](protocols/ipv6.md#dhcpv6-avec-attribution-dadresse)

`pnpm check` a réussi avec 1 107 tests, dont 58 sur PostgreSQL. Onze parcours Edge ont aussi réussi, dont l’attribution d’un bail DHCPv6 configuré à la console.

### SLAAC et détection de doublons IPv6 · 2026-12-02

Le format v58 permet à un routeur d’annoncer un préfixe /64 et à un poste Ethernet d’en déduire une adresse. Le moteur vérifie l’adresse par DAD avant de l’activer et d’installer la route par défaut. Les tests vérifient le ping vers un autre réseau, le rejet d’une adresse déjà utilisée et l’expiration sans annonce. DAD concerne les adresses générées par SLAAC. [Configuration et limites](protocols/ipv6.md#slaac-et-détection-des-doublons)

`pnpm check` a réussi avec 1 103 tests, dont 58 sur PostgreSQL. Sept parcours Edge ont aussi réussi, dont celui qui configure SLAAC à la console et utilise la route apprise pour joindre un autre sous-réseau.

### Relais DHCP IPv4 · 2026-12-02

Le format v57 permet de relayer les diffusions DHCP vers un serveur sur un autre réseau. Le serveur choisit une plage d’après `giaddr` et doit disposer d’une route vers le relais. Les tests moteur couvrent deux réseaux clients, le renouvellement et la libération, ainsi que l’absence de route de retour. Les cinq parcours DHCP sont passés dans Edge. [Configuration et limites](protocols/dhcp.md#relais-vers-un-serveur-distant)

`pnpm check` a réussi avec 1 100 tests, dont 58 sur PostgreSQL. Une seconde passe Edge a validé dix parcours, dont DHCP, LLDP, NTP, SNMP et la configuration par lot.

### Découverte LLDP, profils constructeurs et supervision UDP · 2026-12-02

LLDP s’active à la console sur les switches et les routeurs. La table affiche les voisins Ethernet directs et leur port. Les entrées expirent après une coupure et réapparaissent au retour de la liaison. [Découverte LLDP](protocols/lldp.md)

Le format v56 et le catalogue 26 ajoutent trois profils représentatifs de Cisco Catalyst 1000, Cisco Meraki MS120 et Fortinet FortiGate 40F. Les essais moteur couvrent l’adoption du switch géré et le NAT du pare-feu. Les inventaires des autres gammes restent à compléter. [Profils et sources constructeur](constructeurs.md)

Sur des PC simulés, le test UDP 123 calcule un délai aller-retour et un écart NTP. Le test UDP 161 lit l’objet SNMP `sysUpTime.0`. L’agrégation de liens, le relais DHCP, SLAAC, DAD, DHCPv6 et les liaisons série et console restent à intégrer. [Commandes et limites des services](protocols/applications.md)

`pnpm check` a réussi avec 1 094 tests, dont 58 sur PostgreSQL. Onze parcours Edge ont validé LLDP, NTP, SNMP, STP, la gestion cloud et le NAT.

### Baies et alimentations Campus, RSTP et spécification DOCSIS · 2026-12-02

Les 31 références Catalyst 9200 recensées sont représentées dans la palette Campus. Le catalogue 25 et le format v55 ajoutent neuf châssis modulaires et le compact 8PT-2G. Les baies 4G, 4X, 2Y et 2Q contrôlent les emplacements et transceivers disponibles. Le moteur vérifie une liaison à 40 Gb/s entre deux baies 2Q et applique le budget de l’alimentation sélectionnée. L’alimentation reçue par les liaisons montantes du 8PT-2G, les classes PoE 5 à 8 et les blocs hétérogènes restent à modéliser. [Inventaire et limites](constructeurs-cisco-9200.md)

Le mode de convergence RSTP se règle dans les propriétés ou à la console. Le moteur bascule rapidement vers le port alternatif si le voisin est compatible. Il conserve les temporisations sur un lien vers un switch en mode classique. Les parcours Edge vérifient le formulaire de baie et le rétablissement du ping en RSTP. [Modèle de commutation](protocols/stp.md)

La spécification DOCSIS précise la topologie, les états du modem câble et les critères de validation du parcours opérateur. [Spécification](protocols/docsis.md)

Le contrôle `pnpm check` a réussi avec 1 088 tests, dont 58 sur PostgreSQL. Treize parcours Edge couvrent les modules, les VLAN et le Spanning Tree. Les cinq parcours hors ligne ont réussi après ajout d’une attente avant la capture de l’arbre d’accessibilité de la page Parcours.

### Campus compact et lecture de la configuration VLAN · 2026-12-02

Trois profils Campus compacts ont rejoint la palette. Le 12T-2X2G utilise une alimentation externe dans le modèle. Les 8UXG-2X et 8UXG-2XH ajoutent quatre ports multigigabit jusqu’à 10 Gb/s et partagent 240 W pour les classes PoE prises en charge. Le catalogue 24 et le format v54 préservent les projets v53. Les neuf châssis modulaires, le 8PT-2G, les classes PoE supérieures et les autres gammes restent ouverts. [Inventaire et limites](constructeurs-cisco-9200.md)

Le formulaire VLAN affiche le port visé et maintient la configuration appliquée à l’écran pendant la saisie. Une erreur dirige le focus vers le premier champ invalide. Après validation, le résumé s’actualise et le bouton conserve le focus. La commande d’édition du projet reste commune à la console et au formulaire.

La suite Edge générale a réussi 102 parcours sur 103 au premier passage. La complétion de la console propose désormais plusieurs choix pour `sh i` depuis l’ajout d’IPv6. L’assertion obsolète a été corrigée et les trois parcours du fichier concerné ont réussi à la relance. Les cinq parcours du build hors ligne ont réussi, y compris IPv6, OSPFv3, traceroute et le remplacement d’un câble. [Parcours](../apps/web/e2e)

`pnpm check` a réussi avec 1 083 tests, dont 58 tests API sur PostgreSQL. Les sept parcours de comptes ont aussi réussi dans Edge sur une pile locale isolée. Windows a nécessité une exécution hors du bac à sable pour démarrer la grappe PostgreSQL temporaire.

### IPv6 et commandes du document CCNA fourni — 2026-11-30

NetForge prend en charge l’adressage statique IPv6, le lien local automatique ou explicite, la découverte des voisins et le ping sur un LAN. Le routage inter-réseaux utilise les routes connectées, statiques ou apprises par OSPFv3. Les commutateurs Campus utilisent des interfaces VLAN IPv6. Le format v53 importe les projets v52.

Le parcours **Le voisin IPv6 introuvable** se termine hors ligne à 100/100 dans Edge à 1 024 px. Un deuxième parcours hors ligne configure deux routeurs depuis la console, vérifie la route par défaut, les voisins et la base OSPFv3, puis réussit quatre pings via une route apprise. Les tests moteur couvrent la perte d’une route OSPFv3 après coupure et le routage entre VLAN sur Campus. `pnpm check` a réussi avec 1 075 tests. [Commandes](cli.md#ipv6-et-ospfv3) · [Modèle et limites](protocols/ipv6.md)


Le 2026-11-20, à la demande du propriétaire (« oui push github »), `main` a été poussée sans forçage de `8c74b96` à `67af260` (phases 10 et 11) ; identité des SHA local et distant vérifiée par `git ls-remote`. Le projet Vercel n'est pas relié au dépôt GitHub (vérifié par l'API Vercel) : ce push n'a rien déployé. CI GitHub non vérifiée.

Le 2026-11-13, à la fin de la phase 8, le propriétaire a demandé un push GitHub (« une fois fini push github », puis « push github ») : `main` poussée sans forçage de `735cf16` à `b7cfcb3` sur `raphaelmounirpro-creator/NetForge` ; identité des SHA local et distant vérifiée par `git ls-remote`. CI GitHub non vérifiée.

Le propriétaire a demandé un commit et un push GitHub le 2026-11-12, en cours de phase 7. Le commit de sauvegarde `735cf16` a été poussé sur `raphaelmounirpro-creator/NetForge`, branche `main` ; identité des SHA local et distant vérifiée. Cette exception concerne ce point de sauvegarde ; les travaux suivants restent locaux jusqu'à une nouvelle demande ou la fin du projet. CI GitHub non vérifiée.

### Point de sauvegarde demandé le 2026-11-12

État dépassé : la tranche DHCP a été terminée et vérifiée ensuite (`a07b0a7`). Constat d'alors, conservé :

- Travaux DHCP en cours sauvegardés comme tels : format, commandes, console et moteur ; tranche non terminée, non validée.
- `pnpm check` échoue au lint : 5 erreurs (gabarits i18n manquants et assertions non nulles dans les tests DHCP).
- `pnpm typecheck` échoue dans `packages/engine/src/routing.test.ts:122` : accès à `type` sur un `Ipv4Payload` pouvant désormais être un datagramme UDP.
- `pnpm test` : 138 tests du format, 135 du moteur et 2 des contrats réussis ; 10 tests web en échec (7 fixtures à régénérer, textes DHCP manquants). Suite interrompue ; résultat API non établi. Build et parcours navigateur non exécutés pour ce point de sauvegarde.

## Phase 0 — Socle technique : validée par le propriétaire (2026-11-10)

Détail des preuves : commits `6b49de3` à `aff43fc`. Limites restantes : Docker Compose non testé (Docker absent du poste) ; `pnpm db:local` exige un chemin de dépôt court sous Windows.

## Phase 1 — Éditeur et persistance locale : validée par le propriétaire (2026-11-11)

Commit `8ecf05e`. Limites reportées : quota et conflits vérifiés par tests unitaires seulement ; éditeur prévu pour ≥ 1 024 px.

## Lot constructeur Campus — vérification locale

Les 18 profils Campus présents dans le catalogue 22 sont visibles dans la palette. Le parcours Edge avec deux switches Campus vérifie la circulation du VLAN 10, son retrait sur le trunk par le formulaire, la décision de refus dans le journal, la continuité du VLAN 20 et le rétablissement du VLAN 10 par la console.

Vérification ciblée : 56 tests du paquet projet (migrations jusqu’au format v48, modules et console), 47 tests du moteur (VLAN, modules, couche physique et PoE), trois parcours Edge VLAN. Le serveur Vite de cette exécution a nécessité un arrêt manuel après les parcours.

## Phase 15 — Documentation et métré

Le 29 novembre 2026, le propriétaire a demandé de poursuivre jusqu’à la fin sans validation entre phases. Le contrôle de la phase 14 est consigné ci-dessous.

La vue Configuration exporte le plan de la topologie en SVG et PNG, le dossier PDF avec l’adressage IPv4 statique, les extrémités de brassage, les chemins FTTH et le métré. Le CSV et le classeur XML SpreadsheetML regroupent équipements, modules et câbles selon le projet. Les prix facultatifs sont saisis dans la vue, à la pièce ou au mètre, et repris dans les exports. Ils vivent dans la session de la vue et ne sont pas ajoutés au fichier du projet.

Deux parcours Edge ont vérifié les téléchargements du nouveau dossier et la régression des bilans optiques. Le plan PNG et le PDF ont été inspectés visuellement après ouverture avec Pillow et Poppler. Les contenus SVG et CSV ont été relus avec des parseurs indépendants. Excel a ouvert le classeur et lu 4 PC à 12,50 € pour un total de 50 €.

## Phase 16 — Automatisation et défense

La vue Configuration applique des lots JSON v1 de 32 changements au plus, sur un seul projet. Les opérations adressage statique IPv4, passerelle et port de switch passent par les mêmes commandes que l’éditeur. Un refus arrête le lot et préserve le projet d’origine. Un lot réussi correspond à une opération dans l’historique.

Le diagnostic défensif recense les refus VLAN, pare-feu et VPN dans la fenêtre du journal. La liste et l’export JSON présentent au plus 40 décisions, avec l’instant simulé, le code et son explication. La comparaison de protections utilise des constats prédéfinis indépendants de la topologie.

Le format v49 ajoute une limite de 1 à 64 adresses MAC distinctes par port Ethernet de switch non géré. Le formulaire, la console et les commandes de rejeu utilisent la même configuration. Le moteur applique la limite avant apprentissage et retransmission. Une source déjà apprise reste admise et une entrée expirée libère une place. Le comptage est commun aux VLAN d’un même port. Le refus est expliqué dans le journal, le diagnostic défensif et la supervision du lien. Les anciens projets importés conservent leur comportement. L’IoT, le SDN et les autres protections d’accès restent ouverts.

Le format v50 ajoute une liste de ports DHCP de confiance aux switches non gérés. Le moteur vérifie les réponses DHCP avant apprentissage MAC et explique les refus dans le journal, la supervision du lien et le diagnostic défensif. Les projets existants gardent le filtrage désactivé.

Le format v51 ajoute l’inspection d’associations IPv4–MAC statiques par VLAN. Le formulaire Général du switch et la console appliquent la même configuration. Le switch signale un écart dans le journal, la supervision du lien et le diagnostic défensif.

Le parcours Edge de l’IPS vérifie une réponse HTTP 200 pour une requête normale, le refus d’une requête contenant la signature fictive NF-1002 et la présence du motif dans le diagnostic affiché et l’export JSON.

Le catalogue 23 et le format v52 ajoutent le capteur Ethernet IOT-1. Le scénario de référence envoie un relevé par requête HTTP simulée vers un collecteur du VLAN 30. Le retrait du VLAN 30 sur le trunk d’arrivée empêche l’échange et déclenche le refus VLAN dans le journal. Le capteur utilise la pile IPv4 existante et le collecteur est un hôte HTTP simulé.

Le SDN simplifié ajoute l’opération `vlan-policy` aux lots JSON v1 de la vue Configuration. Une configuration access ou trunk s’applique aux ports explicitement ciblés dans le projet. Chaque cible compte dans la limite de 32 changements par lot. Le premier refus annule l’ensemble et indique le rang du changement dans la liste des ports à configurer.

L’API du compte applique le même lot via `POST /api/projects/:id/configuration`. Le corps JSON contient `batch` (le lot JSON v1 sous forme de texte) et `expectedRevision` (la dernière révision lue). Le propriétaire ou un destinataire avec droit d’édition reçoit la nouvelle révision et sa date. Une cible invalide renvoie 400, un destinataire en lecture seule reçoit 404 et une révision périmée renvoie 409. L’enregistrement compare la révision et le droit d’édition dans la même écriture.

## Phase 17 — Classes et partage

Le catalogue local inclut des exercices LAN, VLAN, OSPF, NAT, FTTH et DMZ ainsi que des quiz Wi-Fi et SD-WAN. Les classes permettent à un formateur d’ajouter des élèves par adresse vérifiée, d’attribuer ses évaluations publiées et d’exporter les meilleures notes et le nombre de tentatives. Seul le formateur voit la liste des élèves et les notes. Le retrait d’un élève retire l’accès à la classe. Le cycle de vie du lien d’évaluation publié reste géré par le formateur dans l’éditeur d’évaluations.

Le propriétaire d’un projet du compte peut accorder et révoquer le téléchargement pour un destinataire identifié par son adresse vérifiée. Un nouveau projet est privé. Une autorisation d’édition distincte ouvre la collaboration par révision et actualisation explicite (D-093). La révocation empêche les nouvelles lectures et écritures. Les copies déjà téléchargées restent chez leurs destinataires. La galerie affiche uniquement les fiches publiées explicitement, avec le titre saisi et les quantités relevées à la publication. Le partage privé ne met pas les projets en cache. La présence en temps réel reste hors du premier modèle de collaboration.

Les sept parcours de compte dans Edge ont réussi sur la pile locale. Le parcours formateur–élève vérifie l’attribution dans la classe, la note de 30/30 calculée par le serveur et la ligne du fichier CSV indiquant une tentative. Les onze tests de l’API des projets sur PostgreSQL ont réussi. Après révocation, la lecture, le téléchargement et les écritures par enregistrement ou par lot sont refusés.

## Suite après la phase 18 — Réparation cuivre

Le testeur de la vue Câblage permet de remplacer le câble sélectionné par un équivalent sain. Le moteur de projet retire uniquement les défauts cuivre ciblés et le testeur recalcule le verdict. Le remplacement figure dans l’historique d’édition. Le parcours « La paire ouverte » fait mesurer la même coupure à 30 m depuis SW1 et 10 m depuis SW2, puis vérifier le retour du ping de PC1 à PC2. [Fiche cuivre](protocols/cuivre.md#remplacer-un-câble-mesuré)

Vérification Windows du 30 novembre 2026. `pnpm check` a réussi avec 1 068 tests, le lint, le typage et les builds. Les trois parcours hors ligne et deux parcours du testeur formateur dans Edge ont réussi. Le nouveau parcours a obtenu 100/100 à 1 024 px après correction de l’affichage du message d’attente des pings.

## Phase 18 — Livraison et accessibilité

Le build de production génère un manifeste d’installation et un service worker. Il met en cache le shell public versionné, le moteur et les ressources publiques répertoriées au build. Les routes API, le compte, les évaluations distantes et les URL comportant une chaîne de requête sont exclus du cache hors ligne. La bannière de connexion signale les fonctions disponibles. Un tutoriel est intégré aux Parcours, et un lien d’évitement permet d’atteindre le contenu principal au clavier. Le parcours Edge vérifie le rechargement sans réseau et une progression jusqu’à l’étape 2 de l’exercice VLAN au clavier. Une réponse de projet factice lue en ligne reste absente des caches et indisponible hors ligne. Le test vérifie les rôles et noms accessibles exposés par Edge. Le journal de parole de NVDA 2026.3.1 en français, avec Edge, confirme l’annonce du focus sur le champ de destination, du bilan du ping (un envoi, zéro reçu, un perdu) et de l’étape 2 « Identifier le blocage ». Le bilan du ping et le titre de l’étape sont annoncés dans des zones de statut. La CI a été étendue pour exécuter les parcours hors ligne et compte. La licence MIT a été choisie par le propriétaire pour la livraison et figure dans le fichier LICENSE. La [CI GitHub de la livraison](https://github.com/raphaelmounirpro-creator/NetForge/actions/runs/46256432238) a réussi sur le commit publié 6601b6f. Elle a validé le build, les migrations PostgreSQL et les trois suites navigateur. La vérification locale de livraison a couvert 1 062 tests et 110 parcours Edge, dont le parcours xDSL relancé après correction du test.

Vérification locale du 29 novembre 2026 : `pnpm check` a réussi avec 1 046 tests, dont 57 tests API sur PostgreSQL. Deux parcours de compte ont vérifié les classes, le partage privé, l’édition et la fiche de galerie. Le parcours hors ligne a vérifié le cache public, le lien d’évitement au clavier et le calcul dans le worker. La suite Edge générale a réussi 94 parcours sur 96 au premier passage. Les deux assertions obsolètes sur les formats v42 et v43 ont été corrigées et les deux parcours concernés ont réussi à leur relance. La fermeture des serveurs Vite et des grappes PostgreSQL de test a nécessité une intervention locale.

## Phase 14 — Supervision et captures

Le propriétaire a demandé l’ouverture du lot 2 (« lot2 ») le 28 novembre 2026 après la vérification technique du lot Campus. Cette demande vaut validation de la phase 13 et autorisation de démarrer la phase 14.

Premier incrément : l’onglet Supervision montre l’état du lien simulé, les trames Ethernet et les octets comptés sur la fenêtre du journal, ainsi qu’une capture JSON limitée aux 200 dernières trames du lien. Le journal conserve au maximum 2 000 décisions. Le nombre de décisions hors de cette fenêtre est global et le nombre de trames hors de la capture ne concerne que les trames du lien présentes dans la fenêtre. L’export conserve le temps simulé en nanosecondes, les métadonnées et les unités modélisées. Les compteurs reflètent la fenêtre courante et peuvent diminuer lorsque des décisions sortent du journal.

Vérification : typage et 186 tests web, lint ciblé et quatre parcours Edge VLAN réussis. Le parcours de supervision a vérifié le contenu du JSON téléchargé sur le trunk. Vite a nécessité un arrêt manuel après les parcours.

Deuxième incrément : la supervision affiche le débit établi d’après le moteur, avec les deux sens pour le xDSL, et un débit moyen observé cumulé sur les deux sens. Ce débit divise les octets des décisions de transmission retenues par la durée simulée entre la première décision conservée et l’instant courant. Les flux Ethernet sont regroupés par MAC source, MAC destination et étiquette VLAN. La vue et le JSON retiennent les 20 premiers flux par volume et les 20 dernières alertes explicitement associées au lien. Les refus VLAN sur un port sont désormais rattachés au câble par le moteur.

Vérification du deuxième incrément : typage du moteur et du web, lint ciblé, 435 tests moteur, 188 tests web et quatre parcours Edge. Le parcours Campus a vérifié le refus du VLAN 10 dans les alertes du trunk. Vite a nécessité un arrêt manuel après les parcours.

Troisième incrément : l’onglet Calculateurs couvre les blocs IPv4 et IPv6, le VLSM par taille décroissante, la conversion d’entiers décimal/binaire/hexadécimal sans arrondi, l’inventaire IPv4 filtrable du projet et un budget optique simplifié. L’inventaire lit les configurations statiques et signale les adresses répétées, y compris dans des réseaux isolés. Il ne suit pas les baux DHCP. Le calcul optique reprend les pertes maximales du modèle NetForge pour la distribution, les connexions, les épissures et un coupleur, avec réserve modifiable. [Modèle optique](protocols/ftth-bilan-optique.md)

Les formes IPv6 en entrée suivent la [RFC 4291](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2), avec sortie hexadécimale abrégée selon les règles de compression de la [RFC 5952](https://www.rfc-editor.org/rfc/rfc5952.html#section-4). Pour IPv4, le /31 est présenté comme un bloc sans diffusion pour un lien point à point. [RFC 3021](https://www.rfc-editor.org/rfc/rfc3021.html)

Vérification du troisième incrément : typage, lint ciblé, 192 tests web et cinq parcours Edge réussis. Le parcours Calculateurs a vérifié les six outils. Vite a nécessité un arrêt manuel après les parcours.

Quatrième incrément : la supervision exporte un PCAP 2.4 Ethernet à la nanoseconde simulée. L’export garde les trames ARP et les échos ICMPv4, avec les étiquettes 802.1Q présentes dans le modèle. Il trie les trames par instant de départ, calcule les sommes de contrôle IPv4 et ICMP et représente par des zéros les données d’écho dont le modèle ne conserve que la longueur. Le fichier omet le FCS et les protocoles sans sérialisation. L’interface indique le nombre de trames exportables et le nombre de trames écartées dans la capture courante. Le JSON reste disponible pour les autres trames. [Format PCAP](https://datatracker.ietf.org/doc/draft-ietf-opsawg-pcap/) · [Types de liens IANA](https://www.iana.org/assignments/pcap)

Le parcours Edge a téléchargé une capture sur le trunk VLAN 10. Le lecteur indépendant libpcapng 0.19.7 a ouvert quatre enregistrements et reconnu la requête et la réponse ARP, puis la requête et la réponse ICMP. Les tests unitaires vérifient aussi les champs binaires, les sommes de contrôle, le tri et le comptage des exclusions. Les cinq parcours Edge ont réussi. Vite a nécessité un arrêt manuel après les parcours.

Le contrôle global `pnpm check` a réussi avec 1 034 tests, le lint, le typage et les builds. Après leur réussite, les tests API ont nécessité l’arrêt manuel de la grappe PostgreSQL de test pour permettre à la commande de terminer.

**Phase 14 terminée sur les critères de la feuille de route.** La phase 15 a été ouverte sur instruction du propriétaire le 29 novembre 2026.

## Phase 13 — Téléphonie et xDSL

**État : validée le 28 novembre 2026 à l’ouverture du lot 2.** Phase 12 validée par le propriétaire le 2026-11-21 (« lance la 13 »). Découpage et choix : D-088. Tranche 1 (lignes téléphoniques et xDSL estimé) terminée et vérifiée le 2026-11-21 ; choix : D-089. Tranche 2 (téléphonie analogique élémentaire) terminée et vérifiée le 2026-11-21 ; choix : D-090. Tranche 3 (SIP simplifié) terminée et vérifiée le 2026-11-21 ; choix : D-091. Tranche 4 (VLAN voix, QoS, congestion et score) terminée et vérifiée le 2026-11-21 ; choix : D-092.

### Périmètre retenu

La ligne « phase 13 » de la feuille de route (TEL-01, TEL-02 ; spécification §16 F, avec les câbles téléphoniques, téléphones IP et modems DSL de §16 A) couvre un module entier : elle est découpée (spécification §17). Exigences structurantes de la spécification :
- xDSL ADSL2+/VDSL2 **estimé, avec hypothèses affichées** ;
- téléphonie analogique **élémentaire** ;
- SIP **simplifié**, extensions, appels, VLAN voix, PoE, QoS, congestion ;
- score de qualité **explicitement simulé**.

- Dépend de : phase 7 (VLAN, DHCP), phase 11 (PoE), phase 12 (câble cuivre, défauts, profils).
- Inclus, dans l'ordre :
  1. **Lignes téléphoniques et xDSL estimé** :
     - câble téléphonique (paire, diamètre des conducteurs, longueur réelle) ;
     - DSLAM et modem DSL ;
     - débit synchronisé ADSL2+ ou VDSL2 estimé par le moteur d'après la ligne, hypothèses affichées ;
     - trafic Ethernet limité au débit synchronisé, dans chaque sens.
  2. **Téléphonie analogique élémentaire** :
     - poste analogique, filtre ADSL, central téléphonique simulé avec numéros ;
     - décroché, tonalité, numérotation, sonnerie, conversation, raccroché ;
     - occupé et numéro inconnu.
  3. **SIP simplifié** :
     - téléphone IP alimenté en PoE et IPBX ;
     - extensions et comptes, enregistrement, établissement et fin d'appel ;
     - messages SIP observables dans la trace.
  4. **VLAN voix, QoS, congestion et score de qualité** :
     - flux de voix (paquets RTP à cadence fixe) ;
     - VLAN voix et marquage DSCP, file prioritaire ;
     - générateur de trafic pour provoquer une congestion ;
     - retard, gigue et pertes mesurés, score de qualité calculé selon un modèle explicitement simulé.
- Exclus (restent dans la feuille de route) :
  - câble coaxial et modem câble (DOCSIS), à planifier avec l'accès opérateur ;
  - G.fast, vectoring, bonding ;
  - codecs autres que G.711 et G.729, vidéo, messagerie vocale, fax ;
  - signalisation téléphonique réelle (Q.931, SS7).
- Données : nouvelles versions du format (migrations explicites) ; aucune donnée personnelle (numéros et extensions fictifs).

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| Lignes et xDSL | Débit ADSL2+ ou VDSL2 estimé d'après la longueur et le diamètre de la ligne, décroissant avec la longueur, hypothèses et sources affichées ; ping à travers modem et DSLAM avec une sérialisation au débit synchronisé de chaque sens ; défaut de ligne (paire coupée) : pas de synchronisation, expliqué | atteint : `engine/xdsl.test.ts` (tableau source, interpolation, repères VDSL2, débit décroissant, sérialisation mesurée dans chaque sens, ligne mixte, ligne coupée, trop longue, deux modems), `project/dsl.test.ts`, `i18n/dsl.test.ts`, `fingerprint.test.ts`, `xdsl.spec.ts` ; [fiche](protocols/xdsl.md) |
| Téléphonie analogique | Appel entre deux postes analogiques par le central : tonalité, sonnerie, conversation, raccroché ; occupé et numéro inconnu expliqués ; voix et ADSL sur la même paire grâce au filtre | atteint : `engine/telephony.test.ts` (chemins à travers les filtres, appel complet, occupé, numéro non attribué, ligne sans poste, ping VDSL2 pendant la conversation, ligne coupée, sans numéro, filtre inversé, câble coupé pendant l'appel, refus), `project/telephony.test.ts`, `i18n/telephony.test.ts`, `telephony.spec.ts` ; [fiche](protocols/telephonie-analogique.md) |
| SIP | Téléphones IP alimentés en PoE, enregistrés sur l'IPBX ; appel entre deux extensions, messages SIP dans la trace ; extension inconnue ou téléphone non enregistré expliqués | atteint : `engine/sip.test.ts` (texte et taille des messages, enregistrement, 404 au REGISTER, retransmissions jusqu'à 32 s, PoE absent, câble coupé puis rétabli, appel complet, 404, 480, 486, CANCEL et 487, 408, refus, déterminisme), `project/sip.test.ts`, `i18n/sip.test.ts`, `sip.spec.ts` ; [fiche](protocols/sip.md) |
| VLAN voix et qualité | Voix dans son VLAN, marquage DSCP ; sous congestion, qualité dégradée sans priorité et préservée avec, score affiché comme simulé avec ses hypothèses | atteint : `engine/qos.test.ts` (modèle E sur valeurs calculées à la main, RTP marqué EF, SIP CS5, voix étiquetée VLAN 20 sur le trunk, arrêt au raccroché, congestion sans priorité puis avec, bornes du générateur), `project/qos.test.ts`, `i18n/qos.test.ts`, `qos.spec.ts` ; [fiche](protocols/voix-qualite.md) |

### Vérifications de la tranche VLAN voix, QoS et qualité (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 3 commitée (`bab2b40`), non poussée.
- Sources consultées le 2026-11-21 (texte source téléchargé) :
  - RFC 3550, 3551, 2474, 3246 et 4594 (rfc-editor.org) ;
  - recommandation UIT-T G.107 (06/2015, itu.int) ;
  - détail dans [protocols/voix-qualite.md](protocols/voix-qualite.md).
- Défauts trouvés et corrigés :
  - la file bornée rendait une tempête de diffusion stable (20 s de calcul au lieu d'une interruption rapide) : diffusions laissées sans limite, et suivi des départs en temps amorti constant (le filtrage à chaque trame devenait quadratique) ;
  - la priorité à la voix restait sans effet : une file « autres » pleine bloquait aussi la voix (une limite par file désormais) ;
  - le MOS de l'équation B-4 descendait sous 1 pour R < 6,5 : borné à 1, documenté ;
  - un paquet de voix arrivé avant l'ACK était ignoré : la mesure de l'appelé commence à sa réponse ;
  - par l'inspection visuelle : R2 passait sous la mini-carte (positions revues), et les paquets du générateur portaient l'étiquette « LOAD » au lieu de « UDP ».
- Performance du moteur (`pnpm perf:engine`, Node, médianes de 5, mesurée aussi sur un arbre de travail Git de `bab2b40`) : 8 pings, 90 pings et tempête dans le bruit de mesure de la version précédente (90 pings : 44,8 à 61,4 ms contre 42,7 à 47,8 ms ; tempête : 607 à 651 ms contre 607 à 614 ms).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **998 tests (projet 342, moteur 416, client 185, API 53, contrats 2)** ;
  - paquet principal 2 017,91 kB (564,81 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge npx playwright test --config e2e/playwright.config.ts --workers=2` (dans `apps/web`), trois séries complètes :
  - première série interrompue : le serveur Vite s'est arrêté faute de mémoire du poste (« Zone Allocation failed », 1,9 Go libres sur 15,9 avec d'autres applications ouvertes), 52 échecs en cascade ;
  - deuxième : 87 sur 89 ; `sip.spec.ts` vérifiait une ligne du journal devenue trop ancienne une fois la voix RTP émise (assertion remplacée par le rapport de qualité), `domains.spec.ts` attendait le moteur encore en chargement après 5 s (passe seul) ;
  - troisième : **89 parcours sur 89** réussis, dont les 2 de `qos.spec.ts`.
- Inspection visuelle réelle (Edge, 1 440 px) : qualité de la voix reçue dans le panneau « Téléphone » (250 paquets sur 250, R = 93,2, MOS 4,41 avec priorité), générateur de trafic, case « Priorité à la voix », compteur de décisions masquées du journal (125 395 sur une congestion de 8 s, affichage borné à 2 000).
- Format **v42**, catalogue **16**, moteur **0.39.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche SIP simplifié (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 2 commitée (`68db128`), non poussée.
- Sources consultées le 2026-11-21 (texte source téléchargé) :
  - RFC 3261 (rfc-editor.org) ;
  - pages Wikipédia en anglais : « Session Initiation Protocol », « List of SIP response codes », « VoIP phone », « IP PBX » ;
  - détail dans [protocols/sip.md](protocols/sip.md).
- Défauts trouvés et corrigés :
  - par le parcours navigateur : les traces SIP étaient rangées dans la catégorie « Commandes » du journal, au lieu de « Téléphonie » (test ajouté) ;
  - par l'inspection visuelle : la taille d'un message SIP était libellée « FCS compris », et le panneau commun s'intitulait encore « Téléphone analogique » ; l'IPBX du scénario sortait du canevas (positions revues).
- Test du client « aucune fonction construite depuis une chaîne » : il a dépassé une fois le délai de 5 s à l'import à froid, en série complète ; il passe seul en 0,8 s et dans les séries suivantes. Délai porté à 15 s, raison en commentaire.
- `pnpm check` :
  - une première passe interrompue par un plantage du processus `tsc` de l'API (code Windows 0xC0000409), sans erreur de type ; le typage de l'API seul et la passe suivante complète réussissent ;
  - lint, typecheck et builds ;
  - **985 tests (projet 339, moteur 410, client 181, API 53, contrats 2)** ;
  - paquet principal 1 997,37 kB (558,73 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge npx playwright test --config e2e/playwright.config.ts --workers=2` (dans `apps/web`) : **87 parcours sur 87** réussis en série complète, dont les 2 de `sip.spec.ts`.
- Inspection visuelle réelle (Edge, 1 440 px) : panneau « Téléphone » d'un téléphone IP (extension, enregistrement, correspondant), couche « Message SIP » de l'inspecteur (INVITE, Via, From, To, Call-ID, CSeq, Contact, SDP), symboles du téléphone IP et de l'IPBX.
- Format **v41**, catalogue **16**, moteur **0.38.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche téléphonie analogique (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 1 commitée (`feb2934`), non poussée.
- Sources consultées le 2026-11-21 (texte source téléchargé) :
  - pages Wikipédia en français : « Filtre ADSL », « Code DTMF », « Tonalité d'invitation à numéroter », « Tonalité de retour d'appel », « Tonalité d'occupation », « Tonalité d'information spéciale », « Plan de numérotation en France » ;
  - pages Wikipédia en anglais : « Plain old telephone service », « On- and off-hook » ;
  - détail dans [protocols/telephonie-analogique.md](protocols/telephonie-analogique.md).
- Défaut de documentation corrigé : la fiche [xdsl.md](protocols/xdsl.md) de la tranche 1 contenait des accents graves échappés (code affiché sans mise en forme).
- Défaut trouvé par l'inspection visuelle et corrigé : dans le scénario de référence, le lien vertical SRV–DSLAM1 faisait chevaucher l'étiquette du port et le nom du DSLAM ; positions revues.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **965 tests (projet 333, moteur 400, client 177, API 53, contrats 2)** ;
  - paquet principal 1 958,76 kB (548,67 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge npx playwright test --config e2e/playwright.config.ts --workers=2` (dans `apps/web`) : **85 parcours sur 85** réussis en série complète, dont les 2 de `telephony.spec.ts`.
- Inspection visuelle réelle (Edge, 1 440 px) : panneau « Téléphone analogique » (état, boutons, numéro), voyants « ☎ » des câbles vocaux, symboles du poste, du filtre et du central, catégorie « Téléphonie » du journal.
- Format **v40**, catalogue **15**, moteur **0.37.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche lignes téléphoniques et xDSL (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : phase 12 validée, plan de la phase 13 commité (`ae4bb64`), non poussé.
- Sources consultées le 2026-11-21 (texte source téléchargé) : pages Wikipédia « ADSL » et « VDSL2 » (français), « G.992.5 » (anglais) ; détail dans [protocols/xdsl.md](protocols/xdsl.md).
- Deux défauts trouvés par le parcours navigateur et corrigés :
  - la liste des câbles n'écrivait pas les débits d'une ligne synchronisée (seulement les anomalies) ;
  - rétablir une ligne coupée ne rendait pas la simulation périmée (empreinte sans la ligne coupée, test ajouté).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **938 tests (projet 325, moteur 390, client 168, API 53, contrats 2)** ;
  - paquet principal 1 922,31 kB (537,87 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e --workers=2` : **83 parcours sur 83** réussis en série complète, dont les 2 de `xdsl.spec.ts`.
- Inspection visuelle réelle (Edge, 1 440 px) : synchronisation au journal, état physique de la ligne au panneau d'exécution, longueur de la ligne sur le schéma ; voyant raccourci après inspection (« 6/0,3M » au lieu de « 6,0/0,3M », qui débordait sur les symboles).
- Format **v39**, catalogue **14**, moteur **0.36.0**, correcteur **v15**, exercices **v5**.

## Phase 12 — Cuivre et câblage physique : validée par le propriétaire (2026-11-21)

**État : terminée et vérifiée le 2026-11-21, validée par le propriétaire le 2026-11-21 (« lance la 13 »).** Phase 11 validée par le propriétaire le 2026-11-20 (« lance la 12 »). Tranche 1 (câbles cuivre et couche physique) terminée et vérifiée le 2026-11-20 ; découpage et choix : D-083. Tranche 2 (défauts de paires et testeur) terminée et vérifiée le 2026-11-21, valeurs du testeur selon un modèle pédagogique NetForge (choix du propriétaire, « 2 modèle pédagogique ») ; choix : D-084. Tranche 3 (panneaux, prises, étiquetage et brassage) terminée et vérifiée le 2026-11-21 ; choix : D-085. Tranche 4 (vue physique) terminée et vérifiée le 2026-11-21 ; choix : D-086. Tranche 5 (modules SFP et fibre Ethernet) terminée et vérifiée le 2026-11-21 ; choix : D-087. Toutes les tranches sont livrées et tous les critères d'acceptation atteints ; non poussée sur GitHub (Git Credential Manager ne peut pas ouvrir sa fenêtre depuis la session : push à lancer par le propriétaire), non déployée.

### Périmètre retenu

La ligne « phase 12 » de la feuille de route (A-EQ-02 à A-EQ-04, CU-01, CU-02 ; spécification §16 A et F) couvre un module entier : elle est découpée (spécification §17). Exigences structurantes de la spécification :
- le comportement du lien dépend d'un profil explicite (port, câble), sans panne aléatoire universelle au-delà d'un seuil ;
- la position d'un symbole en vue logique ne détermine jamais une longueur ;
- le testeur de câble est pédagogique : verdicts selon les profils effectivement modélisés, valeurs et hypothèses affichées, jamais présenté comme une certification.

- Dépend de : phase 3 (moteur, liens), phase 4 (connectique), phase 11 (PoE, switch géré).
- Inclus, dans l'ordre :
  1. **Câbles cuivre et couche physique** :
     - propriétés d'un câble cuivre : catégorie (5e, 6, 6A, 7, 7A), blindage, brochage de chaque extrémité (T568A, T568B : câble droit ou croisé), longueur réelle saisie ;
     - profil de port par modèle : débits, MDI ou MDI-X, croisement automatique (auto-MDIX) ;
     - établissement du lien et débit calculés par le moteur à partir du câble et des deux profils (catégorie et longueur exigées par chaque débit) ;
     - choix automatique du câble à la création d'un lien ;
     - voyants de ports (lien, débit) ;
     - modèles qui rendent ces règles observables : poste et switch 10/100 sans croisement automatique, switch à ports 10GBASE-T.
  2. **Défauts de paires et testeur de câble** :
     - pannes de paires injectées par le formateur (paire ouverte, court-circuit, paire inversée, paires croisées, paire dédoublée), avec position ;
     - effet sur le lien selon le profil (paires utilisées par chaque débit, repli de débit si le profil le prévoit) ;
     - testeur : schéma de câblage, longueur et distance au défaut, atténuation, NEXT et return loss pédagogiques, verdict selon le profil de test choisi.
  3. **Panneaux, prises, étiquetage et brassage** :
     - panneau de brassage et prise murale passifs ;
     - lien Ethernet de bout en bout à travers eux (lien permanent et cordons formant un canal) ;
     - mesure du lien permanent ou du canal ;
     - étiquettes des ports et des câbles.
  4. **Vue physique** :
     - emplacements ville → bâtiment → étage → local → baie (unités) ;
     - placement des équipements dans les baies, brassage visible ;
     - longueurs issues des câbles, indépendantes de la vue logique.
  5. **Modules et fibre Ethernet** :
     - switch à emplacements SFP, modules cuivre et optiques (multimode, monomode) ;
     - remplacement à chaud selon le profil du module ;
     - fibre multimode pour les liens Ethernet optiques ;
     - incompatibilités module/fibre observables.
- Exclus (restent dans la feuille de route) :
  - câbles coaxiaux et téléphoniques (phase 13, avec la téléphonie et le xDSL) ;
  - liaisons série et câble console (à planifier avec l'accès local aux équipements) ;
  - certification réelle, diaphonie exogène, réglage du coefficient de vitesse de propagation ;
  - débits 2,5G et 5GBASE-T, Ethernet sur une paire ;
  - exports du brassage et métré (phase 15).
- Données : nouvelles versions du format (migrations explicites : les liens cuivre existants reçoivent un câble par défaut et gardent leur comportement) ; aucune donnée personnelle.

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| Câbles et couche physique | Câble droit entre deux ports de même type sans croisement automatique : aucun lien ; câble croisé : lien établi ; croisement automatique d'un côté : lien établi avec les deux câbles. Débit négocié = plus haut débit commun permis par la catégorie et la longueur (10GBASE-T : catégorie 6 jusqu'à 55 m, 6A et plus jusqu'à 100 m) ; au-delà, comportement du profil affiché. Projets existants inchangés après migration | atteint : `engine/phy.test.ts` (croisement, PC-100 en direct, auto-MDIX d'un côté, 10GBASE-T selon catégorie et longueur avec débits mesurés sur la trace, au-delà de 100 m selon le profil, coût STP, coupure, projets existants sans trace nouvelle), `project/copper.test.ts` (choix automatique, refus, console équivalente, migration v33 → v34), `i18n/simulation.test.ts`, `copper.spec.ts` ; [fiche](protocols/cuivre.md) |
| Défauts et testeur | Chaque défaut de paire détecté par le testeur avec sa position ; effet sur le lien conforme au profil ; verdict expliqué, mention « pas une certification » | atteint : `engine/cabling.test.ts` (réflectométrie et schéma de câblage depuis chaque extrémité, effet de chaque défaut selon le profil avec repli mesuré sur la trace, PoE, verdicts et mesures recalculés, diagnostic du port), `project/cable-faults.test.ts` (paramètres, refus, doublons, migration v34 → v35, `cable-test`), `i18n/cabling.test.ts`, `fingerprint.test.ts`, `cabling.spec.ts` ; [fiche](protocols/cuivre.md) |
| Panneaux et brassage | Ping de bout en bout à travers prise, lien permanent, panneau et cordon ; mesure du lien permanent et du canal ; étiquettes visibles | atteint : `engine/patching.test.ts` (canal de bout en bout, ping et débit mesuré, coupure d'un câble de la chaîne, longueur du canal, défaut du lien permanent localisé depuis chaque port, lien permanent croisé, mesure du lien permanent et du canal), `project/patching.test.ts` (modèles, raccordement automatique, chaîne, boucle à travers un panneau, étiquettes, migration v35 → v36), `i18n/cabling.test.ts`, `patching.spec.ts` ; [fiche](protocols/cuivre.md) |
| Vue physique | Équipement placé dans une baie ; longueur d'un câble inchangée quand on déplace les symboles en vue logique | atteint : `project/physical.test.ts` (lieux, baie, placements, refus, longueur indépendante du symbole et du placement, migration v36 → v37), `physical/format.test.ts`, `physical.spec.ts` (placement en baie et dans le local, élévation, brassage, longueurs inchangées après déplacement au clavier du symbole) ; [fiche](protocols/cuivre.md) |
| Modules | Module optique incompatible avec la fibre : aucun lien, explication ; remplacement à chaud selon le profil | atteint : `engine/modules.test.ts` (lien optique et débit mesuré, incompatibilités fibre/module/portée expliquées, portées par type de fibre, SFP-T, remplacement à chaud sur S-24S, refus sur R-300), `project/modules.test.ts` (support effectif, raccordement, refus, multimode refusé en FTTH, migration v37 → v38), `i18n/cabling.test.ts`, `fingerprint.test.ts`, `modules.spec.ts` ; [fiche](protocols/cuivre.md) |

## Phase 11 — Cloud Manager simulé : validée par le propriétaire (2026-11-20)

**État : terminée et vérifiée le 2026-11-16, validée par le propriétaire le 2026-11-20 (« lance la 12 »).** Phase 10 validée par le propriétaire le 2026-11-15 (« lance la 11 »). Toutes les tranches sont livrées et vérifiées les 2026-11-15 et 16 : 1 (plan de gestion et adoption), 2 (Wi-Fi pédagogique), 3a (état des ports et PoE), 3b (politiques de groupe et trafic par client), 4a (micrologiciels, alertes, journal), 4b (diagnostic et rôles), 5a (modèles, carte et topologie des sites) et 5b (VPN intersites automatique). Tous les critères d'acceptation du tableau sont atteints. Poussée sur GitHub le 2026-11-20 (« oui push github ») et déployée en production le même jour (« lance la 12 et push vercel et github ») avec les phases 10 et 11 : voir ci-dessous.

### Déploiement (2026-11-20, Windows 11, Vercel CLI 65.7.0, Edge 157)

- Demande du propriétaire : « lance la 12 et push vercel et github ». Dernier déploiement en production : phase 9 (2026-11-14) ; les phases 10 et 11 sont publiées ensemble, depuis `aa961fa` (code identique à `67af260`).
- CLI Vercel déconnectée au départ : connexion approuvée par le propriétaire (code d'appareil), dépôt toujours relié au projet `netforge` existant.
- Prévisualisation puis production : build réussi, « No pending migrations to apply » (aucune migration de base depuis la phase 6), `/api/health/ready` → 200 (base « up »), en-têtes de sécurité inchangés (politique de contenu, HSTS, X-Frame-Options, nosniff, Referrer-Policy), route privée → 401 sans session, bundle servi identique au build local (`index-CD6-2ive.js`).
- Contrôle en production dans Edge (configuration Playwright hors dépôt pointant sur https://netforge-amber.vercel.app ; projets importés dans le stockage local, rien d'écrit côté serveur) : **27 parcours** des phases 10 et 11 réussis (applications, pare-feu, NAT, profils de sécurité, SD-WAN, VPN, accès distant, HA, pare-feux logiques, Cloud Manager, Wi-Fi) ; projets Wi-Fi, plusieurs sites et pare-feu simulés puis ouverts dans le Cloud Manager sans erreur de console ni violation de la politique de contenu ; Cloud Manager à 360 px sans défilement horizontal.
- Un premier passage du contrôle de politique de contenu a échoué par délai sur le projet pare-feu : défaut du script de contrôle (il attendait le bouton « Terminer les échanges », désactivé à juste titre faute d'échange en attente), corrigé en lançant d'abord un ping ; nouveau passage : 4 contrôles réussis.
- Parcours connecté non rejoué en production (pas de compte de test sans boîte de courrier lisible) ; vérifié localement par `pnpm test:e2e:accounts` pendant la phase 11.

### Périmètre retenu

La ligne « phase 11 » de la feuille de route (CM-01 à CM-03 ; spécification §16 D) couvre un module entier : elle est découpée (spécification §17). Exigence structurante de la spécification : le cloud de gestion fait partie du réseau simulé. Les équipements gérés le joignent par le réseau simulé (adresse, passerelle, NAT, politiques de pare-feu) ; l'interface distingue la connectivité du navigateur, la disponibilité de l'application et la connectivité simulée d'un équipement ; la perte du contrôleur n'arrête pas un plan de données déjà configuré.

- Dépend de : phase 10 (pare-feu, NAT, VPN), phase 7 (VLAN, DHCP, DNS), phase 6 (exercices).
- Inclus, dans l'ordre :
  1. **Plan de gestion et adoption** : contrôleur de gestion simulé (équipement sur le réseau) ; switch géré avec interface de gestion intégrée (DHCP ou adresse fixe) et numéro de série ; organisation, sites et inventaire dans le projet ; revendication par numéro de série ; canal de gestion simulé ; adoption, état en ligne ou hors ligne, adresse publique vue par le contrôleur ; configuration des ports définie dans le Cloud Manager, appliquée par l'équipement à l'exécution, sans configuration locale ; perte du contrôleur sans arrêt du plan de données ; vue « Cloud Manager ».
  2. **Wi-Fi pédagogique** : point d'accès géré ; postes sans fil associés à un SSID (sans modèle radio) ; SSID ouvert, WPA2 et WPA3 personnels (phrase comparée, aucune cryptographie), 802.1X pédagogique (identifiants vérifiés par le contrôleur) ; VLAN par SSID ; portail captif ; liste des clients MAC, IP et SSID.
  3. **Ports, PoE et politiques de groupe**, découpée (D-077) :
     - 3a : gestion des ports (activation, VLAN, PoE) ; budget PoE (point d'accès alimenté par le switch) ;
     - 3b : politiques de groupe (catégories de sites bloquées, limite de débit pédagogique) ; catégories de trafic simulées par client.
  4. **Exploitation**, découpée (D-079) :
     - 4a : alertes ; journal des événements ; mises à jour fictives (version, redémarrage) ;
     - 4b : outils de diagnostic (ping depuis l'équipement, état des ports) ; rôles (administration, lecture seule) dans le Cloud Manager du projet.
  5. **Plusieurs sites**, découpée (D-081) :
     - 5a : modèles de configuration appliqués à plusieurs sites ; carte schématique des sites (sans service de cartes externe) ; topologie d'un site ;
     - 5b : VPN intersites établi automatiquement entre les pare-feux des sites.
- Exclus (restent dans la feuille de route) : propagation radio, puissance, canaux et itinérance ; cryptographie réelle (WPA, 802.1X, TLS) ; service cloud réel, compte ou API externes (tout reste local au projet) ; fonds de carte externes ; micrologiciels réels ; rôles liés aux comptes réels (phase 17).
- Données : aucune donnée personnelle ; numéros de série, organisation, sites, SSID et identifiants 802.1X fictifs, stockés dans le projet (nouvelles versions du format, migrations explicites) ; aucun secret réel (phrases et identifiants pédagogiques signalés comme tels).

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| Adoption | Un switch revendiqué par son numéro de série et joignant le contrôleur est adopté et applique la configuration de ports du Cloud Manager sans configuration locale ; non revendiqué, il reste en attente ; perte du contrôleur : plan de données inchangé, équipement hors ligne après le délai ; navigateur, application et connectivité simulée distingués | atteint : `engine/cloud-manager.test.ts` (adoption à travers le NAT, adresse publique vue, VLAN appliqué au plan de données, non revendiqué, DHCP, perte et retour du contrôleur avec plan de données conservé, canal bloqué par un pare-feu, déterminisme), `project/cloud.test.ts`, `i18n/simulation.test.ts`, `cloud.spec.ts` (vue Cloud Manager avec les trois états, adoption, effet sur le ping) ; [fiche](protocols/cloud-manager.md) |
| Wi-Fi | Association selon la sécurité du SSID (phrase ou identifiants faux refusés), VLAN par SSID, portail captif bloquant avant acceptation, liste des clients cohérente avec le moteur | atteint : `engine/wifi.test.ts` (SSID reçus à l'adoption sans phrase transmise, point d'accès non revendiqué, WPA2 juste et faux, bail et ping dans le VLAN du SSID, relais entre portables, 802.1X accepté, refusé et contrôleur injoignable à 5 s, portail captif, dissociation, point d'accès le plus proche), `project/wifi.test.ts`, `i18n/simulation.test.ts`, `fingerprint.test.ts`, `wifi.spec.ts` (association au formulaire, clients du point d'accès et du Cloud Manager, 802.1X refusé et portail captif à la console) ; [fiche](protocols/wifi.md) |
| PoE et ports | Point d'accès sans budget PoE non démarré ; port désactivé observable | atteint : `engine/poe.test.ts` (budget épuisé, AP éteint invisible du contrôleur, câble coupé puis rétabli sans reprise de puissance, PoE coupé et port désactivé appliqués à l'adoption, switch sans PoE), `project/poe.test.ts`, `i18n/simulation.test.ts`, `wifi.spec.ts` (PoE coupé au formulaire, point d'accès éteint) ; [fiche](protocols/cloud-manager.md) |
| Politiques | Politique de groupe bloquant une catégorie ; limite de débit observable ; trafic par catégorie et par client | atteint : `engine/wifi-policy.test.ts` (page 403 du point d'accès en HTTP, réinitialisation en HTTPS, serveur jamais atteint, SSID sans politique, sérialisation à 10 Mb/s contre 300, trafic classé et rapporté au contrôleur), `project/policy.test.ts`, `i18n/simulation.test.ts`, `wifi.spec.ts` (blocage à la console, trafic du client, politique créée et refusée au formulaire) ; [fiche](protocols/wifi.md) |
| Exploitation | Alerte à la perte d'un équipement ; mise à jour fictive observable (redémarrage, hors ligne pendant ce temps) | atteint : `engine/cloud-operations.test.ts` (mise à jour d'AP1 et de SW1 : téléchargement en service, redémarrage hors service, réseau et PoE coupés, alertes, journal, retour avec la nouvelle version ; alerte à la perte et levée), `project/firmware.test.ts`, `i18n/simulation.test.ts`, `wifi.spec.ts` (version cible au formulaire, journal, alerte en lecture accélérée) ; [fiche](protocols/cloud-manager.md) |
| Diagnostic et rôles | Ping depuis un équipement géré et état de ses ports dans le Cloud Manager ; rôle en lecture seule sans modification possible | atteint : `engine/cloud-operations.test.ts` (ping depuis SW1 et le contrôleur, refus pour un routeur, ports rapportés), `project/operators.test.ts` (règle d'édition, dernier administrateur, console), `wifi.spec.ts` (formulaires désactivés en lecture seule, ping depuis SW1 et ports dans le Cloud Manager) ; [fiche](protocols/cloud-manager.md) |
| Plusieurs sites | Modèle appliqué à deux sites ; carte et topologie cohérentes | atteint : `engine/cloud-sites.test.ts` (SSID du modèle diffusés dans deux sites, association), `project/templates.test.ts`, `wifi.spec.ts` (modèle créé et lié, carte et topologie, état en ligne après simulation) ; [fiche](protocols/cloud-manager.md) |
| VPN intersites | VPN intersites établi automatiquement entre les pare-feux des sites et traversé | atteint : `engine/cloud-sites.test.ts` (tunnels établis seuls, ping par ESP sans NAT, politiques automatiques, hors maillage injoignable), `project/site-vpn.test.ts`, `cloud.spec.ts` (ping traversant le tunnel, état « établi » dans le Cloud Manager et sur la carte) ; [fiche](protocols/cloud-manager.md) |

### Vérifications de la tranche modules SFP et fibre Ethernet (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 4 commitée (`78a7f69`), non poussée.
- Sources consultées le 2026-11-21 (texte source téléchargé) : pages Wikipédia « Gigabit Ethernet », « Small Form-factor Pluggable », « Multi-mode optical fiber » ; « 10 Gigabit Ethernet » consultée le 2026-11-20 ; détail dans [protocols/cuivre.md](protocols/cuivre.md).
- Défaut trouvé par le parcours navigateur et corrigé : changer la fibre d'un lien Ethernet optique ne rendait pas la simulation périmée (empreinte sans les fibres) ; l'empreinte inclut désormais les fibres entre équipements Ethernet (test).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **926 tests (projet 321, moteur 385, client 165, API 53, contrats 2)** ;
  - paquet principal 1 904,25 kB (532,69 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e --workers=2` : **80 parcours sur 81** réussis en série complète, dont les 2 de `modules.spec.ts` ; l'échec, le tout premier parcours (`apps.spec.ts`), attendait la page des projets au démarrage à froid du serveur de développement ; relancé : **2 parcours sur 2**.
- Inspection visuelle réelle (Edge, 1 440 px) : modules d'un emplacement dans les propriétés, section « Modules » du panneau d'exécution (S-24S : remplacement ; R-300 : explication), ping de bout en bout par la fibre ; titre de la section harmonisé avec les autres après inspection.
- Format **v38**, catalogue **13**, moteur **0.35.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche vue physique (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 3 commitée (`dd5d6a2`), non poussée.
- Tests du format : versions codées en dur remplacées par `CATALOG_VERSION` et `CURRENT_SCHEMA_VERSION` là où le test vérifie la version courante (elles changeaient à chaque tranche).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **913 tests (projet 317, moteur 379, client 162, API 53, contrats 2)** ;
  - paquet principal 1 891,21 kB (529,00 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e --workers=2` : **79 parcours sur 79** réussis en série complète, dont celui de `physical.spec.ts`.
- Inspection visuelle réelle (Edge, 1 440 px) : arborescence, élévation de la baie (U1 et U2 occupées, U3 à U42 regroupées), brassage avec étiquettes et longueurs, placement. Deux défauts corrigés après inspection :
  - le placement proposé était « Non placé » pour un équipement déjà placé (un clic l'aurait retiré) ;
  - l'élévation de 42 lignes repoussait les équipements hors de l'écran.
- Format **v37**, catalogue **12**, moteur **0.34.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche panneaux, prises, étiquetage et brassage (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 2 commitée (`5199fe4`), non poussée.
- Sources consultées le 2026-11-20 (texte source téléchargé) : pages Wikipédia « ANSI/TIA-568 » (90 m de câble installé, 100 m cordons compris, cordon de 5 m au plus), « Category 6 cable » (lien permanent de 90 m entre panneau et prise, 10 m de cordons) et « Category 5 cable » ; détail dans [protocols/cuivre.md](protocols/cuivre.md).
- Les 372 tests du moteur antérieurs passent sans modification : un câble direct forme toujours un lien qui porte son identifiant. Nouveau scénario de référence `patchingScenario` et projet `patching.nfg.json` des parcours navigateur.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **908 tests (projet 313, moteur 379, client 161, API 53, contrats 2)** ;
  - paquet principal 1 870,16 kB (523,55 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e --workers=2` : série complète à 2 navigateurs, **77 parcours sur 78** réussis, dont les 2 de `patching.spec.ts`. L'échec : `simulation.spec.ts` (boucle de commutation), qui attend 5 s la détection d'une tempête ; il réussit seul, et la tempête varie de 470 à 820 ms d'un essai à l'autre selon la charge du poste, avant comme après la phase 12. Une première série avait révélé deux vrais défauts, corrigés : un second bouton « Appliquer » dans le groupe de chaque port (formulaire d'étiquette, désormais « Étiqueter ») et les versions du format codées en dur (`editor.spec.ts` 35 → 36, `lab.spec.ts` 36 → 37). Après les derniers changements, les 8 fichiers concernés relancés avec un navigateur : **25 parcours sur 25**.
- Inspection visuelle réelle (Edge, 1 440 px) :
  - pictogrammes du panneau et de la prise ;
  - étiquettes du câble (« B2-07 · Cat 6 · 85 m ») et des ports (« p1·B1-12 ») sur le schéma ;
  - panneau ajouté depuis la palette, ports passifs décrits dans ses propriétés.
- Performance du moteur (Node, 100 équipements, création de la simulation, médiane de 7, mesurée sur des arbres de travail Git de chaque version) : 3,4 ms avant la phase 12, 8,6 ms après la tranche 2, 17,3 ms en cours de tranche 3 (recherche de chaîne réindexant le document pour chaque câble, trajets de paires recalculés) ; **5,2 ms** après mise en cache de l'index du document et des trajets.
- Format **v36**, catalogue **11**, moteur **0.34.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche défauts de paires et testeur (2026-11-21, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 1 commitée (`9b9fec3`), non poussée.
- Choix du propriétaire (2026-11-21) : modèle pédagogique aux valeurs affichées pour atténuation, NEXT et return loss, plutôt que les limites de la norme (IEEE 802.3 derrière un compte, TIA et ISO payantes).
- Sources consultées le 2026-11-20 (texte source téléchargé), détail dans [protocols/cuivre.md](protocols/cuivre.md) :
  - pages Wikipédia « Medium-dependent interface », « Ethernet crossover cable », « ANSI/TIA-568 », « Ethernet over twisted pair », « Cable tester », « Time-domain reflectometer » ;
  - documentation ethtool du noyau Linux (codes du test de câble, repli de débit).
- Les 357 tests du moteur antérieurs passent sans modification : sans défaut, la couche physique est celle de la tranche 1. Nouveau scénario de référence `cableFaultScenario` et projet `cable-faults.nfg.json` des parcours navigateur.
- Défaut trouvé par le parcours navigateur et corrigé : retirer un défaut cuivre ne proposait pas de réinitialiser la simulation (empreinte du réseau sans les pannes) ; l'empreinte inclut désormais les défauts cuivre (test).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **894 tests (projet 307, moteur 372, client 160, API 53, contrats 2)** ;
  - paquet principal 1 856,79 kB (519,37 kB gzip).
- Parcours navigateur : `E2E_PORT=5180 PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e --workers=2` : **74 parcours sur 76** réussis en série complète, dont les 2 de `cabling.spec.ts` et les 2 de `copper.spec.ts`. Les 2 échecs venaient de versions du format codées en dur (`editor.spec.ts` : 34 → 35 ; `lab.spec.ts` : version future 35 → 36) ; corrigés, leurs deux fichiers relancés : **10 parcours sur 10**. Le port 5173 était occupé par le serveur de développement d'un autre projet local, d'où la variable `E2E_PORT` ajoutée à la configuration (5173 par défaut).
- Inspection visuelle réelle (Edge, 1 440 px) :
  - vue Câblage : liste des câbles avec catégorie, blindage, longueur et nombre de défauts, câble choisi surligné sur le schéma ;
  - testeur : verdict avec symbole, constats en clair, contrôles, schéma de câblage, réflectométrie, hypothèses ;
  - tableau des contrôles resserré après inspection (valeurs sur une ligne).
- Format **v35**, catalogue **10**, moteur **0.33.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche câbles cuivre et couche physique (2026-11-20, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : phase 11 validée, déployée et commitée (`6285675`).
- Sources consultées le 2026-11-20 : pages Wikipédia « Medium-dependent interface », « ANSI/TIA-568 », « Ethernet over twisted pair », « Category 6 cable », « ISO/IEC 11801 » (texte source téléchargé) ; normes IEEE, TIA et ISO non consultées (payantes ou derrière un compte) ; détail dans [protocols/cuivre.md](protocols/cuivre.md).
- Les 349 tests du moteur antérieurs passent sans modification (couche physique « ok » à 1 Gb/s pour tous les projets existants) ; nouveau scénario de référence `copperScenario` et projet `copper.nfg.json` des parcours navigateur.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **866 tests (format 301, moteur 357, interface 153, API 53, contrats 2)** ;
  - bundle JS 1 819,60 kB (509,08 kB compressé).
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e --workers=2` : **74 parcours** réussis, dont les 2 de `copper.spec.ts`. Deux passages avec le nombre de processus par défaut ont donné 4 puis 5 échecs, différents d'un passage à l'autre, tous au premier chargement de la simulation (délai de 5 s dépassé) pendant qu'un jeu occupait le processeur du poste ; chacun réussit seul, et la série complète réussit à 2 processus.
- Inspection visuelle réelle (Edge, 1 440 px) : voyants des ports (vert, ambre, débit écrit), catégorie et longueur des câbles, état physique du câble sélectionné.
- Format **v34**, catalogue **9**, moteur **0.32.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche VPN intersites automatique (2026-11-16, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 5a commitée (`07d4d31`).
- Aucune source nouvelle : tunnels et politiques du VPN de la phase 10 ([pare-feu.md](protocols/pare-feu.md)) ; choix documentés (D-082).
- Les 347 tests du moteur antérieurs passent sans modification ; nouveau scénario de référence `multiSiteScenario` et projet `multi-site.nfg.json` des parcours navigateur.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **847 tests : format 293, moteur 349, interface 150, contrats 2, API 53 sur PostgreSQL réel** ;
  - bundle principal 1 801 kB (504 kB gzip), Worker 475 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **72 parcours** réussis, dont les 3 de `cloud.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : carte des sites (états, lignes VPN), section « VPN intersites ».
- Format **v33**, catalogue **8**, moteur **0.31.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche modèles, carte et topologie des sites (2026-11-16, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 4b commitée (`746caaf`).
- Aucune source : choix NetForge documentés (D-081) ; carte sans service externe.
- Les 345 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **841 tests : format 290, moteur 347, interface 149, contrats 2, API 53 sur PostgreSQL réel** ;
  - bundle principal 1 792 kB (502 kB gzip), Worker 472 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **71 parcours** réussis, dont les 7 de `wifi.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : textes de la carte et de la topologie d'abord trop petits (environ 8 px), agrandis.
- Format **v32**, catalogue **8**, moteur **0.30.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche diagnostic et rôles (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 4a commitée (`489561c`).
- Aucune source : choix NetForge documentés (D-080).
- Les 343 tests du moteur antérieurs passent, après une seule attente enrichie : la vue du contrôleur porte désormais les ports rapportés.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **836 tests : format 287, moteur 345, interface 149, contrats 2, API 53 sur PostgreSQL réel** ;
  - bundle principal 1 779 kB (499 kB gzip), Worker 469 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **70 parcours** réussis, dont les 6 de `wifi.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : opérateur actif en tête de la vue, formulaires désactivés en lecture seule.
- Défaut trouvé et corrigé : le résultat du diagnostic disparaissait en changeant de vue (identifiant du ping gardé dans l'état du composant) ; il est désormais lu dans la session de simulation.
- Format **v31**, catalogue **8**, moteur **0.29.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche micrologiciels, alertes et journal (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 3b commitée (`8f28fe9`).
- Aucune source : micrologiciels, durées et alertes sont des choix NetForge documentés (D-079).
- Aucune modification de comportement sans version cible : les 340 tests du moteur antérieurs passent, après une seule attente enrichie (la vue du contrôleur porte désormais le micrologiciel annoncé et la version cible).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **830 tests : format 283, moteur 343, interface 149, contrats 2, API 53 sur PostgreSQL réel** ;
  - bundle principal 1 770 kB (497 kB gzip), Worker 467 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **69 parcours** réussis, dont les 5 de `wifi.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : la section « Alertes », d'abord placée sous l'inventaire, est remontée sous l'organisation pour rester visible.
- Défauts trouvés et corrigés en route :
  - ordre de mise à jour journalisé deux fois : l'équipement se signale encore pendant son téléchargement ; le contrôleur retient désormais l'ordre donné ;
  - titre d'un test promettant une perte de clients que le test n'exerçait pas : titre corrigé.
- Format **v30**, catalogue **8**, moteur **0.28.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche politiques de groupe et trafic par client (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 3a commitée (`4b1d53a`).
- Aucune source nouvelle : catégories et page de blocage reprises du pare-feu de la phase 10 ([pare-feu.md](protocols/pare-feu.md)) ; limite et classement par catégorie documentés comme choix NetForge (D-078).
- Le scénario `wifiScenario` gagne un serveur web, un DNS et la politique « Lycee » sur Eleves. Les 336 tests du moteur antérieurs passent, après une seule attente enrichie : la liste exacte des clients porte désormais politique, limite et trafic.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **823 tests : format 280, moteur 340, interface 148, contrats 2, API 53 sur PostgreSQL réel** ;
  - bundle principal 1 758 kB (494 kB gzip), Worker 463 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **68 parcours** réussis, dont les 4 de `wifi.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : section « Politiques de groupe » du Cloud Manager (liste, formulaire, refus du retrait d'une politique utilisée).
- Défaut trouvé et corrigé : le statut d'une requête web bloquée disait « bloquée par un pare-feu », faux quand le point d'accès bloque ; libellé rendu neutre.
- Format **v29**, catalogue **7**, moteur **0.27.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche état des ports et PoE (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche Wi-Fi commitée (`ff1903d`).
- Référence consultée le 2026-11-15 : Wikipédia, « Power over Ethernet » (classes d'après IEEE 802.3-2018 table 33-9, non consultée directement). Budget de 60 W propre au modèle NetForge (D-077).
- Aucune modification de comportement sans source ni équipement PoE : les 331 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **814 tests : format 277, moteur 336, interface 146, contrats 2, API 53 sur PostgreSQL réel** ;
  - bundle principal 1 746 kB (491 kB gzip), Worker 457 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **67 parcours** réussis, dont les 3 de `wifi.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : point d'accès éteint (gestion « éteint », section PoE « Éteint : PoE coupé sur SW1 ge2 », aucun SSID), `show poe`.
- Défauts trouvés et corrigés en route :
  - une trame déjà en route (réponse du contrôleur) remettait « adopté » un point d'accès qui venait de s'éteindre : tout ce qui parvient à un équipement éteint est désormais perdu et expliqué (`poe.frame-lost`) ;
  - avertissement erroné « port d'accès » face aux sous-interfaces d'un routeur pour un switch géré dont le Cloud Manager configure le port en trunk (défaut de la tranche 1 ; test ajouté) ;
  - texte « ( W sur  W déjà réservés…) » pour un point d'accès sans budget, repéré dans un test qui le figeait : texte dédié ;
  - sélecteur d'un parcours rendu ambigu par le nouveau formulaire « État des ports » : nom exact.
- Format **v28**, catalogue **7**, moteur **0.26.0**, correcteur **v15**, exercices **v5**.

### Vérifications de la tranche Wi-Fi pédagogique (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche 1 commitée (`3e4aa88`).
- Références publiques consultées le 2026-11-15 : RFC 8952 (portail captif), RFC 3580 (rôles 802.1X), RFC 2865 (RADIUS). Les normes IEEE 802.11 et 802.1X, payantes, n'ont pas été consultées : seul leur vocabulaire est repris ([protocols/wifi.md](protocols/wifi.md), D-076).
- Aucune modification de comportement pour un document sans point d'accès ni portable : les 320 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **802 tests** : format 272, moteur 331, interface 144, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 728 kB (487 kB gzip), Worker 448 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **66 parcours** réussis, dont les 2 de `wifi.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15). Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : sections SSID, comptes 802.1X et clients Wi-Fi du Cloud Manager, formulaire Wi-Fi de la vue Simulation, propriétés du point d'accès.
- Défauts trouvés et corrigés en route :
  - l'empreinte qui signale une simulation périmée ignorait le Cloud Manager depuis la tranche 1 : une revendication ou un port modifié en cours de simulation ne demandait pas de réinitialisation (corrigé, test ajouté) ;
  - avertissement `link.wireless-port` attribué au mauvais équipement quand l'interface Wi-Fi était la seconde extrémité ;
  - propriétés d'un point d'accès décrites comme celles d'un « commutateur de niveau 2 » ;
  - chemin de désauthentification sur changement de SSID écrit puis retiré : il ne peut pas se produire, la configuration étant figée pendant une exécution ;
  - liste des clients du Cloud Manager en retard d'un rendez-vous (10 s) : le point d'accès se signale désormais dès qu'un client s'associe, part ou obtient une adresse.
- Format **v27**, catalogue **6**, moteur **0.25.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/wifi.md](protocols/wifi.md) et D-076.
  - Ni radio, ni cryptographie ; point d'accès choisi sur le canevas.
  - Portail captif sans page web simulée ; pas de VLAN attribué par le serveur d'authentification.

### Vérifications de la tranche plan de gestion et adoption (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : phase 10 validée et commitée (`ad16774`).
- Aucune norme ne décrit la gestion par un contrôleur infonuagique : protocole NetForge documenté ([protocols/cloud-manager.md](protocols/cloud-manager.md), D-075), sans source de constructeur.
- Aucune modification de comportement pour un document sans équipement géré : les 313 tests du moteur antérieurs passent sans modification ; deux attentes de format visant « catalogue 4 » ont été rendues indépendantes de la version du catalogue.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **781 tests** : format 267, moteur 320, interface 139, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 678 kB (474 kB gzip), Worker 425 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **64 parcours** réussis au premier passage, dont les 2 de `cloud.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15).
- Aucun port de test resté en écoute (seulement des sockets en TIME_WAIT sur 4174, sans processus).
- Inspection visuelle réelle (Edge, 1 440 px) : vue Cloud Manager (trois états distincts, organisation, sites, inventaire, ports), propriétés du switch géré.
- Défauts trouvés et corrigés en route, grâce à l'inspection des captures :
  - avertissement erroné « passerelle sans adresse » sur un switch géré : l'adressage ignorait l'interface de gestion (corrigé ; elle compte aussi pour les adresses en double, test ajouté) ;
  - section de l'interface de gestion rejetée sous les 24 ports : remontée en tête de l'onglet ;
  - traces du Cloud Manager classées dans « Commandes » : catégorie de filtre « Cloud Manager » ajoutée.
- Format **v26**, catalogue **5**, moteur **0.24.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/cloud-manager.md](protocols/cloud-manager.md) et D-075.
  - Canal de gestion en clair, sans authentification ; port fictif.
  - Seuls les ports d'un switch géré se configurent à distance dans cette tranche.

## Phase 10 — NG Firewall : validée par le propriétaire (2026-11-15)

**État : terminée, vérifiée et validée par le propriétaire le 2026-11-15 (« lance la 11 »).** Phase 9 validée par le propriétaire le 2026-11-14 (« continue »). Toutes les tranches sont livrées et vérifiées les 2026-11-14 et 15 : 1 (applications TCP et UDP de test), 2 (pare-feu NG-100 à états), 3 (NAT, publication et horaires), 4 (profils de sécurité simulés), 5a (SD-WAN), 5b (VPN IPsec site à site), 5c (VPN d'accès distant), 6a (haute disponibilité) et 6b (pare-feux logiques, export du journal). Tous les critères d'acceptation du tableau sont atteints. Commits locaux par tranche ; rien n'est poussé ni déployé (push en fin de projet, sauf demande du propriétaire).

### Périmètre retenu

La ligne « phase 10 » de la feuille de route (FW-01 à FW-04 ; spécification §16 E) couvre un module entier : elle est découpée (spécification §17). La spécification exige de définir et tester l'ordre de traitement des politiques, du routage et du NAT avant de présenter un comportement complet : cet ordre est fixé et documenté dès la tranche 2, avec l'emplacement réservé au NAT. Chaque tranche est livrée complète (format, moteur, interface, documentation, tests) avant la suivante.

- Dépend de : phase 8 (routage statique et dynamique), phase 7 (VLAN, DHCP, DNS), phase 6 (exercices et évaluations).
- Inclus, dans l'ordre :
  1. **Applications TCP et UDP de test** (prérequis : le moteur ne produit aujourd'hui que de l'ICMP, du DHCP, du DNS et les protocoles de routage) : services en écoute sur les PC serveurs ; test de connexion depuis un PC avec poignée de main TCP en trois temps, refus (RST), port UDP inaccessible (ICMP), absence de réponse avec retransmissions, fermeture ; critères d'exercice « connexion établie » et « connexion impossible ».
  2. **Pare-feu NG-100 à états** : interfaces routées et zones (LAN, WAN, DMZ, invités) ; objets adresses, services et groupes ; politiques ordonnées (accepter, refuser, rejeter, journaliser, désactiver) ; refus implicite ; compteurs ; règles masquées signalées ; suivi des connexions TCP, UDP et ICMP avec les durées de vie de référence ; accès d'administration par interface ; journal du trafic ; console et formulaires équivalents ; fonction d'exercice « pare-feu ».
  3. **NAT et publication de serveurs, horaires** : NAT source (adresse de l'interface de sortie ou plage), NAT destination et adresses virtuelles avec redirection de port, publication d'un serveur de la DMZ, sessions traduites ; horaires de politique sur une horloge simulée.
  4. **Profils de sécurité simulés** : requête applicative simulée (nom d'hôte, chemin, fichier) ; catégories web et contrôle applicatif d'après des métadonnées simulées documentées ; IPS à signatures fictives ; antivirus avec fichier de test ; inspection TLS pédagogique, sans cryptographie.
  5. **VPN et SD-WAN** : IPsec site à site et accès distant pédagogiques (négociation simplifiée, aucune cryptographie réelle) ; SD-WAN avec membres, sondes, seuils de qualité et bascule observable.
  6. **Haute disponibilité et pare-feux logiques** : paire actif/passif (battements, bascule, sessions synchronisées) ; pare-feux logiques isolés ; export du journal.
- Exclus (restent dans la feuille de route) : gestion coordonnée des switches et points d'accès (aucun point d'accès ni contrôleur simulé : avec le Cloud Manager, phase 11) ; ACL, NAT, GRE, QoS et AAA sur les routeurs R-200 (P-05) ; IPv6 ; cryptographie réelle ; signatures et bases de catégories réelles ; génération de charge et débits ; HA actif/actif.
- Données : aucune donnée personnelle ; catégories, applications, signatures et fichiers fictifs, dans une table documentée ; configuration du pare-feu ajoutée au format du projet (nouvelles versions, migrations explicites).

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| Applications | Connexion TCP établie vers un port en écoute, refusée vers un port fermé, sans réponse quand rien ne répond ; UDP : réponse ou port inaccessible ; console et interface équivalentes | atteint : `engine/apps.test.ts` (séquences et acquittements selon RFC 9293, RST, émissions à 0, 1 et 3 s puis abandon à 7 s, hôte inaccessible, par nom, UDP ouvert et port inaccessible, déterminisme), `project/apps.test.ts` (console et formulaires équivalents, configuration rejouable, migration v16 → v17), `exercise.test.ts` et `evaluation.test.ts` (critères de connexion), `apps.spec.ts` (formulaire, console, tests et netstat dans Edge) |
| Pare-feu | Ordre de traitement défini et testé : première politique correspondante appliquée, refus implicite, compteurs exacts | atteint : `engine/firewall.test.ts` (acceptation, rejet ICMP 13, ordre inversé, refus implicite à chaque SYN, interface sans zone, compteurs et journal exacts), ordre documenté dans [protocols/pare-feu.md](protocols/pare-feu.md) avec les emplacements du NAT |
| Pare-feu | Trafic de retour accepté par la session sans politique inverse ; segment hors session refusé ; expiration selon les durées documentées | atteint : `engine/firewall.test.ts` (états TCP jusqu'à TIME_WAIT, UDP répondu, écho ICMP, erreur ICMP liée, ACK hors session refusé, expirations aux durées de netfilter vérifiées), `firewall.spec.ts` (session en TIME_WAIT visible) |
| Pare-feu | Règle masquée signalée avec la règle qui la masque ; console et formulaires équivalents | atteint : `project/firewall.test.ts` (règles masquées calculées à la main, console et formulaires identiques, configuration rejouable), `firewall.spec.ts` (avertissement affiché, politique créée au formulaire et à la console) |
| NAT | Source traduite et retour détraduit ; serveur de la DMZ publié joignable depuis le WAN par l'adresse publique ; ordre NAT destination → routage → politique → NAT source testé ; politique hors horaire non appliquée | atteint : `engine/firewall-nat.test.ts` (NAT par l'interface et par plage avec ARP mandataire, absence de retour sans NAT, erreur ICMP détraduite, échos traduits, redirection de port avec politique sur la destination traduite, adresse entière publiée, horaires : samedi, fin de plage, tour de la semaine), `project/firewall-nat.test.ts` (console et formulaires équivalents, migration v18 → v19), `nat.spec.ts` (sortie traduite, publication, sessions traduites, horloge réglée et refus expliqué) |
| Profils | Catégorie, application, signature et fichier de test bloqués, chacun expliqué par des métadonnées documentées ; aucune cryptographie revendiquée | atteint : `engine/firewall-security.test.ts` (chaque blocage en HTTP, comportement HTTPS sans et avec inspection TLS), `project/security.test.ts` (métadonnées, profils, console, migration), `i18n/simulation.test.ts` (textes sur traces réelles), `security.spec.ts` ; table et sources dans [protocols/pare-feu.md](protocols/pare-feu.md) |
| SD-WAN | Sonde dégradée → bascule SD-WAN observable | atteint : `engine/firewall-sdwan.test.ts` (pertes datées, mise hors service au seuil, bascule et NAT par le nouveau lien, retour au rétablissement, câble coupé, plus aucun membre, sondes vers la passerelle, déterminisme), `project/sdwan.test.ts` (membres, sondes, console équivalente et rejouable, migration v20 → v21), `i18n/simulation.test.ts` (textes sur traces réelles), `sdwan.spec.ts` (bascule observée dans Edge) |
| VPN | Trafic entre sites par le tunnel ; tunnel coupé observable | atteint pour le site à site : `engine/firewall-vpn.test.ts` (négociation, refus d'authentification et de sélecteurs, ping et TCP par le tunnel sans adresse privée sur R1, contrôles manqués datés, tunnel tombé et trafic refusé, renégociation, réseau hors tunnel rejeté, déterminisme), `project/vpn.test.ts`, `i18n/simulation.test.ts` (textes et inspecteur sur traces réelles), `vpn.spec.ts` ; accès distant atteint : `engine/firewall-remote-access.test.ts` (attribution, ping et TCP avec l'adresse attribuée sans adresse privée sur R1, deux postes, plage épuisée, identifiant refusé, déconnexion, poste perdu à 20 s, déterminisme), `project/vpn.test.ts`, `i18n/simulation.test.ts`, `remote-access.spec.ts` |
| HA | Bascule actif/passif observable, sessions conservées ; pare-feux logiques isolés | atteint pour la HA : `engine/firewall-ha.test.ts` (élection, MAC et adresses virtuelles, passif muet, sessions recopiées, bascule sans perte du ping en cours, retour, dernier battement du membre déchu, deux actifs sans lien de battement, déterminisme), `project/ha.test.ts`, `i18n/simulation.test.ts`, `ha.spec.ts` ; pare-feux logiques atteint : `engine/firewall-domains.test.ts` (sorties distinctes, isolement malgré une politique permissive, journalisé, adresse de l'autre pare-feu logique injoignable, déterminisme), `project/domains.test.ts`, `i18n/simulation.test.ts`, `domains.spec.ts` ; journal exporté en CSV (`exportFirewallLog.test.ts`, fichier vérifié dans `domains.spec.ts`) |

### Vérifications de la tranche pare-feux logiques et export du journal (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche haute disponibilité commitée (`c7a4a8d`).
- Aucune modification de comportement pour un document sans pare-feu logique : les 309 tests du moteur antérieurs passent, après une seule mise à jour d'attente (les entrées du journal portent désormais leur pare-feu logique, « root »).
- Export des bilans optiques passé sur les fonctions CSV partagées : son parcours `exports.spec.ts` passe sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **765 tests** : format 261, moteur 313, interface 136, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 631 kB (462 kB gzip), Worker 407 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` :
  - premier passage : 61 réussis, 1 échec dans `remote-access.spec.ts` (commande `vpn connect` envoyée avant le chargement du moteur, sous la charge des parcours en parallèle) ;
  - correction : attente du chargement de la simulation dans ce parcours, comme dans les autres ;
  - second passage complet : **62 parcours** réussis, dont les 2 de `domains.spec.ts` (fichier CSV téléchargé et relu).
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : pare-feux logiques dans l'onglet Pare-feu et dans le panneau d'exécution (sessions par pare-feu logique), journal avec l'isolement, bouton d'export.
- Défauts trouvés et corrigés en route :
  - sans règle dédiée, un ping vers l'autre client suivait la route par défaut vers Internet au lieu d'être refusé par l'isolement : règle « destination mieux routée par un autre pare-feu logique » ajoutée et documentée ;
  - nom de fichier d'export : accents décomposés transformés en tirets ;
  - attente erronée dans mon test de format (retrait d'un pare-feu logique).
- Limite d'affichage constatée : deux câbles entre les deux mêmes équipements (FW1–R1 dans `domainsScenario`) se superposent sur le canevas ; la liste des câbles les distingue.
- Format **v25**, moteur **0.23.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-074.
  - Politiques, objets et configuration communs aux pare-feux logiques.
  - Pas de lien entre pare-feux logiques ; adresses qui se recouvrent non prises en charge.

### Vérifications de la tranche haute disponibilité (2026-11-15, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche VPN d'accès distant commitée (`2586732`).
- Aucune norme ne décrit la HA d'un pare-feu : protocole NetForge documenté ([protocols/pare-feu.md](protocols/pare-feu.md), D-073), sans source de constructeur.
- Aucune modification de comportement pour un document sans HA : les 303 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **753 tests** : format 258, moteur 309, interface 131, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 622 kB (460 kB gzip), Worker 403 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` :
  - premier passage : 59 réussis, 1 échec dans `remote-access.spec.ts` (section « Accès distant » dupliquée) ;
  - cause : la nouvelle section HA et la section d'accès distant prenaient la même clé React (« none ») quand elles sont vides ; clés préfixées ;
  - second passage complet : **60 parcours** réussis, dont les 2 de `ha.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : état HA des deux membres (● actif, ○ passif, en plus de la couleur), adresses virtuelles et MAC, section de configuration.
- Défauts trouvés et corrigés en route, grâce à l'inspection des captures :
  - au moment de la bascule, le nouvel actif n'avait recopié aucune session : le membre déchu passait passif avant d'envoyer son battement, qui partait vide ; il transmet désormais une dernière fois ses sessions (test dédié) ;
  - résumés de configuration coupés au milieu des mots.
- Format **v24**, moteur **0.22.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-073.
  - Protocole de battement propre à NetForge, lien unique, préemption toujours active.
  - Configuration non synchronisée ; tunnels, compteurs et journal non recopiés.

### Vérifications de la tranche VPN d'accès distant (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche VPN site à site commitée (`b60d2f2`).
- Sources consultées le 2026-11-14 : RFC 7296 §3.10.1 (INTERNAL_ADDRESS_FAILURE 36), §3.11 (Delete), §3.15 et §3.15.4 (configuration, attribution d'adresse), texte lu sur rfc-editor.org.
- Aucune modification de comportement pour un document sans accès distant : les 296 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **741 tests** : format 255, moteur 303, interface 128, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 601 kB (455 kB gzip), Worker 394 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **58 parcours** réussis au premier passage, dont les 2 de `remote-access.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : formulaire « Client VPN » et état du poste, postes connectés dans le panneau du pare-feu, section « VPN d'accès distant » de l'onglet Pare-feu.
- Défauts trouvés et corrigés en route :
  - nom de méthode déjà pris par la fermeture TCP (renommé) ;
  - textes de la console cherchés dans le mauvais groupe de messages (typage) ;
  - littéral de mode de la console mal typé.
- Format **v23**, moteur **0.21.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-072.
  - Un accès distant par pare-feu, une connexion par poste, aucune authentification d'utilisateur.
  - Client VPN non enregistré dans le projet (action de simulation).

### Vérifications de la tranche VPN site à site (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche SD-WAN commitée (`23ba17f`).
- Sources consultées le 2026-11-14 : RFC 7296 (§1.2, §2, §2.4, §2.9, §3.1, §3.10.1, §3.13.1) et RFC 4303 (§2, §2.1, §2.2), texte lu sur rfc-editor.org.
- Aucune modification de comportement pour un document sans tunnel : les 288 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **729 tests** : format 253, moteur 296, interface 125, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 572 kB (449 kB gzip), Worker 379 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **56 parcours** réussis au premier passage, dont les 2 de `vpn.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : section VPN de l'onglet Pare-feu, inspecteur (en-tête ESP puis paquet protégé), panneau d'exécution après la coupure (tunnel marqué ✕ et en rouge, « pair muet »).
- Défauts trouvés et corrigés en route :
  - attente de renégociation mal datée dans mon test : le ping fait pendant la panne avait avancé l'horloge jusqu'à 25 s ;
  - aucun scénario de test n'atteignait un contrôle de vivacité acquitté : premier scénario des textes prolongé jusqu'à 6 s ;
  - règle de lint (fonction fléchée renvoyant une expression vide).
- Deux variantes de « paquet ESP ignoré » (SPI inconnu, équipement qui n'est pas un pare-feu) n'apparaissent dans aucun scénario de référence : leurs gabarits existent (vérifiés par le typage), sans test sur trace réelle.
- Format **v22**, moteur **0.20.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-071.
  - Aucune cryptographie ; négociation en une demande et une réponse.
  - Site à site seulement : accès distant en tranche 5c.
  - Pas de NAT-T ; ESP refusé par un pare-feu intermédiaire.

### Vérifications de la tranche SD-WAN (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche profils commitée (`2b28172`).
- Pas de norme pour les sondes SD-WAN : comportement NetForge documenté ([protocols/pare-feu.md](protocols/pare-feu.md), D-070) ; seul l'écho ICMP (RFC 792) est repris.
- Préférence des routes statiques passée de 1 à 2 (la route SD-WAN prend 1) : les 283 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **714 tests** : format 250, moteur 288, interface 121, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 545 kB (442 kB gzip), Worker 367 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **54 parcours** réussis au premier passage, dont les 2 de `sdwan.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (correcteur inchangé, v15).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : section SD-WAN de l'onglet Pare-feu (membres, sondes), panneau d'exécution après la bascule (membre hors service marqué ✕ et en rouge, pertes, dernier aller-retour).
- Défauts trouvés et corrigés en route :
  - gabarit de bascule au français fautif (« de le lien »), repéré par le test des textes : réécrit (« du lien … au lien … ») avec une variante pour le premier lien rétabli ;
  - première série de sondes planifiée en tâche de fond : « Terminer les échanges » restait grisé au démarrage ; elle est désormais un échange, comme le démarrage OSPF.
- Format **v21**, moteur **0.19.0**, correcteur **v15**, exercices **v5**.
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-070.
  - Choix du lien par priorité et disponibilité seulement (pas de seuils de latence ou de gigue, pas de répartition de charge).
  - Coupure de l'interface constatée par les sondes seulement.
  - Pas de critère d'exercice SD-WAN.

### Vérifications de la tranche profils de sécurité (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche NAT commitée (`d9ec9c2`).
- Sources consultées le 2026-11-14 : RFC 2606 §2 (texte téléchargé) ; page du fichier de test de l'EICAR (noms et tailles).
- Client et serveur de test réécrits (numéros de séquence suivis, requête et réponse) : les 274 tests du moteur antérieurs passent, après une seule mise à jour d'attente (entrée de journal enrichie du type d'événement).
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **703 tests** : format 247, moteur 283, interface 118, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 527 kB (437 kB gzip), Worker 359 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **52 parcours** réussis au premier passage, dont `security.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 15 »).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : formulaire « Requête web » et résultats (réponse, page de blocage), journal du pare-feu avec la cause du blocage.
- Défauts trouvés et corrigés en route :
  - une fonction de remplacement de mon script avait retiré deux méthodes voisines (expiration des connexions de test), retrouvées dans le diff et restaurées ;
  - propriété en double dans les textes des traces ;
  - antislashs mangés par le shell dans un script de modification, contourné par l'outil d'édition.
- Format **v20**, moteur **0.18.0**, correcteur **v15** (exercices inchangés, v5).
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-069.
  - Métadonnées fictives figées.
  - IPS limité au chemin, antivirus limité au nom du fichier de test.
  - Pas de critère d'exercice « requête web ».

### Vérifications de la tranche NAT et horaires (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche pare-feu commitée (`a3df861`).
- Réorganisation de la réception du pare-feu (sessions et NAT avant la remise locale) : les 263 tests du moteur antérieurs passent sans modification.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **684 tests** : format 240, moteur 274, interface 115, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 505 kB (431 kB gzip), Worker 349 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` :
  - premier passage : 50 réussis, 1 échec dans `exercise.spec.ts` (bouton « Lancer le ping » pas encore actif dans le délai, sous la charge des parcours en parallèle) ;
  - ce parcours, relancé seul trois fois : réussi trois fois ;
  - second passage complet : **51 parcours** réussis, dont les 2 de `nat.spec.ts`.
  - Échec intermittent noté, non corrigé : il touche un parcours de la phase 3, sans lien établi avec la tranche.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 14 »).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : état d'exécution avec l'horloge du pare-feu, sessions traduites (flux d'origine et flux traduit), compteurs ; le chevauchement d'étiquette de la tranche 2 a disparu.
- Défauts trouvés et corrigés en route :
  - typage du protocole d'une adresse virtuelle (type littéral élargi dans un objet) ;
  - identifiant d'écho ICMP changé par le PAT : la réponse n'aurait pas retrouvé sa session (clé de retour corrigée) ;
  - texte « seule ce port » de la fiche.
- Format **v19**, moteur **0.17.0**, correcteur **v14** (exercices inchangés, v5).
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-068.
  - Pas de hairpin ni de NAT statique bidirectionnel automatique.
  - Plages limitées aux 256 premières adresses.
  - Le cas d'un port PAT déjà pris n'est vérifié que par construction : aucun scénario ne le provoque de façon déterministe.

### Vérifications de la tranche pare-feu (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche applications commitée (`76b39f6`).
- Sources consultées le 2026-11-14 :
  - docs.kernel.org, `nf_conntrack-sysctl` : durées de vie des sessions ;
  - RFC 1812 §5.2.7.1 : code ICMP 13 et option de ne rien envoyer, texte relu dans le RFC téléchargé.
- `pnpm check` réussi :
  - lint, typecheck et builds ;
  - **666 tests** : format 234, moteur 263, interface 114, contrats 2, API 53 sur PostgreSQL réel ;
  - bundle principal 1 476 kB (424 kB gzip), Worker 336 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **49 parcours** réussis, dont les 2 de `firewall.spec.ts`.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 13 »).
- Aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) :
  - symbole du pare-feu sur le canevas ;
  - onglet « Pare-feu » : politiques, actions, avertissement de règle masquée ;
  - état d'exécution : compteurs par politique, session en TIME_WAIT, journal.
  - Défaut corrigé : l'étiquette d'un port chevauchait le nom FW1 (serveur placé à la verticale), le scénario a été déplacé.
- Défauts trouvés par les vérifications et corrigés :
  - **Expression régulière cassée** dans le test des textes de la tranche 1, déjà commitée : les antislashs avaient été retirés par le shell. Le test « aucun paramètre manquant » ne détectait donc rien. Corrigé avec l'outil d'édition ; les textes des tranches 1 et 2 n'avaient pas de paramètre manquant.
  - **Lint** : affectation inutile, suppression de clé dynamique, condition jugée toujours fausse (drapeaux modifiés dans une fermeture), retour non typé dans un test.
  - **Erreurs dans mes propres tests** :
    - exercice noté sur un port que le serveur n'écoute pas ;
    - cases à cocher « WAN » présentes dans les deux groupes de zones ;
    - client proposé par défaut (EXT, premier par ordre alphabétique).
- Format **v18** (catalogue 4), moteur **0.16.0**, exercices **v5**, correcteur **v13**.
- Limites connues : voir [protocols/pare-feu.md](protocols/pare-feu.md) et D-067.
  - États TCP sans contrôle des numéros de séquence.
  - Accès d'administration limité au ping.
  - Pas de NAT ni d'horaires (tranche 3).
  - Ni routage dynamique ni sous-interface sur le pare-feu.

### Vérifications de la tranche applications (2026-11-14, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : phase 9 validée, déployée et poussée (`8c74b96`).
- Sources consultées le 2026-11-14 : RFC 9293, RFC 6298, RFC 1122, RFC 792, registre des ports de l'IANA, documentation du noyau Linux (`nf_conntrack-sysctl` pour la tranche 2, `ip-sysctl` pour `tcp_syn_retries`) ; détail dans [protocols/applications.md](protocols/applications.md).
- `pnpm check` réussi (lint, typecheck, **639 tests** : format 222, moteur 251, interface 111, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 424 kB (410 kB gzip), Worker 267 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **47 parcours** réussis, dont les 2 de `apps.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 12 ») ; aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) :
  - section « Services en écoute » d'un PC, avec les noms de l'IANA et le refus d'un doublon ;
  - formulaire « Test de connexion » et ses résultats ;
  - catégorie « TCP et applications » du journal.
- Étiquette du paquet de test sur le canevas : « UDP » au lieu de « APP ».
- Défauts trouvés par les vérifications et corrigés :
  - **Libellés en double** : le formulaire de test reprenait les libellés du ping dans le même panneau. Douze parcours étaient en échec, et les deux champs étaient indiscernables pour un lecteur d'écran. Le formulaire de test a désormais ses propres libellés : « Client », « Serveur (adresse ou nom) ».
  - **Paramètre « port » écrasé** : dans le texte des traces, le paramètre numérique « port » était remplacé par l'interface. Le défaut est ancien et touchait déjà les traces TCP de BGP.
  - **Erreurs dans mes propres tests** :
    - poste sans passerelle mal choisi ;
    - 16 SYN lancés avec un cache ARP vide (file d'attente de 3 paquets) ;
    - attente de version d'exercice ;
    - commande `show config` inexistante sur un PC ;
    - champ vidé après un ajout réussi ;
    - décision trop ancienne pour le journal affiché.
- Format **v17**, moteur **0.15.0**, exercices **v4**, correcteur **v12**.
- Limites connues : voir [protocols/applications.md](protocols/applications.md) et D-066.
  - Aucun contenu applicatif.
  - Ni TIME-WAIT ni retransmission du FIN.
  - Toute erreur ICMP arrête l'ouverture TCP.
  - Temporisations pédagogiques fixes.

## Phase 9 — FTTH/PON avancé et OTDR : validée par le propriétaire (2026-11-14)

**État : terminée, vérifiée et validée par le propriétaire le 2026-11-14 (« continue ») ; poussée sur GitHub et déployée en production le 2026-11-14 à la demande du propriétaire (phases 7 à 9 comprises).** Phase 8 validée le 2026-11-13 (« lance 9 »). Les cinq tranches sont livrées et vérifiées : technologies PON et enregistrement des ONT, services et partage de bande passante, OTDR pédagogique, vue arborescente et implantation, exports CSV et PDF. Tous les critères d'acceptation du tableau sont atteints.

### Périmètre retenu

La ligne « phase 9 » de la feuille de route (F-08 à F-12 ; spécification §12 et module C) couvre plusieurs fonctions : elle est découpée (spécification §17). Chaque tranche est livrée complète (format, moteur, interface, documentation, tests) avant la suivante.

- Dépend de : phase 4 (bilan optique, photomètre, pannes), phase 7 (VLAN 802.1Q, pour les VLAN de service), phase 6 (exercices et évaluations).
- Inclus, dans l'ordre :
  1. **Technologies PON et enregistrement des ONT** : profils GPON (UIT-T G.984) et XGS-PON (UIT-T G.9807.1) avec leurs longueurs d'onde et leurs classes de budget ; numéro de série des ONT ; ONT autorisés par port d'OLT ; activation (lumière, numéro de série, identifiant d'ONU, fonctionnement) distincte du bilan optique ; ONT inconnu détecté ; technologies incompatibles.
  2. **Services et partage de bande passante** : VLAN de service Internet, VoIP et IPTV par ONT ; débits garantis et maximaux ; partage descendant et montant de la capacité d'un port PON, expliqué.
  3. **OTDR pédagogique** : trace approximative depuis un port à connecteur, événements positionnés (connexions, épissures, coupleurs, courbure, coupure, fin de fibre) et lecture des pertes ; limites documentées au-delà d'un coupleur.
  4. **Vue arborescente et implantation** : arbre OLT → coupleurs → PBO → ONT coloré par état, doublé d'une alternative textuelle ; implantation rue, immeuble, PBO.
  5. **Exports des bilans** en CSV et PDF.
- Exclus (restent dans la feuille de route) : trames PON dans le moteur à événements (GEM/XGEM, allocation dynamique de bande réelle, chiffrement), NG-PON2 et 50G-PON, coexistence GPON/XGS-PON par filtre WDM, réflectance et zones mortes mesurées de l'OTDR, vidéo RF superposée, raccordement de l'ONT au réseau IP simulé.
- Données : aucune donnée personnelle ; numéros de série fictifs ; configuration PON ajoutée au format du projet (nouvelle version, migration explicite).

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| PON | Un ONT au chemin optique conforme mais au numéro de série non autorisé n'est pas enregistré ; une fois autorisé, il l'est ; un ONT XGS-PON sur un port GPON ne s'enregistre pas ; console et formulaires équivalents | atteint : `engine/pon.test.ts` (ONT2 conforme mais en O2-3 « non autorisé », O5 avec l'identifiant 1 une fois autorisé ; ONT GPON sur l'OLT XGS-PON en O1 « technologies incompatibles » ; salve montante perdue, coupure, numéro en double, ONT changé, ONT isolé), `project/pon.test.ts` (documents identiques par console et formulaires, configuration rejouable), `pon.spec.ts` (onglet PON, `ont add` puis `show pon`, formulaire de l'OLT, numéro de série de l'ONT) |
| PON | Bilan d'un chemin XGS-PON avec ses longueurs d'onde et sa classe, retrouvé par un calcul à la main | atteint : `engine/pon.test.ts` (25,204 dB et marge 3,796 dB à 1 577 nm ; 25,36528 dB et marge 3,63472 dB à 1 270 nm ; budget 29 dB, classe N1 ; DD40), `pon.spec.ts` (mêmes valeurs dans le bilan affiché) |
| Services | Débits partagés expliqués : garanties accordées dans la capacité, reste réparti, dépassement signalé | atteint : `engine/pon.test.ts` (réseau FTTH de référence calculé à la main : 320,4 Mbit/s garantis, 822,64 Mbit/s par accès Internet descendant, 414,59 montant, IPTV multicast comptée une fois ; ONT hors service sans débit ; plafonnement au maximum ; surréservation réduite au prorata), `project/pon.test.ts` (profils, offres, console équivalente et rejouable), `pon.spec.ts` (onglet Débits, `show bandwidth`, offre et profil modifiés par le formulaire) |
| OTDR | Événements à leur distance avec leurs pertes ; coupure localisée ; trace approximative documentée | atteint : `otdr.test.ts` (réseau FTTH calculé à la main : 6 954 m, 23,794 dB à 1 550 nm, 24,474 dB à 1 310 nm ; coupure à 2 345 m d'ODF1 vue à 2 347 m depuis l'OLT et 4 607 m depuis l'ONT1 ; connecteur sale signalé sans être nommé ; section seule sans position), `otdr.spec.ts` (trace, coupure injectée avec sa position, localisation des deux côtés), [otdr.md](protocols/otdr.md) |
| Vue | Arbre lisible sans couleur, avec alternative textuelle ; implantation affichée | atteint : `tree.test.ts` (arbre du réseau de référence, regroupement par équipement), `tree.spec.ts` (états par branche en symbole et texte, panne visible dans l'arbre, implantation par rue et immeuble, formulaire), `ftth.test.ts` (implantation : saisie, effacement, refus, migration v15 → v16) |
| Exports | Fichiers CSV et PDF ouverts et cohérents avec le bilan affiché | atteint : `exportBudget.test.ts` (valeurs du chemin ONT1 calculé à la main, exercice sans panne, chemin bloqué, cumul du rapport), `pdf.test.ts` (encodage, références croisées, pagination), `exports.spec.ts` (fichiers téléchargés et relus), PDF relu par pdftotext (accents et colonnes corrects) |

### Déploiement (2026-11-14, Windows 11, Vercel CLI 65.7.0, Edge 157)

- Demande du propriétaire : « pushh en ligne + github ». Dernier déploiement en production : phase 6 ; les phases 7, 8 et 9 sont publiées ensemble.
- GitHub : `d14cb63..760066f` poussé, SHA distant vérifié par `git ls-remote`.
- Prévisualisation puis production sur le projet Vercel existant : build réussi, « No pending migrations to apply » (aucune migration de base depuis la phase 6), `/api/health/ready` → 200 (base « up »), bundle servi identique au build local.
- Contrôle en production dans Edge (configuration Playwright hors dépôt pointant sur https://netforge-amber.vercel.app ; projets importés dans le stockage local, rien d'écrit côté serveur) : parcours `pon`, `otdr`, `tree`, `exports` et `optics` réussis ; chaque onglet optique et les deux exports (FTTH GPON et XGS-PON) sans erreur de console ni violation de la politique de contenu ; vue Optique à 360 px sans défilement horizontal ; pages publiques sans erreur ; route privée → 401 sans session.
- **Défaut trouvé par ce contrôle et corrigé** : violation `script-src eval` à chaque chargement, causée par la sonde de compilation de Zod 4 (sans effet fonctionnel, invisible dans la console, présente depuis le premier déploiement). Reproduite sur l'aperçu local (`vite preview`, mêmes en-têtes), corrigée par `z.config({ jitless: true })` en tête de la page et du Worker (`141b8e6`, voir [securite.md](securite.md)) ; `zodConfig.test.ts` échoue sans le réglage et réussit avec. Après correctif : `pnpm check` réussi (**610 tests** : format 213, moteur 236, interface 106, contrats 2, API 53), 45 parcours navigateur réussis, puis nouvelle prévisualisation et nouvelle production : **13 contrôles réussis** en production, aucune violation.
- Parcours connecté non rejoué en production (pas de compte de test sans boîte de courrier lisible) ; vérifié localement par `pnpm test:e2e:accounts` le 2026-11-13.

### Vérifications de la tranche exports (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche arbre et implantation commitée (`3316927`).
- `pnpm check` réussi (lint, typecheck, **609 tests** : format 213, moteur 236, interface 105, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 388 kB (402 kB gzip), Worker 254 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **45 parcours** réussis, dont `exports.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis ; aucun port de test resté en écoute.
- Fichiers réels : le PDF téléchargé par le parcours a été relu par `pdftotext` (poppler, Git Bash) en sortie UTF-8 : accents (é, É, à, ·) et colonnes corrects. Le CSV relu par le parcours a les valeurs du bilan affiché (24,974 dB, 3,026 dB).
- Inspection visuelle réelle (Edge, 1 440 px) : section d'export de la colonne Chemins ; aucun défaut relevé.
- Défaut trouvé par les tests : deux attentes erronées de ma part (cumul au coupleur 1:8 recalculé à 14,202 dB ; parenthèses échappées dans le flux PDF) ; le code était juste.
- Format **v16**, moteur **0.14.0**, exercices **v3**, correcteur **v11** (inchangés par la tranche).
- Limites : PDF texte seul (pas de graphique ni de logo), symboles hors de WinAnsi remplacés ; pas d'export de la trace OTDR ni des débits (D-065).

### Vérifications de la tranche arbre et implantation (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche OTDR commitée (`e2f80b6`).
- `pnpm check` réussi (lint, typecheck, **602 tests** : format 213, moteur 236, interface 98, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 380 kB (399 kB gzip), Worker 254 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **44 parcours** réussis, dont `tree.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis ; aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : arbre du réseau avant et après une panne (symboles et textes), implantation, formulaire d'implantation ; aucun défaut relevé.
- Format **v16**, moteur **0.14.0**, exercices **v3**, correcteur **v11** (inchangé : l'implantation est libre).
- Limites : implantation descriptive (pas de carte ni de coordonnées) ; pas de commande de console pour l'implantation (D-064).

### Vérifications de la tranche OTDR (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche services et débits commitée (`6a9b604`).
- Sources : G.652 (08/2024) tableau 2 (0,30 dB/km de 1 530 à 1 565 nm, note 1) et G.671 (11/2025), déjà téléchargées ; aucune valeur d'instrument retenue.
- `pnpm check` réussi (lint, typecheck, **598 tests** : format 211, moteur 234, interface 98, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 370 kB (397 kB gzip), Worker 253 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **43 parcours** réussis, dont `otdr.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis ; aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : onglet OTDR (réglages, courbe, tableau), formulaire des pannes avec position. Défaut trouvé et corrigé : avec sept onglets, la barre d'onglets du panneau Optique faisait défiler toute la page horizontalement ; elle passe désormais à la ligne (composant commun d'onglets).
- Format **v15**, moteur **0.13.0**, exercices **v3**, correcteur **v11** (inchangé).
- Limites : trace calculée, une seule branche après un coupleur, ni bruit, ni zone morte, ni réflectance chiffrée, courbure identique aux deux longueurs d'onde ([protocols/otdr.md](protocols/otdr.md), D-063).

### Vérifications de la tranche services et débits (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche PON commitée (`0d5a847`).
- Source consultée le 2026-11-13 : G.984.2 (08/2019) §8.2.1 et annexe A (débits nominaux GPON) ; débits XGS-PON déjà relevés dans G.9807.1 (tableaux B.9.3 et B.9.4).
- `pnpm check` réussi (lint, typecheck, **591 tests** : format 210, moteur 228, interface 98, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 355 kB (393 kB gzip), Worker 253 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **42 parcours** réussis, dont les 3 de `pon.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 11 ») ; aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : onglet Débits (deux sens, tableau des flux), profils de service et offres dans l'onglet PON de l'OLT. Correction : débits des résumés affichés avec la virgule française.
- Défauts trouvés par les tests et corrigés : ordre des clés d'une configuration neuve différent de celui du schéma (aller-retour export/import non identique octet par octet) ; séparateur des milliers (espace fine insécable) dans une attente du parcours navigateur.
- Format **v14**, moteur **0.12.0**, exercices **v3**, correcteur **v11**.
- Limites : partage instantané à l'heure de pointe (max-min), sans DBA, file d'attente, priorité ni latence ; débit de ligne nominal comme majorant (D-062, [protocols/pon.md](protocols/pon.md)).

### Vérifications de la tranche PON (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : phase 8 commitée et poussée (`d14cb63`).
- Sources consultées le 2026-11-13 et téléchargées depuis itu.int : G.9807.1 (02/2023), G.984.3 (01/2014), G.652 (08/2024), G.671 (11/2025) ; sections listées dans [protocols/pon.md](protocols/pon.md).
- `pnpm check` réussi (lint, typecheck, **581 tests** : format 205, moteur 223, interface 98, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 335 kB (388 kB gzip), Worker 251 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **41 parcours** réussis, dont les 2 de `pon.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 10 ») ; aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge, 1 440 px) : vue Optique (chemins avec technologie, états sous les ONT, onglet PON et étapes), console de l'OLT et de l'ONT, onglet PON de l'OLT. Défaut corrigé : libellé du champ d'identifiant d'ONU sur deux lignes.
- Défauts trouvés par les vérifications et corrigés : contrat d'API des modifications refusées sans « pon » (typage de l'API) ; test de format d'exercice qui refusait la version 3, devenue courante ; deux tests PON dont l'assertion ne vérifiait pas leur titre (ONT isolé, projet sans réseau optique), réécrits.
- Format **v13** (catalogue 3), moteur **0.11.0**, exercices **v3**, correcteur **v10**.
- Limites connues : activation déduite sans messages PLOAM ni chronologie, classe N1 seule, pas de coexistence WDM, portée non vérifiée, ONT non relié au réseau IP simulé (détail dans [protocols/pon.md](protocols/pon.md) et D-061). Mini-carte qui masque le coin supérieur droit du canevas en vue Simulation (existant, non lié à la tranche).

## Phase 8 — Routage dynamique et redondance : validée par le propriétaire (2026-11-13)

**État : terminée, vérifiée et validée par le propriétaire le 2026-11-13 (« lance 9 ») ; poussée sur GitHub (`d14cb63`), non déployée.** Les quatre tranches sont livrées : RIP, OSPF (zone unique puis multi-zone), VRRP et BGP simplifié ; le propriétaire avait décidé le 2026-11-13 de réaliser la tranche 4 dans la phase 8 (« la faire dans la phase 8 »). Tous les critères d'acceptation du tableau sont atteints.

### Périmètre retenu

La ligne « phase 8 » de la feuille de route (P-04 et la part routage de P-05) couvre plusieurs protocoles : elle est découpée comme la phase 7 (spécification §17). Chaque tranche est livrée complète (format, moteur, console et formulaires équivalents, observation, documentation de protocole, tests) avant la suivante.

- Dépend de : phase 7 (UDP, sous-interfaces, VLAN), phase 2 (IPv4, routage statique), phase 3 (console, observation), phase 6 (évaluations).
- Inclus, dans l'ordre :
  1. **RIP version 2** (RFC 2453, sous-ensemble pédagogique) : activation par réseau sur un routeur, annonces sur UDP 520, métrique en sauts (16 = inaccessible), horizon partagé, mises à jour déclenchées, expiration et suppression des routes, routes RIP dans la table de routage, reconvergence après une coupure.
  2. **OSPFv2 en zone unique** (RFC 2328, sous-ensemble) : Hello et voisinage, base de données d'état des liens, inondation, calcul du plus court chemin, coût par interface, reconvergence.
  3. **Redondance de passerelle VRRPv3** (RFC 5798, norme ouverte plutôt qu'un protocole propriétaire) : adresse et MAC virtuelles, priorité, préemption, bascule observable depuis un poste.
  4. **OSPF multi-zone**, puis **BGP simplifié**, si les tranches précédentes sont terminées ; sinon reportés par décision explicite à la clôture de la phase.
- Exclus (restent dans la feuille de route) : authentification RIP et OSPF, redistribution entre protocoles, RIPng, OSPFv3 et IPv6 (P-02) ; ACL, NAT/PAT, GRE, IPsec, QoS et AAA (P-05, avec le pare-feu de la phase 10) ; protocoles de redondance propriétaires.
- Données : aucune donnée personnelle ; configuration de routage dynamique ajoutée au format du projet (nouvelle version, migration explicite).

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| RIP | Routeurs sans route statique : chaque réseau devient joignable par les routes apprises ; métriques en sauts observables | atteint : `rip.test.ts` (triangle de référence : métriques 1 et 2, prochains sauts, pings et TTL ; convergence en moins d'une seconde simulée par les demandes de démarrage), `rip.spec.ts` (table RIP du panneau d'exécution, « RIP, métrique 2 » dans `show routes`, ping réussi) |
| RIP | Coupure d'un chemin redondant : route retirée puis chemin de secours, reconvergence mesurée en temps simulé | atteint : `rip.test.ts` (retrait immédiat aux deux extrémités, ping refusé par R1, route de secours en métrique 3 à l'annonce périodique de 30 s, suppression du réseau coupé à +120 s, retour du chemin court au rétablissement ; expiration à 180 s et suppression à 300 s derrière un switch), `rip.spec.ts` (coupure, lecture accélérée, ping TTL 61) |
| RIP | Horizon partagé et métrique 16 observables ; console et formulaires équivalents ; anciens projets migrés sans RIP | atteint : `rip.test.ts` (aucune annonce d'une route sur son interface d'apprentissage, diamètre de 15 sauts, voisin passif, voisin d'un autre réseau), `project/rip.test.ts` (documents identiques, configuration rejouée), `migration.test.ts` (v7 → v8), `rip.spec.ts` (formulaire puis console) |
| OSPF | Voisinages établis, base d'état des liens identique sur tous les routeurs, routes de plus faible coût ; reconvergence après coupure | atteint : `ospf.test.ts` (triangle de référence : voisinages pleins, base identique sur les trois routeurs, coût 30 par R2 plutôt que 40 en direct, ping TTL 61 ; coupure : voisin perdu aussitôt, LSA réseau retiré, détour en coût 40, retour du chemin court après l'attente de 40 s ; réseau à diffusion : DR par priorité, BDR par identifiant, perte du DR détectée après 40 s et nouvelle élection), `ospf.spec.ts` (panneau d'exécution, `show ospf`, `show ospf database`, coupure et détour, élection, formulaire et console équivalents) |
| OSPF multi-zone | Chaque zone garde sa base ; les réseaux des autres zones arrivent par les résumés des routeurs de bordure ; un poste joint une autre zone ; une zone injoignable disparaît des autres | atteint : `ospf-areas.test.ts` (bases par zone identiques entre routeurs, résumés calculés à la main, route inter-zones de coût 40, ping à travers trois zones TTL 60, retrait de proche en proche après coupure, Hello d'une autre zone rejeté), `ospf.spec.ts` (champ de zone, routeur de bordure, base de la zone 1, `show routes`, `show ospf database`, ping) |
| BGP | Sessions entre systèmes autonomes voisins ; réseaux annoncés et chemins d'AS observables ; meilleur chemin et retrait après une coupure | atteint : `bgp.test.ts` (poignée de main TCP vers 179, OPEN, KEEPALIVE, Established ; AS_PATH et NEXT_HOP ; boucle d'AS rejetée ; chemin le plus court et chemin de secours ; ping TTL 62, détour TTL 61 après coupure puis retour ; NOTIFICATION, RST, Hold Time), `bgp.spec.ts` (sessions et table, `show bgp`, coupure et détour, inspecteur, formulaire et console) |
| VRRP | Un poste garde sa passerelle virtuelle quand le routeur maître tombe ; bascule et retour observables | atteint : `vrrp.test.ts` (élection à 3,5703125 s, bascule exactement Master_Down_Interval après la dernière annonce reçue, ARP gratuit et MAC virtuelle déplacée dans le switch, poste dont le cache ARP garde la même MAC virtuelle et dont le ping passe par le secours, retour par préemption et maintien sans préemption), `vrrp.spec.ts` (maître et secours, bascule en lecture accélérée, ping et `arp -a` inchangés, retour, `show vrrp`, formulaire et console) |

### Vérifications de la tranche BGP (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche OSPF multi-zone commitée (`691c29f`).
- Après la tranche : `pnpm check` réussi (lint, typecheck, **557 tests** : format 193, moteur 212, interface 97, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 308 kB (381 kB gzip), Worker 249 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **39 parcours** réussis, dont les 2 de `bgp.spec.ts` ; `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 9 ») ; aucun port de test resté en écoute. Un premier lancement de la suite des comptes sans `PLAYWRIGHT_CHANNEL` a échoué avant tout test (navigateur Playwright non téléchargé, comme prévu) ; relancé correctement.
- Inspection visuelle réelle (Edge, 1 440 px) : panneau d'exécution (sessions, table BGP), inspecteur d'un UPDATE, journal, formulaire de l'onglet Routes. Défauts corrigés : nom de PC2 couvert par une étiquette de port, puis PC2 sous la mini-carte en vue Simulation (disposition revue, D-060).
- Défauts trouvés par les tests et corrigés : ordre d'ouverture attendu des sessions (voisins triés par adresse), taille d'une trame KEEPALIVE (77 octets), code `bgp.route-removed` jamais produit par les scénarios d'observation (scénario de coupure ajouté), deux erreurs de lint (commentaire entre deux `case`, valeur `any` d'un comparateur de test).
- Format **v12**, moteur **0.10.0**, correcteur **v9**. Références consultées le 2026-11-13 : RFC 4271 et RFC 9293 (sections listées dans [protocols/bgp.md](protocols/bgp.md)) ; limites dans cette fiche et D-060.
- Limites connues : eBGP à un saut seulement, ORIGIN, AS_PATH et NEXT_HOP seuls, pas de politique d'import ou d'export, pas de redistribution, pas de MinRouteAdvertisementInterval, TCP réduit sans perte ni retransmission.

### Vérifications de la tranche OSPF multi-zone (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` réussi (lint, typecheck, **539 tests** : format 185, moteur 205, interface 94, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 273 kB (371 kB gzip), Worker 235 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **37 parcours** réussis, dont le parcours multi-zone de `ospf.spec.ts` ; `pnpm test:e2e:accounts` : **5 parcours** réussis (« correcteur version 8 »).
- Inspection visuelle réelle (Edge, 1 440 px) : panneau d'exécution d'un routeur interne et d'un routeur de bordure, base de la zone 1 ; défaut corrigé : adresse de PC3 masquée par une étiquette de port (disposition revue).
- Défaut trouvé par les tests : une attente de coût erronée de ma part (lien R2–R3 compté deux fois) ; le moteur était juste, l'attente a été corrigée après recalcul.
- Format **v11**, moteur **0.9.0**, correcteur **v8**. Références consultées le 2026-11-13 : RFC 2328 §12.4.1, §12.4.3, §16.2, A.4.2, A.4.4.
- Limites connues : ni liens virtuels, ni zones terminales ou NSSA, ni agrégation de plages, ni LSA de types 4 et 5.

### Vérifications de la tranche VRRP (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État de départ : tranche OSPF commitée (`581962e`), vérifications complètes réussies (ci-dessous).
- Après la tranche : `pnpm check` réussi (lint, typecheck, **530 tests** : format 181, moteur 201, interface 93, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 264 kB (369 kB gzip), Worker 230 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **36 parcours** réussis, dont les 2 de `vrrp.spec.ts` (passés aussi deux fois de suite isolément).
- `pnpm test:e2e:accounts` : **5 parcours** réussis (note 30/30 avec « correcteur version 7 ») ; aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge) : panneau d'exécution après bascule, formulaire de l'onglet Routes ; 1 440 px thème sombre, 1 024 px thème clair avec mouvement réduit ; aucun débordement horizontal (mesuré). Captures locales ignorées par Git.
- Défaut trouvé et corrigé : parcours de bascule dépendant de la charge (phrase de bascule sortie des 100 dernières décisions quand la pause arrivait tard pendant la suite complète) : journal filtré sur R2 et lecture ×10. Assertions de tests sans portée réelle repérées à la relecture et remplacées par des vérifications exactes (instant de bascule, seul le maître répond à l'ARP de l'adresse virtuelle).
- Format **v10**, moteur **0.8.0**, correcteur **v7**. Référence consultée le 2026-11-13 : RFC 5798 (sections listées dans [protocols/vrrp.md](protocols/vrrp.md)) ; limites dans cette fiche et D-058.
- Limites connues : un groupe par interface et une adresse virtuelle, IPv4 seulement, intervalle d'annonce et Accept_Mode non configurables (ping de la passerelle virtuelle sans réponse si le maître n'en est pas propriétaire, comportement normatif), pas d'annonce de priorité 0 ni de suivi d'interface.

### Vérifications de la tranche OSPF (2026-11-13, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État commité de départ revérifié avant tout changement (`0db2ed2`) : `pnpm check` réussi, 480 tests.
- Après la tranche : `pnpm check` réussi (lint, typecheck, **509 tests** : format 172, moteur 193, interface 89, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 241 kB (364 kB gzip), Worker 222 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **34 parcours** réussis, dont les 3 de `ospf.spec.ts`.
- `pnpm test:e2e:accounts` : **5 parcours** réussis (création, publication, passage, note 30/30 avec « correcteur version 6 ») ; le processus PostgreSQL orphelin qui bloquait le port 54330 lors des tranches DNS et RIP n'existait plus. Cette exécution vérifie aussi, a posteriori, les attentes de libellé du correcteur actualisées sans être rejouées pour DNS et RIP. Pile isolée arrêtée, aucun port de test resté en écoute.
- Inspection visuelle réelle (Edge) : panneau d'exécution (section OSPF, base d'états des liens), inspecteur d'une mise à jour d'états des liens, journal, formulaire de l'onglet Routes ; 1 440 px thème sombre, 1 024 px thème clair avec mouvement réduit ; aucun débordement horizontal (mesuré). Captures locales ignorées par Git.
- Défauts trouvés et corrigés : temporisation de retransmission laissée active après la réponse (convergence affichée à 45 s au lieu de 40 s) ; clés React en double dans l'inspecteur dès qu'un champ se répète (liens OSPF, et déjà entrées RIP) ; adresse et nom de PC2 masqués par une étiquette de port dans le scénario de référence (disposition revue) ; scénario LAN sans poste câblé (réseaux de postes hors service, rien à router) ; paramètre « from » ambigu (adresse source ou voisin) renommé « neighbor » pour les LSA ; parcours d'import « version future » qui utilisait la version 9, devenue courante.
- Format **v9**, moteur **0.7.0**, correcteur **v6**. Référence consultée le 2026-11-13 : RFC 2328 (sections listées dans [protocols/ospf.md](protocols/ospf.md)) ; limites dans cette fiche et D-057.
- Limites connues : zone unique, réseaux à diffusion seulement, sans accusés de réception ni retransmission des LSA, une description de base par côté, un seul chemin à coût égal, identifiant de routeur non configurable, coût 10 et priorité 1 par défaut choisis par NetForge (la RFC n'en fixe pas).

### Vérifications de la tranche RIP (2026-11-12, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` réussi : lint, typecheck, **480 tests** (format 163, moteur 178, interface 84, contrats 2, API 53 sur PostgreSQL réel) et builds.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **31 parcours** réussis, dont les 2 de `rip.spec.ts`.
- `pnpm test:e2e:accounts` : **non exécuté**, même blocage que pour la tranche DNS (processus PostgreSQL orphelin sur le port 54330). Attente « correcteur version 5 » actualisée dans `evaluations.spec.ts` sans être rejouée ; tests d'API des exercices réussis.
- Inspection visuelle réelle (Edge, 1 440 et 1 024 px, thèmes sombre et clair) : section RIP de l'onglet Routes, table RIP du panneau d'exécution, journal, inspecteur, canevas pendant une panne ; aucun débordement horizontal.
- Défauts trouvés et corrigés : partie basse de la topologie masquée par le panneau de résultats en passant à la vue Simulation (le centre de la vue est désormais conservé quand la zone visible change de taille, D-056) ; étiquettes de port de mon scénario superposées au nom d'un routeur (disposition revue) ; scénario de test dont le réseau d'origine n'était relié à rien (interface inactive, donc non annoncée : comportement correct, test corrigé).
- Format **v8**, moteur **0.6.0**, correcteur **v5**. Références consultées le 2026-11-12 : RFC 2453, RFC 1112, RFC 5771 ; limites dans [protocols/rip.md](protocols/rip.md) et D-056.

## Phase 7 — Commutation avancée et services IP de base : validée par le propriétaire (2026-11-12)

**État : terminée et validée le 2026-11-12, non déployée.** Les quatre tranches du périmètre retenu (VLAN, STP, DHCP, DNS minimal) sont livrées et vérifiées, à une exception près : le parcours navigateur des comptes et évaluations n'a pas été rejoué pour la tranche DNS (voir ses vérifications, libellé confirmé par le propriétaire).

### Périmètre retenu

La ligne « phase 7 » de la feuille de route (P-01, P-02, P-03, P-06) couvre une dizaine de protocoles : elle est découpée (spécification §17, « ne pas développer un module entier sans découpage »). Chaque tranche est livrée complète (format, moteur, console et formulaires équivalents, observation, documentation de protocole, tests) avant la suivante.

- Dépend de : phases 2 et 3 (moteur Ethernet/ARP/IPv4, console, inspecteur), phase 1 (format et commandes).
- Inclus, dans l'ordre :
  1. **VLAN 802.1Q** : ports d'accès et trunks (VLAN natif, VLAN autorisés), tables MAC par VLAN, diffusion limitée au VLAN, étiquette 802.1Q visible dans l'inspecteur, routage inter-VLAN par sous-interfaces de routeur (« router-on-a-stick »). Format .nfg.json version 5 (migration explicite).
  2. **STP** (802.1D, sous-ensemble pédagogique) : élection de la racine par BPDU, coûts, rôles et états des ports, blocage d'une boucle, reconvergence après une coupure.
  3. **DHCP** : serveur sur routeur (plages, passerelle, durée de bail), postes en adressage automatique, échange DORA dans le journal, table des baux.
  4. **DNS minimal** (si les tranches précédentes sont terminées) : noms enregistrés sur un serveur, résolution par les postes.
- Exclus (restent dans la feuille de route) : RSTP, agrégation, LLDP, sécurité de port, VTP, VLAN voix ; IPv6 (P-02) ; relais DHCP ; HTTP/HTTPS, FTP/TFTP, SMTP/POP3, Syslog, NTP, SSH, SNMP ; traceroute, Wi-Fi et clients applicatifs (P-06).
- Données : aucune donnée personnelle ; projets enrichis (configuration de ports de commutateur, sous-interfaces, puis STP, DHCP et DNS).

### Scénarios d'acceptation

| Tranche | Critère | État |
|---|---|---|
| VLAN | Deux postes du même réseau IP mais de VLAN différents ne communiquent pas (l'ARP reste dans son VLAN) | atteint : `vlan.test.ts` (aucune requête ARP reçue par PC1, diffusions limitées au VLAN 20) |
| VLAN | Un même VLAN traverse deux commutateurs par un trunk ; VLAN natif sans étiquette ; VLAN non autorisé bloqué | atteint : `vlan.test.ts` (trames étiquetées sur le trunk seulement, natif sans étiquette, `vlan.not-allowed`) |
| VLAN | Routage inter-VLAN par sous-interfaces : un poste du VLAN 10 joint un poste du VLAN 20 | atteint : `vlan.test.ts`, `vlan.spec.ts` (ping réussi dans le navigateur) |
| VLAN | Tables MAC par VLAN observables ; étiquette 802.1Q dans l'inspecteur ; console et formulaires équivalents | atteint : `vlan.test.ts` (même MAC dans deux VLAN), `cli.test.ts` (documents identiques, configuration rejouée), `vlan.spec.ts` (inspecteur « TPID 0x8100, VID 10 », formulaire puis `show vlans`) |
| VLAN | Projets version 4 migrés : comportement inchangé (tous les ports en VLAN 1) | atteint : migration testée ; 117 tests du moteur antérieurs inchangés ; parcours navigateur existants réussis |
| STP | La boucle de commutation de référence converge sans tempête ; un port bloqué ; le ping réussit ; reconvergence après coupure | atteint : `stp.test.ts` (même boucle interrompue sans STP, convergée avec ; écoute 0 s, apprentissage 15 s, transmission 30 s), `stp.spec.ts` (port bloqué, coupure, ping en échec puis réussi, `show spanning-tree`) |
| DHCP | Un poste obtient adresse et passerelle ; DORA observable ; plage épuisée signalée | atteint : `dhcp.test.ts` (DORA, clients distincts, ping distant, épuisement, libération, T1/T2/expiration, VLAN, déterminisme), `dhcp.spec.ts` (formulaires, console, inspecteur et baux) |
| DNS | Un poste résout un nom enregistré sur le serveur et joint l'hôte par son nom ; question et réponse observables | atteint : `dns.test.ts` (question unicast vers le port 53 depuis un port éphémère, réponse d'autorité, taille comptée à la main, ping par nom, autre réseau, poste en DHCP), `dns.spec.ts` (nslookup, ping par nom, inspecteur, service dans le panneau d'exécution) |
| DNS | Nom inconnu, poste sans serveur, serveur muet ou injoignable : échec explicite | atteint : `dns.test.ts` (NXDOMAIN, aucun serveur, service désactivé : retransmission à 5 s et abandon à 15 s, absence de route ou d'adresse, câble coupé), `dns.spec.ts` (« nom inexistant (NXDOMAIN) » dans la console et les résultats de ping) |
| DNS | Console et formulaires équivalents ; anciens projets migrés sans DNS ; évaluations protégées | atteint : `project/dns.test.ts` (documents identiques, configuration rejouée), `migration.test.ts` (v6 → v7), `evaluation.test.ts` (fonction « addressing »), `dns.spec.ts` (nom ajouté au formulaire puis retiré à la console) |

### Vérifications de la tranche DNS (2026-11-12, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- État commité de départ revérifié avant tout changement (`a07b0a7`, travaux DNS mis de côté) : `pnpm check` réussi, 415 tests.
- Après la tranche : `pnpm check` réussi (lint, typecheck, **454 tests** : format 155, moteur 164, interface 80, contrats 2, API 53 sur PostgreSQL réel ; builds). Bundle principal 1 166 kB (344 kB gzip), Worker 186 kB.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **29 parcours** réussis (dont les 2 de `dns.spec.ts`), deux fois (avant et après les corrections visuelles).
- `pnpm test:e2e:accounts` : **non exécuté**. Un processus PostgreSQL orphelin d'une exécution antérieure (PID 28932, lancé à 17:34, parent disparu, binaire `@embedded-postgres` du dépôt) garde le port 54330 ; son arrêt a été refusé par le mode automatique de l'outil et reste à décider par le propriétaire. Attente « correcteur version 4 » actualisée dans `evaluations.spec.ts` sans être rejouée. Contrôle partiel : tests d'API des exercices (note, versions du correcteur et du moteur) réussis sur PostgreSQL réel. Le propriétaire a confirmé le 2026-11-12 cette mise à jour du libellé sur la foi de ces tests d'API ; le parcours navigateur reste non rejoué (processus orphelin toujours actif à cette date).
- Inspection visuelle réelle (Edge) : formulaire « Serveur DNS » d'un PC, section « Service DNS » d'un routeur, console (nslookup, ping par nom, NXDOMAIN), résultats des pings, service dans le panneau d'exécution, inspecteur DNS ; thèmes sombre et clair, 1 440 et 1 024 px (mouvement réduit à 1 024 px) ; aucun débordement horizontal. Captures locales ignorées par Git.
- Défauts trouvés et corrigés : retrait d'un nom absent qui activait le service (travaux repris) ; « 10.0.0 » accepté comme nom d'hôte (dernier label désormais alphabétique, RFC 1123 §2.1) ; paquet animé étiqueté « ICMP » pour tout datagramme UDP, DHCP compris (étiquette du protocole transporté, testée) ; ligne « Serveur » d'un nslookup en échec affichée comme une erreur ; commande de console tapée avant le chargement du moteur dans le parcours (attente explicite) ; retours d'expressions vides signalés par le lint.
- Format **v7**, moteur **0.5.0**, protocole du Worker **2**, correcteur **v4**. Références consultées le 2026-11-12 : RFC 1035, RFC 1123, RFC 6335 ; limites dans [protocols/dns.md](protocols/dns.md) et D-055.
- Limites connues de la tranche : pas d'option DHCP 6 (serveur DNS du poste saisi à la main), aucun cache ni fichier hosts, enregistrements A seulement, pas de récursion ni d'erreur ICMP « port inaccessible » ; critères d'exercice toujours exprimés par adresse. Les trois simplifications principales (serveur saisi à la main, aucun cache, enregistrements nom → IPv4 seulement) ont été prises en compte par le propriétaire le 2026-11-12.

### Vérifications de la tranche DHCP (2026-11-12)

- Format **v6** : migration explicite des anciens fichiers v5 (adresses, VLAN et STP conservés) ; fixtures navigateur régénérées depuis le moteur.
- Lint et typage réussis ; **415 tests** (format 139, moteur 148, interface 73, contrats 2, API 53 sur PostgreSQL réel) et builds réussis. Avertissement Vite conservé : bundle principal 1 141 kB, 338 kB gzip ; Worker 179 kB.
- Parcours navigateur : **27 parcours réussis** après actualisation de l'attente d'export v5 → v6. Les deux nouveaux parcours DHCP ont aussi réussi isolément. Suites navigateur et compte rejouées séparément : leurs dossiers de traces communs provoquaient une collision lors d'une exécution simultanée.
- Parcours de compte et évaluations : **5 parcours réussis**, dont création, publication, passage et note 30/30 sur le correcteur v3 ; pile locale isolée arrêtée. Ancienne attente sur « correcteur version 2 » actualisée après vérification du résultat.
- Inspection visuelle réelle (Edge) : formulaires DHCP et état des baux, thèmes sombre et clair, 1 440 et 1 024 px ; aucun débordement horizontal. Mouvement réduit activé à 1 024 px. Captures locales ignorées par Git ; détecteur Impeccable sans constat sur les composants modifiés.
- Défauts corrigés : gabarits DHCP absents ; ancien fichier v5 rendu illisible sans migration ; changements DHCP non protégés dans les évaluations ; contrôles de ping exécutés avant l'attribution ; ancienne temporisation supprimant une adresse réattribuée ; offres sans expiration ; champ du port UDP écrasé par le nom de l'interface dans les explications. Les diffusions DHCP reçues par des postes sans service serveur sont expliquées sans les présenter comme des pannes.
- Correcteur **v3**, moteur **0.4.0**. Références consultées le 2026-11-12 : RFC 2131 et 2132, limites documentées dans [protocols/dhcp.md](protocols/dhcp.md).
- Environnement : le nettoyage automatique de PostgreSQL et du serveur Vite est bloqué dans le bac à sable Windows ; les processus de test identifiés sont arrêtés avec autorisation, puis les vérifications complètes exécutées avec le nettoyage autorisé. Aucun service distant modifié.

### Vérifications de la tranche STP (2026-11-12)

- `pnpm check` : **385 tests** (format 124, moteur 135, interface 71, contrats 2, API 53) et builds réussis ; `pnpm test:e2e` : **25 parcours** (dont `stp.spec.ts`) ; `pnpm test:e2e:accounts` : **5 parcours**.
- Inspection visuelle (Edge, 1440 px) : port bloqué marqué « ⊘ bloqué » sur le canevas, section Spanning Tree du panneau d'exécution.
- Défauts trouvés et corrigés : sections du panneau d'exécution sans nom accessible (reliées à leur titre) ; référence erronée dans un commentaire (valeurs par défaut attribuées à la RFC 4188, qui ne les donne pas) ; modification de STP non protégée dans les évaluations (fonction « switching » couvrant VLAN et STP).

### Vérifications de la tranche VLAN (2026-11-12, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` : lint, typecheck, **368 tests** (format 116, moteur 127, interface 70, contrats 2, API 53) et builds réussis.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **24 parcours** réussis (dont `vlan.spec.ts`) ; `pnpm test:e2e:accounts` : **5 parcours** réussis.
- Inspection visuelle (Edge, 1440 px) : formulaires de port de switch et de sous-interfaces, canevas annoté. Défaut trouvé et corrigé : étiquettes de port annotées qui couvraient le nom du switch (éloignées du symbole).
- Défauts trouvés par les tests et corrigés : configuration vide d'un équipement ajouté comptée comme changement d'adressage (évaluations) ; ports de switch non protégés par les fonctions autorisées des évaluations (fonction « vlans », correcteur version 2) ; test d'API qui attendait la version 4 du format en dur.

## Phase 6 — Exercices éditables et notes vérifiées : validée par le propriétaire (2026-11-12)

**État : terminée et validée le 2026-11-12, déployée le même jour.** Tous les critères de la phase sont vérifiés localement (moteur, API sur PostgreSQL réel, parcours navigateur). Production : migration additive appliquée à la base Neon par le build de prévisualisation ; prévisualisation puis https://netforge-amber.vercel.app vérifiées (base prête, sécurité inchangée, nouvelles routes protégées : 401 sans session ; pages Parcours, /exercices et /evaluation/… sans erreur ni violation de la politique de contenu dans Edge). Parcours connecté complet non rejoué en production (comptes de test impossibles sans boîte de courrier lisible) : vérifié en local de bout en bout.

### Périmètre retenu

- Dépend de : phase 3 (format d'exercice, critères comportementaux, moteur), phase 5 (comptes vérifiés, API, base, sécurité).
- Inclus :
  - **Éditeur d'exercices** (compte requis) : énoncé, objectif, niveau, topologie initiale copiée d'un projet, fonctions autorisées, étapes (observer, hypothèse, mesure, correction, retest, bilan), critères comportementaux, barème, indices progressifs et pénalité ; validation en direct par le schéma du moteur ; essai en mode entraînement. Exercices enregistrés dans le compte, privés à leur auteur.
  - **Publication en évaluation** : instantané immuable d'une révision, lien non devinable, nombre de tentatives, fermeture par l'auteur.
  - **Passage d'une évaluation** (compte vérifié) : partie publique seulement (sans critères, bonnes réponses, retours, bilan ni indices non demandés) ; indices délivrés et comptés par le serveur ; soumission du projet final et des réponses.
  - **Correction serveur bornée et versionnée** : moteur exécuté par l'API, graine fixe, limites de taille, d'équipements, de critères et d'événements ; dépassement → diagnostic explicite sans note ; résultat immuable avec version du correcteur, révision et empreinte de l'exercice, empreinte de la soumission.
  - Notation en évaluation : hypothèse et mesure par réponse, correction par critères sur le projet soumis, retest par re-simulation du contrôle sur le projet soumis ; l'étape « observer » (démarche, invérifiable a posteriori) n'est pas notée.
- Exclus : classes, rôles formateur et consultation des notes par l'auteur, export des notes (phase 17, J-02) ; édition d'exercices en invité et échange de fichiers d'exercice ; quiz (J-01) ; nouveaux types de critères au-delà du ping et du service optique.
- Données : aucune nouvelle donnée personnelle ; une tentative relie un compte, un instantané d'évaluation, les indices demandés et le résultat.

### Scénarios d'acceptation (spécification §13 et §17)

| Critère | État | Preuve |
|---|---|---|
| Exercice créé dans l'éditeur puis joué | atteint | `evaluations.spec.ts` : création depuis le projet ouvert, hypothèse, critère, indice, enregistrement, essai en entraînement, publication, passage par un élève avec correction à la console, note 30/30 |
| Plusieurs solutions valides acceptées | atteint | route exacte et route par défaut notées au maximum : `evaluation.test.ts` (moteur) et `exercises.e2e.test.ts` (deux élèves, API) |
| Score falsifié côté client rejeté | atteint | corps portant `score`, `result` ou des points refusés (400) sans consommer la tentative ; note recalculée par le serveur (20/70 pour un projet non corrigé) et enregistrée avec les versions |
| Critères privés jamais envoyés au navigateur | atteint | toutes les réponses destinées à l'élève inspectées (évaluation, tentative, indice, note) : ni critères, bonnes réponses, retours, bilan avant la note, ni indices non demandés ; page de l'élève sans critère (parcours navigateur) |
| Diagnostic clair d'une limite d'évaluation | atteint | boucle de commutation soumise : 422 `evaluation.limit-exceeded` (limite, maximum, étape), aucune note, tentative intacte ; message français dans le panneau |
| Versionnement des évaluations | atteint | nouvelle révision republiée : instantanés distincts (révision, empreinte), note passée inchangée ; version du correcteur, du moteur et empreinte de la soumission enregistrées |

### Vérifications exécutées (2026-11-12, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` : lint, typecheck, **343 tests** (format 102, moteur 117, interface 69, contrats 2, API 53 sur PostgreSQL embarqué réel) et builds réussis.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **23 parcours** réussis ; `pnpm test:e2e:accounts` : **5 parcours** réussis (4 de compte + l'évaluation de bout en bout), pile isolée arrêtée proprement.
- Inspection visuelle réelle (Edge, 1440 et 360 px) : Parcours, éditeur, publications, page de l'évaluation, panneau du laboratoire, confirmation, résultat. Défauts trouvés et corrigés : contrôle de retest par défaut vers la passerelle du poste (réussi sans rien corriger), bilan affiché vide avant la note, « À retenir » répété dans le résultat, libellé « Contrôle du moteur » en double, police à chasse fixe sur les champs de texte libre ; sélecteur ambigu « Indice 1 » / « Retirer l'indice 1 ».
- Défauts trouvés par les tests et corrigés : configuration vide d'un équipement ajouté comptée comme un changement d'adressage ; références d'équipement des exercices plus strictes que les identifiants de projet (projets importés refusés).

### Limites connues

- Exercice local ou évaluation : la topologie initiale (pannes optiques comprises) est envoyée au navigateur, qui exécute la simulation ; un élève déterminé peut lire ces données. Seuls les critères, réponses, retours, bilans et indices non demandés restent sur le serveur (spécification §13).
- L'étape « observer » n'est pas notée en évaluation (démarche invérifiable après coup) ; une hypothèse se joue en une réponse (pas de second essai) ; une correction n'est accordée que si tous ses critères passent.
- L'auteur ne voit que le nombre de tentatives de ses publications, pas les notes ni les élèves (phase 17).
- Les fonctions « simulation » et « console » ne sont pas contrôlées : elles ne modifient pas le projet.


## Phase 5 — Comptes, projets privés et déploiement : validée par le propriétaire (2026-11-12)

**État : terminée le 2026-11-11, validée le 2026-11-12.** Partie locale vérifiée, puis mise en production sur https://netforge-amber.vercel.app (projet Vercel existant, base Neon, courrier Gmail dédié) : prévisualisation et production vérifiées, courrier de validation réel reçu par le propriétaire (dans les indésirables, voir limites).

### Périmètre retenu

- Dépend de : phase 1 (projets, stockage), phase 0 (API, Prisma).
- Inclus : inscription, validation d'adresse (reprise contre un compte précréé), connexion, récupération, sessions révocables, CSRF, en-têtes, limites anti-abus partagées, capture SMTP locale, projets privés avec révisions et copie volontaire des projets locaux, pages de compte (360 px, clavier), déploiement sur le projet Vercel existant.
- Exclus : changement d'adresse et suppression de compte depuis l'interface, second facteur, classes et notes (phases 6 et 17).
- Données : aucune donnée personnelle autre que l'adresse e-mail ; détails dans [securite.md](securite.md).

### Critères de sortie (spécification §14.7 et §17)

| Critère | État | Preuve |
|---|---|---|
| Authentification : adresse vérifiée avant accès privé | atteint | `auth.e2e.test.ts`, `accounts.spec.ts` ; inscription, validation et connexion réelles en production |
| Tests de la section 14.7 | atteints | tableau de [securite.md](securite.md) ; CSRF, origine et cookies revérifiés sur l'adresse déployée |
| Isolation des utilisateurs | atteint (local) | `projects.e2e.test.ts` |
| Sessions : déconnexion, expiration, révocation globale | atteint (local) | `auth.e2e.test.ts` (horloge contrôlée) |
| Sauvegarde et relecture après rechargement et redémarrage | atteint (local) | relecture en base, redémarrage de l'API, navigateur vierge |
| Page de connexion, accès invité, mobile, clavier | atteint | `accounts.spec.ts` (360 px, clavier), captures Edge 1440/1024/360, sombre/clair ; photo du propriétaire (D-047) |
| Courrier de validation réel en production | atteint, avec limite | courrier reçu par le propriétaire depuis l'adresse dédiée, lien de validation fonctionnel ; classé en indésirables |
| Déploiement vérifié (prévisualisation, production) | atteint | deux prévisualisations protégées puis production : voir ci-dessous |

### Vérifications exécutées (2026-11-11, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` (après les corrections du déploiement et D-050) : lint, typecheck, **308 tests** (format 102, moteur 101, interface 60, contrats 2, API 43 sur PostgreSQL embarqué réel) et builds réussis ; `pnpm test:e2e:accounts` relancé après D-050 : 4 parcours réussis.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **23 parcours** réussis ; `pnpm test:e2e:accounts` : **4 parcours de compte** réussis sur pile isolée (PostgreSQL, courrier, API, interface).
- `pnpm test:perf` : inchangé (calcul 100 équipements et tempête sans tâche longue).
- Parcours réel par l'API locale (`curl`/Node) : inscription, courrier capturé par `pnpm mail:local`, validation, connexion, projet en base, déconnexion.
- Inspection visuelle réelle (Edge) : connexion 1440 px (sombre) et 360 px (clair), erreur de politique, « Vérifiez votre adresse », confirmation, projets du compte. Défauts trouvés et corrigés : en-tête débordant de 192 px à 360 px, jeton de session à rafraîchir après connexion, cookie de session effacé puis reposé dans la même réponse, délai de renvoi qui bloquait un courrier d'un autre type, processus `io_worker` orphelins de PostgreSQL 18 sous Windows, test de session générant une erreur 401 dans la console à chaque visite.

### Mise en production (2026-11-11, D-048, D-049)

Services validés par le propriétaire : Vercel Hobby (projet `netforge` existant, usage personnel non commercial), PostgreSQL Neon formule gratuite (base `neon-bronze-flask`, Frankfurt, sans moyen de paiement), courrier par un compte Gmail dédié. Secrets saisis par le propriétaire dans Vercel ou injectés par l'intégration Neon ; `CSRF_SECRET` généré sur le poste et transmis à Vercel sans affichage, distinct pour Production et Preview.

- **Build Vercel** : installation figée, pnpm 12.18.0 par Corepack, client Prisma généré, 3 migrations appliquées à la base Neon, puis « No pending migrations » aux déploiements suivants (schéma conservé).
- **Prévisualisation** (protégée par l'authentification Vercel, interrogée par `vercel curl`) puis **production** (adresse publique, `curl` ordinaire) : `/api/health/ready` 200 avec la base ; `/api/auth/session` 200 sans compte, `Cache-Control: no-store`, cookie `__Host-nf_pre; Path=/; HttpOnly; SameSite=Lax; Secure` sans `Domain` ; écriture depuis une autre origine sans jeton → 403 `csrf.invalid` ; même origine avec jeton → 401 `auth.invalid-credentials` (CSRF et origine `https://netforge-amber.vercel.app` acceptés) ; route d'API inconnue → 404 `request.not-found` ; pages avec CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP ; routes de l'application servies par `index.html` ; ressources en cache immuable. Fonction exécutée à Frankfurt (`x-vercel-id` … `fra1`).
- **Navigateur réel sur la production** (Edge sans interface) : exercice lancé, ping simulé dans le worker, export téléchargé, vue Optique, page de connexion ; aucune erreur ni violation de la politique de contenu dans la console.
- **Parcours réel du propriétaire** : inscription avec sa propre adresse, courrier reçu, validation et connexion réussies. Compte conservé (pas une donnée de test).
- **Changement demandé par le propriétaire** : mot de passe de 12 caractères au moins, 15 recommandés (D-050). Déployé en production et vérifié sans créer de compte : 11 caractères → `auth.password-too-short`, 12 caractères triviaux → `auth.password-weak` (longueur acceptée) ; nouvelle indication présente dans l'interface servie. Changement de mot de passe depuis le compte connecté non ajouté : le parcours « Mot de passe oublié ? » suffit (choix du propriétaire).
- **Photo de connexion du propriétaire (D-047)** : déployée et vérifiée en production dans Edge (1440, 1024 et 360 px, thèmes sombre et clair) : image adaptée à la largeur, aucun défilement horizontal, aucune erreur ni violation de la politique de contenu ; WebP servi en cache immuable.
- **Défauts trouvés et corrigés** : build exécuté deux fois (Vercel relançait le script `vercel-build`, renommé `build:vercel`) ; script d'installation Linux de PostgreSQL embarqué non autorisé (nécessaire à la CI ; lu puis autorisé) ; `vercel link` ajoutait `.env*` au `.gitignore`, ce qui aurait ignoré les `.env.example` (ajout annulé).

### Limites connues

- Le courrier de validation est arrivé dans les **indésirables** : adresse Gmail neuve sans réputation d'envoi, liens vers un domaine partagé `vercel.app`. Contournements gratuits : « Non spam » et ajout de l'expéditeur aux contacts côté destinataire ; la réputation s'améliore avec l'usage. Une amélioration nette demanderait un domaine propre (payant), écarté par les contraintes du projet. L'interface prévient déjà que la réception n'est pas garantie.
- Prévisualisations et production partagent la même base : une prévisualisation qui contient une nouvelle migration l'applique à la base de production (D-049).
- Non vérifié en production : copie d'un projet local vers le compte et relecture après rechargement (vérifiée en local et dans les parcours de compte) ; récupération du mot de passe par courrier réel.
- Neon a activé par défaut sa propre authentification (« Neon Auth », variables `NEON_AUTH_BASE_URL` et `VITE_NEON_AUTH_URL`) : inutilisée par NetForge, non lue par l'interface, réglage non modifiable après création.


## Phase 4 — Premier laboratoire FTTH : validée par le propriétaire (2026-11-11)

Commit `368d93d`. Détail ci-dessous.

### Périmètre retenu

- Dépend de : phase 2 (projet, éditeur) ; indépendant du moteur à événements (le bilan optique est un calcul statique).
- Inclus : équipements passifs génériques (OLT-16, ONT-1G, tiroir optique ODF-12, coupleurs 1:2 à 1:64, PBO-8, PTO, boîtier d'épissure BPE-12) à ports explicites ; fibres G.652.D et G.657.A2, câble de transport/distribution ou câble court (jarretière, intérieur, raccordement), longueurs en mètres ; connecteurs SC/LC APC/UPC ; compatibilité des connectiques (cuivre/fibre, E-13) ; chemins OLT → ONT et bilan par direction (1 490 nm descendant, 1 310 nm montant) avec contribution de chaque composant, marges, réserve d'ingénierie et limites du profil GPON classe B+ ; photomètre ; pannes simples (coupure, courbure, connecteur sale, épissure défectueuse, incompatibilité de polissage) et interventions de réparation ; exercice local de dépannage.
- Exclus : enregistrement PON (numéro de série), VLAN de service et partage de bande passante, OTDR, XGS-PON (phase 9) ; exports CSV/PDF des bilans (phase 15).
- Scénarios d'acceptation : chemin calculé à la main retrouvé à 0,01 dB ; cascade de coupleurs ; plusieurs branches ; limites de réception (sensibilité, surcharge) ; fibre coupée ; aucun double comptage d'une connexion ; exercice de dépannage terminé.
- Données : valeurs normatives vérifiées (UIT-T G.984.2 annexe A, G.652, G.657, G.671), consignées dans docs/protocols/ftth-bilan-optique.md.

### Critères de sortie (spécification §12 et §17)

| Critère | État | Preuve |
|---|---|---|
| Calculs manuels de référence | atteint | chemin ONT1 calculé à la main (24,974 dB, marge 3,026 dB dans les deux sens) retrouvé à 10⁻⁹ dB près ; contributions élément par élément dans l'ordre de chaque sens (`optics.test.ts`) ; valeurs affichées vérifiées dans le navigateur (e2e « formateur ») |
| Absence de double comptage | atteint | une connexion par extrémité de câble sur un connecteur, une épissure par équipement : 4 connexions, 7 épissures, 2 coupleurs, 6 fibres, chacun une seule fois (`optics.test.ts`) |
| Marges explicables | atteint | puissance reçue au pire cas, seuil (sensibilité + pénalité), marge, marge avant surcharge, budget disponible, réserve conseillée, contribution de chaque élément ; sensibilité insuffisante, surcharge et marge faible testées |
| Cascade, branches, fibre coupée, limites | atteint | coupleurs 1:8 puis 1:4 et trois branches ; coupure (plus de lumière en aval, lumière normale en amont) ; cascade 1:64 + 1:8 sous la sensibilité ; ONT relié directement à l'OLT en surcharge |
| Pannes simples, symptômes seuls pour l'élève | atteint | coupure, courbure, connecteur sale, épissure défectueuse, polissage APC/UPC (sans pénalité inventée) ; onglet Pannes et pertes de panne masqués en exercice (e2e) |
| Photomètre | atteint avec limite | mesure au pire cas, écart au bilan égal à la perte de panne, descendant et montant ; source lumineuse séparée non modélisée |
| Exercice local de dépannage | atteint | « L'abonné sans service » : mesurer, situer, mesurer de proche en proche, inspecter, nettoyer, remesurer, 100/100 (e2e) |
| Compatibilité des connectiques (E-13) | atteint avec limite | cuivre ↔ fibre refusé avec explication ; ports compatibles seuls proposés ; modules SFP reportés |
| Format et migrations | atteint | format v4 (fibres, pannes, catalogue 2) ; migration v3 → v4 et chaîne v1 → v4 testées ; format d'exercice v2 compatible v1 |

### Vérifications exécutées (2026-11-11, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` : lint, typecheck, **268 tests** (format 102, moteur 101, interface 57, contrats 2, API 6) et builds réussis.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **23 parcours réussis** (dont 3 de la phase 4 : formateur, éditeur, exercice).
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:perf` : seuils respectés (calcul 7 ms pour 100 équipements, aucune tâche longue pendant le calcul ; tempête interrompue sans tâche longue).
- Bilan optique sur un grand PON (456 équipements, 448 chemins) : 7 ms ; mesure au photomètre : 2 ms.
- Inspection visuelle réelle (captures Edge) : vue Optique en exercice (liste des chemins, état sous chaque ONT, bilan, photomètre, inspection, intervention), thèmes sombre et clair, 1440 et 1024 px ; aucun défilement horizontal, aucune erreur console. Défauts trouvés et corrigés : topologie FTTH hors de la zone visible à l'ouverture (ajustement automatique, D-040), bilan illisible dans le panneau étroit (une grandeur par ligne), marge de conception confondue avec l'état réel en exercice (libellé explicite), liste « Équipements du projet » écrasée sous les notes par la palette allongée (sections non compressibles).
- Relecture des références : la note 1 du tableau 2 de G.652 exclut aussi les câbles de raccordement de la valeur 0,40 dB/km ; les catégories de câble ont été corrigées en conséquence et les références recalculées (D-037).

### Limites connues

- Mesures déterministes au pire cas ; affaiblissement identique à 1 310 et 1 490 nm ; épissures par fusion à alignement actif seulement ; ni réflectance, ni OTDR, ni atténuateur.
- Service PON non simulé : un ONT « conforme » a un chemin optique correct, il n'est pas enregistré (phase 9).
- Exercice FTTH : la panne reste lisible dans le fichier exporté (entraînement local, D-038).
- Modules SFP et connectique cuivre détaillée reportés (phases 9 et 12).

## Phase 3 — Observation, CLI et premier exercice : validée par le propriétaire (2026-11-11)

Commits `e868461` et `4860f4c` (rappel quand la simulation est en pause). Détail ci-dessous.

### Périmètre retenu

- Dépend de : phase 2 (moteur, trace structurée, vue Simulation).
- Inclus : inspecteur des décisions et des unités de données (champs modélisés uniquement, correspondance OSI) ; explications à deux niveaux (débutant, technique) produites depuis les faits du moteur ; suivi d'un échange de bout en bout et « Pourquoi ? » sur un écho en échec ; animation des trames issues des événements du moteur (arrêt en pause, rendu statique avec mouvement réduit) ; console d'équipement originale (modes, aide, historique, complétion, erreurs pédagogiques) utilisant les mêmes commandes métier que les formulaires ; outils PC minimaux (ping, configuration IP, table ARP) ; effacement des tables ARP/MAC ; premier exercice local guidé (observer, hypothèse, mesure, correction, nouveau test, explication) dans une page Parcours ; annotations libres (format v3) ; mini-carte et glisser-déposer depuis la palette (reportés de la phase 2).
- Exclus : traceroute et autres outils PC (phase 14) ; éditeur d'exercices et notes vérifiées côté serveur (phase 6) ; comptes (phase 5).
- Scénarios d'acceptation : suivre un écho de bout en bout (journal filtré, inspecteur, animation) ; expliquer l'échec d'un ping au niveau débutant et technique ; configurer une adresse et une route par la console puis par le formulaire et obtenir le même projet ; terminer l'exercice guidé avec plusieurs corrections valides acceptées.
- Données : exercice embarqué validé à l'exécution (Zod), progression locale à l'appareil.

### Critères de sortie (spécification §10, §13, §15.5 et §17)

| Critère | État | Preuve |
|---|---|---|
| Suivre un échange de bout en bout | atteint | « Suivre cet échange » : journal filtré, chemin en cyan sur le canevas, inspecteur, cause remontable ; e2e « suivre un échange » |
| Expliquer un échec | atteint | « Pourquoi ? » mène à la décision fautive ; deux niveaux d'explication pour chaque code ; e2e « expliquer un échec » ; `simulation.test.ts` (toutes les phrases sur des traces réelles) |
| Même comportement par CLI et formulaire | atteint | `cli.test.ts` : documents identiques (adresse, route, configuration PC), mêmes refus ; e2e « console » (adresse saisie à la console visible dans le formulaire) |
| Terminer un exercice local guidé | atteint | « Le retour manquant » : observer, hypothèse, mesure, correction par la console, nouveau test, explication, score 80/100 ; progression conservée au rechargement (e2e) ; corrections multiples acceptées (`exercise.test.ts`) |
| Inspecteur limité aux champs modélisés, couches OSI | atteint | couches Ethernet, ARP, IPv4, ICMP, datagramme recopié ; [docs/protocols](protocols/README.md) |
| Animer uniquement les échanges réels, arrêt en pause, mouvement réduit | atteint | une animation par décision `eth.transmit`, croix sur abandon (`animation.test.ts`) ; arrêt en pause ; rendu immobile avec `prefers-reduced-motion` (D-032) |
| CLI originale à modes, aide, historique, complétion, erreurs pédagogiques | atteint | [docs/cli.md](cli.md) ; 18 tests de l'interpréteur ; e2e |
| Outils PC minimaux | atteint avec limite | `ping`, `ipconfig`, `arp -a`/`-d` ; traceroute reporté |
| Annotations (E-11), mini-carte et glisser-déposer (E-12) | atteint | format v3 (`annotations.test.ts`, migrations) ; e2e « notes libres » et « glisser-déposer » |
| Interface fluide | atteint | mesures inchangées : aucune tâche longue pendant le calcul (100 équipements et tempête) |

### Vérifications exécutées (2026-11-11, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157)

- `pnpm check` : lint, typecheck, **215 tests** (format 85, moteur 76, interface 46, contrats 2, API 6) et builds réussis.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **19 parcours réussis** (phase 1 : 8, phase 2 : 5, phase 3 : 6).
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:perf` : seuils respectés, 3 essais (calcul 4–7 ms, aucune tâche longue pendant le calcul ; import : une tâche de 65–95 ms).
- Inspection visuelle réelle (captures Edge) : inspecteur, niveau technique, échange suivi, animation en cours de saut, « Pourquoi ? », console, page Parcours, guide d'exercice, notes et mini-carte ; thèmes sombre et clair ; 1440 et 1024 px ; aucun défilement horizontal, aucune erreur console. Défauts corrigés : guide d'exercice qui écrasait le canevas (déplacé dans le panneau droit), mini-carte trop envahissante sur un canevas étroit (masquée sous 640 px), invite de console non annoncée (désormais dans le nom accessible du champ).

### Limites connues

- Un seul exercice embarqué ; correction locale, non vérifiée par un serveur (phase 6).
- Pas de traceroute ni de ping depuis un routeur ; console disponible seulement dans la vue Simulation.
- Une note ajoutée au centre de la vue peut recouvrir un équipement (déplaçable à la souris ou aux flèches).
- Bundle web : 908 kB (274 kB gzip) + Worker 145 kB ; la correction des exercices embarque le moteur côté interface. Avertissement Vite conservé.
- Docker Compose toujours non testé ; CI jamais exécutée (pas de push).

### Prochaine action

Validation de la phase 3 par le propriétaire, puis phase 4 (premier laboratoire FTTH : bilan optique, photomètre, pannes simples, exercice de dépannage).

## Phase 2 — Moteur LAN puis routage statique : validée par le propriétaire (2026-11-11)

Commits `5332c15` et `b599f4b` (pertes et erreurs en rouge, demandé pendant la validation). Détail ci-dessous.

### Périmètre retenu

- Inclus : moteur à événements discrets (horloge virtuelle, file stable, générateur à graine, limites) ; Ethernet, commutation (apprentissage, vieillissement, inondation), ARP, IPv4, ICMP (écho, inaccessible, temps dépassé), routage statique ; ping ; coupure de câble injectée ; adaptateur Web Worker ; vue Simulation (barre, journal, pings, tables) ; routes statiques dans l'éditeur (format v2) ; avertissement de boucle de commutation ; scénario de performance de 100 équipements.
- Exclus (phases ultérieures) : animations des paquets, inspecteur de trames, explications à deux niveaux, CLI, outils PC, exercice (phase 3) ; mini-carte et glisser-déposer (reportés en phase 3, D-028) ; VLAN, STP, DHCP, DNS (phase 7) ; routage dynamique (phase 8).

### Critères de sortie (spécification §9 et §17)

| Critère | État | Preuve |
|---|---|---|
| Même sous-réseau, caches vides : ARP puis ICMP | atteint | `lan.test.ts` (ordre des décisions) ; e2e « premier parcours » (LAN construit à la main) |
| Nouveau ping avant expiration : entrée ARP réutilisée | atteint | `lan.test.ts` ; e2e « premier parcours » |
| Destination distante : route et prochain saut appropriés | atteint | `routing.test.ts` (passerelle, deux routeurs, plus long préfixe) ; e2e « routage statique » |
| Destination distante sans route ni passerelle : échec expliqué | atteint | `routing.test.ts` (PC sans passerelle, passerelle hors réseau, routeur sans route + ICMP) ; e2e « panne de câble » |
| Aller possible, retour impossible : cause identifiable | atteint | `routing.test.ts` (chez la destination et chez un routeur) ; e2e : « R2 abandonne le paquet : aucune route ne correspond à 10.0.1.10… » |
| Lien déconnecté : aucune transmission | atteint | `lan.test.ts` (câble absent, coupé, trame perdue en transit) ; e2e « panne de câble » |
| Réinitialisation puis scénario identique : même trace | atteint | `determinism.test.ts` (même graine, rejeu du journal des commandes, ordre du document) ; `host.test.ts` (réinitialisation) |
| Apprentissage et vieillissement MAC, destination inconnue, expiration ARP, TTL, sélection des routes | atteint | fiches [docs/protocols](protocols/README.md) et tests associés ; expirations testées en temps virtuel |
| Pertes et erreurs mises en évidence (demande du propriétaire, 2026-11-11) | atteint | journal et bilans de ping en rouge avec symbole « ✕ » et texte, filtre « Pertes et erreurs uniquement » ; `simulation.test.ts` (classement sur des traces réelles), e2e « routage statique » |
| Caches et tables observables | atteint | panneau « État d'exécution » (interfaces, table MAC, cache ARP, résolutions en cours, table de routage avec routes inactives) ; e2e |
| Trace structurée | atteint | événement, cause, instant, équipement, port, échange, code stable, paramètres, unité de données ; phrase française pour chaque code (`simulation.test.ts` de l'interface, sur des traces réelles) |
| Limites d'exécution | atteint | interruption propre et expliquée (événements en attente, total, temps simulé) ; budget de calcul de « Terminer » ; journal affiché limité avec compteur |
| Absence de blocage de l'interface | atteint | moteur dans un Web Worker ; aucune tâche longue (> 50 ms) du fil principal pendant le calcul, sur le build de production (mesures ci-dessous) |
| Deux sous-étapes : LAN puis deux sous-réseaux via routeur | atteint | scénarios `lanScenario`, `routedScenario`, `twoRoutersScenario` (packages/engine/src/scenarios.ts) |
| Modification pendant la simulation : arrêt et réinitialisation | atteint | D-022 ; e2e « routage statique » (bannière, commandes bloquées, réinitialisation avec la nouvelle configuration) |
| Une seule simulation active | atteint | D-027 ; test unitaire de mise en pause au changement de projet |

### Vérifications exécutées (2026-11-11, Windows 11, Node 26.13.0, pnpm 12.18.0, Edge 157.0.4341.42)

- `pnpm check` : lint, typecheck, **173 tests** (format 61, moteur 63, interface 41, contrats 2, API 6) et builds réussis.
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:e2e` : **13 parcours réussis** (8 de la phase 1, 5 de simulation).
- `PLAYWRIGHT_CHANNEL=msedge pnpm test:perf` : 2 mesures réussies, répétées 5 fois à la suite (seuils ci-dessous).
- Inspection visuelle réelle (captures Edge) de la vue Simulation : thèmes sombre et clair, 1440 et 1024 px, aucun défilement horizontal, aucune erreur console. Défauts trouvés et corrigés : tables trop larges pour le panneau, libellés de câbles tronqués, message « ping programmé » persistant, zoom absent de la barre d'outils, coupure de câble sans effet visible en pause (D-025), journal à colonnes trop étroites à 1024 px.
- Sources des fiches protocoles vérifiées en ligne le 2026-11-11 (RFC 826, 792, 894, 1122, 1812, 2644, 4188, 7042 ; documentation Microsoft de `ping` ; code de référence xoshiro128**).

### Mesures de performance (M-11) — première mesure et seuils

Poste de référence : AMD Ryzen 5 5600X (12 fils), 16 Go, Windows 11, Edge 157 (Playwright, sans interface), Node 26.13.0. Mesures sur le **build de production** servi par `vite preview`, une à la fois. Scénario versionné `performanceScenario` : 100 équipements (1 switch de cœur, 9 switches d'accès, 90 PC), 99 liens, un réseau /24. Tâche longue = tâche du fil principal de plus de 50 ms (API Long Tasks).

| Mesure | Charge | Mesuré (5 essais) | Seuil retenu |
|---|---|---|---|
| Calcul du moteur dans le Worker | 8 pings × 4 échos, caches vides (1 112 événements) | 4–6 ms | < 100 ms |
| Durée réelle de « Terminer les échanges » | idem | 0,12–0,14 s | < 1 s |
| Tâche longue du fil principal pendant le calcul | idem | aucune | < 100 ms |
| Intégration d'un lot dans l'interface | idem | ≤ 1 ms | — |
| Import du projet et chargement de la vue Simulation | une fois par chargement | ≤ 0,46 s ; une tâche de 74–109 ms à l'import | < 2 s ; < 300 ms |
| Tempête de diffusion jusqu'à la limite | boucle de 3 câbles, 92 711 événements | calcul 0,19–0,21 s ; durée 0,34–0,45 s ; aucune tâche longue | < 2 s ; < 3 s ; < 100 ms |
| Moteur seul (Node, `pnpm perf:engine`, médiane de 5) | 8 pings × 4 / 90 pings × 4 (12 510 événements) / tempête | 4,9 ms / 19,9 ms / 232 ms | indicatif |

Démarche : les premières mesures, faites sur le serveur de développement, relevaient des tâches de 392 ms (100 équipements) et 531 ms (tempête). Masquer le journal les faisait disparaître : rendu du journal à chaque lot, index des noms recalculé, canevas redessiné (corrigés, D-026). Un profil CPU a ensuite montré que le reste venait du mode développement de React : les seuils sont donc mesurés sur le build de production. Tris par nom et formatage des nombres utilisent désormais des comparateurs et formateurs partagés.

### Limites connues

- Import d'un projet de 100 équipements : une tâche d'environ 0,1 s (rendu initial du canevas), une seule fois par chargement ; plus lent en mode développement.
- Journal : 2 000 décisions conservées, 100 rendues d'emblée (bouton pour en afficher plus) ; le moteur calcule toujours tout.
- Durées de vie ARP fixes (PC 60 s, routeur 4 h) et délais forfaitaires documentés ; pas de STP, VLAN, DHCP ni routage dynamique.
- Le prochain saut d'une route statique doit être directement connecté (pas de résolution récursive) ; une route par destination.
- Les mesures de performance dépendent du poste : elles ne font pas partie de la CI.
- Docker Compose toujours non testé ; CI jamais exécutée (pas de push).
- Bundle web : 801 kB (243 kB gzip) + Worker 143 kB, avertissement Vite conservé.

### Prochaine action

Validation de la phase 2 par le propriétaire, puis phase 3 (observation : animations issues des événements, inspecteur, explications débutant/technique, CLI, outils PC, premier exercice ; mini-carte).
