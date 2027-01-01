# Security Policy

## Supported Versions

Only the latest release of openKeel is supported with security updates. We recommend always running the most recent version to ensure you have the latest fixes and protections.

| Version        | Supported |
| -------------- | --------- |
| Latest release | Yes       |
| Older releases | No        |

## Reporting a Vulnerability

If you discover a security vulnerability in openKeel, please report it responsibly. **Do not open a public GitHub issue for security vulnerabilities.**

### How to Report

Use GitHub's private vulnerability reporting: on this repository, open **Security**, then **Report a vulnerability**. Include the following information:

- A clear description of the vulnerability
- Step-by-step reproduction instructions
- An assessment of the impact (what an attacker could achieve)
- Any relevant logs, screenshots, or proof-of-concept code
- Your preferred name or handle for credit (if you would like to be acknowledged)

### Response Timeline

- **48 hours** - We will acknowledge receipt of your report
- **7 days** - We will provide an initial assessment and severity classification
- We will keep you informed of our progress toward a fix

## Responsible Disclosure Policy

We ask security researchers to follow responsible disclosure practices:

- **Please give us 90 days** from the initial report to develop and release a fix before any public disclosure.
- We will **credit researchers** who follow responsible disclosure, with their permission.
- We **do not pursue legal action** against security researchers acting in good faith. Good-faith research means you made a genuine effort to avoid privacy violations, data destruction, and service disruption.

We appreciate the work of security researchers and are committed to working with the community to keep openKeel safe.

## Scope

### In Scope

The following components are covered by this security policy:

- openKeel agent
- API and backend services
- Command-line interface (CLI)
- Frontend web application
- Install and setup scripts

### Out of Scope

The following are not covered by this policy:

- **Third-party dependencies** - Please report these to the upstream project directly
- **Social engineering attacks** (e.g., phishing openKeel users or maintainers)
- **Denial of service (DoS) attacks**
- Vulnerabilities in infrastructure not maintained by the openKeel project

## Security Architecture Summary

openKeel is designed with defense in depth. Key security properties include:

- **Unix socket communication** - The agent communicates via a Unix domain socket and is not exposed to the network.
- **JWT authentication** - All API endpoints require valid JWT tokens for access.
- **Argon2 password hashing** - User passwords are hashed using Argon2, a memory-hard algorithm resistant to brute-force and GPU-based attacks.
- **Credential encryption at rest** - All stored credentials (DB passwords, SMTP, S3/SFTP, OAuth, TOTP, DKIM, CDN provider keys, GitHub deploy tokens, and the agent tokens the panel dials its fleet with) are encrypted with AES-256-GCM using dedicated key derivation.
- **Content Security Policy** - CSP headers are set on the frontend nginx configuration to mitigate XSS and data injection attacks.
- **Safe command execution** - All child processes are spawned with `env_clear()` to prevent LD_PRELOAD, PATH hijacking, and other environment-based attacks.
- **Rate limiting** - All authentication endpoints are rate-limited to prevent brute-force attacks.
- **IDOR protection** - All resource endpoints verify ownership before granting access.
- **Input sanitization** - All user-supplied data is validated and sanitized before being passed to system commands.
- **Systemd hardening** - Generated service units apply systemd security directives to limit the blast radius of any compromise.
- **Terminal sandboxing** - Terminal sessions run with `PR_SET_NO_NEW_PRIVS`, restricted bash shells, and a command blocklist to prevent privilege escalation and dangerous operations.
- **Per-image CVE scanning with deploy gating** - Optional but built-in. Every running Docker app can be scanned against Anchore's grype vulnerability database; a configurable soft deploy gate refuses images exceeding a critical/high/medium threshold at every door that puts one on a host - the template deploy, changing an app's image, a compose deploy, and creating or editing a stack. Pressing Update on an app is deliberately exempt: it re-pulls the reference already running, so the only scan on file describes the image being replaced, and gating on it would refuse the update that fixes the finding. Scanner binary is self-contained inside `/var/lib/dockpanel/scanners/` (not `/usr/local/bin`) so it lives entirely within the agent's hardened sandbox. Defaults off; admins opt in from Settings → Services.
- **Per-image SBOM generation** - Optional but built-in. Operators can generate an SPDX 2.3 JSON SBOM for any deployed Docker app's image on demand (syft). The composition companion to per-image CVE scanning - useful for supply-chain audits and EU CRA compliance asks. Like grype, syft installs self-contained inside `/var/lib/dockpanel/scanners/`. Defaults off; admins opt in from Settings → Services.

## Release integrity

Releases are **not signed**. Each release ships a `checksums.txt` (SHA-256 and size of every file); `install.sh` and the panel's updater check every file against it and stop on any mismatch. Because `checksums.txt` comes from the same release, this protects against corrupted or truncated downloads, not against someone who controls the GitHub account publishing the release. To check a download by hand:

```bash
sha256sum -c --ignore-missing checksums.txt
```

## Earlier audits

openKeel inherits the code of DockPanel, which went through several rounds of audits before the
fork. Their history is in [DockPanel's SECURITY.md](https://github.com/ovexro/dockpanel/blob/main/SECURITY.md).
