# Stockage DAS, NAS et SAN

La leçon « Serveurs de stockage · DAS, NAS et SAN » reprend les supports du dépôt Telecom réseau gelé au commit `f26e444`. Le cours complet comprend sept pages et la fiche mémo trois. Les deux PDF distribués reprennent leurs schémas et leurs textes avec un en-tête NetForge. Le lien du guide de la CISA pointe vers son édition officielle en PDF.

## Activité dans le laboratoire

Deux postes et un NAS sont reliés au même commutateur. Le NAS est représenté par un serveur à adresse fixe qui écoute sur TCP 445. L’élève peut vérifier la liaison, l’adressage et l’établissement d’une connexion TCP. NetForge ne simule ni les échanges SMB, ni les permissions ou le contenu des fichiers, ni un contrôleur DAS ou SAN. Les schémas du cours servent à comparer les types d’accès.

## Références vérifiées le 7 décembre 2026

- Le DAS relie le stockage directement à l’hôte. [SNIA, Direct Attached Storage](https://www.snia.org/education/online-dictionary/term/direct-attached-storage)
- Un NAS fournit un accès aux fichiers à travers le réseau. Les protocoles courants incluent SMB et NFS. [IBM, Network Attached Storage](https://www.ibm.com/think/topics/network-attached-storage)
- Un hyperviseur peut aussi utiliser des fichiers sur un NAS, par exemple un datastore VMware sur NFS. Le choix dépend des protocoles et des équipements compatibles. [NetApp, NFS pour VMware vSphere](https://docs.netapp.com/us-en/ontap-apps-dbs/vmware/vmware-vsphere-datastores-nfs.html) · [NetApp, Datastores and protocols](https://docs.netapp.com/us-en/ontap-apps-dbs/pdfs/sidebar/Datastores_and_protocols.pdf)
- Un volume bloc utilisé par plusieurs hôtes exige une coordination des accès. Les volumes partagés de cluster sont un exemple documenté. [Microsoft, Cluster Shared Volumes](https://learn.microsoft.com/en-us/windows-server/failover-clustering/failover-cluster-csvs)
- La tolérance à une panne de disque et la récupération après suppression ou corruption répondent à des besoins différents. La CISA conseille des sauvegardes hors ligne et des tests de restauration réguliers. [CISA, #StopRansomware Guide](https://www.cisa.gov/sites/default/files/2025-03/StopRansomware-Guide%20508.pdf#page=5)
