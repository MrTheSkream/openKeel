# Getting Started

## What is openKeel?

openKeel is a free, self-hosted, Docker-native server management panel built in Rust. It lets you manage sites, databases, Docker apps, SSL certificates, backups, email, DNS, and security from a single web interface or CLI. The panel services themselves idle at about 49MB of RAM (about 109MB total with the bundled PostgreSQL), and it runs on x86_64 and ARM64 servers with no subscriptions or artificial limits.

## System Requirements

| Requirement | Minimum | Recommended |
|-------------|---------|-------------|
| **OS** | Ubuntu 22.04, Debian 12 | Ubuntu 24.04 LTS |
| **Architecture** | x86_64 or ARM64 (aarch64) | x86_64 |
| **RAM** | 512 MB | 1 GB+ |
| **Disk** | 10 GB | 20 GB+ |
| **CPU** | 1 core | 2 cores |

Docker and Nginx are installed automatically if not already present.

openKeel is tested on Ubuntu 22.04 and 24.04. CentOS, Rocky, AlmaLinux and Fedora 9 or newer
are supported by the code inherited from DockPanel but are not tested here: the mail server and
Apache are not available on them.

## Installation

On a fresh server:

```bash
curl -fsSLO https://github.com/MrTheSkream/openKeel/releases/latest/download/install.sh
sudo bash install.sh
```

The installer:

1. picks the latest stable release, or the one you name with `DOCKPANEL_VERSION`
2. downloads it and checks every file against the release's `checksums.txt`
3. installs Docker, Nginx, PHP-FPM, Certbot and a firewall when they are missing
4. starts the agent, the API and the web interface on port 8443

Nothing is compiled on the server. To install a specific version, pre-releases included:

```bash
TAG=v3.1.0-rc.16        # any tag from the Releases page
curl -fsSLO https://github.com/MrTheSkream/openKeel/releases/download/$TAG/install.sh
sudo DOCKPANEL_VERSION=$TAG bash install.sh
```

To get a trusted certificate straight away, point a domain at the server first and pass it:

```bash
sudo PANEL_DOMAIN=panel.example.com bash install.sh
```

> The `dockpanel` command, services and folders keep the name of the project openKeel was
> forked from, so existing servers keep working.

## First Login

1. Open your browser and go to `https://YOUR_SERVER_IP:8443`
2. Your browser warns about the certificate - expected, and safe to continue. Without a
   domain there is no way to obtain a trusted certificate, so the installer generates a
   self-signed one rather than serving the account-creation form over plain HTTP
3. You will see the account creation screen
4. Enter your email and password to create the admin account
5. You are signed in to the openKeel dashboard

If you installed with `PANEL_DOMAIN=your-domain.com`, the panel is at `https://your-domain.com`
on the standard HTTPS port with a trusted Let's Encrypt certificate, and none of the above applies.

## First Steps

After your first login, here is what to do next:

- [ ] **Create your first site**: Go to Sites, click New Site, enter a domain, and choose a runtime (static, PHP, Node.js, or Python). openKeel configures Nginx and provisions SSL automatically.
- [ ] **Deploy a Docker app**: Go to Docker Apps, browse 147 one-click templates across 14 categories (AI, CMS, databases, media, monitoring, and more), and deploy one with a single click.
- [ ] **Enable 2FA**: Go to Settings and enable TOTP two-factor authentication. Save the 10 recovery codes somewhere safe.
- [ ] **Set up backups**: Go to Backups and create a backup schedule. Optionally configure an S3-compatible remote destination.
- [ ] **Run diagnostics**: Check the Dashboard for your server health score, or run `dockpanel diagnose` from the terminal to identify any issues.

## DNS Setup

To serve a site from your openKeel server, point your domain's DNS to the server.

1. Log in to your domain registrar or DNS provider (Cloudflare, Namecheap, Route53, etc.)
2. Create an **A record** pointing your domain to your server's public IP address:

```
Type: A
Name: example.com (or @ for the root domain)
Value: 203.0.113.10  (your server's IP)
TTL: Auto (or 300)
```

3. If you also want `www.example.com`, add another A record:

```
Type: A
Name: www
Value: 203.0.113.10
TTL: Auto
```

4. Wait for DNS propagation (usually 1-5 minutes, up to 48 hours in rare cases)
5. Create the site in openKeel with the matching domain: SSL will be provisioned automatically via Let's Encrypt

openKeel also has built-in DNS management for Cloudflare and PowerDNS if you want to manage DNS records directly from the panel.
