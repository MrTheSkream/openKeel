<p align="center"><img src="assets/banner.png" alt="openKeel : vos sites, applications, mails et sauvegardes, gérés depuis un seul panneau sur votre serveur."></p>

<div align="center">

[![Checks](https://github.com/MrTheSkream/openKeel/actions/workflows/checks.yml/badge.svg)](https://github.com/MrTheSkream/openKeel/actions/workflows/checks.yml)
[![Licence : AGPL-3.0](https://img.shields.io/badge/licence-AGPL--3.0-16a34a)](LICENSE)

[English](README.md) · **Français**

[Fonctions](#fonctions) · [Installer](#installer) · [Mises à jour](#mises-à-jour) · [Changelog](CHANGELOG.md)

</div>

openKeel transforme un simple serveur Linux en hébergement complet : sites web, applications Docker, bases de données, mails, sauvegardes et surveillance, depuis une seule interface web. Tout tourne sur votre machine. Pas d'abonnement, pas de compte à créer ailleurs.

> [!NOTE]
> Les dernières versions sont des préversions. Elles tournent en production sur le serveur de l'auteur, mais gardez une sauvegarde en dehors du vôtre. L'interface et la documentation sont en anglais.

<p align="center"><a href="https://mrtheskream.github.io/openKeel/"><img src="assets/screenshots/dashboard.png" width="860" alt="Le tableau de bord : charge, mémoire, disque, sites et santé"></a></p>

<p align="center"><a href="https://mrtheskream.github.io/openKeel/"><b>Essayer la démo</b></a> : toute l'interface, avec des données inventées. Elle tourne dans votre navigateur, sans compte.</p>

## Pourquoi openKeel

- **Sites et conteneurs côte à côte.** La plupart des panneaux font soit de l'hébergement classique, soit du Docker. Celui-ci fait les deux, avec les mêmes certificats et les mêmes sauvegardes.
- **Pensé pour quitter un autre panneau.** Il importe un compte HestiaCP, boîtes mail et mots de passe compris, et garde ce dont l'hébergement classique dépend : `.htaccess`, FTP, réglages PHP par domaine.
- **Plusieurs IP sur un même serveur.** Ajoutez des adresses depuis le panneau et donnez la sienne à chaque site. Ses mails partent aussi de cette adresse, sous le nom qui correspond : la réputation d'un site ne pèse pas sur celle des autres.
- **Des sauvegardes fiables.** Chiffrées, envoyées ailleurs, et restaurées pour de vrai à intervalles réguliers pour prouver qu'elles marchent.
- **Léger.** Quatre binaires Rust, environ 65 Mo de mémoire pour le panneau.

## Fonctions

- **Hébergement** : plusieurs IP par serveur, une par site si vous le voulez, sites statiques, PHP 8.1 à 8.5, Node.js, Python ou proxy, Apache avec `.htaccess`, FTPS, quotas, statistiques web, MySQL, MariaDB et PostgreSQL, WordPress
- **Applications** : 147 applications Docker prêtes à déployer, Compose, déploiement depuis Git sans coupure, bases et Redis liés en privé
- **Mail et DNS** : serveur mail complet avec webmail et antispam, Cloudflare ou PowerDNS, relais d'envoi
- **Sauvegardes** : sites, bases, données d'applications, mails et DNS vers S3, SFTP, Backblaze B2 ou Google Cloud, et reconstruction d'un serveur à partir d'une archive
- **Sécurité** : clés d'accès, double authentification, pare-feu, Fail2Ban, antivirus, recherche quotidienne de vulnérabilités
- **Au quotidien** : alertes, page de statut, plusieurs serveurs, revendeurs, terminal, ligne de commande, API, serveur MCP en lecture seule

La liste complète, et ce qu'il ne fait pas : **[Features](FEATURES.md)**.

## Installer

Il faut un serveur **Ubuntu 22.04 ou 24.04** neuf (x86_64), un accès root et 2 Go de mémoire pour être à l'aise. Rien n'est compilé sur votre serveur.

```bash
TAG=v3.1.0-rc.15
curl -fsSLO https://github.com/MrTheSkream/openKeel/releases/download/$TAG/install.sh
sudo DOCKPANEL_VERSION=$TAG bash install.sh
```

Ouvrez `https://IP_DU_SERVEUR:8443` et créez votre compte administrateur. Le navigateur affiche un avertissement la première fois : sans domaine, le certificat est auto-signé. Si un domaine pointe déjà vers le serveur, ajoutez `PANEL_DOMAIN=panel.example.com` avant `bash`.

## Mises à jour

Dans le panneau : **Telemetry, Updates, Check now**. Il prend un instantané, vérifie chaque fichier, installe, et revient seul en arrière si la nouvelle version ne démarre pas.

Vous venez de CyberHunter - Panel, l'ancien nom ? Mettez à jour comme d'habitude : votre serveur suivra le nouveau dépôt tout seul.

## Origine et licence

openKeel est un fork de [DockPanel](https://github.com/ovexro/dockpanel), version 2.242.1, dont vient une grande partie de ses fonctions. Plusieurs IP par serveur, Apache avec `.htaccess`, l'import HestiaCP et d'autres ont été ajoutés depuis : voir [ce qu'openKeel ajoute](FEATURES.md#added-by-openkeel). C'est un projet séparé, sans lien avec DockPanel. La commande `dockpanel`, les services et les dossiers gardent leur nom pour que les serveurs existants continuent de marcher.

Logiciel libre sous licence [GNU AGPL v3](LICENSE), comme DockPanel. Le code source de chaque version y est joint.
