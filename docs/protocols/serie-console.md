# Liaisons série et console

## WAN série

Le routeur WAN série possède deux ports synchrones. Reliez deux ports série. Le premier port choisi au moment du câblage est l’extrémité DCE, affichée dans les propriétés du câble. Elle fournit l’horloge. Depuis ce routeur, lancez `configure`, `interface serial0` et `clock rate 64000`. Les valeurs prises en charge vont de 64 000 à 2 000 000 bit/s parmi les débits proposés. `clock rate 0` supprime l’horloge.

Configurez ensuite les adresses IPv4 et les routes comme sur un lien point à point. Après réinitialisation de la simulation, le journal indique le débit de transmission. Le paquet passe directement au routeur distant. Le temps simulé tient compte de la taille IPv4 et de huit octets de surcoût pédagogique. Les signaux électriques, l’encodage HDLC ou PPP et la négociation des paramètres restent hors du modèle. [Configuration série Cisco](https://www.cisco.com/c/en/us/td/docs/routers/access/interfaces/S_NIM/software/configuration/guide/snim_config.pdf#page=4)

## Accès par câble de console

Reliez le port `terminal` du terminal NetForge au port `console` du routeur WAN série. Dans Simulation, choisissez le terminal dans l’onglet Console. La session affiche l’invite du routeur et accepte ses commandes même si le WAN est indisponible. Une coupure du câble de console bloque la saisie depuis ce terminal. Le modèle présente un réglage fixe de 9 600 bit/s, 8N1. [Réglages console Cisco](https://www.cisco.com/c/en/us/support/docs/storage-networking/management/217970-troubleshoot-and-apply-correct-terminal.html)
