# Pare-feu NG-100 : zones, politiques et suivi de connexions

Niveau : pédagogique simplifié. Pare-feu à états : zones, objets, politiques ordonnées, compteurs, règles masquées et sessions. Le NAT et les horaires arrivent avec la tranche 3.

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

## Ordre de traitement

Chaque paquet IPv4 reçu par le pare-feu suit cet ordre, testé par `packages/engine/src/firewall.test.ts`. Les emplacements du NAT sont réservés pour la tranche 3.

1. **Trafic destiné au pare-feu** (l'une de ses adresses). Seul le ping est accepté, et seulement si l'interface de réception autorise l'accès d'administration. Tout autre paquet est ignoré sans réponse (« accès d'administration refusé »).
2. **TTL** : à 1, le paquet est abandonné et une erreur « temps dépassé » part vers la source, comme pour un routeur.
3. **Session existante** :
   - si le quintuplet (protocole, adresses, ports, ou identifiant de l'écho ICMP) correspond à une session dans un sens ou dans l'autre, le paquet est relayé sans nouvelle décision ;
   - l'état de la session avance et sa durée de vie repart ;
   - *(tranche 3 : traduction d'adresses de la session).*
4. **Erreur ICMP** : relayée seulement si le datagramme qu'elle cite appartient à une session (trafic lié) ; refusée sinon.
5. **Nouveau flux** : il doit s'ouvrir correctement. Un segment TCP sans SYN, ou une réponse d'écho sans demande, est refusé (« hors session »).
6. *(Tranche 3 : NAT de destination, avant le choix de la route.)*
7. **Route** vers la destination. Sans route, le pare-feu renvoie une erreur ICMP comme un routeur, avant toute politique.
8. **Zones** :
   - la zone d'entrée est celle de l'interface de réception, la zone de sortie celle de l'interface choisie par la route ;
   - une interface sans zone ne figure dans aucune politique : refus implicite, cause « aucune zone ».
9. **Politiques** :
   - la première politique **active** qui correspond s'applique, dans l'ordre de la liste ;
   - elle doit correspondre à la zone d'entrée, à la zone de sortie, à la source, à la destination et au service (protocole et port de destination ; « PING » pour l'écho ICMP) ;
   - sans correspondance : **refus implicite**.
10. **Action** :
    - **accepter** : création de la session (*tranche 3 : NAT source*), puis relais ;
    - **refuser** : abandon silencieux ; la source attend jusqu'à son délai ;
    - **rejeter** : abandon et erreur ICMP « destination inaccessible », code 13, vers la source, qui échoue aussitôt.
11. **Compteurs et journal** :
    - chaque décision de politique (premier paquet d'un flux) incrémente le compteur de la politique, ou celui du refus implicite ;
    - le journal du trafic garde les 100 dernières entrées : politiques journalisées et tous les refus implicites.

Le trafic émis par le pare-feu lui-même n'est soumis à aucune politique : réponses au ping, erreurs ICMP, rejets.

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
- **Pas de NAT ni d'horaires** dans cette tranche, et pas de routage dynamique sur le pare-feu.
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
- `apps/web/e2e/firewall.spec.ts` :
  - zones, politiques, règle masquée, politique créée puis déplacée ;
  - rejet et acceptation observés ;
  - compteurs, sessions et journal ;
  - console équivalente.
