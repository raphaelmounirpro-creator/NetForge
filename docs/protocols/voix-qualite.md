# VLAN voix, QoS, congestion et score de qualité simulé

Niveau : **score explicitement simulé, hypothèses affichées**, comme l'exige la spécification. Phase 13, tranche 4.

Un appel SIP établi fait circuler de la voix : de vrais paquets RTP, marqués DSCP EF, traversent le réseau simulé. Un générateur de trafic peut saturer un lien. Sans priorité, la voix attend dans la file d'émission du goulot, ou y est perdue. Avec la priorité à la voix, elle passe devant les autres trames. Chaque téléphone mesure ce qu'il reçoit : pertes, retard, gigue. Il en déduit un score, calculé par un modèle E simplifié et présenté comme une estimation.

## Références

Textes consultés le 2026-11-21, téléchargés :

- **RFC 3550, RTP** (rfc-editor.org) :
  - en-tête fixe de 12 octets (§5.1) ;
  - gigue d'arrivée J(i) = J(i−1) + (|D(i−1, i)| − J(i−1)) / 16 (§6.4.1, annexe A.8).
- **RFC 3551** : PCMU (G.711 μ-law), 8 bits par échantillon à 8 000 Hz ; mise en paquets de 20 ms par défaut. Cela donne 160 octets de voix par paquet.
- **RFC 4594** :
  - classe « Telephony », DSCP EF (101110 = 46) ;
  - classe « Signaling », CS5 (101000 = 40).
- **RFC 3246** : comportement EF. **RFC 2474** : champ DS de l'en-tête IP.
- **UIT-T G.107 (06/2015)**, modèle E (itu.int) :
  - R = 93,2 avec tous les paramètres par défaut (§7.7, tableau 3) ;
  - terme Idd du retard absolu (équations 7-27 et 7-28, sT = 1, mT = 100 ms) ;
  - terme Ie-eff des pertes (équation 7-29 ; Ie = 0, Bpl = 4,3 et BurstR = 1 par défaut) ;
  - MOS_CQE en fonction de R (annexe B, équation B-4) ;
  - guide provisoire R / satisfaction (tableau B.1, d'après G.109).

## VLAN voix

- Les téléphones sont dans un VLAN qui leur est réservé : dans le scénario de référence, le VLAN 20.
- Le switch PoE des téléphones est relié à un port d'accès VLAN 20 du switch de distribution ; les postes de travail sont dans le VLAN 10.
- Un trunk mène au routeur, qui route entre les VLAN par ses sous-interfaces (phase 7).
- Le téléphone IP n'a qu'un port, sans port PC intégré : le « VLAN voix » est donc un VLAN d'accès dédié. Il n'y a ni étiquetage par le téléphone, ni LLDP-MED, ni CDP.

## Marquage et flux de voix

- **Signalisation SIP** : DSCP CS5 (40).
- **Voix RTP** : DSCP EF (46).
- Les routeurs recopient le champ DS. L'inspecteur l'affiche dans l'en-tête IPv4.
- **Appel établi** (200 OK pour l'appelant, réponse pour l'appelé) : chaque téléphone émet 5 s de voix, soit 250 paquets RTP d'un toutes les 20 ms, vers l'adresse annoncée par l'autre dans le SDP, port 49170.
  - Taille : 12 octets d'en-tête RTP et 160 de G.711, soit 172 octets de charge UDP.
  - La durée de 5 s est un choix NetForge, pour que « Terminer les échanges » s'arrête.
- Au raccroché, le flux s'arrête.
- Une seconde après le dernier paquet, chaque téléphone publie son rapport (`rtp.quality`).

## Files d'émission (format v42)

- **File FIFO bornée** : chaque port garde au plus 100 trames unicast en attente. Au-delà, la trame est perdue (`eth.queue-drop`).
  - La valeur 100 est un choix NetForge.
  - Diffusions et multicast ne sont pas bornés : une tempête de diffusion reste arrêtée par les limites de calcul, comme avant.
- **Priorité à la voix** (réglage d'un switch, routeur, pare-feu, modem ou DSLAM) : file prioritaire stricte, non préemptive, sur tous ses ports.
  - Les trames marquées EF ont leur propre file (100 trames) et passent avant les autres en attente.
  - Elles n'interrompent jamais la trame en cours d'émission.
- **Goulot du scénario** : la ligne VDSL2 de 1 km, 6 Mbit/s montants (estimation de la tranche 1). La file qui déborde est celle de la prise de ligne du modem.

## Générateur de trafic

- Depuis un PC : datagrammes UDP de 1 250 octets de données vers le port 9 (« discard »), sans réponse, à débit constant.
- Bornes : 0,1 à 20 Mbit/s, pendant 0,1 à 10 s.
- Le destinataire les écarte sans trace (`traffic.start`, `traffic.done`).

## Mesures et score simulé

1. **Mesures du simulateur**, au récepteur :
   - paquets émis par le correspondant et reçus, pertes en % ;
   - retard réseau moyen, d'après l'instant d'émission (horodatage du simulateur, pas un champ du protocole) ;
   - gigue d'arrivée (RFC 3550).
2. **Ta** = retard réseau moyen + 20 ms de mise en paquets. Hypothèse NetForge : ni tampon de gigue, ni délai de codage.
3. **Idd** = 0 si Ta ≤ 100 ms. Sinon 25 {(1 + X⁶)^(1/6) − 3 (1 + (X/3)⁶)^(1/6) + 2}, avec X = log₂(Ta / 100).
4. **Ie-eff** = 95 × Ppl / (Ppl + 4,3), où Ppl est le taux de pertes en %.
5. **R** = 93,2 − Idd − Ie-eff. Les autres termes du modèle E gardent leurs valeurs par défaut.
6. **MOS** = 1 + 0,035 R + R (R − 60)(100 − R) × 7 × 10⁻⁶, borné à [1 ; 4,5]. L'équation descend légèrement sous 1 pour R < 6,5.
7. **Appréciation** d'après le tableau B.1 : au-dessous de R = 50, « en dessous du dernier palier du guide ».

Exemple du scénario, générateur à 10 Mbit/s pendant l'appel :

| | Pertes | Retard moyen | R | MOS |
|---|---|---|---|---|
| Sans priorité | 84,8 % | 146,8 ms | 2,2 | 1,00 |
| Priorité à la voix sur BOX1 | 0 % | 1,2 ms | 93,2 | 4,41 |

Le sens descendant (30 Mbit/s) n'est pas saturé : la voix reçue par le téléphone du site reste intacte dans les deux cas.

## Affichage et console

- **Propriétés** d'un switch, routeur, pare-feu, modem ou DSLAM : case « Priorité à la voix (DSCP EF) ».
- **Vue Simulation** :
  - générateur de trafic (PC source, destination, débit, durée) ;
  - panneau « Téléphone » : qualité de la voix reçue, avec les hypothèses et les sources dépliables.
- **Inspecteur** :
  - DSCP de l'en-tête IPv4 ;
  - couche « Paquet RTP » : type de charge, séquence, horodatage, SSRC, charge ;
  - couche « Charge du générateur ».
- **Journal** : `rtp.*` dans la catégorie « Téléphonie », `traffic.*` dans « TCP et applications », `eth.queue-drop` dans « Ethernet » (perte).
- **Console** :
  - `voice-priority enable|disable` (configuration ; switch, routeur, pare-feu, modem, DSLAM) ;
  - `traffic <destination> <Mbit/s> <s>` (PC) ;
  - `show sip` affiche aussi la qualité du dernier flux reçu ;
  - `show config` se rejoue.
- Migration v41 → v42 : aucune priorité à la voix.

## Simplifications et limites

- Le score est une estimation de la simulation, jamais une mesure réelle de qualité. La gigue n'y entre pas.
- Pas de tampon de gigue, de dissimulation des pertes, d'écho, de bruit, ni de codec autre que G.711 μ-law.
- Pas de RTCP : les mesures viennent du simulateur.
- Une seule priorité (EF stricte) :
  - pas de WFQ, de mise en forme, de policing, de WRED ;
  - pas de priorité 802.1p (CoS), de file pour CS5 ;
  - pas de classification autre que le DSCP.
- Un flux de 5 s par appel et par sens.
- Le générateur n'a pas de rampe ni de rafales.

## Tests

- `packages/engine/src/qos.test.ts` :
  - modèle E avec des valeurs de référence calculées à la main ;
  - flux RTP marqué EF, SIP marqué CS5, voix étiquetée VLAN 20 sur le trunk ;
  - arrêt au raccroché ;
  - congestion sans priorité (pertes, retard borné par la file de 100 trames, score dégradé), puis avec priorité (voix intacte) ;
  - bornes du générateur.
- `packages/project/src/qos.test.ts` : réglage, refus, console, `show config` rejoué, migration v41 → v42.
- `apps/web/src/i18n/qos.test.ts` : textes aux deux niveaux sur traces réelles, inspecteur RTP et DSCP, appréciations, lignes du panneau, `show sip`.
- `apps/web/e2e/qos.spec.ts` : appel sous congestion sans priorité (score dégradé, hypothèses), puis priorité activée au formulaire (score préservé).
