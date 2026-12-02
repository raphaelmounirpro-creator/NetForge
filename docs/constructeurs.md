# Couverture Cisco, Meraki et Fortinet

Inventaire initial du 28 novembre 2026. Le catalogue et la feuille de route utilisent des équipements génériques. La couverture des fonctions ci-dessous est établie à partir du code, des fiches et des tests existants. La compatibilité avec un modèle ou une version constructeur reste à établir.

## Périmètre du catalogue

Recenser tous les modèles documentés de switches, points d’accès, routeurs et pare-feu des gammes Cisco, Meraki et Fortinet. Inclure les variantes matérielles et les modèles retirés de la vente pour lesquels une fiche officielle reste disponible. Inscrire une seule fois chaque référence matérielle et distinguer ses modes de gestion ou versions logicielles. Un équipement hybride apparaît dans chacune des catégories qui correspondent à ses fonctions.

| Gamme | Sources de départ pour le recensement |
|---|---|
| Cisco | [Index des séries](https://www.cisco.com/c/en/us/products/a-to-z-series-index.html) et [catalogue Cisco](https://www.cisco.com/site/us/en/products/index.html). |
| Meraki | [Documentation Meraki](https://documentation.meraki.com/) pour les switches, points d’accès, passerelles cellulaires et appliances de routage, de sécurité et SD-WAN. |
| Fortinet | [Catalogue Fortinet](https://www.fortinet.com/products), [matrice des produits](https://www.fortinet.com/content/dam/fortinet/assets/data-sheets/Fortinet_Product_Matrix.pdf) et [guides de commande](https://docs.fortinet.com/ordering-guides) pour les variantes. |

Pour chaque modèle, conserver dans le référentiel de développement la référence officielle, les sources, la date de vérification, la version logicielle de référence, les ports, les capacités et les modes de gestion documentés. Dans l’application, utiliser un nom NetForge distinct, avec un suffixe descriptif pour reconnaître la variante, ainsi que des visuels et une interface d’origine NetForge. Un changement léger d’orthographe ne garantit pas le droit d’utiliser une marque ou de reproduire un visuel.

### Recensement commencé

- Cisco. [31 références matérielles de la série Catalyst 9200](constructeurs-cisco-9200.md) représentées dans la palette avec quatorze Campus fixes, huit compacts et neuf modulaires. Les limites du PoE et du logiciel figurent dans l’inventaire.

### Profils matériels supplémentaires

Fiches consultées le 2 décembre 2026. Ces trois profils réutilisent les fonctions du moteur NetForge. Les versions logicielles des fabricants et leurs interfaces de gestion ne sont pas reproduites.

| Référence | Profil NetForge | Comportement couvert |
|---|---|---|
| Cisco C1000-16T-2G-L | Accès 16T-2G | Seize ports cuivre gigabit, deux emplacements SFP gigabit, commutation locale et découverte LLDP. [Fiche Cisco](https://www.cisco.com/c/en/us/products/collateral/switches/catalyst-1000-series-switches/nb-06-cat1k-ser-switch-ds-cte-en.html) |
| Meraki MS120-8LP-HW | Cloud 8P-2G | Huit ports gigabit PoE+, deux emplacements SFP gigabit, budget de 67 W et configuration via le Cloud Manager simulé. Le relais DHCP du profil réel reste à implémenter. [Fiche Meraki](https://meraki.cisco.com/lib/pdf/meraki_datasheet_ms_family.pdf#page=3) |
| Fortinet FG-40F | Edge FW 5G | Cinq ports cuivre gigabit assignables aux zones, filtrage à états et NAT. Les ports peuvent recevoir les rôles LAN et WAN dans NetForge. FortiLink et l’accélération matérielle restent hors du modèle. [Fiche Fortinet](https://www.fortinet.com/content/dam/fortinet/assets/data-sheets/pdf/fortigate-fortiwifi-40f-series.pdf#page=11) |

## Intégration dans le laboratoire

- Créer une fiche par modèle et un identifiant NetForge stable, utilisable dans les projets importés et exportés.
- Réutiliser un profil du moteur quand les comportements pris en charge sont identiques. Décrire les différences matérielles et logicielles dans la fiche de chaque modèle.
- Relier chaque fonctionnalité à une commande ou un formulaire, à une décision du moteur et à une observation dans le laboratoire. Indiquer quels comportements sont vérifiés, simplifiés ou à implémenter.
- Suivre séparément le recensement des références, l’intégration dans la palette et la validation des comportements. Une fiche de catalogue peut avancer pendant que son profil est encore en développement.

## État initial du simulateur

| Constructeur | Configurable aujourd’hui | Simulé aujourd’hui | Observable aujourd’hui | Première tranche à spécifier |
|---|---|---|---|---|
| Cisco | Console originale des routeurs et switches, configuration des ports et du routage | VLAN, STP, routage statique et OSPF | Traces, tables MAC et de routage, état des ports | Profil de switch avec ports access et trunk, VLAN autorisés et diagnostic d’un VLAN manquant sur le trunk |
| Meraki | Cloud Manager local, adoption de switches, gestion de sites et paramètres Wi‑Fi | Gestion des équipements, états de connexion, PoE, Wi‑Fi et VPN intersites pédagogique | État des ports, alertes, journal et topologie | Parcours multisite reliant l’adoption d’un équipement, son état et le diagnostic de sa perte de connexion |
| Fortinet | Console et formulaires du NG-100, objets, zones, politiques et NAT | Filtrage avec suivi de connexions, NAT, VPN IPsec, haute disponibilité et SD-WAN simplifiés | Décisions du pare-feu, suivi des sessions et export du journal | Parcours LAN vers WAN avec politique, NAT source et diagnostic d’un refus dans le journal |

## Critères pour les premières tranches

- Cisco. Configurer deux VLAN sur deux switches et vérifier leur passage sur le trunk. Retirer un VLAN de la liste autorisée, constater la perte de connectivité pour ce VLAN et retrouver la décision correspondante. Vérifier l’équivalence entre formulaire et console pour la configuration prise en charge.
- Meraki. Adopter un switch dans un site, vérifier son état et le journal, couper son accès au gestionnaire simulé puis le rétablir. Vérifier les transitions affichées et le maintien de l’affectation au site.
- Fortinet. Autoriser un flux sortant avec traduction source, vérifier le retour de la session, puis vérifier qu’un flux qui ne correspond à aucune politique est refusé et que le journal en explique la cause.

Commencer par le profil de switch Cisco. Avant de figer chaque profil, choisir un modèle et une version de référence, vérifier les comportements retenus dans la documentation officielle et consigner les écarts. Réutiliser les commandes d’édition et le moteur existants. Vérifier chaque parcours avec les tests du moteur et un parcours navigateur.

## Références dans le dépôt

- Commutation et routage. [Console](cli.md), [VLAN](protocols/vlan.md), [STP](protocols/stp.md), [OSPF](protocols/ospf.md).
- Gestion centralisée. [Cloud Manager](protocols/cloud-manager.md), [Wi‑Fi](protocols/wifi.md).
- Pare-feu. [NG-100](protocols/pare-feu.md) et suites `firewall*.test.ts` dans `packages/engine/src`.
