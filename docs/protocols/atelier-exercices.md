# Atelier d’exercices à graine

L’atelier est accessible depuis **Parcours**. Les sujets sont calculés dans `packages/engine/src/practice/`. La même graine avec les mêmes paramètres et la même version produit les mêmes exigences, plans, variantes et configurations. La bibliothèque versionnée enregistre ces paramètres pour régénérer le sujet à l’ouverture.

## Référence Telecom réseau

Le corpus JSON dans `packages/engine/test-fixtures/telecom-practice/` contient les graines 1 à 50 pour chacun des 14 thèmes, avec rotation des trois niveaux et des nombres de services pris en charge. Chaque entrée contient les paramètres, le sujet, le corrigé structuré, les commandes d’origine et le barème. Le script capture le contenu de `dist` sur le commit gelé vérifié par l’inventaire.

```powershell
node scripts/capture-telecom-practice.mjs "D:/Telecom réseau"
pnpm --filter @netforge/engine test src/practice
```

Le test de compatibilité prend les besoins de l’énoncé et les valeurs du corrigé historique. Il valide les propriétés du réseau indépendamment des adresses que le nouveau générateur aurait tirées. Les tests de laboratoire exercent la connectivité avec le simulateur sur les versions de départ et corrigées des projets.

## Modèles et corrections

- Le LAN IPv4 est un réseau privé de formation. Il réserve l’adresse réseau et le broadcast, avec la première adresse utilisable comme passerelle. Les plans variables exigent le préfixe minimal adapté aux besoins. Les blocs IPv6 réservent un `/64` par LAN et un `/64` de transit dans les sujets à deux routeurs.
- Les projets de départ IPv4 et VLSM renseignent les adresses des postes. Le participant configure les sous-interfaces qui assurent le routage. Pour les VLAN, il configure les ports du switch. Pour le routage statique, il ajoute les routes réciproques. Pour DHCP, il configure des pools sur les interfaces existantes. Le contrôle automatisé observe les pings demandés, ce qui vérifie la connectivité. L’analyse du bail et l’argumentation restent dans la correction et le barème pédagogique.
- Les autres thèmes de l’atelier proposent un schéma physique et des configurations à étudier. Les blocs illustrent des équipements de formation et les profils du sujet. Le contrôle de leur syntaxe sur matériel Cisco ou FortiGate constitue un exercice distinct.
- En local, le PDF formateur et le panneau de correction proposent les mêmes éléments. Le PDF de sujet contient les consignes et les observations de départ. Le schéma SVG reprend le moteur d’export de la vue Configuration.
