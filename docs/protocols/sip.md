# SIP simplifié : téléphones IP et IPBX

Niveau : **simplifié**, comme l'exige la spécification. Phase 13, tranche 3.

Des téléphones IP, alimentés en PoE, s'enregistrent auprès d'un IPBX puis s'appellent par leurs extensions. Les messages SIP sont de vrais datagrammes UDP du réseau simulé : ils passent par l'ARP, la commutation, les VLAN et le routage, comme tout autre paquet. Chaque message émis figure dans la trace, avec son texte (ligne de départ, en-têtes, corps SDP) dans l'inspecteur.

## Références

Pages publiques consultées le 2026-11-21, texte source téléchargé :

- **RFC 3261, SIP** (rfc-editor.org) :
  - port 5060 sur UDP (§18.2.1, §19.1.1) ;
  - méthodes REGISTER, INVITE, ACK, BYE, CANCEL (§7.1) ;
  - temporisations : T1 = 500 ms et T2 = 4 s (§17.1.1.1, §17.1.2.2), temporisations B et F = 64 × T1 (§17.1) ;
  - ACK d'une réponse finale de refus dans la même transaction (§17.1.1.3) ;
  - CANCEL de même branche que l'INVITE (§9.1) ;
  - durée d'enregistrement par défaut de 3 600 s (§10.2.1.1) ;
  - phrases des réponses (§21).
- **Wikipédia (anglais), « Session Initiation Protocol »** : registrar, serveur mandataire, agent dos à dos (B2BUA) et son schéma d'établissement de session.
- **Wikipédia (anglais), « List of SIP response codes »** : 100 Trying, 180 Ringing, 200 OK, 404 Not Found, 480 Temporarily Unavailable, 486 Busy Here, 487 Request Terminated.
- **Classes PoE** : table IEEE 802.3 déjà citée pour la phase 11 (Wikipédia « Power over Ethernet »).

## Équipements (catalogue 16)

| Modèle | Rôle | Ports | Alimentation |
|---|---|---|---|
| TEL-IP | téléphone IP (agent utilisateur SIP) | `eth0`, gigabit | PoE, classe 2 (7 W réservés par la source) |
| IPBX-1 | IPBX : registrar et agent dos à dos | `eth0`, gigabit | secteur |

- **Pile IP d'hôte** pour les deux modèles : adresse fixe et passerelle, dans les propriétés ou avec `ipconfig set`.
- Pas de DHCP pour eux dans cette tranche.
- La source PoE est le switch géré SC-24P. Sans PoE, le téléphone reste éteint, et l'explication du PoE s'applique.

## Configuration (format v41)

- **Téléphone** : compte SIP, avec l'adresse de l'IPBX et l'extension (`configurations.sip`).
- **IPBX** : liste triée des extensions déclarées (`configurations.pbxExtensions`).
- **Extension** : 2 à 6 chiffres, sans zéro initial ; ce sont des numéros internes fictifs.
- Un seul téléphone par extension et par IPBX.
- Refus :
  - `sip.invalid-extension`, `sip.invalid-server` ;
  - `sip.duplicate-extension` ;
  - `sip.not-supported`, `pbx.not-supported`.
- Migration v40 → v41 : aucun compte, aucune extension ; catalogue 15 → 16.

## Messages

- Un message SIP est rendu en texte :
  - ligne de départ ;
  - en-têtes Via (avec branche `z9hG4bK…`), Max-Forwards, From, To, Call-ID, CSeq, Contact, Expires, Content-Type et Content-Length ;
  - corps SDP éventuel : audio G.711 μ-law (PCMU), port RTP 49170, celui des exemples de la RFC 3264.
- Sa taille est la longueur de ce texte, sans octet inventé.
- Branches, étiquettes et Call-ID proviennent d'un compteur : même scénario, mêmes valeurs.
- **Retransmissions** (REGISTER et INVITE seulement) :
  - sans réponse, la requête est répétée après T1, puis après un délai doublé à chaque fois (plafonné à T2 sauf pour INVITE) ;
  - abandon à 32 s ;
  - toute réponse, même provisoire, arrête les retransmissions.

## Enregistrement

1. À 0 s (ou au retour du courant PoE), le téléphone envoie REGISTER à l'IPBX (Expires 3 600 s).
2. L'IPBX répond selon l'extension :
   - déclarée : il retient son contact, l'adresse du téléphone (`sip.binding`), et répond 200 OK (`sip.registered`) ;
   - non déclarée : 404 Not Found (`sip.register-refused`, `sip.register-failed`).
3. Sans réponse en 32 s, l'enregistrement échoue (`timeout`). C'est le cas d'un IPBX injoignable : câble, VLAN, route.
4. Sans adresse ou sans route vers l'IPBX, il échoue tout de suite.
5. Courant perdu : le téléphone oublie son enregistrement. L'IPBX garde le contact jusqu'à l'expiration, jamais atteinte dans une simulation.

## Appel (IPBX en agent dos à dos)

1. **Décroché** :
   - téléphone enregistré : tonalité produite par le téléphone (`sip.dial-tone`) ;
   - non enregistré : aucune tonalité, et le motif est expliqué (`phone.no-dial-tone`, `not-registered`).
2. **Numérotation** d'une extension : INVITE vers l'IPBX, avec l'offre SDP de l'appelant (`sip.dialed`).
3. **L'IPBX** répond 100 Trying, puis :
   - extension non déclarée : 404 (`sip.unknown-extension`) ;
   - extension sans contact : 480 (`sip.unavailable`) ;
   - extension déjà en communication : 486 (`sip.busy`) ;
   - sinon : nouvel INVITE vers le téléphone appelé, avec son propre Call-ID (`sip.routed`).
4. **Le téléphone appelé** :
   - occupé (décroché ou déjà en appel) : 486 ;
   - sinon : 180 Ringing, il sonne (`sip.incoming`), et l'IPBX relaie le 180 (`sip.ringback`).
5. **Décroché de l'appelé** : 200 OK avec son SDP, relayé à l'appelant, qui acquitte par ACK (`sip.connected`). L'IPBX relaie l'ACK. La voix circule ensuite directement d'un téléphone à l'autre ([flux RTP et qualité](voix-qualite.md)).
6. **Raccroché** :
   - pendant la conversation : BYE, 200 OK ; l'IPBX relaie le BYE à l'autre téléphone (`sip.ended`) ;
   - pendant la sonnerie : CANCEL, 200 OK et 487, relayés et acquittés ; l'appelé cesse de sonner (`sip.cancelled`).
7. **Appelé injoignable** après son enregistrement : l'IPBX abandonne au bout de 32 s et répond 408 à l'appelant (`sip.timeout`).
8. Une réponse finale de refus est toujours acquittée par un ACK de la même transaction (`sip.call-failed`).

## Affichage et console

- **Panneau « Téléphone »** de la vue Simulation, commun aux postes analogiques et aux téléphones IP :
  - extension, IPBX et état de l'enregistrement ;
  - tonalité ou sonnerie, correspondant ;
  - boutons Décrocher et Raccrocher, extension à composer.
- **Inspecteur** : couche « Message SIP » (ligne de départ, en-têtes, corps SDP, taille du texte).
- **Journal** : catégorie « Téléphonie ». Chaque message émis (`sip.sent`) est expliqué techniquement, d'après le sens que lui donne la RFC 3261.
- **Console du téléphone** :
  - `ipconfig set`, `configure`, `sip server <adresse> extension <n>`, `sip clear` ;
  - `off-hook`, `dial <extension>`, `on-hook`, `show sip`.
- **Console de l'IPBX** : `ipconfig set`, `configure`, `extension add <n>`, `extension delete <n>`, `show sip` (extensions, contacts, appels) ; `show config` se rejoue.

## Simplifications et limites

- Pas d'authentification par condensé (401) : l'IPBX accepte toute extension déclarée.
- Enregistrement jamais renouvelé (3 600 s dépassent une simulation).
- Seules REGISTER et INVITE sont retransmises : BYE et CANCEL ne le sont pas, et la fin d'appel est locale.
- Pas de PRACK, re-INVITE, mise en attente, transfert, renvoi, messagerie ni présence.
- Pas de TCP, de TLS, de SRTP, de DNS SRV ni de NAT traversal.
- Négociation SDP réduite à G.711 μ-law, sans choix de codec.
- Pas de passerelle vers les postes analogiques : un téléphone IP et un poste analogique ne peuvent pas s'appeler.
- Pas de DHCP pour les téléphones IP dans cette tranche.
- Flux de voix (RTP), VLAN voix, QoS et qualité : [voix-qualite.md](voix-qualite.md).

## Tests

- `packages/project/src/sip.test.ts` :
  - modèles (PoE classe 2, pile d'hôte) ;
  - compte SIP et extensions, avec leurs refus ;
  - import refusé ;
  - console identique aux formulaires, `show config` rejoué ;
  - migration v40 → v41.
- `packages/engine/src/sip.test.ts` :
  - texte des messages et taille ;
  - enregistrement, extension non déclarée ;
  - retransmissions jusqu'à 32 s ;
  - PoE absent, câble coupé puis rétabli ;
  - appel complet, 404, 480, 486, CANCEL et 487, 408 de l'IPBX ;
  - refus des actions, déterminisme.
- `apps/web/src/i18n/sip.test.ts` : textes de chaque message et décision aux deux niveaux, inspecteur, panneau, `show sip`, catégorie du journal.
- `apps/web/e2e/sip.spec.ts` :
  - enregistrement, appel par le panneau, inspecteur du message INVITE, `show sip`, fin d'appel ;
  - 404, 480 ;
  - extension refusée au formulaire, puis non déclarée : pas de tonalité.
