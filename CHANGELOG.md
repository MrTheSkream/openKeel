# Changelog

What changes for the people who use openKeel. Versions before 3.0.0 are those of
[DockPanel](https://github.com/ovexro/dockpanel/blob/main/CHANGELOG.md): openKeel started from
its version 2.242.1.

## [3.1.0-rc.16] - 2027-01-01

- An [online demo](https://mrtheskream.github.io/openKeel/) of the whole interface, with invented data.
- The Servers page showed `&middot;` in front of the agent version.
- **Fewer alert emails.** An unacknowledged security scan alert is repeated once a day, no longer
  every 30 minutes. It no longer counts image vulnerabilities, which the vulnerability scanner
  already announces.
- New vulnerabilities come in one message a day per server instead of one per application. Those
  known to be exploited are still sent at once.

## [3.1.0-rc.15] - 2027-01-01

**The project is now called openKeel.** It was CyberHunter - Panel.

- New name and logo in the interface, the emails and the documentation. A panel name you chose
  yourself is kept.
- New repository, [MrTheSkream/openKeel](https://github.com/MrTheSkream/openKeel). A panel that
  still points at the old one follows by itself after this update.
- Release files are called `openkeel-*`. They are also published under their former name for now,
  so that older panels and remote agents can update.
- The Recovery access tab, its messages and the API deployment guide are now in English.
- Nothing moves on the server: the `dockpanel` command, services and folders, the Apache and
  MariaDB files and the disaster recovery archives keep their names.

## 3.1.0-rc.1 to rc.14 - 2026-11-21 to 2026-12-19

### Added
- **Vulnerability scanner**: every site, Docker image and the system are inventoried and checked
  each day, with alerts on new CVEs, exceptions, and a refusal to deploy known exploited ones.
- **Linked databases and services**: a Git Deploy gets its managed database or Redis on a private
  network, with the connection variables filled in.
- **Proxy sites** can follow a Git Deploy, or change port without being created again.
- **Recovery access**: a read-only account from which a NAS pulls the backups.
- **HTTP/2** on every HTTPS site. Existing sites switch at the update.
- App data can be left out of a backup policy.
- The IP of each site in the Sites list.

### Changed
- The SMTP relay has its own transport, no longer touches the other Postfix settings, and can be
  limited to Microsoft mailboxes. Presets for SMTP2GO, Brevo, Mailjet, SendGrid and Amazon SES.
- Only critical alerts are sent again when nobody answers.
- A more compact Updates tab.

### Fixed
- Backups: archives of large sites filled the disk, encrypted database backups always failed their
  check, each check left a Docker volume behind, and some old archives escaped retention.
- The security scan downloaded a 3.4 GB database each time and left it there.
- CVEs of a removed package were never marked as resolved.
- Fail2Ban jails watched no file on recent systems.
- Saving a Git Deploy removed its memory and CPU limits.
- Webmail logins failed when the site and the panel used different addresses.
- The SMTP test now says which field is missing.

## [3.0.0] - 2026-11-20

First version of the fork.

### Added
- Several IPs per server, one per site if you want, used for its mail as well.
- PHP settings per domain, and a global `php.ini` per PHP version.
- Log in as a user.
- Apache with `.htaccess`, optional per site.
- HestiaCP import: sites, certificates, databases, mailboxes and FTP accounts.
- ClamAV antivirus for mail and sites.
- FTPS accounts and disk quotas.
- GoAccess web statistics.
- A personal terminal that survives closing the tab.
- Updates from the panel, with a snapshot and a way back.
- Backup of app data, mail and DNS, streamed and encrypted to S3 or SFTP.
- Disaster recovery of the panel itself from an encrypted off-site archive.
- A certificate for each `mail.<domain>`, and port 465.

[3.1.0-rc.16]: https://github.com/MrTheSkream/openKeel/releases/tag/v3.1.0-rc.16
[3.1.0-rc.15]: https://github.com/MrTheSkream/openKeel/releases/tag/v3.1.0-rc.15
[3.0.0]: https://github.com/MrTheSkream/openKeel/commits/main
