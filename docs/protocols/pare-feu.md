# Pare-feu NG-100 : zones, politiques et suivi de connexions

Niveau : pédagogique simplifié. Pare-feu à états : zones, objets, politiques ordonnées, compteurs, règles masquées et sessions (tranche 2), puis NAT source et de destination, publication de serveurs et horaires (tranche 3), puis profils de sécurité simulés sur des requêtes web simulées (tranche 4).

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
