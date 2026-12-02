# IPv6, ICMPv6 et OSPFv3

## Adressage et découverte

Les PC, les interfaces Ethernet des routeurs et les interfaces VLAN des commutateurs Campus peuvent avoir une adresse unicast globale ou ULA et une adresse de lien local. L’adresse de lien local est générée à partir de la MAC ou saisie explicitement. Une interface Campus est active si un port Ethernet actif transporte son VLAN et laisse passer les trames.

Un ping résout l’adresse MAC du prochain saut via une Neighbor Solicitation envoyée au groupe multicast correspondant. La Neighbor Advertisement alimente le cache associé à l’interface. Le journal et l’inspecteur rendent visibles les échanges de découverte et les requêtes et réponses ICMPv6. IPv4 et son cache ARP restent utilisables sur le même lien. [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861.html) · [RFC 4443](https://www.rfc-editor.org/rfc/rfc4443.html)

## Routage

La table IPv6 utilise le préfixe le plus spécifique. Les routes statiques actives utilisent un prochain saut directement joignable. Une adresse de lien local peut être accompagnée du nom de port pour lever l’ambiguïté. La commande `ipv6 unicast-routing` active le transfert et le moteur décrémente alors le Hop Limit.

OSPFv3 émet des Hellos sur `ff02::5`. Deux Hellos compatibles, reçus dans chaque sens, rendent le lien utilisable dans la zone. Le calcul du plus court chemin par nombre de liens installe les préfixes distants avec un prochain saut de lien local. La base affichée par `show ospfv3 database` est calculée à partir de ces liens et inclut les préfixes du routeur local et des routeurs atteints dans la zone. [RFC 5340](https://www.rfc-editor.org/info/rfc5340/) · [Cisco IOS XE, familles d’adresses OSPFv3](https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_ip6-route-ospfv3-add-fam-xe.html)

## SLAAC et détection des doublons

Sur le routeur, activez `ipv6 unicast-routing`, configurez une adresse /64 sur l’interface côté clients et lancez `ipv6 advertise enable`. Sur le PC, lancez `ipv6 slaac enable` en mode interface. Réinitialisez la simulation et calculez les échanges. `show ipv6 interface brief` affiche l’adresse après validation et `show ipv6 route` indique la route par défaut apprise avec le code `RA`.

Le routeur émet une annonce multicast au démarrage puis toutes les 30 secondes simulées. Le poste combine le premier préfixe /64 reçu avec un identifiant dérivé de la MAC. Il émet une sollicitation de voisin depuis `::`. Une annonce de voisin ou une sollicitation concurrente portant la même adresse bloque son activation. Sans conflit pendant une seconde, le poste active l’adresse et la route via le lien local du routeur. Après 90 secondes sans annonce, il les retire.

Le modèle utilise un seul préfixe et les annonces périodiques. DAD concerne les nouvelles adresses SLAAC ou DHCPv6. Les adresses de confidentialité, les durées préférées distinctes, les Router Solicitations et la détection au moment de configurer une adresse manuelle restent hors du modèle. [Annonces de routeur](https://www.rfc-editor.org/rfc/rfc4861.html#section-4.2) · [Autoconfiguration et DAD](https://www.rfc-editor.org/rfc/rfc4862.html#section-5)

## DHCPv6 avec attribution d’adresse

Sur l’interface du routeur, configurez l’adresse `2001:db8:1::1/64`, une adresse de lien local telle que `fe80::1` et la plage `ipv6 dhcp pool 2001:db8:1::100 2001:db8:1::110 120`. Sur le PC, lancez `ipv6 dhcp client enable` en mode interface. Pour atteindre d’autres adresses, ajoutez une route comme `ipv6 route ::/0 eth0 fe80::1` en mode configuration. DHCPv6 attribue une adresse individuelle et la route se configure séparément dans ce parcours.

Après réinitialisation de la simulation, le client envoie Solicit puis Request vers `ff02::1:2` et le serveur répond avec Advertise puis Reply sur le lien. Le client et le serveur s’identifient par DUID-LL. Le poste teste l’adresse par DAD avant de l’activer et demande un renouvellement à la moitié de la durée du bail. À expiration sans réponse, il retire l’adresse et recommence. Le journal et `show ipv6 interface brief` permettent de vérifier l’échange.

Le parcours simule un serveur DHCPv6 local et une adresse IA_NA par poste. L’activation est explicite et le modèle sélectionne soit SLAAC, soit DHCPv6 sur une même interface. L’encodage réseau, la délégation de préfixe, les options DNS, le relais DHCPv6, Rebind et l’envoi de Decline après conflit restent hors du modèle. [RFC 9915](https://www.rfc-editor.org/rfc/rfc9915.html)

## Périmètre pédagogique

OSPFv3 prend en charge un processus par équipement. Le calcul reste intra-zone, avec un coût unitaire et sans élection DR/BDR, redistribution ni échange de paquets DBD et LSU. Traceroute IPv6 et l’export PCAP IPv6 restent hors périmètre.

L’exercice **Le voisin IPv6 introuvable** permet de corriger un préfixe sur un LAN puis d’observer le retour du ping et la table des voisins. Les tests du moteur couvrent aussi l’acheminement statique, les SVI, l’apprentissage OSPFv3 et la perte de routes après coupure.
