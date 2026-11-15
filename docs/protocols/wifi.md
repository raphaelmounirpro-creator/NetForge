# Wi-Fi pédagogique

Niveau : pédagogique simplifié. Point d'accès géré par le Cloud Manager, postes sans fil associés à un SSID, sécurité ouverte, personnelle ou 802.1X, VLAN par SSID, portail captif (tranche 2 de la phase 11). Aucun modèle radio, aucune cryptographie.

## Références

Consultées le 2026-11-15 :

- RFC 8952, *Captive Portal Architecture* (novembre 2020) — https://www.rfc-editor.org/rfc/rfc8952.html :
  - §2.4 : l'équipement d'application bloque le trafic des appareils qui n'ont pas satisfait les conditions du site, et leur laisse joindre ce qui sert à les satisfaire ;
  - §1 : exemples de conditions, dont l'acceptation d'une charte d'utilisation.
  - Le document ne fixe pas la liste du trafic autorisé avant acceptation : ARP, DHCP et DNS sont un **choix NetForge**.
- RFC 3580, *IEEE 802.1X RADIUS Usage Guidelines* (septembre 2003) — https://www.rfc-editor.org/rfc/rfc3580.html :
  - §1.1 : rôles du demandeur (le poste), de l'authentificateur (le point d'accès) et du serveur d'authentification ;
  - §3.27 : l'authentificateur relaie l'authentification au serveur, dont il est le client RADIUS.
- RFC 2865, *RADIUS* (juin 2000) — https://www.rfc-editor.org/rfc/rfc2865.html :
  - §4.1 à §4.3 : demande d'accès, puis acceptation ou refus ;
  - §5.2 : le mot de passe n'est jamais transmis en clair.

Les normes IEEE 802.11 (SSID, BSSID, association, WPA2 et WPA3-SAE) et IEEE 802.1X sont payantes et n'ont pas été consultées. NetForge en reprend seulement le vocabulaire, sans prétendre en suivre les messages.

## Équipements

- **Point d'accès AP-1** (nouveau type « ap ») :
  - géré par le Cloud Manager : numéro de série, interface de gestion « mgmt » (DHCP par défaut), adoption comme le switch SC-24P ([cloud-manager.md](cloud-manager.md)) ;
  - un port câblé `eth0`, l'uplink : réglage d'usine en trunk, VLAN natif 1, tous les VLAN ;
  - quatre ports internes `ssid1` à `ssid4`, un par SSID possible, chacun avec sa MAC (le BSSID) ;
  - un port SSID est actif quand le SSID correspondant est diffusé, en accès dans le VLAN de ce SSID ;
  - le point d'accès est un pont : table MAC par VLAN, comme un switch, sans STP.
- **Portable LAPTOP-1** (type « pc ») : une interface `wlan0` de support « wifi », à 300 Mb/s.
  - Elle ne se câble pas : formulaire, console et validation le refusent (`link.wireless-port`).
  - Elle n'est active qu'une fois associée. Avant, ses routes connectées sont inactives et le client DHCP attend.

## SSID et comptes (Cloud Manager du projet)

- **SSID par site** (4 au plus) : nom, sécurité, VLAN (1 à 4094), portail captif.
  - Sécurités : ouvert ; WPA2 personnel ; WPA3 personnel ; 802.1X.
  - Un SSID personnel a une phrase de 8 à 63 caractères imprimables ; les autres n'en ont pas.
- **Comptes 802.1X** de l'organisation (32 au plus) : identité et mot de passe, vérifiés par le contrôleur.
- **Données pédagogiques**, stockées en clair dans le projet comme le reste de sa configuration. L'interface le signale : il ne faut jamais y mettre un vrai mot de passe.
- Un point d'accès revendiqué reçoit les SSID de son site avec sa configuration. Ils entrent dans sa **version de configuration**, celle d'un switch n'en dépend pas.
- Les **phrases ne quittent jamais le projet** : le message de configuration porte seulement leur empreinte, FNV-1a du nom du SSID et de la phrase. Le mot de passe d'un compte ne circule jamais non plus.

## Association

1. **Commande du poste** : `wifi connect <ssid> [key <phrase>] [user <identité> password <mot de passe>]`, ou le formulaire « Wi-Fi » de la vue Simulation. C'est une action de simulation, non enregistrée dans le projet.
2. **Choix du point d'accès** (choix NetForge, sans modèle radio) : le plus proche sur le canevas, parmi ceux qui diffusent ce SSID ; à égalité, le plus petit identifiant.
   - Aucun point d'accès adopté ne diffuse le SSID : échec « aucun point d'accès ».
   - Les positions des points d'accès et des postes sans fil entrent donc dans l'empreinte de la simulation : les déplacer demande une réinitialisation.
3. **Demande d'association** au point d'accès : SSID et empreintes des secrets saisis.
4. **Vérification**, selon la sécurité du SSID :
   - **ouvert** : acceptée ;
   - **personnel** (WPA2 ou WPA3) : le point d'accès compare l'empreinte de la phrase. Une phrase fausse ou absente est refusée. La poignée de main et la dérivation de clés ne sont pas modélisées, et WPA2 et WPA3 se comportent pareil ;
   - **802.1X** : le point d'accès (authentificateur) envoie l'identité et l'empreinte des identifiants au contrôleur (serveur d'authentification), sur le canal de gestion simulé (UDP 49998, depuis son interface de gestion) :
     - le contrôleur accepte si le compte existe, si l'empreinte correspond et si le point d'accès est revendiqué ; sinon il refuse ;
     - sans réponse en 5 s (choix NetForge), l'association échoue ;
     - 802.1X dépend donc du contrôleur, contrairement aux SSID ouverts ou personnels. Avec le contrôleur injoignable, les clients déjà associés le restent.
5. **Associé** :
   - le point d'accès inscrit le client sur le port de son SSID ;
   - le poste active `wlan0` et, s'il est en DHCP, envoie aussitôt DHCPDISCOVER dans le VLAN du SSID ;
   - une association refusée laisse le poste sans connexion, et il ne réessaie pas seul.
6. **Dissociation** (`wifi disconnect`, ou nouvelle association) :
   - le point d'accès oublie le client et sa MAC ;
   - le poste abandonne son bail DHCP et le cache ARP de l'interface.

## Plan de données

- **Trames sans fil** : ce sont des trames Ethernet, car le point d'accès fait le pont 802.11 ↔ 802.3.
  - Elles passent « dans l'air » entre le poste et le port du SSID : sérialisation à 300 Mb/s, propagation forfaitaire de 0,5 µs.
  - Le point d'accès ne relaie que les trames de ses clients associés, et vers eux.
- **VLAN par SSID** :
  - une trame reçue d'un client entre dans la commutation du point d'accès par le port du SSID, en accès dans son VLAN ;
  - elle sort étiquetée par l'uplink trunk ;
  - en sens inverse, une trame du VLAN est remise aux clients des SSID de ce VLAN.
- **Relais entre clients du même SSID** : une trame individuelle est relayée dans l'air sans quitter le point d'accès ; une diffusion est relayée et aussi commutée.
- **Portail captif** (SSID marqué « portail captif ») :
  - à l'association, le client est « conditions à accepter » : seuls ARP, DHCP (UDP 67) et DNS (UDP 53) passent ;
  - tout autre paquet est bloqué par le point d'accès, avec une explication ;
  - `wifi accept`, ou le bouton « Accepter le portail », remplace la page web du portail : le point d'accès laisse ensuite tout passer ;
  - simplification : il n'y a ni redirection HTTP, ni page simulée, ni expiration de l'acceptation.
- **Liste des clients** :
  - le point d'accès connaît la MAC, le SSID, l'identité 802.1X et l'état du portail de chaque client ;
  - il apprend l'adresse IPv4 du client par le DHCPACK qu'il lui remet, puis par ses trames ;
  - il se signale aussitôt au contrôleur quand un client s'associe, part ou change d'adresse, en plus des rendez-vous toutes les 10 s.
  - La vue Cloud Manager affiche ces clients rapportés, la vue Simulation et `show wifi` l'état du point d'accès.

## Politiques de groupe et trafic par client (tranche 3b)

- **Politique de groupe** (Cloud Manager du projet, 8 au plus) : nom, catégories web bloquées, limite de débit par client (1 à 1 000 Mb/s, ou aucune). Un SSID peut en utiliser une. Une politique utilisée ne peut pas être retirée.
- Elle est envoyée au point d'accès avec ses SSID ; la modifier change sa version de configuration.
- **Catégories bloquées** :
  - le point d'accès lit le nom d'hôte de chaque requête web d'un client du SSID, lisible même en HTTPS, comme l'indication de nom de serveur ;
  - la catégorie vient de la table des sites fictifs du pare-feu ([pare-feu.md](pare-feu.md)) ;
  - catégorie interdite en clair : page de blocage 403 envoyée au client au nom du serveur, connexion réinitialisée (RST) côté serveur, qui ne voit jamais la requête ;
  - en HTTPS : réinitialisation des deux côtés, aucune page ne pouvant être insérée dans un contenu chiffré.
  - C'est le comportement du pare-feu de la phase 10, appliqué au bord du réseau sans fil.
- **Limite de débit** : chaque trame dans l'air entre le client et le point d'accès est sérialisée au débit le plus faible entre les deux interfaces (300 Mb/s) et la limite. Simplification : pas de file ni de jeton, et la limite s'applique à chaque trame, dans les deux sens.
- **Trafic par catégorie** (choix NetForge), compté en octets de trame par le point d'accès, dans les deux sens :
  - ICMP, DHCP (UDP 67 et 68), DNS (UDP 53) ;
  - TCP : catégorie web de l'adresse distante. Le point d'accès l'apprend des réponses DNS qu'il remet au client (nom résolu, donc catégorie) et des requêtes web du client ;
  - le reste, ARP compris : « autre » ;
  - une connexion vers une adresse jamais résolue ni demandée par son nom reste « autre » jusqu'à sa requête web.
- **Affichage** : le trafic est rapporté au contrôleur à chaque rendez-vous (toutes les 10 s), pas aussitôt. La vue Simulation et `show wifi` sur le point d'accès l'affichent en direct.

## Simplifications et limites

- Pas de radio : ni portée, ni puissance, ni canaux, ni interférences, ni débit partagé dépendant de la distance, ni itinérance. Le point d'accès est choisi une fois, à l'association.
- Pas de cryptographie : phrases et identifiants comparés par une empreinte non cryptographique (FNV-1a), qui ne protège rien. Aucune trame EAP, aucune poignée de main en 4 temps, aucune clé.
- Pas d'attribution de VLAN par le serveur d'authentification (RFC 3580 §3.31) : le VLAN est celui du SSID.
- La configuration des SSID est celle du projet au lancement de la simulation. La modifier demande une réinitialisation : il n'y a pas de désauthentification en cours de simulation.
- Pas d'isolement entre clients, de limite de clients par SSID, ni de bande passante par client. Les limites et politiques de groupe viennent avec la tranche 3.

## Correspondance OSI (pédagogique)

| Unité | Couche | Champs |
|---|---|---|
| Association (événement, sans unité de données affichée) | 2 · liaison (802.11 simplifié) | SSID, BSSID, sécurité, empreintes |
| Trame sans fil | 2 · liaison (traitée comme Ethernet) | MAC source et destination, contenu |
| Message de gestion « vérification 802.1X » | 7 · application (UDP 49998, canal simulé) | type, numéro de série du point d'accès, identité, MAC du client |
| Message de gestion « configuration » | 7 · application | SSID envoyés (nom, sécurité, VLAN, portail), sans phrase |

## Tests de référence

- `packages/engine/src/wifi.test.ts` (scénario `wifiScenario`) :
  - SSID reçus à l'adoption, ports SSID actifs, portable inactif, aucune phrase transmise ;
  - point d'accès non revendiqué ;
  - WPA2 : bonne phrase (bail dans le VLAN du SSID, ping du poste filaire, client rapporté au contrôleur), phrase fausse ou absente, relais entre deux portables ;
  - 802.1X : compte valide, mot de passe faux, identité inconnue, contrôleur injoignable (échec à 5 s), aucun mot de passe dans les messages ;
  - portail captif : blocage avant acceptation, accès ensuite ;
  - refus de commandes, dissociation, choix du point d'accès le plus proche.
- `packages/project/src/wifi.test.ts` : modèles, SSID et comptes (création, remplacement, retrait, refus), empreinte, console équivalente et rejouable, commandes du portable, migration v26 → v27.
- `apps/web/src/i18n/simulation.test.ts` : chaque code expliqué aux deux niveaux sur des traces réelles ; le garde-fou `wifi.not-associated` n'a qu'un gabarit vérifié. SSID dans l'inspecteur, sans phrase.
- `apps/web/src/features/simulation/fingerprint.test.ts` : Cloud Manager et positions des équipements sans fil dans l'empreinte.
- `packages/engine/src/wifi-policy.test.ts` : jeux bloqués en HTTP (page 403 du point d'accès, serveur jamais atteint), réseau social bloqué en HTTPS (réinitialisation), SSID sans politique, limite de 10 Mb/s mesurée sur la sérialisation, trafic par catégorie et rapport au contrôleur.
- `packages/project/src/policy.test.ts` : politiques (création, remplacement, retrait, refus), politique d'un SSID, console équivalente et rejouable, migration v28 → v29.
- `apps/web/e2e/wifi.spec.ts` :
  - SSID dans le Cloud Manager, association par le formulaire, clients du point d'accès et du contrôleur ;
  - console du portable : 802.1X refusé, portail captif ;
  - SSID ajouté au formulaire et retiré à la console.
