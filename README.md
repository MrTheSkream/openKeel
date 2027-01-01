<p align="center"><img src="assets/banner.png" alt="openKeel: your sites, apps, mail and backups, run from one panel on your own server."></p>

<div align="center">

[![Checks](https://github.com/MrTheSkream/openKeel/actions/workflows/checks.yml/badge.svg)](https://github.com/MrTheSkream/openKeel/actions/workflows/checks.yml)
[![Licence: AGPL-3.0](https://img.shields.io/badge/licence-AGPL--3.0-16a34a)](LICENSE)
![Written in Rust](https://img.shields.io/badge/written%20in-Rust-b7410e)
![Ubuntu 22.04 and 24.04](https://img.shields.io/badge/Ubuntu-22.04%20%7C%2024.04-e95420)

**English** · [Français](README.fr.md)

[Live demo](https://mrtheskream.github.io/openKeel/) · [Features](#features) · [Install](#install) · [Updates](#updates) · [Docs](#documentation) · [Changelog](CHANGELOG.md)

</div>

openKeel turns a plain Linux server into a place to host things: websites, Docker apps, databases, mail, backups and the monitoring that goes with them, from one web interface. Everything runs on your machine. No subscription, no account to create elsewhere.

> [!NOTE]
> The latest versions are pre-releases. They run in production on the author's server, but keep a backup outside yours.

<p align="center"><a href="https://mrtheskream.github.io/openKeel/"><img src="assets/screenshots/dashboard.png" width="860" alt="The dashboard: load, memory, disk, sites and health"></a></p>

<p align="center"><a href="https://mrtheskream.github.io/openKeel/"><b>Try the demo</b></a>: the whole interface with invented data. It runs in your browser, without an account.</p>

## Why openKeel

- **Sites and containers side by side.** Most panels do classic hosting or Docker. This one does both, on the same server, with the same certificates and backups.
- **Made to leave another panel.** It imports a HestiaCP account, mailboxes and passwords included, and keeps what shared hosting relies on: `.htaccess`, FTP, PHP settings per domain.
- **Several IPs on one server.** Add addresses from the panel and give each site its own. Its mail leaves from that address too, under the matching name, so one site's reputation does not weigh on the others.
- **Backups you can trust.** They are encrypted, sent elsewhere, restored for real on a schedule to prove that they work, and the panel can rebuild itself from one.
- **Light.** Four Rust binaries, about 65 MB of memory for the panel itself.

## Features

### Hosting
- Several IP addresses per server, one per site if you want, for its web traffic and its mail
- Static, PHP 8.1 to 8.5, Node.js and Python sites, or a reverse proxy to your own app, each with its certificate and HTTP/2
- Apache with `.htaccess` for the sites that need it, PHP limits per domain, FTPS accounts, disk quotas, web statistics
- MySQL, MariaDB and PostgreSQL with a browser for tables and queries
- WordPress: updates and hardening for every site at once, and a warning for a short list of known plugin flaws

<p align="center">
  <img src="assets/screenshots/sites.png" width="430" alt="The list of sites with their runtime, certificate and IP">
  <img src="assets/screenshots/apps.png" width="430" alt="The catalogue of Docker apps">
</p>

### Apps
- 147 Docker apps ready to deploy, your own Compose stacks, memory and CPU limits, GPU access
- Git Deploy: a push builds and replaces the running version without a cut, with previews and a way back
- A database or a Redis linked privately to an app, its variables filled in

### Mail and DNS
- Postfix, Dovecot, DKIM, a webmail and an antispam, with one certificate per mail domain
- DNS at Cloudflare or on your own PowerDNS, with a check that the records are really visible
- An outgoing relay for everything, or only for Microsoft mailboxes

### Backups
- Sites, databases, app data, mail and DNS, to S3, SFTP, Backblaze B2 or Google Cloud
- Restore drills that prove a backup works, and a read-only account for a NAS to pull them
- Disaster recovery: a fresh server rebuilt from one encrypted archive

### Security
- Passkeys and two-factor login, firewall, Fail2Ban, web application firewall, antivirus
- A daily check of sites, images and the system against known vulnerabilities
- Credentials are encrypted at rest with AES-256-GCM, and every sensitive action is logged

<p align="center">
  <img src="assets/screenshots/backups.png" width="430" alt="Backups: the archives of every site, each with its report and a restore drill">
  <img src="assets/screenshots/security.png" width="430" alt="Security: score, firewall and scans">
</p>

### Running it
- Alerts by email, Slack, Discord or PagerDuty, uptime checks, incidents and a public status page
- Several servers from one panel, resellers with their own branding, WHMCS
- A terminal in the browser, a command line, an HTTP API, Prometheus metrics
- A read-only MCP server, so that an assistant such as Claude can look at your server and explain what it sees

The complete list, and what it does not do: **[Features](FEATURES.md)**.

## Install

You need a fresh **Ubuntu 22.04 or 24.04** server (x86_64), root access and 2 GB of memory to be comfortable. Nothing is compiled on your server.

```bash
TAG=v3.1.0-rc.16
curl -fsSLO https://github.com/MrTheSkream/openKeel/releases/download/$TAG/install.sh
sudo DOCKPANEL_VERSION=$TAG bash install.sh
```

Open `https://YOUR_SERVER_IP:8443` and create your admin account. The browser warns once, because without a domain the certificate is self-signed. With a domain already pointing at the server, add `PANEL_DOMAIN=panel.example.com` before `bash` to get a real one.

More in **[Getting started](docs/getting-started.md)**. To remove it: `sudo bash /opt/dockpanel/scripts/uninstall.sh`.

## Updates

In the panel: **Telemetry, Updates, Check now**. It takes a snapshot, checks every file, installs, and goes back by itself if the new version does not start.

Coming from CyberHunter - Panel, the former name? Update as usual. Your server follows the new repository by itself.

> [!IMPORTANT]
> Releases are not signed. `checksums.txt` proves that a download is intact, not who published it: trust rests on the security of the GitHub account. See [SECURITY.md](SECURITY.md).

## How it works

```
Browser ── nginx ─┬─ /      web interface (React)
                  └─ /api   API (Rust) ─┬─ PostgreSQL
                                        └─ agent (Rust, root) ── Docker, nginx, certificates, files
```

The API answers the browser and keeps the data; the agent does the work on the system. They talk through a local socket, or over HTTPS for other servers.

## Documentation

| | |
|---|---|
| [Getting started](docs/getting-started.md) | Install, first login, first site |
| [Guides](docs/SUMMARY.md) | Databases, mail, Git Deploy, backups, security and more |
| [Deploy with the API](docs/guides/deploy-with-the-api.md) | Drive the panel from a script or an assistant |
| [API](docs/api-reference.md) · [Command line](docs/cli-reference.md) · [Configuration](docs/CONFIGURATION.md) | References |
| [Disaster recovery](docs/guides/disaster-recovery.md) | Rebuild a server from an off-site archive |
| [Troubleshooting](docs/troubleshooting.md) | When something does not work |
| [Contributing](CONTRIBUTING.md) | Build it, test it, send a change |

## Origin and licence

openKeel is a fork of [DockPanel](https://github.com/ovexro/dockpanel), version 2.242.1, and much of what it does comes from there. Several IPs per server, Apache with `.htaccess`, the HestiaCP import and more were added since: see [what openKeel adds](FEATURES.md#added-by-openkeel). It is a separate project, not affiliated with DockPanel. The `dockpanel` command, services and folders keep their name so that existing servers keep working.

Free software under the [GNU AGPL v3](LICENSE), like DockPanel. The source of each release is attached to it. If you offer a modified version to others over a network, the licence asks you to share its source with them too.
