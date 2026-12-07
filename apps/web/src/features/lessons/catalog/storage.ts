export const storageLesson = {
  version: 2,
  id: "stockage-das-nas-san",
  category: "specialty",
  title: "Serveurs de stockage · DAS, NAS et SAN",
  prerequisites: "Distinguer une liaison directe d’un réseau local. Savoir à quoi servent une adresse IP et un commutateur.",
  objective: "Choisir une architecture de stockage selon la connexion, le mode d’accès et le nombre d’équipements à desservir.",
  theory: "Un serveur de stockage conserve les données et les met à disposition des utilisateurs, des applications ou d’autres serveurs. Il centralise la capacité, gère les accès et contribue à la disponibilité. Une sauvegarde séparée et un essai de restauration restent nécessaires, même avec des disques redondants.",
  sections: [
    { title: "DAS — stockage directement attaché", body: "Le disque ou le boîtier est relié à un hôte. Les connexions usuelles comprennent SATA, SAS, USB, Thunderbolt et PCIe/NVMe. L’hôte reçoit généralement des blocs et gère le système de fichiers. Un SSD externe de montage en est un exemple. Pour partager son contenu, l’hôte doit fournir un service de fichiers." },
    { title: "NAS — dossiers partagés sur le réseau", body: "Le NAS fournit un accès fichier sur le réseau local Ethernet/IP, notamment par SMB ou NFS. Il gère les dossiers, les droits et le système de fichiers. La comptabilité peut ainsi partager ses documents avec ses seuls utilisateurs autorisés. Un NAS compatible peut aussi héberger des datastores NFS pour des hôtes de virtualisation." },
    { title: "SAN — volumes bloc sur un réseau de stockage", body: "Un SAN fournit aux serveurs des volumes bloc distants. Fibre Channel utilise un réseau de stockage et des adaptateurs compatibles. iSCSI transporte les commandes SCSI sur Ethernet/IP. Le serveur peut voir une LUN comme un disque. Les écritures partagées entre hôtes nécessitent une couche de coordination compatible, comme un système de fichiers de cluster." },
    { title: "Choisir en fonction du service", body: "Comparez l’accès fichier ou bloc, le nombre de clients, le débit et la latence attendus, la capacité ainsi que la restauration en cas d’incident. Un SAN ou un NAS ne garantit pas la disponibilité à lui seul. Le RAID 0 ne fournit aucune tolérance de panne et une redondance ne remplace jamais une sauvegarde." },
  ],
  example: "Un poste de montage utilise un SSD USB en DAS. Une équipe ouvre des dossiers SMB sur un NAS. Des hôtes de cluster qui ont besoin de volumes bloc les reçoivent d’une baie via un SAN iSCSI. Les machines virtuelles peuvent aussi être stockées sur un NAS NFS si la configuration est prise en charge.",
  quiz: { questions: [
    { prompt: "Quel mode d’accès un NAS fournit-il à ses clients SMB ou NFS ?", choices: ["Un partage de fichiers", "Un disque interne SATA", "Une LUN brute à formater"], correct: 0, explanation: "Le NAS organise les dossiers et donne au client accès à des fichiers. Le client ne gère pas le disque brut." },
    { prompt: "Quel transport utilise iSCSI ?", choices: ["USB direct", "SCSI sur Ethernet/IP", "SMB sur Fibre Channel"], correct: 1, explanation: "iSCSI transporte les commandes SCSI par TCP/IP. Le serveur voit le stockage distant en mode bloc." },
    { prompt: "Pourquoi conserver une sauvegarde séparée quand les disques sont redondants ?", choices: ["La redondance accélère toujours le réseau", "La sauvegarde permet aussi de récupérer des données perdues ou altérées", "La redondance effectue automatiquement les restaurations"], correct: 1, explanation: "La redondance peut maintenir le service en cas de panne matérielle. Une sauvegarde séparée et testée permet notamment de revenir à une copie antérieure." },
    { prompt: "Deux serveurs peuvent-ils écrire sur une même LUN dès qu’ils la voient ?", choices: ["Oui, quel que soit le système de fichiers", "Oui, si elle est présentée en Fibre Channel", "Il faut une coordination compatible entre les hôtes"], correct: 2, explanation: "Un mécanisme de cluster coordonne les écritures. Présenter un même disque distant à plusieurs serveurs ne fournit pas cette coordination." },
  ] },
  variants: [],
  activity: { kind: "project", id: "stockage-lan", instructions: "Vérifiez que PC1 joint le poste NAS. Le laboratoire simule la connectivité et une écoute TCP 445. Les partages SMB, l’authentification et l’accès aux fichiers ne font pas partie de cette simulation." },
};
