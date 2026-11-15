# Pare-feu NG-100 : zones, politiques et suivi de connexions

Niveau : pédagogique simplifié. Pare-feu à états : zones, objets, politiques ordonnées, compteurs, règles masquées et sessions (tranche 2), puis NAT source et de destination, publication de serveurs et horaires (tranche 3), puis profils de sécurité simulés sur des requêtes web simulées (tranche 4), puis SD-WAN à sondes ICMP (tranche 5a), VPN IPsec site à site (tranche 5b) et d'accès distant (tranche 5c), pédagogiques, puis haute disponibilité actif/passif (tranche 6a), pare-feux logiques isolés et export du journal (tranche 6b).

Le NG-100 est un équipement générique : il ne reproduit l'interface ni le comportement d'aucun produit commercial. Ses six ports RJ45 (ge0 à ge5) sont des interfaces routées. On peut leur donner une adresse IPv4 et des routes statiques, comme à un routeur. Il ne fait pas de routage dynamique et n'a pas de sous-interface.

## Références

Références consultées le 2026-11-14 :

- **Linux, suivi de connexions** (netfilter, `nf_conntrack-sysctl`) — https://docs.kernel.org/networking/nf_conntrack-sysctl.html. Durées de vie par défaut reprises telles quelles :
  - TCP : SYN envoyé 120 s, SYN reçu 60 s, établie 432 000 s (5 jours), fermeture 120 s, dernier ACK 30 s, TIME_WAIT 120 s, RST 10 s ;
  - UDP : 30 s sans réponse, 120 s une fois répondu ;
  - ICMP : 30 s.
- **RFC 1812**, *Requirements for IP Version 4 Routers*, §5.2.7.1 — https://www.rfc-editor.org/rfc/rfc1812. Code 13 « Communication Administratively Prohibited » : un routeur qui filtre administrativement un paquet *devrait* l'utiliser, et *peut* offrir l'option de ne rien envoyer.
- **RFC 9293** (TCP) §3.5 : ouverture par un SYN, fermeture par des FIN ; RST.
- **RFC 792** et **RFC 1122** §3.2.2 : erreurs ICMP et datagramme cité (8 premiers octets).
- **RFC 2606**, *Reserved Top Level DNS Names*, §2 — https://www.rfc-editor.org/rfc/rfc2606 : « .example » est réservé aux exemples ; tous les sites de la table des catégories l'utilisent.
- **EICAR**, fichier de test antivirus — https://www.eicar.org/download-anti-malware-testfile/ : noms publiés (eicar.com, eicar.com.txt, eicar.com.zip, eicar.com-2.zip) et tailles (68, 68, 184 et 308 octets). Seuls le nom et la taille sont simulés, jamais le contenu.
- **RFC 7296**, *Internet Key Exchange Protocol Version 2 (IKEv2)* — https://www.rfc-editor.org/rfc/rfc7296 :
  - §2 : IKE écoute et émet sur UDP 500 ;
  - §1.2 : toute communication commence par les échanges IKE_SA_INIT et IKE_AUTH ;
  - §2.4 : contrôle de vivacité par une demande INFORMATIONAL vide, qui doit être acquittée ; un pair n'est déclaré mort qu'après des tentatives répétées ;
  - §2.9 : sélecteurs de trafic (plages d'adresses) ; s'ils ne conviennent pas, notification TS_UNACCEPTABLE ;
  - §3.1 : en-tête IKE de 28 octets ; §3.13.1 : sélecteur IPv4 de 16 octets ;
  - §3.10.1 : notifications AUTHENTICATION_FAILED (24), NO_PROPOSAL_CHOSEN (14), TS_UNACCEPTABLE (38), INTERNAL_ADDRESS_FAILURE (36) ;
  - §3.11 : la charge Delete désigne une SA que l'émetteur a supprimée ;
  - §3.15 : demande et réponse de configuration (CFG_REQUEST, CFG_REPLY), attributs INTERNAL_IP4_ADDRESS (1) et INTERNAL_IP4_SUBNET (13) ;
  - §3.15.4 : INTERNAL_ADDRESS_FAILURE seulement si aucune adresse ne peut être attribuée.
- **RFC 4303**, *IP Encapsulating Security Payload (ESP)* — https://www.rfc-editor.org/rfc/rfc4303 :
  - §2 : protocole IP 50 ;
  - §2.1 : SPI, valeurs 1 à 255 réservées, 0 jamais émis ;
  - §2.2 : le premier paquet d'une SA porte le numéro de séquence 1.
- **RFC 792** (écho ICMP) : les sondes SD-WAN sont des échos ordinaires. Aucune norme ne fixe les sondes, les seuils ni le choix du membre d'un SD-WAN : ce comportement est un choix NetForge, décrit ci-dessous, sans reprendre la configuration d'un constructeur.
- Ordre « NAT de destination avant le choix de la route, filtrage sur la destination traduite, NAT source après » : celui de netfilter (chaînes PREROUTING, FORWARD, POSTROUTING), repris comme modèle pédagogique ; la documentation de netfilter n'a pas été citée ligne à ligne.

## Ordre de traitement

Chaque paquet IPv4 individuel reçu par le pare-feu suit cet ordre. Il est testé par `packages/engine/src/firewall.test.ts` et `firewall-nat.test.ts`. Les diffusions et les groupes (DHCP, RIP, OSPF) restent traités comme sur un routeur.

1. **Erreur ICMP** : relayée seulement si le datagramme qu'elle cite appartient à une session (trafic lié), sinon refusée. Elle est détraduite au passage : une erreur adressée à l'adresse publique est remise au poste interne, en citant ses propres adresse et port.
2. **Session existante** :
   - le quintuplet (protocole, adresses, ports, ou identifiant de l'écho ICMP) correspond à une session, dans un sens ou dans l'autre ;
   - le paquet reçoit la traduction de la session, puis il est relayé sans nouvelle décision ;
   - les réponses à un flux traduit, adressées à l'adresse du pare-feu, sont reconnues ici, avant toute remise locale.
3. **NAT de destination** : si le flux vise une adresse virtuelle liée à l'interface de réception (et son port, s'il est précisé), la destination devient l'adresse interne (et le port interne).
4. **Trafic destiné au pare-feu** (l'une de ses adresses, sans adresse virtuelle) : seul le ping est accepté, et seulement si l'interface de réception autorise l'accès d'administration. Tout autre paquet est ignoré sans réponse.
5. **Relais** :
   - une diffusion dirigée est refusée ;
   - un TTL à 1 provoque une erreur « temps dépassé » ;
   - le nouveau flux doit s'ouvrir correctement : un segment TCP sans SYN, ou une réponse d'écho sans demande, est refusé (« hors session »).
6. **Route** vers la destination **traduite**. Sans route, le pare-feu renvoie une erreur ICMP comme un routeur, avant toute politique.
7. **Zones** :
   - la zone d'entrée est celle de l'interface de réception, la zone de sortie celle de l'interface choisie par la route ;
   - une interface sans zone : refus implicite, cause « aucune zone ».
8. **Politiques** :
   - la première politique **active**, et **dans son horaire**, qui correspond s'applique, dans l'ordre de la liste ;
   - elle doit correspondre à la zone d'entrée, à la zone de sortie, à la source, à la destination traduite et au service (protocole et port de destination traduits ; « PING » pour l'écho ICMP) ;
   - sans correspondance : **refus implicite**.
   - Une politique qui aurait correspondu mais hors de son horaire est signalée dans l'explication.
9. **Action** :
   - **accepter** : NAT source s'il est demandé, création de la session (avec ses deux traductions), puis relais ;
   - **refuser** : abandon silencieux ;
   - **rejeter** : abandon et erreur ICMP « destination inaccessible », code 13, vers la source.
10. **Compteurs et journal** :
    - chaque décision de politique (premier paquet d'un flux) incrémente le compteur de la politique, ou celui du refus implicite ;
    - le journal garde les 100 dernières entrées : politiques journalisées et tous les refus implicites, avec la destination traduite.

Le trafic émis par le pare-feu lui-même n'est soumis à aucune politique : réponses au ping, erreurs ICMP, rejets, réponses ARP.

## NAT et publication de serveurs

- **NAT source** (option d'une politique), appliqué après l'acceptation :
  - « interface » : la source devient l'adresse de l'interface de sortie ;
  - nom d'une plage : la source devient la première adresse de la plage qui a un port libre (256 adresses au plus).
  - Le port source est conservé s'il est libre pour cette destination ; sinon le premier port libre à partir de 1024 est choisi (traduction de port, PAT).
  - Pour l'écho ICMP, l'identifiant tient lieu de port.
  - Sans aucun port libre, le flux est refusé (« plus aucun port libre »).
- **Adresse virtuelle** (NAT de destination) :
  - elle a une interface de réception, une adresse externe et une adresse interne ;
  - avec un protocole et deux ports, seul ce port est redirigé (redirection de port, par exemple sur l'adresse de l'interface WAN) ; sans protocole, toute l'adresse l'est.
  - Les politiques s'écrivent sur l'adresse **interne** (destination traduite).
- **ARP mandataire** : le pare-feu répond à l'ARP pour deux sortes d'adresses qui ne sont pas les siennes :
  - les adresses virtuelles de l'interface ;
  - les adresses des plages comprises dans le réseau de l'interface.
  - Le routeur voisin peut ainsi lui remettre les paquets destinés à ces adresses.
- **Sessions traduites** : l'état d'exécution montre, pour chaque session, le flux d'origine et le flux traduit. Les réponses sont détraduites dans les deux sens.

## Profils de sécurité (simulés)

Un profil est rattaché à une politique. Il s'applique aux flux qu'elle accepte, sur les **requêtes web simulées** d'un PC (`web <url>`, formulaire « Requête web »).

Une requête web suit ces étapes : résolution du nom, connexion TCP, requête GET (hôte et chemin), réponse du serveur, puis fermeture. Le serveur de test répond 200 à tout chemin ; le fichier est le dernier segment du chemin. Aucun contenu n'est simulé, et HTTPS ne chiffre rien : la requête est seulement marquée chiffrée.

| Contrôle | Ce que lit le pare-feu | Source des métadonnées |
|---|---|---|
| Catégorie web | Nom d'hôte de la requête, lisible même en HTTPS (comme l'indication de nom de serveur) | Table de sites fictifs « .example » : actu (Actualités), banque (Finance), jeu (Jeux), video (Divertissement), social (Réseaux sociaux), stockage (Non classé), danger (Sites malveillants) ; un sous-domaine hérite du domaine ; tout autre nom : Non classé |
| Contrôle applicatif | Nom d'hôte | Même table : jeu (Jeux en ligne), video (Vidéo en ligne), social (Messagerie), stockage (Stockage en ligne), autres (Navigation web) |
| IPS | Chemin de la requête, en clair ou avec inspection TLS | Signatures fictives : NF-1001 « ../ », NF-1002 « <script », NF-1003 « union select » (casse ignorée, chemin décodé) |
| Antivirus | Nom du fichier de la réponse, en clair ou avec inspection TLS | Noms du fichier de test de l'EICAR |
| Inspection TLS | Rend le chemin et le fichier d'une requête HTTPS lisibles | Pédagogique : aucun déchiffrement réel |

**Blocage** :
- le message n'est pas relayé et le serveur reçoit un RST ;
- si le contenu est lisible, le client reçoit à la place du serveur une **page de blocage** (réponse 403 qui nomme le pare-feu, la cause et le détail) ;
- sinon (HTTPS sans inspection), le client reçoit un RST ;
- chaque blocage est journalisé (type d'événement et détail) et expliqué dans la trace.

## VPN IPsec site à site (pédagogique)

**Aucune cryptographie n'est simulée** : ni chiffrement, ni intégrité, ni échange de clés. L'« identifiant de clé » d'un tunnel est un libellé comparé tel quel par les deux extrémités ; ce n'est jamais une clé ni un secret.

Un tunnel relie deux pare-feux : interface de sortie, adresse publique du pair, réseaux locaux et distants (1 à 4 de chaque côté), identifiant de clé. Les réseaux locaux d'une extrémité doivent être exactement les réseaux distants de l'autre.

- **Négociation** (simplification NetForge de IKE_SA_INIT et IKE_AUTH) :
  - l'extrémité dont l'adresse d'interface est la plus petite négocie (choix NetForge : il évite deux demandes croisées) ; l'autre répond ;
  - demande « init » sur UDP 500 : identifiant de clé, sélecteurs (réseaux des deux côtés), SPI entrant proposé ;
  - réponse « accept » avec le SPI entrant du répondeur : la SA est établie dans les deux sens ; les SPI sont tirés par le générateur à graine, hors des valeurs réservées ;
  - réponse « reject » avec la notification correspondante : identifiant différent (AUTHENTICATION_FAILED), réseaux différents (TS_UNACCEPTABLE), aucun tunnel pour ce pair (NO_PROPOSAL_CHOSEN) ; l'initiateur retente toutes les 5 s.
- **Routage et politiques** :
  - tunnel établi : chaque réseau distant devient une route « VPN » (préférence 1), par le pair, sur l'interface du tunnel ;
  - la zone de sortie d'un flux routé vers un tunnel est **VPN**, celle d'un paquet sorti d'un tunnel aussi : il faut des politiques LAN → VPN et VPN → LAN ;
  - aucune traduction n'est appliquée par défaut : les sites se voient avec leurs adresses privées.
- **Encapsulation** : le paquet relayé (TTL décrémenté) devient la charge d'un paquet ESP (SPI du pair, séquence à partir de 1), émis par le pare-feu de l'adresse de l'interface du tunnel vers le pair. Les routeurs intermédiaires ne voient que les adresses publiques.
- **Réception** : un paquet ESP adressé au pare-feu est rattaché à la SA par son SPI. Les adresses intérieures doivent appartenir aux réseaux négociés ; le paquet est ensuite traité comme un paquet reçu (sessions, routes, politiques) avec la zone d'entrée VPN.
- **Contrôle de vivacité** : toutes les 5 s, chaque extrémité d'un tunnel établi envoie une demande vide ; sans acquittement avant la suivante, le contrôle est manqué. Au 3e manqué de suite, le tunnel est déclaré hors service (valeurs NetForge).
- **Tunnel non établi** (négociation, refus, pair mort) : la route « VPN » est inactive, et tout paquet destiné aux réseaux distants est **refusé** au lieu de partir en clair par la route par défaut, comme avec une route « trou noir ».

Exemple (scénario `vpnScenario`) : FW2 (198.51.100.2) négocie avec FW1 (203.0.113.2). Le ping de PC1 vers PC2 passe la politique 10 de FW1 (LAN → VPN), est encapsulé, traverse R1 qui ne connaît aucun réseau privé, puis passe la politique 20 de FW2 (VPN → LAN). Après la coupure R1–FW2, les contrôles de 10, 15 et 20 s sont manqués : le tunnel tombe à 20 s, et le ping est refusé par FW1.

### Accès distant (poste nomade)

Un pare-feu peut accepter des postes nomades : interface d'écoute, plage d'adresses à attribuer (256 au plus), réseaux accessibles (1 à 4), identifiant de clé. Côté PC, il n'y a rien à configurer dans le projet : le client VPN est une action de la simulation (formulaire « Client VPN », console `vpn connect <passerelle> key <identifiant>` et `vpn disconnect`).

- **Connexion** : le poste envoie une demande avec l'identifiant de clé et une demande de configuration (CFG_REQUEST). Le pare-feu vérifie l'identifiant, puis attribue la première adresse libre de la plage (la même à un poste déjà connecté, reconnu à son adresse publique). Sa réponse (CFG_REPLY) porte l'adresse et les réseaux accessibles. Refus : identifiant différent (AUTHENTICATION_FAILED), plage épuisée (INTERNAL_ADDRESS_FAILURE). Sans réponse, le poste redemande toutes les 5 s ; après un refus, il attend une nouvelle action.
- **Routes** : le poste installe une route « VPN » par réseau accessible, vers la passerelle ; le trafic vers ces réseaux part de l'**adresse attribuée**, encapsulé. Le pare-feu installe une route /32 vers chaque adresse attribuée, par le poste.
- **Politiques** : le trafic du poste entre dans la zone VPN ; il faut une politique VPN → LAN (par exemple depuis un objet couvrant la plage). Les réponses passent par la session.
- **Vérifications à la réception** : le pare-feu exige comme source l'adresse attribuée au poste et comme destination un réseau accessible ; le poste exige l'inverse.
- **Vivacité** : le poste et le pare-feu se contrôlent mutuellement toutes les 5 s ; au 3e contrôle manqué, chacun supprime la connexion.
- **Déconnexion** : le poste annonce la suppression de sa SA (charge Delete) ; le pare-feu libère l'adresse.
- **Adresse de la plage sans poste** : le trafic vers elle est refusé, jamais envoyé en clair.

Exemple (scénario `remoteAccessScenario`) : NOM1 (192.0.2.10) se connecte à FW1 (203.0.113.2) et reçoit 10.8.0.10 ; son ping vers PC1 (192.168.1.10) passe la politique 10 (VPN → LAN) et PC1 voit la source 10.8.0.10. R1 ne voit que les adresses publiques.

## Pare-feux logiques

Un NG-100 peut héberger plusieurs pare-feux logiques (4 nommés au plus), par exemple un par client. Chacun reçoit des interfaces ; les interfaces non attribuées forment le pare-feu logique racine (`root`).

- **Routes** : un pare-feu logique n'utilise que les routes qui sortent par ses interfaces. Une même destination (la route par défaut, par exemple) peut donc être déclarée une fois par pare-feu logique ; la validation ne signale un doublon qu'au sein d'un même pare-feu logique (celui de l'interface du prochain saut).
- **Isolement** : un flux est refusé avant toute politique, même « tout accepter », si sa destination est mieux routée par un autre pare-feu logique (son réseau, par exemple) que par le sien, ou si elle est l'adresse d'une interface d'un autre pare-feu logique. Le refus est expliqué et journalisé (événement « isolement »). Un flux qui suit seulement la route par défaut de son pare-feu logique n'est pas concerné : il sort par sa propre sortie.
- **Sessions et journal** : chaque session et chaque entrée du journal portent leur pare-feu logique ; le panneau d'exécution compte les sessions de chacun.
- **Communs (simplification)** : politiques, objets, plages, profils, horaires, tunnels et haute disponibilité restent communs au pare-feu physique. Les adresses de deux pare-feux logiques ne doivent pas se recouvrir.

Exemple (scénario `domainsScenario`) : CLIENT-A (ge0, ge2) et CLIENT-B (ge1, ge3) ont chacun leur route par défaut. Le ping de PCA vers EXT sort par ge2 traduit en 203.0.113.2, celui de PCB par ge3 en 192.0.2.2 ; le ping de PCA vers PCB est refusé par l'isolement, malgré la politique 20 « LAN → LAN, tout accepter ».

## Export du journal

Le journal du trafic d'un pare-feu (100 dernières entrées) s'exporte en CSV depuis le panneau d'exécution : temps simulé en secondes, action, politique, protocole, adresses, port, zones, pare-feu logique, événement et détail. Le fichier suit les règles de l'export des bilans : séparateur « ; », virgule décimale, UTF-8, texte ressemblant à une formule neutralisé. Il ne contient que des adresses et des décisions simulées.

## Haute disponibilité actif/passif

Aucune norme ne décrit la haute disponibilité d'un pare-feu ; les constructeurs ont chacun leur protocole. NetForge en simule les notions observables avec un protocole à lui, décrit ici, sans reprendre celui d'un constructeur.

Deux pare-feux d'un même groupe sont reliés par un **câble dédié aux battements**. Chacun a sa propre configuration (adresses propres, politiques, plages) ; l'élève configure les deux de la même façon, sauf la priorité.

- **Battements** : chaque seconde, un datagramme UDP diffusé sur l'interface de battement (port 49999, port fictif de la plage dynamique). Il porte le groupe, la priorité effective, le rôle et un numéro de départage (MAC de l'interface de battement). Un pair sans battement depuis 3 s est perdu (valeurs NetForge).
- **Priorité effective** : la priorité configurée (1 à 255), ou 0 si l'une des interfaces surveillées est inactive.
- **Élection** : est actif le membre sans pair vivant, ou de plus haute priorité effective ; à égalité, la plus petite MAC de battement. Un membre qui retrouve la meilleure priorité reprend la main. Au démarrage, un membre attend une seconde le battement de son pair avant de se déclarer seul actif.
- **Adresses virtuelles** : sur chaque interface choisie, une adresse que seul le membre actif tient, avec une MAC virtuelle commune à la grappe (bloc administré localement 02:4e:46, puis le groupe et les deux derniers octets de l'adresse). Les postes l'utilisent comme passerelle ; une plage de NAT source sur une adresse virtuelle garde la même adresse publique après une bascule.
- **Nouvel actif** : il réarme les sessions recopiées et envoie un ARP gratuit pour chaque adresse virtuelle ; les switches apprennent son port, les postes gardent la même MAC de passerelle.
- **Membre passif** : il ne relaie aucun paquet et ne répond ni pour les adresses virtuelles ni pour les adresses traduites ; il reçoit seulement les battements.
- **Sessions recopiées** : chaque battement de l'actif contient ses sessions ; le passif remplace sa table par celle-ci. Un membre qui vient de perdre la main transmet une dernière fois ses sessions. Après une bascule, un flux en cours continue sans nouvelle décision de politique.
- **Lien de battement coupé** : chaque membre se croit seul et devient actif ; deux actifs se disputent alors les adresses virtuelles. C'est la limite à faire observer.

Exemple (scénario `haScenario`) : FW1 (priorité 200) est actif, FW2 (100) passif. Pendant un ping de PC1 vers EXT, la coupure du câble de ge0 (surveillée) ramène FW1 à 0 au battement suivant ; FW2 devient actif, annonce les adresses virtuelles, et les échos suivants passent par la session recopiée.

## SD-WAN (sondes et bascule)

Un pare-feu peut répartir sa sortie vers Internet entre **deux à quatre liens** (membres). Chaque membre est une interface, une passerelle et une priorité de 1 à 100 (la plus petite est préférée).

- **Route par défaut SD-WAN** : 0.0.0.0/0 vers la passerelle du **membre actif**, sur son interface.
  - Type « SD-WAN », préférence 1 : à préfixe égal, elle passe avant une route statique (2) et les routes dynamiques ; une route plus précise reste prioritaire (préfixe le plus long d'abord).
  - Aucun membre en service : la route disparaît ; le trafic suit les autres routes de la table, s'il y en a.
- **Sondes** : à chaque intervalle (2 s par défaut), un écho ICMP par membre.
  - Il part de l'adresse de l'interface du membre, **par cette interface**, sans consulter la table de routage : chaque lien est testé, même celui qui ne porte pas le trafic.
  - Cible : une adresse choisie (par exemple un serveur au-delà des opérateurs), ou, à défaut, la passerelle de chaque membre.
  - Une sonde sans réponse à l'émission de la suivante est **perdue**. Interface coupée : rien ne part, la sonde est perdue.
  - Les réponses sont reconnues à leur identifiant ICMP (propre à chaque membre) ; elles ne passent pas par les politiques, comme le trafic émis par le pare-feu lui-même.
- **Seuils** : un membre en service passe **hors service** après N sondes perdues de suite (3 par défaut) ; un membre hors service revient après M réponses de suite (2 par défaut). Une réponse remet le compteur de pertes à zéro, une perte celui des réponses.
- **Membre actif** : le membre en service de plus petite priorité (à égalité, le premier configuré). Il change dès qu'un membre change d'état ; la trace « bascule » le montre.
- **Sessions à la bascule** (choix NetForge) : les sessions dont la source traduite est l'adresse de l'ancien membre sont supprimées, car leurs réponses reviendraient par le lien perdu. Le paquet suivant du même flux est évalué comme un nouveau flux : il sort par le nouveau lien, avec son adresse en NAT source.
- **Démarrage** : tous les membres sont réputés en service ; la première série de sondes (à 0 s) est un échange que « Terminer les échanges » calcule, les suivantes sont des tâches de fond (visibles en lecture ou en avançant pas à pas).

Exemple (scénario `sdwanScenario`) : ge2 (priorité 1) et ge3 (priorité 2), sondes vers 198.51.100.10. La coupure entre R1 et R3 laisse le câble de FW1 branché : seules les sondes la révèlent. Pertes constatées à 4, 6 et 8 s ; à 8 s, ge2 passe hors service et le trafic sort par ge3, traduit en 192.0.2.2. Avec des sondes vers la passerelle, la même panne passe inaperçue et le trafic est perdu : la cible des sondes compte.

## Horaires

- **Horloge simulée** : chaque pare-feu a un jour et une heure au démarrage de la simulation (lundi 9 h 00 par défaut). Le temps simulé les fait avancer ; dimanche minuit passe au lundi.
- **Horaire** : des jours et une plage « début inclus, fin exclue » (00:00 à 24:00).
  - Une politique liée à un horaire n'est évaluée que pendant celui-ci.
  - Les sessions déjà ouvertes continuent après la fin de la plage ; seuls les nouveaux flux sont refusés.
  - Une politique sous horaire ne masque jamais les suivantes : elle peut être inactive.

## Objets, zones et politiques

- **Zones** : LAN, WAN, DMZ et Invités. Une interface appartient à une zone au plus ; une zone peut regrouper plusieurs interfaces.
- **Objets adresses** : un réseau (adresse de réseau et préfixe) ou un hôte (/32). L'objet prédéfini `all` désigne toute adresse.
- **Objets services** : TCP ou UDP avec un port ou une plage. Services prédéfinis :
  - `ALL` : tout protocole ;
  - `ALL_TCP`, `ALL_UDP` ;
  - `PING` : écho ICMP ;
  - `HTTP`, `HTTPS`, `SSH`, `DNS` (UDP et TCP 53), `NTP`, `SMTP`, `SYSLOG`.
- **Groupes** : d'adresses ou de services, composés d'objets ou de prédéfinis. Un groupe ne contient jamais un autre groupe.
- **Règles de nommage** :
  - un nom est unique dans sa famille (objets et groupes confondus) ;
  - un nom prédéfini ne peut pas être réutilisé ;
  - un objet utilisé (par un groupe ou une politique) ne peut pas être retiré.
- **Politique** :
  - identifiant de 1 à 9999 et nom facultatif ;
  - zones d'entrée et de sortie, sources, destinations, services ;
  - action, journalisation, activation ;
  - l'ordre de la liste fait la décision.
- **Règle masquée** : une politique active est signalée (avertissement) quand une politique active placée avant elle couvre tout son trafic (zones, plages d'adresses fusionnées, services). Elle ne s'appliquera jamais. Le calcul est dans `shadowedPolicies` (`packages/project/src/firewall.ts`).

## Suivi de connexions

| Protocole | États et durées de vie |
|---|---|
| TCP | SYN vu (120 s) → SYN,ACK vu (60 s) → établie (5 jours) → fermeture, premier FIN (120 s) → dernier ACK attendu, second FIN (30 s) → TIME_WAIT (120 s) ; RST : fermée (10 s) |
| UDP | sans réponse (30 s) → répondue (120 s) |
| ICMP (écho) | active (30 s) ; l'identifiant de l'écho tient lieu de ports |

À l'échéance, la session est supprimée : une décision « session expirée » apparaît dans la trace.

## Simplifications et limites

- **États TCP réduits** : sans fenêtre ni contrôle des numéros de séquence ; un segment est rattaché à sa session par son seul quintuplet.
- **NAT** :
  - pas de NAT statique bidirectionnel automatique (une adresse virtuelle n'entraîne pas de NAT source symétrique) ;
  - pas de « hairpin » (accès à une adresse publiée depuis le LAN) ;
  - plages limitées aux 256 premières adresses ;
  - pas de durée de vie propre aux traductions : elles suivent la session.
- **Pas de routage dynamique sur le pare-feu.**
- **VPN** :
  - aucune cryptographie (chiffrement, intégrité, échange de clés) ; identifiant de clé comparé en clair ;
  - négociation réduite à une demande et sa réponse, sans renouvellement des SA ni durée de vie ;
  - accès distant : un seul accès par pare-feu, une connexion par poste, aucune authentification d'utilisateur (identifiant de clé seulement), pas de DNS ni de routes poussés au-delà des réseaux accessibles ; le client VPN n'est pas enregistré dans le projet ;
  - pas de NAT-T (UDP 4500) : les deux extrémités doivent se joindre sans traduction ;
  - un pare-feu placé entre les deux extrémités refuse l'ESP qui le traverse (protocole non suivi) ;
  - aucune erreur ICMP n'est émise pour un paquet ESP perdu en route ; la perte est constatée par le contrôle de vivacité ;
  - vérification des sélecteurs à la réception seulement : l'émetteur encapsule tout flux routé vers le tunnel et autorisé par une politique.
- **Pare-feux logiques** :
  - politiques, objets et configuration réseau communs ; pas d'administrateur par pare-feu logique ;
  - pas de lien entre pare-feux logiques (ni interface virtuelle, ni routage entre eux) ;
  - adresses qui se recouvrent entre pare-feux logiques non prises en charge.
- **Haute disponibilité** :
  - protocole de battement propre à NetForge, sans authentification ni chiffrement ;
  - un seul lien de battement, sans secours ;
  - pas de synchronisation de la configuration : chaque membre a la sienne ;
  - sessions recopiées au plus une seconde après leur création ; compteurs, journal, tunnels VPN, postes distants et état SD-WAN ne sont pas recopiés (les tunnels se renégocient) ;
  - actif/passif seulement (pas d'actif/actif ni de répartition de charge) ;
  - préemption toujours active.
- **SD-WAN** :
  - choix du lien par priorité et disponibilité seulement : pas de répartition de charge, de seuils de latence, de gigue ou de pertes en pourcentage, ni de règles par application ;
  - une coupure de l'interface d'un membre n'est constatée que par les sondes (pas de bascule immédiate sur l'état du lien) ;
  - pas de « retour retardé » : un membre rétabli redevient actif aussitôt s'il a la meilleure priorité ;
  - sondes ICMP uniquement (ni TCP, ni HTTP, ni DNS).
- **Profils** :
  - métadonnées fictives et figées (pas de base de catégories ni de signatures réelles) ;
  - IPS limité au chemin de la requête ;
  - antivirus limité au nom du fichier de test ;
  - pas de page de blocage pour un flux chiffré non inspecté ;
  - numéros de séquence non vérifiés par le client à la réception de la page de blocage.
- **Accès d'administration** limité au ping : pas de HTTPS ni de SSH d'administration.
- **Pas d'objet plage d'adresses** (réseaux et hôtes seulement).
- **Compteurs** : ils comptent les décisions (premiers paquets), sans octets ni débit.
- **Erreurs ICMP du pare-feu** : elles partent avec le TTL de 255, comme celles des routeurs du moteur.

## Tests de référence

- `packages/engine/src/firewall.test.ts` (scénario `firewallScenario`) :
  - acceptation LAN → DMZ et suite des états TCP jusqu'à TIME_WAIT, avec une durée de vie de 120 s ;
  - rejet par ICMP code 13 et journal ;
  - l'ordre décide (rejet placé avant) ;
  - WAN → DMZ accepté, puis refus implicite répété à chaque SYN ;
  - ping sortant par la session, ping entrant refusé ;
  - accès d'administration ;
  - UDP répondu et erreur ICMP liée ;
  - segment TCP hors session refusé ;
  - interface sans zone ;
  - règle masquée jamais appliquée ;
  - expirations.
- `packages/engine/src/firewall-vpn.test.ts` (scénario `vpnScenario`) :
  - négociation : initiateur, SPI croisés et hors des valeurs réservées, route VPN active ;
  - refus d'authentification avec nouvelles tentatives à 5 et 10 s, et aucun trafic en clair ; refus des sélecteurs ;
  - ping par le tunnel : politiques LAN → VPN puis VPN → LAN, séquences ESP, R1 ne voit aucune adresse privée, aucune traduction ;
  - connexion TCP par le tunnel ;
  - coupure : contrôles manqués à 10, 15 et 20 s, tunnel tombé des deux côtés, trafic refusé, renégociation ;
  - réseau absent du tunnel rejeté à la réception ;
  - déterminisme.
- `packages/project/src/vpn.test.ts` : tunnels (création, remplacement, retrait, refus, interface sans adresse signalée, zone VPN réservée), console équivalente et rejouable, migration v21 → v22.
- `packages/engine/src/firewall-remote-access.test.ts` (scénario `remoteAccessScenario`) :
  - attribution, réseaux reçus, SPI croisés, routes /32 et VPN ;
  - ping et connexion TCP par le tunnel avec l'adresse attribuée, aucune adresse privée sur R1 ;
  - deux postes, plage épuisée, identifiant refusé ;
  - commandes refusées ;
  - déconnexion annoncée et adresse libérée, trafic vers elle refusé ;
  - câble du poste coupé : suppression des deux côtés à 20 s ;
  - déterminisme.
- `apps/web/e2e/remote-access.spec.ts` : connexion au formulaire, ping, état du poste et du pare-feu, déconnexion à la console ; formulaire du pare-feu et console équivalents, identifiant refusé.
- `apps/web/e2e/vpn.spec.ts` : tunnel établi, ping par le tunnel, en-tête ESP dans l'inspecteur, tunnel tombé après une coupure, `show vpn` ; formulaire et console équivalents.
- `packages/engine/src/firewall-domains.test.ts` (scénario `domainsScenario`) :
  - sorties distinctes par pare-feu logique, sessions et comptes par pare-feu logique ;
  - isolement malgré une politique permissive, journalisé ;
  - adresse d'une interface de l'autre pare-feu logique injoignable ;
  - connexion TCP et déterminisme.
- `packages/project/src/domains.test.ts` : attribution, pare-feu racine, routes par défaut par pare-feu logique, refus, console équivalente et rejouable, migration v24 → v25.
- `apps/web/src/features/simulation/exportFirewallLog.test.ts` : contenu du CSV, formule neutralisée, nom du fichier.
- `apps/web/e2e/domains.spec.ts` : isolement, sorties distinctes, journal et fichier CSV téléchargé ; formulaire et console équivalents.
- `packages/engine/src/firewall-ha.test.ts` (scénario `haScenario`) :
  - élection au premier battement, ARP gratuit des adresses virtuelles ;
  - trafic par la MAC virtuelle, NAT sur l'adresse virtuelle, passif qui ne relaie rien, sessions recopiées ;
  - bascule après la perte d'une interface surveillée, ping continué par la session recopiée, retour de FW1 ;
  - session transmise par le dernier battement du membre déchu ;
  - lien de battement coupé : deux actifs ;
  - déterminisme.
- `packages/project/src/ha.test.ts` : configuration, refus, adresse virtuelle hors réseau signalée, console équivalente et rejouable, migration v23 → v24.
- `apps/web/e2e/ha.spec.ts` : rôles et adresses virtuelles affichés, bascule observée en lecture accélérée, ping après bascule, `show ha` ; formulaire et console équivalents.
- `packages/engine/src/firewall-sdwan.test.ts` (scénario `sdwanScenario`) :
  - chaque lien sondé par son interface, trafic par le membre de meilleure priorité, route SD-WAN ;
  - panne au-delà du premier routeur : pertes datées, mise hors service à 8 s, bascule, session de l'ancien lien supprimée, NAT par le nouveau lien ; retour après 2 réponses ;
  - câble du membre coupé, puis plus aucun membre : route retirée ;
  - sondes vers la passerelle : panne lointaine inaperçue ;
  - déterminisme.
- `packages/project/src/sdwan.test.ts` : membres et sondes (création, retrait, refus, passerelle hors réseau signalée), console équivalente et rejouable, migration v20 → v21.
- `apps/web/e2e/sdwan.spec.ts` : membres au formulaire, bascule observée en lecture accélérée, `show sdwan`, ping traduit par le nouveau lien ; formulaire et console équivalents.
- `packages/engine/src/firewall-security.test.ts` (scénario `securityScenario`) :
  - requête web livrée ;
  - catégorie bloquée en HTTP (page) et en HTTPS (réinitialisation) ;
  - application bloquée ;
  - site inconnu autorisé ;
  - IPS en clair, puis en HTTPS sans et avec inspection TLS ;
  - antivirus en clair, puis en HTTPS sans et avec inspection.
- `packages/project/src/security.test.ts` :
  - table des sites ;
  - signatures ;
  - fichiers de test ;
  - URL ;
  - profils (refus, profil utilisé) ;
  - console équivalente et rejouable ;
  - migration v19 → v20.
- `apps/web/e2e/security.spec.ts` :
  - profil affiché ;
  - site autorisé, catégorie bloquée ;
  - journal ;
  - antivirus à la console.
- `packages/engine/src/firewall-nat.test.ts` (scénario `natScenario`) :
  - NAT source par l'interface (port conservé, réponse détraduite) et par plage (ARP mandataire) ;
  - absence de retour sans NAT ;
  - erreur ICMP liée détraduite ;
  - échos ICMP traduits ;
  - redirection de port publiée, la politique sur la destination traduite ;
  - autre port de l'adresse WAN refusé ;
  - adresse entière par ARP mandataire ;
  - horaires (samedi, fin de plage, tour de la semaine).
- `packages/project/src/firewall-nat.test.ts` :
  - plages, adresses virtuelles, horaires et horloge ;
  - règle masquée et horaire ;
  - console équivalente et rejouable ;
  - migration v18 → v19.
- `packages/project/src/firewall.test.ts` :
  - modèle et catalogue 4 ;
  - zones et ping ;
  - noms, réseaux, plages et groupes ;
  - objets utilisés ;
  - ordre des politiques ;
  - correspondance des adresses et services ;
  - règles masquées calculées à la main ;
  - console équivalente et rejouable ;
  - migration v17 → v18.
- `packages/engine/src/evaluation.test.ts` : correction notée (politique placée avant le rejet), fonction « firewall ».
- `apps/web/src/i18n/simulation.test.ts` : chaque décision du pare-feu expliquée aux deux niveaux sur des traces réelles.
- `apps/web/e2e/nat.spec.ts` :
  - sortie traduite et publication ;
  - sessions traduites et horloge ;
  - horaire réglé au formulaire et refus expliqué.
- `apps/web/e2e/firewall.spec.ts` :
  - zones, politiques, règle masquée, politique créée puis déplacée ;
  - rejet et acceptation observés ;
  - compteurs, sessions et journal ;
  - console équivalente.
