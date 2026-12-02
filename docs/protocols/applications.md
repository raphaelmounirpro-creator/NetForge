# Applications de test : connexions TCP et UDP

Niveau : pédagogique simplifié. Ouverture et fermeture TCP, demandes et réponses UDP, et mesure NTP sur UDP 123.

## Mesurer un échange NTP

Sur le PC serveur, ajoutez `server add udp 123`. Depuis le client, lancez `connect <adresse> 123 udp`, ou choisissez UDP et le port 123 dans le formulaire Simulation. Le journal affiche le décalage d’horloge estimé et le délai aller-retour calculés à partir des quatre horodatages. Si le serveur n’écoute pas, le test présente le refus ou l’absence de réponse. [RFC 5905, section 8](https://www.rfc-editor.org/rfc/rfc5905.html#section-8)

Les horloges utilisent le même temps virtuel et le serveur répond sans temps de traitement. Un trajet asymétrique peut produire un écart estimé. La mesure ne règle pas l’horloge. Les strates, la sélection de serveurs, la dérive et la sérialisation des messages NTP restent hors du modèle.

## Lire la durée de fonctionnement avec SNMP

Sur le PC agent, ajoutez `server add udp 161`. Depuis le client, lancez `connect <adresse> 161 udp`. Le moteur simule une lecture de `sysUpTime.0` (OID `1.3.6.1.2.1.1.3.0`) et affiche la valeur en centièmes de seconde depuis le démarrage de la simulation. Les tables, les écritures, les notifications, l’authentification et l’encodage réseau restent hors du modèle. [Opération de lecture](https://www.rfc-editor.org/rfc/rfc3416.html#section-4.2.1) · [Transport UDP](https://www.rfc-editor.org/rfc/rfc3417.html#section-3) · [MIB SNMP](https://www.rfc-editor.org/rfc/rfc3418.html)

Ces applications sont le prérequis du pare-feu (phase 10). Jusque-là, le moteur ne produisait que de l'ICMP, du DHCP, du DNS et les protocoles de routage. Un PC peut désormais écouter des ports, et un autre PC peut tester une connexion vers une adresse (ou un nom) et un port.

## Références

Références consultées le 2026-11-14 :

- RFC 9293, *Transmission Control Protocol (TCP)* — https://www.rfc-editor.org/rfc/rfc9293 :
  - §3.4 : numéros de séquence ; le SYN et le FIN consomment chacun un numéro ;
  - §3.5 : poignée de main en trois temps ;
  - §3.5.2 : réinitialisation (RST) d'un segment sans connexion ;
  - §3.6 : fermeture.
- RFC 6298, *Computing TCP's Retransmission Timer* — https://www.rfc-editor.org/rfc/rfc6298 :
  - §2.1 : RTO initial de 1 s ;
  - §5.5 : doublement à chaque expiration.
- RFC 1122, *Requirements for Internet Hosts* — https://www.rfc-editor.org/rfc/rfc1122 :
  - §3.2.2 : pas d'erreur ICMP pour une diffusion, un groupe ou une source qui n'est pas un hôte ;
  - §4.1.3.1 : « port inaccessible » pour un datagramme UDP sans service ;
  - §4.2.3.9 : traitement des erreurs ICMP par TCP.
- RFC 792, *Internet Control Message Protocol* — destination inaccessible, code 3 « port inaccessible ».
- IANA, *Service Name and Transport Protocol Port Number Registry* — https://www.iana.org/assignments/service-names-port-numbers/. Noms affichés à côté des ports connus :
  - TCP : ftp 21, ssh 22, telnet 23, smtp 25, domain 53, http 80, pop3 110, imap 143, https 443 ;
  - UDP : domain 53, ntp 123, snmp 161, syslog 514.

## Comportement pris en charge

- **Ports en écoute** (format v17) :
  - 16 ports TCP ou UDP au plus par PC, triés et sans doublon ;
  - réservés aux PC, qui jouent le rôle de serveurs ;
  - même commande métier depuis les propriétés du PC (« Services en écoute ») et depuis la console (`server add|delete <tcp|udp> <port>`).
- **Test de connexion** (vue Simulation, console `connect <adresse|nom> <port> [udp]`, critères d'exercice) :
  - **TCP** : le client envoie un SYN depuis un port éphémère (49152 à 65535), avec un numéro de séquence initial tiré par le générateur à graine.
    - Un PC qui écoute le port répond SYN,ACK. Le client acquitte (ACK) : la connexion est établie.
    - Puis le client ferme aussitôt : FIN,ACK, FIN,ACK du serveur (fermeture passive en un seul segment), dernier ACK.
    - Un équipement sans service répond RST,ACK : le test est refusé immédiatement. C'est le cas d'un PC qui n'écoute pas le port ou d'un routeur (seul BGP y écoute).
  - **UDP** : le client envoie une demande de 32 octets de données (contenu non modélisé).
    - Un PC qui écoute le port répond depuis ce port.
    - Sinon, l'équipement renvoie une erreur ICMP « port inaccessible » (type 3, code 3) : le test est refusé.
  - **Retransmissions** : sans réponse, nouvelle émission après 1 s, puis après 2 s. Abandon 7 s après la première émission, soit trois émissions au total.
  - **Erreurs ICMP** : une erreur qui cite le paquet du test (réseau ou hôte inaccessible, TTL écoulé) l'arrête : « destination inaccessible ».
  - **Échecs locaux** : sans adresse, sans route ou sans réponse ARP, le test échoue sans émission.
  - **Par nom** : le nom est d'abord résolu par le serveur DNS du poste, comme pour un ping.
- **Erreurs ICMP pour l'UDP et le TCP** (nouveau comportement du moteur) :
  - un routeur qui ne peut pas relayer un datagramme UDP ou un segment TCP (pas de route, hôte injoignable, TTL écoulé) le signale désormais à la source, comme pour un écho ;
  - un datagramme UDP adressé à un équipement sans service déclenche « port inaccessible » ;
  - jamais pour une diffusion, un groupe ou une source 0.0.0.0 (DHCP).
- **Connexions à moitié ouvertes** : une connexion du serveur sans ACK final (SYN,ACK perdu ou réponse impossible), ou une fermeture sans réponse, est abandonnée après 7 s. Cet abandon n'émet pas de trace.
- **Suivi** :
  - `netstat` sur le PC affiche les ports en écoute et les connexions encore ouvertes ;
  - le journal classe ces décisions dans « TCP et applications » ;
  - l'inspecteur montre les bits SYN, ACK, FIN et RST, les ports et les numéros de séquence ;
  - dans une erreur ICMP, l'inspecteur montre les ports du datagramme cité.

## Simplifications et limites

- Le test de connexion prouve l'ouverture d'une connexion, pas le fonctionnement d'un service. Depuis la tranche 4, une **requête web simulée** (`web <url>`) ajoute une requête GET (hôte, chemin) et une réponse (statut, fichier, taille annoncée), sans contenu réel ; HTTPS ne chiffre rien ([pare-feu.md](pare-feu.md), profils de sécurité).
- Fenêtre, options, somme de contrôle, segmentation et contrôle de congestion ne sont pas modélisés. Il n'y a pas d'attente TIME-WAIT ni de retransmission du FIN.
- Le serveur ne retransmet pas son SYN,ACK : il répond à chaque SYN reçu.
- Toute erreur ICMP pendant l'ouverture TCP arrête le test. RFC 1122 §4.2.3.9 ne l'impose que pour les erreurs « dures » ; un système réel peut continuer à réessayer jusqu'à son propre délai.
- Trois émissions et un abandon à 7 s : valeurs pédagogiques fixes. Les systèmes réels réessaient plus longtemps. Par exemple, Linux réémet le SYN 6 fois par défaut et abandonne après 131 s (`tcp_syn_retries`, docs.kernel.org/networking/ip-sysctl.html, consulté le 2026-11-14).
- Les erreurs ICMP gardent le TTL initial de 255 utilisé par le moteur pour tout message ICMP émis par un équipement, PC compris.
- Les routeurs n'écoutent aucun port applicatif ; un routeur ne lance pas de test.
- La file d'attente ARP d'un poste (3 paquets) refuse les SYN au-delà pendant une résolution : lancer de nombreux tests d'un coup avec un cache vide en fait échouer une partie (« file d'attente ARP pleine »).

## Correspondance OSI (pédagogique)

| Unité | Couche | Champs |
|---|---|---|
| Segment TCP | 4 · transport | ports, séquence, acquittement, bits SYN, ACK, FIN, RST |
| Datagramme UDP | 4 · transport | ports source et destination |
| Application de test | 7 · application | demande ou réponse, longueur des données (contenu non modélisé) |
| Erreur ICMP | 3 · contrôle | type, code, en-tête IP cité et 8 premiers octets : ports UDP, ou ports et séquence TCP |

## Tests de référence

- `packages/engine/src/apps.test.ts` (scénario `appsScenario`) :
  - poignée de main et fermeture, avec séquences et acquittements vérifiés selon RFC 9293 ;
  - socket du serveur ouverte puis refermée ;
  - RST d'un port fermé et d'un routeur ;
  - absence de réponse : émissions à 0, 1 et 3 s, abandon à 7 s ;
  - hôte inaccessible ;
  - test par nom, nom inconnu ;
  - échec local ;
  - UDP ouvert et fermé (port inaccessible) ;
  - question DNS sans service ;
  - 16 tests simultanés ;
  - déterminisme.
- `packages/project/src/apps.test.ts` : ports en écoute (ordre, refus, import), migration v16 → v17, console équivalente et configuration rejouable.
- `packages/engine/src/exercise.test.ts` et `evaluation.test.ts` : critères « connexion établie » et « connexion impossible », ports protégés par « addressing ».
- `apps/web/src/i18n/simulation.test.ts` : chaque décision expliquée aux deux niveaux sur des traces réelles, couches de l'inspecteur, issues des tests.
- `apps/web/e2e/apps.spec.ts` : formulaire et console des ports en écoute ; tests établis, refusés, UDP et par nom ; netstat ; journal.
