# Audit et plan d’avancement NetForge

État historique du dépôt au 28 novembre 2026. Pour reprendre après la livraison de la phase 18, consulter le [guide de reprise](REPRISE.md).

## Où en est le projet

- La phase 13 a été validée lors de l’ouverture du lot 2. Son bilan d’origine consigne 998 tests, un build et 89 parcours navigateur réussis sur le format v42. [Suivi](PROGRESS.md)
- Les modifications locales sur `main` comprennent 18 profils Campus inspirés des Catalyst 9200, sur 31 références recensées pour cette seule série. Le catalogue est en version 22 et le format en v48. Les profils réutilisent les comportements NetForge. La couverture du logiciel constructeur et des alimentations reste à établir. [Périmètre constructeurs](constructeurs.md) · [Inventaire Catalyst 9200](constructeurs-cisco-9200.md)
- Le parcours navigateur vérifie la présence des 18 modèles Campus dans la palette. Sur deux switches Campus, il vérifie le retrait du VLAN 10 par le formulaire, le refus expliqué dans le journal, le maintien du VLAN 20 et le rétablissement du VLAN 10 par la console. [Parcours VLAN](../apps/web/e2e/vlan.spec.ts)
- La phase 14 est en cours. Quatre phases restent à ouvrir, de 15 à 18. Le chantier Cisco, Meraki et Fortinet couvre quatre familles d’équipements et s’ajoute à cette feuille de route. [Feuille de route](ROADMAP.md)

## Ce qui ralentit le travail

Le premier blocage mesuré se produit après les tests API. Les 53 tests réussissent en 38,92 s selon Vitest, puis le processus attend l’arrêt de PostgreSQL. Dans ce lancement, un arrêt propre via `pg_ctl` sur la grappe de test a débloqué la suite. L’arrêt Windows de la dépendance est une piste à confirmer. Priorité avant d’élargir le catalogue : mesurer le délai entre la fin de Vitest et la sortie de la commande, puis vérifier deux exécutions API successives qui se terminent seules et libèrent le port de test.

`pnpm check` a terminé avec le code 0 en 4 min 19 s, intervention comprise, avec 1 025 tests réussis. Les deux parcours Edge ciblés ont réussi. La commande navigateur a elle aussi attendu la fermeture de son serveur local Vite et a terminé après son arrêt manuel, en 41,2 s au total. Vérifier la fermeture automatique de Vite séparément de celle de PostgreSQL. Les suites navigateur complètes n’ont pas été relancées pour cet audit.

| Constat | Effet sur le développement | Ajustement proposé |
| --- | --- | --- |
| Le diff suivi touche 63 fichiers, dont 36 fixtures navigateur. | Une évolution du format demande de vérifier en même temps les migrations, les fichiers générés et les comportements concernés. | Regrouper les ajouts purement déclaratifs par famille matérielle quand ils partagent les mêmes capacités. Régénérer les fixtures une fois par lot et garder les migrations déjà écrites. |
| La phase 13 attend une décision tandis que la couverture constructeur avance dans le même arbre local. | La prochaine reprise doit distinguer la phase terminée du lot constructeur en cours de validation. | Consigner la décision de phase 13 et consigner le lot constructeur avec ses critères et ses résultats. Décider de son placement dans la feuille de route avant d’ouvrir plusieurs lots à la fois. |
| Le périmètre constructeur vise toutes les références documentées et leurs différences de comportement. | Le volume dépend à la fois du nombre de références et du nombre de comportements distincts. | Suivre trois compteurs par constructeur et famille. Références recensées, modèles intégrés et comportements validés. Partager les profils moteur lorsque les comportements sont identiques. |
| `pnpm check` enchaîne lint, typage, tests et build. Le suivi de phase 13 signale aussi un arrêt de Vite sous pression mémoire pendant une suite Edge. | Une boucle complète après chaque retouche augmente le délai de retour et peut provoquer des échecs en cascade. | Pendant le développement, lancer les tests du paquet touché et le parcours Edge pertinent. Au jalon, exécuter `pnpm check` puis les suites navigateur concernées, avec un ou deux workers sur ce poste. |

## Ordre de travail proposé

| Ordre | Lot | Critère de sortie |
| --- | --- | --- |
| 1 | Stabiliser les 18 profils Campus présents et consigner la validation de la phase 13. | Résultats de validation consignés. Import v42 → v48, ports et modules, PoE et diagnostic VLAN couverts. Vérifier la chaîne formulaire/console/moteur avant de clore le premier parcours constructeur. |
| 2 | Phase 14 — Supervision et captures. | Premier lot avec état, compteurs et capture bornée sur un lien, export JSON vérifiable. Calculateurs en lot distinct. Export PCAP ensuite, avec ouverture dans un lecteur compatible et couverture des unités réellement sérialisées. |
| 3 | Phase 15 — Documentation et métré. | Un même projet produit un plan lisible et une nomenclature avec quantités et longueurs issues du modèle. Vérifier les fichiers PNG, SVG, PDF, CSV et tableur dans des lecteurs adaptés. |
| 4 | Phase 16 — Automatisation et défense. | Configuration déclarative bornée et testée. Rapports de diagnostic et protections validés sur des états simulés prédéfinis, avec une trace expliquant le blocage. |
| 5 | Phase 17 — Classes et partage. | Exercices jouables, attribution et export de notes par un formateur. Partage privé par défaut et révocation vérifiée côté API. Autorité, conflits et transport de la collaboration décidés avant sa mise en œuvre. |
| 6 | Phase 18 — Livraison et accessibilité. | Laboratoire utilisable hors ligne, données privées exclues du cache, parcours clavier et lecteur d’écran vérifiés, tutoriel et CI validés, licence décidée par le propriétaire. |

Attendre la validation du propriétaire entre phases. Suivre DOCSIS, les réparations cuivre par l’élève et les autres limites documentées dans le backlog avec un jalon explicite, afin de pouvoir les arbitrer à la fin de chaque phase.

## Avancer sur les constructeurs par comportements

1. Fermer le parcours Campus VLAN déjà engagé, puis classer les 13 références Catalyst 9200 restantes par différence réelle. Les châssis modulaires et les budgets d’alimentation nécessitent des critères distincts des profils fixes.
2. Pour Meraki, prendre un modèle et une version de référence et vérifier l’adoption, la déconnexion et le retour dans le Cloud Manager existant. Pour Fortinet, faire de même pour un flux LAN–WAN avec NAT source, retour de session et refus expliqué. Les scénarios génériques donnent les points de départ.
3. Étendre ensuite l’inventaire Cisco, Meraki et Fortinet aux switches, points d’accès, routeurs et pare-feu. Pour chaque référence, suivre la source officielle, la date, le profil NetForge et les écarts. Ajouter des profils seulement lorsqu’une différence a un effet observable sur un scénario.

Pour chaque lot, suivre le temps entre début et validation, la durée des vérifications et le nombre de relances. Ces mesures permettront de déterminer si le prochain gain vient des tests, de la taille des lots ou du temps passé en attente d’une décision.

Première piste à mesurer dans `pnpm check` : le client Prisma est généré par le lint, le typage API, les tests API et le build API. Mesurer ce coût avant de modifier les scripts. Chaque commande autonome doit continuer à fonctionner sur un dépôt fraîchement installé.
