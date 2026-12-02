# Agrégation statique Ethernet

Sur chaque switch, ajoutez les ports parallèles au même groupe local en mode interface, par exemple `channel-group 1 mode on` sur `ge23` et `ge24`. Les identifiants de groupe peuvent différer entre les deux switches. Les ports doivent relier le même couple de switches et partager le débit et les réglages VLAN. `no channel-group` retire un port du groupe.

Après réinitialisation de la simulation, `show etherchannel summary` affiche les membres et la capacité physique agrégée. Deux liens actifs à 1 Gbit/s donnent une capacité totale de 2 Gbit/s. Une paire d’adresses MAC utilise un seul membre, sélectionné par hachage. Les diffusions ne traversent qu’une fois le groupe. La table MAC et Spanning Tree utilisent un port représentant le groupe. Si un câble est coupé, les trames continuent sur les membres actifs.

Un membre dont l’extrémité distante ne participe pas est suspendu. Un groupe qui se répartit entre plusieurs voisins ou dont les paramètres de débit et de VLAN divergent ne transmet pas. La négociation LACP et PAgP, les agrégats répartis entre châssis et les modes de répartition par adresse IP restent hors du modèle. [Configuration EtherChannel Cisco](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9200/software/release/26-x/configuration_guide/lyr2/b_26x_lyr2_9200_cg/configuring_etherchannels.html)
