# Console des équipements

Console originale de NetForge (vue Simulation, onglet « Console »). Elle n'imite aucun produit existant ; seules les commandes usuelles des outils PC (`ping`, `ipconfig`, `arp`) gardent leur nom habituel.

Code : [packages/project/src/cli.ts](../packages/project/src/cli.ts) (interpréteur pur, testé dans `cli.test.ts`), [apps/web/src/features/simulation/consoleActions.ts](../apps/web/src/features/simulation/consoleActions.ts) (exécution), textes dans [apps/web/src/i18n/fr.ts](../apps/web/src/i18n/fr.ts) (`console`).

## Principe

- L'interpréteur analyse la ligne et renvoie une intention ; il ne produit aucun texte.
- Une modification de configuration utilise **la même commande métier que le formulaire** (`setInterfaceIpv4`, `addStaticRoute`, `renameDevice`…), avec les mêmes validations, l'historique annuler/rétablir et l'enregistrement automatique. Les tests vérifient que console et formulaire donnent un document identique.
- Une demande d'exécution (ping, effacement d'une table) est transmise au moteur. L'affichage d'une table (`show …`, `arp -a`) montre l'état calculé par le moteur, jamais une déduction de l'interface.
- Modifier la configuration pendant une simulation demande une réinitialisation, comme depuis les formulaires.

## Aide à la saisie

- `help` ou `?` liste les commandes du mode courant ; `show ?` liste celles qui commencent par `show`.
- Mots-clés abrégeables s'il n'y a pas d'ambiguïté : `sh int` = `show interfaces`, `conf` = `configure`.
- Tab complète le mot en cours (ligne non vide) ou affiche les possibilités ; ↑ et ↓ parcourent l'historique.
- Les erreurs indiquent la cause : commande inconnue (avec suggestion), abréviation ambiguë, commande d'un autre mode, argument manquant (avec la syntaxe), valeur invalide (messages de validation des formulaires).

## IPv6 et OSPFv3

Les exemples du document *Commandes Cisco Switch Routeur CCNA* se saisissent dans la console de la vue Simulation. Utilisez les noms de ports NetForge, par exemple `ge0` sur un routeur. Les commutateurs Campus utilisent des interfaces VLAN pour leur routage IPv6.

| Mode | Commande | Effet |
|---|---|---|
| Configuration | `ipv6 unicast-routing` | Autorise le transfert IPv6 sur un routeur ou un switch Campus. |
| Configuration | `interface Vlan10` | Sélectionne l’interface VLAN 10 sur un switch Campus. Utilisez `access vlan 10` sur ses ports membres. |
| Interface | `ipv6 enable` | Active IPv6 et génère une adresse de lien local. |
| Interface (poste Ethernet) | `ipv6 slaac enable` / `ipv6 slaac disable` | Active ou désactive l’adresse IPv6 et la route par défaut apprises par annonce du routeur. |
| Interface (routeur, Campus) | `ipv6 advertise enable` / `ipv6 advertise disable` | Active ou désactive l’annonce de l’adresse /64 configurée sur l’interface. Le routage IPv6 doit être actif. |
| Interface (poste Ethernet) | `ipv6 dhcp client enable` / `ipv6 dhcp client disable` | Demande un bail DHCPv6 au serveur sur le même lien. |
| Interface (routeur, Campus) | `ipv6 dhcp pool <début> <fin> [durée]` / `no ipv6 dhcp pool` | Configure ou retire la plage DHCPv6 du /64 de l’interface. |
| Interface | `ipv6 address 2001:db8:10::1/64` | Configure l’adresse globale et son préfixe. |
| Interface | `ipv6 address fe80::1 link-local` | Configure l’adresse de lien local. |
| Configuration | `ipv6 route 2001:db8:20::/64 2001:db8:10::2` | Configure une route statique. |
| Configuration | `ipv6 route ::/0 2001:db8:10::2` | Configure la route par défaut. |
| Exploitation | `show ipv6 interface brief`, `show ipv6 neighbors` | Affiche les interfaces ou les voisins découverts. |
| Exploitation | `show ipv6 route`, `show ipv6 route static` | Affiche toutes les routes actives ou les seules routes statiques actives. |
| Exploitation | `ping ipv6 2001:db8:10::2` | Envoie des sondes ICMPv6. |
| Configuration | `router ospfv3 1` | Crée ou ouvre le processus OSPFv3. |
| Processus | `router-id 1.1.1.1`, `address-family ipv6 unicast` | Définit l’identifiant OSPFv3 et active la famille IPv6. |
| Interface | `ospfv3 1 ipv6 area 0` | Active une interface dans la zone. |
| Exploitation | `show ospfv3 neighbor`, `show ospfv3 interface brief`, `show ospfv3 database` | Affiche les voisins, l’état des interfaces et les préfixes par routeur et par zone. |

Lorsque le lien local du prochain saut est utilisable sur plusieurs ports, indiquez le port avant l’adresse, par exemple `ipv6 route ::/0 ge0 fe80::1`. Un PC peut utiliser `configure terminal`, `interface eth0` et les mêmes commandes d’adressage et de route statique. Pour vérifier une modification, rechargez la simulation et calculez les échanges avant de consulter les tables. [Modèle et limites](protocols/ipv6.md)

## Routeur R-200 et switch S-24

| Mode (invite) | Commande | Effet |
|---|---|---|
| Exploitation (`R1>`) | `show interfaces` | État des ports : MAC, IPv4, actif ou non |
| | `show routes` (routeur) | Table de routage calculée (routes inactives comprises) |
| | `show arp` (routeur) / `show mac` (switch) | Cache ARP / table MAC (par VLAN) |
| | `show vlans` (switch) | Ports d'accès par VLAN, puis trunks (VLAN natif, VLAN autorisés) |
| | `show spanning-tree` (switch) | Racine élue, port racine, puis rôle, état et coût de chaque port |
| | `show lldp neighbors` (switch, routeur) | Voisins directs découverts, ports, MAC et échéance dans le temps simulé |
| | `show etherchannel summary` (switch) | Capacité active des agrégats et état de leurs membres |
| | `show dhcp` (routeur) | Plages et baux calculés par le moteur |
| | `show dns` (routeur) | Noms enregistrés et réponses données par le service DNS (calculés par le moteur) |
| | `show rip` (routeur) | Interfaces RIP, prochaine annonce et table RIP (métrique, prochain saut, expiration) calculées par le moteur |
| | `show ospf` (routeur) | Identifiant OSPF, état des interfaces (coût, priorité, DR, BDR) et voisins (état, rôle, instant de perte) |
| | `show bgp` (routeur) | AS et identifiant, voisins (AS, état, réseaux reçus), table BGP (chemin d'AS, prochain saut, retenu ou de secours) |
| | `show bandwidth` (OLT) | Débits de chaque port PON à l'heure de pointe : débit de ligne, garanties, demande, contention et chaque flux (VLAN, garanti, maximum, pointe) |
| | `show pon` (OLT, ONT) | Activation PON calculée par le moteur (sans simulation chargée) : sur l'OLT, ONT autorisés et découverts par port ; sur l'ONT, état et étapes franchies |
| | `show vrrp` (routeur) | Groupes VRRP : VRID, adresse et MAC virtuelles, priorité, préemption, état, maître connu, échéance |
| | `show ospf database` (routeur) | Base d'états des liens : type, identifiant, annonceur, séquence, âge et contenu de chaque LSA |
| | `show config` | Configuration réécrite en commandes (rejouable) |
| | `clear arp` (routeur) / `clear mac` (switch) | Vide la table apprise |
| | `configure` | Passe en mode configuration |
| Configuration (`R1(config)>`) | `hostname <nom>` | Renomme l'équipement |
| | `interface <port>` | Passe en mode interface (`R1(config ge0)>`, `SW1(config ge1)>`) |
| | `interface <port>.<vlan>` (routeur) | Sous-interface 802.1Q (`R1(config ge0.10)>`) : son numéro est le VLAN encapsulé |
| | `route add <réseau>/<préfixe> via <prochain-saut>` | Ajoute une route statique (masque décimal accepté) |
| | `route delete <réseau>/<préfixe>` | Retire une route statique |
| | `spanning-tree enable` / `spanning-tree disable` (switch) | Active / désactive le Spanning Tree |
| | `spanning-tree priority <priorité>` (switch) | Priorité du pont : multiple de 4096 entre 0 et 61440 (la plus petite devient racine) |
| | `spanning-tree rapid` / `spanning-tree classic` (switch) | Sélectionne le modèle de convergence RSTP ou STP classique. |
| | `lldp run` / `lldp disable` (switch, routeur) | Active ou désactive les annonces et la réception LLDP. Réinitialiser la simulation après modification. |
| | `dhcp relay-pool <relais> <préfixe> <début> <fin> [durée]` / `no dhcp relay-pool <relais>` | Configure ou retire la plage d’un réseau distant. L’adresse du relais sert de passerelle. |
| | `dns enable` / `dns disable` (routeur) | Active le service DNS / le désactive (ses noms sont retirés ; annulable) |
| | `dns record <nom> <adresse>` (routeur) | Enregistre ou remplace un nom (enregistrement A) ; active le service |
| | `dns delete <nom>` (routeur) | Retire un nom enregistré |
| Interface (`R1(config ge0)>`) | `address <adresse>/<préfixe>` ou `address <adresse> <masque>` | Adresse IPv4 du port |
| | `address clear` | Retire l'adresse |
| | `dhcp pool <début> <fin> [gateway <passerelle>] [lease <durée>]` (routeur) | Plage de l'interface ; défauts : adresse de l'interface, bail de 1 jour |
| | `dhcp clear` (routeur) | Retire la plage de l'interface |
| | `ip helper-address <serveur>` / `no ip helper-address` (routeur) | Configure ou retire le serveur destinataire des diffusions DHCP de ce réseau. |
| | `channel-group <1…64> mode on` / `no channel-group` (switch) | Ajoute ou retire le port d’un agrégat statique. |
| | `clock rate <bit/s>` (port série DCE) | Configure l’horloge de la liaison série. La valeur `0` la désactive. |
| | `rip enable` / `rip passive` / `rip disable` (routeur) | Interface active dans RIP / réseau annoncé sans message RIP / retirée de RIP (interface adressée) |
| | `ospf enable` / `ospf passive` / `ospf disable` (routeur) | Interface active dans OSPF, zone 0 / réseau décrit sans paquet OSPF / retirée d'OSPF (interface adressée ; coût et priorité conservés) |
| | `vrrp <vrid> <adresse> [priority <priorité>] [preempt on\|off]` / `vrrp clear` (routeur) | Groupe VRRP de l'interface : VRID 1 à 255, adresse virtuelle du réseau de l'interface, priorité 1 à 254 (100 par défaut), préemption (activée par défaut) / retrait |
| | `bgp as <as>` / `bgp disable` (routeur, mode configuration) | Active BGP avec cet AS (1 à 65535) ou le désactive |
| | `bgp neighbor <adresse> remote-as <as>` / `bgp neighbor <adresse> delete` | Déclare un voisin externe directement connecté, ou le retire |
| | `bgp network <réseau>/<préfixe> [delete]` | Annonce un réseau présent dans la table de routage, ou cesse de l'annoncer |
| | `ont add <port> <numéro-de-série> [onu-id <identifiant>]` / `ont delete <port> <numéro-de-série>` (OLT, mode configuration) | Autorise un ONT sur un port PON (identifiant d'ONU : le plus petit libre par défaut, 0 à 253 en GPON, 0 à 1 020 en XGS-PON), ou retire l'autorisation |
| | `service <internet\|voip\|iptv> vlan <vlan> down <garanti>/<max> [up <garanti>/<max>]` / `service <service> delete` (OLT) | Profil d'un service : VLAN et débits en Mbit/s (virgule ou point, trois décimales) ; pas de sens montant pour l'IPTV |
| | `ont services <port> <numéro-de-série> <internet,voip,iptv\|none>` (OLT) | Offre d'un ONT autorisé (services souscrits) |
| | `serial-number <numéro-de-série>` (ONT, mode configuration) | Remplace le numéro de série (quatre lettres puis huit chiffres hexadécimaux) |
| | `ospf area <zone>` (routeur) | Zone de l'interface OSPF : décimal (« 1 ») ou notation pointée (« 0.0.0.1 ») ; 0 = dorsale (défaut) |
| | `ospf cost <coût>` / `ospf priority <priorité>` (routeur) | Coût de 1 à 65535 (10 par défaut) / priorité de 0 à 255 pour l'élection du DR (1 par défaut) ; interface déjà dans OSPF |
| Interface d'un switch (`SW1(config ge1)>`) | `access vlan <vlan>` | Port d'accès dans le VLAN (1 à 4094 ; `access vlan 1` revient au défaut) |
| | `mac-limit <1-64>` ou `mac-limit off` | Fixe ou retire la limite d’adresses MAC apprises sur le port du switch |
| | `trunk [native <vlan>] [allowed <liste>\|all]` | Trunk 802.1Q ; par défaut VLAN natif 1 et tous les VLAN autorisés ; liste : `10,20,30-35` |
| Configuration et interface | `exit` / `end` | Remonte d'un niveau / revient en exploitation |

`show …`, `help` et `cls` sont disponibles dans tous les modes.

## Pare-feu NG-100

Commandes communes avec le routeur : `show interfaces|routes|arp|config`, `clear arp`, `configure`, `interface <port>`, `address`, `route add|delete`, `hostname`, `exit`, `end`. Ordre de traitement et règles : [protocols/pare-feu.md](protocols/pare-feu.md).

| Commande | Mode | Effet |
|---|---|---|
| `zone <lan\|wan\|dmz\|guest\|none>` | interface | Zone de l'interface (none : aucune, tout flux refusé) |
| `admin-ping <on\|off>` | interface | Le pare-feu répond, ou non, au ping reçu sur l'interface |
| `object address <nom> <réseau>/<préfixe>` / `… <nom> delete` | configuration | Objet adresse (réseau ou hôte /32) ; retrait refusé s'il est utilisé |
| `object service <nom> <tcp\|udp> <port>[-<port>]` / `… <nom> delete` | configuration | Objet service |
| `object group address\|service <nom> <membre>,…` / `… <nom> delete` | configuration | Groupe d'objets de la même famille (sans groupe imbriqué) |
| `policy <id> from <zones> to <zones> src <adresses> dst <adresses> service <services> action <accept\|deny\|reject> [nat interface\|<plage>] [schedule <horaire>] [profile <profil>] [log] [disabled] [name <texte>]` | configuration | Crée la politique (en dernière position) ou la remplace à sa place ; listes séparées par des virgules |
| `policy <id> move before <id>` / `policy <id> move end` | configuration | Déplace la politique (l'ordre décide) |
| `policy <id> enable\|disable` / `policy <id> delete` | configuration | Active, désactive ou supprime |
| `object pool <nom> <début>-<fin>` / `… <nom> delete` | configuration | Plage d'adresses du NAT source |
| `vip <nom> <interface> <externe> <interne> [<tcp\|udp> <port-externe> <port-interne>]` / `vip <nom> delete` | configuration | Adresse virtuelle (NAT de destination) : adresse entière, ou un port redirigé |
| `schedule <nom> <jours> <hh:mm>-<hh:mm>` / `schedule <nom> delete` | configuration | Horaire : jours `mon` à `sun` séparés par des virgules, début inclus, fin exclue |
| `security-profile <nom> [block-categories <c>,…] [block-apps <a>,…] [ips] [antivirus] [tls-inspection]` / `security-profile <nom> delete` | configuration | Profil de sécurité simulé ; catégories : news, finance, games, entertainment, social, malicious, unclassified ; applications : web, messaging, video, cloud-storage, online-games |
| `clock <jour> <hh:mm>` | configuration | Jour et heure du pare-feu au démarrage de la simulation |
| `sdwan member <port> <passerelle> [priority <1-100>]` / `sdwan member <port> delete` | configuration | Membre SD-WAN (priorité 1 par défaut ; la plus petite est préférée) |
| `sdwan probe <cible\|gateway> [interval <1-60>] [failures <1-10>] [recoveries <1-10>]` | configuration | Sondes SD-WAN : cible (gateway : passerelle de chaque membre), intervalle en secondes, pertes avant panne, réponses avant rétablissement |
| `show sdwan` | tous | Membre actif, cible des sondes et état de chaque membre (état d'exécution) |
| `ha group <1-255> priority <1-255> heartbeat <port> [monitor <port>[,…]]` / `ha delete` | configuration | Haute disponibilité actif/passif : groupe, priorité, interface de battement, interfaces surveillées |
| `ha virtual-address <port> <adresse>` / `ha virtual-address <port> delete` | configuration | Adresse virtuelle tenue par le membre actif |
| `show ha` | tous | Rôle, priorités, pair, adresses virtuelles et sessions recopiées (état d'exécution) |
| `domain <nom> interfaces <port>[,…]` / `domain <nom> delete` | configuration | Pare-feu logique et ses interfaces (les autres restent au pare-feu logique racine) |
| `management ip <adresse> <masque> [passerelle]` / `management dhcp` | configuration (switch géré SC-24P) | Interface de gestion « mgmt » : adresse fixe et passerelle, ou DHCP |
| `cloud controller` / `cloud controller delete` | configuration (CLOUD-1) | Désigne ce CLOUD-1 comme contrôleur du Cloud Manager, ou aucun |
| `organization <nom>` | configuration (CLOUD-1) | Crée ou renomme l'organisation du Cloud Manager |
| `site <nom>` / `site <nom> delete` | configuration (CLOUD-1) | Site du Cloud Manager |
| `site <nom> template <modèle> \| none` / `site <nom> map <x> <y> \| none` | configuration (CLOUD-1) | Lie le site à un modèle de configuration (ses SSID remplacent ceux du site), place le site sur la carte schématique (0 à 100) |
| `show dsl` | toutes (DSLAM, modem DSL) | Chaque ligne xDSL de l'équipement : longueur, affaiblissement et débits descendant et montant estimés d'après le document ([fiche](protocols/xdsl.md)) |
| `show phone` | exécution (poste analogique, téléphone IP) | Crochet, tonalité ou sonnerie, ligne du central et son numéro, motif d'absence de service, correspondant ([fiche](protocols/telephonie-analogique.md)) |
| `off-hook`, `on-hook` | exécution (poste analogique, téléphone IP) | Décroche ou raccroche le combiné ; le résultat (tonalité, conversation, fin d'appel) s'écrit au journal |
| `dial <numéro>` | exécution (poste analogique, téléphone IP) | Compose un numéro (ou une extension, « dial 202 ») après la tonalité, d'un bloc ou par groupes (« dial 01 99 00 00 02 ») |
| `show sip` | toutes (téléphone IP, IPBX) | Téléphone : extension, IPBX, état de l'enregistrement, crochet et appel ; IPBX : chaque extension, son contact enregistré et son appel ([fiche](protocols/sip.md)) |
| `sip server <adresse> extension <n>`, `sip clear` | configuration (téléphone IP) | Compte SIP du téléphone, ou son retrait : même commande que le formulaire |
| `extension add <n>`, `extension delete <n>` | configuration (IPBX) | Extension déclarée sur l'IPBX, ou son retrait : même commande que le formulaire |
| `voice-priority enable\|disable` | configuration (switch, routeur, pare-feu, modem, DSLAM) | Priorité à la voix : file prioritaire stricte pour DSCP EF sur tous les ports ([fiche](protocols/voix-qualite.md)) |
| `show lines` | toutes (central téléphonique) | Chaque ligne du central : numéro, poste raccordé, état (libre, décrochée, appelle, sonne, en conversation) et correspondant |
| `number set <port> <numéro>`, `number clear <port>` | configuration (central téléphonique) | Numéro d'une ligne, d'une tranche réservée à la fiction, ou son retrait : même commande que le formulaire |
| `cable-test <port>` | exécution et configuration (routeur, switch, pare-feu, contrôleur) | Diagnostic du câble cuivre par le PHY du port : réflectométrie de chaque paire (conforme et longueur, ouverte, court-circuit dans la paire ou avec une autre paire, distance au défaut, anomalie d'impédance), sans schéma de câblage ni mesures de transmission ([fiche](protocols/cuivre.md)) |
| `cable <port> <catégorie> <blindage> <brochage local> <brochage distant> <longueur>` | configuration (routeur, switch, pare-feu, contrôleur) | Décrit le câble cuivre branché sur le port : catégorie (5e, 6, 6A, 7, 7A), blindage (U/UTP, F/UTP, U/FTP, S/FTP), brochage T568A ou T568B de chaque extrémité, longueur en mètres ([fiche](protocols/cuivre.md)) |
| `site <nom> vpn <pare-feu> <wan> <réseau>/<préfixe>[,…]` / `site <nom> vpn none` | configuration (CLOUD-1) | Inclut le site dans le VPN intersites automatique (pare-feu NG-100 désigné par son nom, interface WAN adressée, réseaux du site), ou l'en retire |
| `template <nom>` / `template <nom> delete` | configuration (CLOUD-1) | Modèle de configuration ; ses SSID se déclarent avec `ssid <modèle> …` |
| `claim <numéro de série> site <nom>` / `release <numéro de série>` | configuration (CLOUD-1) | Revendique un équipement géré dans un site (ou le déplace), ou le retire de l'inventaire |
| `cloud-port <numéro de série> <port> access <vlan> \| trunk [native <vlan>] [allowed <liste>\|all] \| default` | configuration (CLOUD-1) | Port d'un switch revendiqué, appliqué par l'équipement une fois adopté |
| `cloud-port <numéro de série> <port> enable \| disable` / `cloud-port <numéro de série> <port> poe on \| off` | configuration (CLOUD-1) | Port activé ou désactivé ; PoE activé ou coupé (switch géré SC-24P) |
| `show poe` | tous (switch géré, point d'accès) | Budget PoE et ports qui alimentent un équipement, ou alimentation du point d'accès (état d'exécution) |
| `show cloud` | tous (équipement géré, CLOUD-1) | État de la gestion d'un équipement géré, ou équipements vus par le contrôleur (état d'exécution) |
| `ssid <site> <nom> open \| wpa2 <phrase> \| wpa3 <phrase> \| enterprise vlan <n> [portal] [policy <politique>]` / `ssid <site> <nom> delete` | configuration (CLOUD-1) | SSID d'un site : sécurité (phrase pédagogique de 8 à 63 caractères pour WPA2 et WPA3), VLAN, portail captif, politique de groupe |
| `operator <nom> admin \| read-only` / `operator <nom> delete` | configuration (CLOUD-1) | Opérateur pédagogique du Cloud Manager du projet et son rôle (au moins un administrateur) |
| `firmware <modèle> <version>` / `firmware <modèle> default` | configuration (CLOUD-1) | Version cible fictive du micrologiciel d'un modèle géré (1.0.0, 1.1.0, 1.2.0) |
| `group-policy <nom> [block <catégorie>,…] [limit <Mb/s>]` / `group-policy <nom> delete` | configuration (CLOUD-1) | Politique de groupe : catégories web bloquées (news, finance, games, entertainment, social, malicious, unclassified), limite de débit par client (1 à 1 000 Mb/s) |
| `user <identité> password <mot de passe>` / `user <identité> delete` | configuration (CLOUD-1) | Compte 802.1X pédagogique, vérifié par le contrôleur |
| `wifi connect <ssid> [key <phrase>] [user <identité> password <mot de passe>]` | opération (portable) | Association au point d'accès le plus proche qui diffuse ce SSID (action de simulation, non enregistrée dans le projet) |
| `wifi disconnect` / `wifi accept` | opération (portable) | Dissociation ; acceptation des conditions du portail captif |
| `show wifi` | tous (portable, point d'accès) | Portable : SSID, état, point d'accès, BSSID, VLAN, portail ; point d'accès : SSID diffusés et clients associés (état d'exécution) |
| `vpn tunnel <nom> interface <port> peer <adresse> local <réseau>/<préfixe>[,…] remote <réseau>/<préfixe>[,…] key <identifiant>` / `vpn tunnel <nom> delete` | configuration | Tunnel IPsec site à site pédagogique ; l'identifiant de clé est un libellé comparé tel quel, jamais une clé |
| `vpn remote-access interface <port> pool <début>-<fin> networks <réseau>/<préfixe>[,…] key <identifiant>` / `vpn remote-access delete` | configuration | Accès distant du pare-feu : plage d'adresses attribuées (256 au plus), réseaux accessibles, identifiant de clé simulé |
| `vpn connect <passerelle> key <identifiant>` / `vpn disconnect` | opération (PC) | Client VPN d'accès distant du poste (action de simulation, non enregistrée dans le projet) |
| `show vpn` | tous (pare-feu, PC) | Pare-feu : tunnels et postes distants connectés ; PC : état du client VPN, adresse attribuée, réseaux (état d'exécution) |
| `show firewall policies\|sessions\|log\|objects` | tous | Politiques et compteurs, sessions, journal du trafic (état d'exécution) ; objets et pare-feux logiques (projet) |

## PC (outils)

| Commande | Effet |
|---|---|
| `ipconfig` | Adresse MAC, adresse IPv4, masque et passerelle |
| `ipconfig set <adresse> <masque> [passerelle]` | Configure l'interface (et la passerelle) ; aussi sur le contrôleur CLOUD-1, le téléphone IP et l'IPBX |
| `ipconfig clear` | Retire l'adresse et la passerelle |
| `ipconfig dhcp` | Active l'adressage automatique (adresse obtenue pendant la simulation) |
| `ipconfig renew` / `ipconfig release` | Demande ou renouvelle / libère le bail DHCP |
| `ipconfig dns <serveur>` / `ipconfig dns clear` | Définit / retire le serveur DNS interrogé (y compris en DHCP) |
| `traffic <destination> <Mbit/s> <s>` | Générateur de trafic : datagrammes UDP sans réponse vers le port 9, de 0,1 à 20 Mbit/s pendant 0,1 à 10 s ([fiche](protocols/voix-qualite.md)) |
| `nslookup <nom>` | Résout un nom par le serveur DNS du poste : serveur, nom, adresse et TTL, ou cause de l'échec |
| `ping <adresse\|nom> [-n <nombre>]` | Échos ICMP (4 par défaut, 20 au plus) ; un nom est d'abord résolu par DNS ; réponses affichées au fil du calcul. Disponible aussi sur un équipement géré (depuis son interface de gestion) et sur le contrôleur CLOUD-1 |
| `arp -a` / `arp -d` | Affiche / vide le cache ARP |
| `connect <adresse\|nom> <port> [udp]` | Teste une connexion TCP (par défaut) ou UDP ; issue affichée au fil du calcul : établie, refusée, inaccessible ou sans réponse ([protocols/applications.md](protocols/applications.md)) |
| `netstat` | Ports en écoute et connexions encore ouvertes du poste (état de la simulation chargée) |
| `web <http\|https>://<hôte>[:<port>]/<chemin>` | Requête web simulée : réponse (statut, fichier), page de blocage d'un pare-feu, réinitialisation ou délai dépassé |
| `server add <tcp\|udp> <port>` / `server delete <tcp\|udp> <port>` | Ouvre / ferme un port en écoute (même commande que « Services en écoute » dans les propriétés) |

## Limites

- Les PC disposent de `traceroute <adresse-ipv4>`. Le trajet est calculé dans le moteur simulé avec une demande d’écho par TTL. [Routage IPv4](protocols/ipv4-routage.md#diagnostic-par-traceroute-ipv4)
- Le ping et la résolution de noms restent des commandes de poste ou d’équipement géré.
- `ipconfig d` est ambigu (`dhcp` ou `dns`), comme `show d` sur un routeur.
- Pas de description de port ni d'arrêt administratif d'interface ; pas de base de VLAN ni de noms de VLAN ([protocols/vlan.md](protocols/vlan.md)).
- La console n'est disponible que dans la vue Simulation.
