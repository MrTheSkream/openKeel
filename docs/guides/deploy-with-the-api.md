# Deploy with the API

This guide is for an agent (Claude or a script) that drives openKeel with a `dp_` API key from an administrator account. Run the `bash` blocks in order, from start to finish.

**What was tested.** The `bash` blocks and the errors marked "observed" were run on an earlier release, in an Ubuntu 24.04 VM. The refusals of compose ports in section 9 come from the code. Issuing a real Let's Encrypt certificate could not be tested, because the lab domains have no public DNS. Only its refusal (412) and the upload of a certificate were tested. For the Git deployment, the test repository is public and the second commit came from a repository local to the VM, because the panel refuses private addresses and no commit could be pushed to the public repository. Private repositories with an SSH key were not tested.

## Rules for the agent

- Never display, log or commit the `dp_` key. It grants the full rights of the account.
- Never disable TLS verification in production (`-k`, `--insecure`).
- Before deleting anything, read the target site or application again and check its domain.
- After each write, check the real result (HTTP, headers), not only the API response code.
- Wait 3 seconds before that check. The API responds before nginx has finished reloading its configuration, so an immediate check may still see the old one.
- Do not retry a refused certificate in a loop. Each attempt counts against the certificate authority's limits.
- Never request a certificate while the one from site creation is being issued. Wait for `ssl_enabled=true` (section 3).

## 1. Prepare the session

Requirements: `curl` 7.81 or later and `jq`.

```bash
export PANEL_URL="${PANEL_URL:-https://panel.example.com}"   # without a trailing /api
export SERVER_IP="${SERVER_IP:-203.0.113.10}"                # public IP of the server
export DOMAIN="${DOMAIN:-app.example.com}"                   # site to create
export UPSTREAM_PORT="${UPSTREAM_PORT:-5962}"                # local port of the application
export APP_DOMAIN="${APP_DOMAIN:-tool.example.com}"          # domain of the Docker app
: "${DP_KEY:?Load the key into DP_KEY from a vault, never in clear text in the script}"

# Response body on stdout, HTTP code on stderr.
api() {
  local method=$1 path=$2; shift 2
  curl -sS --max-time 180 ${PANEL_CURL_OPTS:-} -X "$method" "$PANEL_URL/api$path" \
    -H "Authorization: Bearer $DP_KEY" \
    -H 'Content-Type: application/json' \
    -w '%{stderr}HTTP %{http_code}\n' "$@"
}
```

Check the key and its role. The `role` field must be `admin`.

```bash
api GET /auth/me | jq '{role}'
curl -sS ${PANEL_CURL_OPTS:-} "$PANEL_URL/api/health" | jq '{status, version}'
```

## 2. Create a proxy site with all its options

### Create the site

`proxy_port` is the local port of the application, between 1024 and 65535.

```bash
SITE_ID=$(api POST /sites -d "$(jq -n --arg d "$DOMAIN" --argjson p "$UPSTREAM_PORT" \
  '{domain: $d, runtime: "proxy", proxy_port: $p}')" | jq -r .id)
echo "SITE_ID=$SITE_ID"
```

Expected response: `HTTP 201` and a site ID.

**Creating the site already starts issuing the Let's Encrypt certificate.** This runs in the background, without delaying the response, as long as a valid ACME contact address is configured. Do not request a certificate yourself until it has finished. See section 3.

### Set the maximum upload size and the nginx directives

**`PUT /limits` replaces everything.** A missing field is reset: `rate_limit` and `custom_nginx` are erased. Always start from the current values, as below.

```bash
api GET "/sites/$SITE_ID" \
  | jq '{rate_limit, max_upload_mb, php_memory_mb, php_max_workers, custom_nginx, bandwidth_quota_mb}
        + {max_upload_mb: 16, custom_nginx: "add_header X-Robots-Tag \"noindex, nofollow\" always;"}' \
  | api PUT "/sites/$SITE_ID/limits" -d @- \
  | jq '{max_upload_mb, custom_nginx}'
```

Remove the `X-Robots-Tag` in production if the site must be indexed.

### Enable streaming and the strict client IP

```bash
api PUT "/sites/$SITE_ID/proxy-options" \
  -d '{"proxy_streaming": true, "proxy_strict_client_ip": true}'
```

| Option | Effect | When to enable it |
|---|---|---|
| `proxy_streaming` | Disables `proxy_buffering` and `proxy_request_buffering` | Large transfers, continuous streams |
| `proxy_strict_client_ip` | `X-Forwarded-For` contains only the IP seen by nginx. Any value sent by the client is ignored | Only if nginx receives visitors directly |

**Behind Cloudflare or another proxy, leave `proxy_strict_client_ip` set to `false`.** Otherwise the application would see the proxy's address for every visitor.

### Make the site follow a Git Deploy

To serve a Git Deploy from an existing proxy site, create the Git Deploy **without a domain**, then link it to the site. The site keeps its vhost (IP, aliases, certificate, canonical/HSTS). Only its upstream port changes, and it follows the `host_port` of the deployment. Do not edit `proxy_port` in the database any more.

```bash
api GET "/sites/$SITE_ID/git-deploy" | jq '.candidates[] | {id, name, host_port, linkable, reason}'
api PUT "/sites/$SITE_ID/git-deploy" -d "$(jq -n --arg id "$DEPLOY_ID" '{git_deploy_id: $id}')"
```

For an application that is not a Git Deploy, change the port directly: `api PUT "/sites/$SITE_ID/proxy-port" -d '{"proxy_port": 8080}'`. The rules are detailed in the [Git Deploy guide](git-deploy.md#serving-an-existing-site-from-a-git-deploy).

### Set the permissions policy

This call replaces `csp_policy` and `permissions_policy` together, so send both.

```bash
api GET "/sites/$SITE_ID" \
  | jq '{csp_policy, permissions_policy: "camera=(), microphone=(), geolocation=()"}' \
  | api PUT "/sites/$SITE_ID/security-headers" -d @-
```

The HSTS, `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy` headers are set by default. If the application sends its own value, that value is kept.

### Add the aliases and the canonical domain

`canonical_host` is `apex`, `www` or `null`. With `apex`, each alias redirects with a 301 to the site's domain and keeps the path and the parameters.

```bash
api POST "/sites/$SITE_ID/aliases" -d "$(jq -n --arg a "www.$DOMAIN" '{alias: $a}')"
api POST "/sites/$SITE_ID/aliases" -d "$(jq -n --arg a "old-$DOMAIN" '{alias: $a}')"
api PUT "/sites/$SITE_ID/canonical-host" -d '{"canonical_host": "apex"}'
```

## 3. Enable SSL

### Option A: Let's Encrypt

The domain must point to the server and port 80 must be reachable. Check the DNS first.

```bash
api GET "/sites/$SITE_ID/preflight" | jq '{acme_contact_ok, dns: .dns.detail}'
```

**The certificate is issued automatically when the site is created.** The panel makes up to four attempts, at 3 s, 30 s, 2 min and 5 min, which is about 8 minutes in total. Wait for `ssl_enabled` to become `true`:

```bash
for i in $(seq 1 50); do
  [ "$(api GET "/sites/$SITE_ID" 2>/dev/null | jq -r .ssl_enabled)" = true ] && { echo "SSL active"; break; }
  sleep 10
done
```

Run `POST /sites/{id}/ssl` only if `ssl_enabled` is still `false` after this wait, and only once:

```bash
api POST "/sites/$SITE_ID/ssl" | jq .
```

Without public DNS, this call returns `412` and changes nothing. If it returns `409 SSL is already enabled`, the automatic certificate has arrived and there is nothing to do.

**Two certificate requests for the same site never run at the same time.** A request that arrives while the certificate is being issued waits for that to finish, then returns `409 SSL is already enabled`. If issuing takes more than 90 s, it returns `409 ssl_issuance_in_progress`.

**An alias added after the certificate was issued is not covered by it.** The certificate from site creation covers only the site's domain. After each `POST /sites/{id}/aliases`, once the alias DNS is in place, reissue the certificate with all the names of the site:

```bash
api POST "/ssl/$SITE_ID/renew" | jq .
```

### Option B: upload a certificate

The certificate must cover the site's domain and, to avoid a browser warning, all its aliases. The private key must never appear in the logs.

```bash
jq -n --rawfile c "${CERT_FILE:-fullchain.pem}" --rawfile k "${KEY_FILE:-privkey.pem}" \
  '{certificate: $c, private_key: $k}' \
  | api POST "/sites/$SITE_ID/ssl/upload" -d @-
```

### Check the certificate

```bash
sleep 3
api GET "/sites/$SITE_ID/ssl" | jq '{ssl_enabled, expiry, issuer}'
curl -sS -o /dev/null --resolve "$DOMAIN:443:$SERVER_IP" \
  -w 'TLS verified=%{ssl_verify_result} HTTP=%{http_code}\n' "https://$DOMAIN/"
```

`TLS verified=0` means that the chain and the name are valid.

## 4. Check the proxy site

`--resolve` queries the server directly, even before the DNS has propagated.

```bash
web() { curl -sS --max-time 20 --resolve "$DOMAIN:443:$SERVER_IP" --resolve "www.$DOMAIN:443:$SERVER_IP" \
  --resolve "old-$DOMAIN:443:$SERVER_IP" --resolve "$DOMAIN:80:$SERVER_IP" "$@"; }

web -D - -o /dev/null "https://$DOMAIN/" \
  | grep -iE '^(HTTP|strict-transport|x-content-type|x-frame|referrer-policy|permissions-policy|x-robots)'

for url in "https://www.$DOMAIN/a?b=1" "https://old-$DOMAIN/a?b=1" "http://$DOMAIN/a?b=1"; do
  web -o /dev/null -w "$url -> %{http_code} %{redirect_url}\n" "$url"
done
```

Expected result, with your domain in place of `app.example.com`:

```text
HTTP/1.1 200 OK
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
X-Robots-Tag: noindex, nofollow
https://www.app.example.com/a?b=1 -> 301 https://app.example.com/a?b=1
https://old-app.example.com/a?b=1 -> 301 https://app.example.com/a?b=1
http://app.example.com/a?b=1 -> 301 https://app.example.com/a?b=1
```

Check the maximum size too: 15 MB passes and 17 MB is refused with `413`.

```bash
head -c 15000000 /dev/zero > /tmp/dp-15m; head -c 17000000 /dev/zero > /tmp/dp-17m
web -o /dev/null -w '15 MB -> %{http_code}\n' -H 'Expect:' --data-binary @/tmp/dp-15m "https://$DOMAIN/"
web -o /dev/null -w '17 MB -> %{http_code}\n' -H 'Expect:' --data-binary @/tmp/dp-17m "https://$DOMAIN/"
rm -f /tmp/dp-15m /tmp/dp-17m
```

## 5. Create a 301 redirect

`source` is an exact path: `/old` does not cover `/old/page`. `target` is a path or an `http(s)` URL. `redirect_type` is `301` (default) or `302`. A new rule on the same source replaces the previous one.

```bash
api POST "/sites/$SITE_ID/redirects" \
  -d '{"source": "/old", "target": "/new", "redirect_type": "301"}'
api GET "/sites/$SITE_ID/redirects" | jq .
sleep 3
web -o /dev/null -w '/old -> %{http_code} %{redirect_url}\n' "https://$DOMAIN/old"
```

Expected result: `/old -> 301 https://app.example.com/new`.

To remove the rule:

```bash
api POST "/sites/$SITE_ID/redirects/remove" -d '{"source": "/old"}'
```

## 6. Deploy a Docker application

Choose a template with `GET /apps/templates`, then check the prerequisites. `blocked` must be `false`.

```bash
api GET /apps/templates | jq -r '.[] | select(.id == "adminer") | "\(.id) \(.image)"'
api GET "/apps/preflight?template_id=adminer&name=guide-adminer&port=18081" | jq '{blocked}'
```

The deployment is asynchronous: `HTTP 202` means that it has started, not that it has succeeded. `tls_mode` is `acme`, `provided` or `none`. The log is read as a stream and closes when the deployment ends.

```bash
DEPLOY_ID=$(api POST /apps/deploy -d "$(jq -n --arg d "$APP_DOMAIN" '{
  template_id: "adminer", name: "guide-adminer", port: 18081,
  domain: $d, tls_mode: "none", memory_mb: 256}')" | jq -r .deploy_id)

curl -sSN --max-time 170 ${PANEL_CURL_OPTS:-} "$PANEL_URL/api/apps/deploy/$DEPLOY_ID/log" \
  -H "Authorization: Bearer $DP_KEY" | grep '^data:'
```

The deployment has succeeded when the last line contains `"step":"complete"` and `"status":"done"`. A `dns` step in `error` is normal if the panel does not manage the domain's DNS.

The panel prefixes the container name with `dockpanel-app-`. Check the status, then the real response:

```bash
CONTAINER_ID=$(api GET /apps | jq -r '.[] | select(.name == "dockpanel-app-guide-adminer") | .container_id')
api GET /apps | jq '.[] | select(.name == "dockpanel-app-guide-adminer") | {name, status, domain, port, image}'
sleep 3
curl -sS -o /dev/null --max-time 15 --resolve "$APP_DOMAIN:80:$SERVER_IP" \
  -w "$APP_DOMAIN -> %{http_code}\n" "http://$APP_DOMAIN/"
api GET "/apps/$CONTAINER_ID/logs" | jq -r '.logs' | tail -n 5
```

Expected result: `status` is `running` and the code is `200`.

To delete the application, read its name again first. Its monitor is deleted with it, and the incidents that monitor opened are closed.

```bash
api GET /apps | jq -r --arg id "$CONTAINER_ID" '.[] | select(.container_id == $id) | .name'
api DELETE "/apps/$CONTAINER_ID"
```

## 7. List, change and delete a site

### List

`limit` and `offset` paginate the list.

```bash
api GET '/sites?limit=100&offset=0' | jq -r '.[] | "\(.id) \(.domain) \(.runtime) \(.status) ssl=\(.ssl_enabled)"'
api GET "/sites/$SITE_ID" | jq '{domain, status, enabled, proxy_port, ssl_enabled, ssl_expiry,
  max_upload_mb, proxy_streaming, proxy_strict_client_ip, canonical_host, aliases}'
```

### Change

To change one limit without losing the other settings:

```bash
api GET "/sites/$SITE_ID" \
  | jq '{rate_limit, max_upload_mb, php_memory_mb, php_max_workers, custom_nginx, bandwidth_quota_mb}
        + {max_upload_mb: 32}' \
  | api PUT "/sites/$SITE_ID/limits" -d @- | jq '{max_upload_mb, custom_nginx}'
```

To disable a site and enable it again, use the block below. A disabled site returns `503`. The change takes effect about one second after the API response.

```bash
api PUT "/sites/$SITE_ID/toggle" -d '{"enabled": false}'
sleep 3
web -o /dev/null -w 'disabled HTTP -> %{http_code}\n' "http://$DOMAIN/"
web -o /dev/null -w 'disabled HTTPS -> %{http_code}\n' "https://$DOMAIN/"
api PUT "/sites/$SITE_ID/toggle" -d '{"enabled": true}'
sleep 3
web -o /dev/null -w 'enabled again HTTPS -> %{http_code}\n' "https://$DOMAIN/"
```

To rename a site, use `PUT /sites/{id}/domain` with `{"new_domain": "..."}`. The certificate must then cover the new name.

### Delete

**Deletion is permanent** for the vhost, the site's folder and its databases. The panel tries to make a backup before deleting, with no guarantee: if that backup fails, the deletion still goes ahead.

```bash
api GET "/sites/$SITE_ID" | jq -r .domain      # must show the expected domain
api DELETE "/sites/$SITE_ID"
api GET "/sites/$SITE_ID"                      # must return HTTP 404
```

## 8. Choose how to deploy your own application

| Your situation | Use | Why |
|---|---|---|
| The code is in a Git repository and must be built on the server | `/api/git-deploys` | Build, history, rollback, domain and SSL included |
| You want to roll back in one call | `/api/git-deploys` | The only mode with a history and a rollback |
| A single web application, with or without a `Dockerfile` | `/api/git-deploys` | Replacement without downtime when no volume is declared |
| Several linked services, from images already published (web, Redis, worker) | `/api/apps/compose/deploy` | Shared internal network and named volumes |
| An image already built by your CI | `/api/apps/compose/deploy` | Nothing to build on the server |
| A common application from the catalogue | `/api/apps/deploy` (section 6) | Ready-to-use template |

Limits to know before you choose:

- **Compose** has no history, no rollback and no build (`build:` is refused). An update interrupts the service for a few seconds. The domain is connected through a separate proxy site.
- **Git** manages only one container per deployment. Do not put a `docker-compose.yml` at the root of the build context: the deployment would go through the compose engine and lose the domain and the rollback.

## 9. Deploy with Compose

### Port exposure

**A compose file cannot publish a port on `0.0.0.0`.** Ports are published on a loopback address only, which stops Docker from bypassing ufw. Without an address, the port is published on `127.0.0.1`. Any address outside loopback (`0.0.0.0`, the server's IP) is refused with a `400`. None of the published ports can be reached from another machine.

| Written in `ports:` | Result |
|---|---|
| `18092:80` | Published on `127.0.0.1:18092` |
| `18096:80/udp` | Published on `127.0.0.1:18096/udp` |
| `network_mode: bridge` with `18099:80` | Published on `127.0.0.1:18099` |
| `[::1]:18095:80` | Published on `[::1]:18095` |
| `18097-18098:80-81` | Published on `127.0.0.1:18097` and `127.0.0.1:18098` |
| `18097-18098:80` | Refused with `400`: both ranges must have the same number of ports |
| `0.0.0.0:18091:80` | Refused with `400` |
| Long form with `host_ip: 0.0.0.0` | Refused with `400` |
| `192.168.250.10:18094:80` (the server's IP) | Refused with `400` |
| `[::]:18095:80` | Refused with `400` |

`validate` reports the same refusals with `valid: false` and the reason in `errors`. Always write `127.0.0.1:HOST_PORT:CONTAINER_PORT` and check the port after the deployment. To make the service public, use a proxy site.

To check the exposure yourself, run this block from the server. `HostIp` must be `127.0.0.1`:

```bash
printf 'services:\n  test-ports:\n    image: nginx:1.27-alpine\n    ports: ["127.0.0.1:18120:80"]\n' > /tmp/test-ports.yml
TEST_ID=$(jq -Rs '{yaml: .}' < /tmp/test-ports.yml | api POST /apps/compose/deploy -d @- | jq -r '.services[0].container_id')
sleep 3
sudo docker inspect -f '{{json .HostConfig.PortBindings}}' "$TEST_ID"
sudo ss -ltn | grep ':18120 '
curl -s -m 4 -o /dev/null -w 'public address -> %{http_code}\n' "http://$SERVER_IP:18120/" || true
api DELETE "/apps/$TEST_ID"
```

Expected result:

```text
{"80/tcp":[{"HostIp":"127.0.0.1","HostPort":"18120"}]}
LISTEN 0 4096 127.0.0.1:18120 0.0.0.0:*
public address -> 000
```

### Write the file

All the files sent to this route share the same space: the `dockpanel-stack-adhoc` network, `dockpanel-compose-adhoc-<service>` containers and `adhoc_<volume>` volumes. **Prefix each service and each volume with the name of the application.** Otherwise two applications collide or share their data.

```bash
export COMPOSE_DOMAIN="${COMPOSE_DOMAIN:-home.example.com}"
cat > /tmp/myapp.yml <<'YAML'
services:
  myapp-web:
    image: nginx:1.26-alpine
    restart: unless-stopped
    environment:
      APP_VERSION: "1"
    ports:
      - "127.0.0.1:18110:80"
    volumes:
      - myapp-data:/usr/share/nginx/html
  myapp-cache:
    image: redis:7-alpine
    restart: unless-stopped
YAML
```

The services reach each other by name: here, `myapp-cache`. The `user:`, `healthcheck:` and `entrypoint:` directives are ignored, and `validate` reports it.

### Validate

`valid` must be `true`. Read `warnings` too.

```bash
jq -Rs '{yaml: .}' < /tmp/myapp.yml | api POST /apps/compose/validate -d @- | jq '{valid, errors, warnings}'
```

### Deploy

**An `HTTP 201` does not prove success.** The real status of each service is in `.services[].status`.

```bash
jq -Rs '{yaml: .}' < /tmp/myapp.yml | api POST /apps/compose/deploy -d @- > /tmp/myapp-deploy.json
jq '{services: [.services[] | {name, status, error}]}' /tmp/myapp-deploy.json
jq -e 'all(.services[]; .status == "running")' /tmp/myapp-deploy.json
```

### Publish on a domain and check

The domain goes through a proxy site to the local port. Then add SSL as in section 3.

```bash
COMPOSE_SITE_ID=$(api POST /sites -d "$(jq -n --arg d "$COMPOSE_DOMAIN" '{domain: $d, runtime: "proxy", proxy_port: 18110}')" | jq -r .id)
sleep 3
api GET /apps | jq '.[] | select(.name | startswith("dockpanel-compose-adhoc-myapp-")) | {name, status, image, port}'
curl -sS -o /dev/null -D - --max-time 15 --resolve "$COMPOSE_DOMAIN:80:$SERVER_IP" "http://$COMPOSE_DOMAIN/" | grep -iE '^(HTTP|server)'
```

### Read the logs

```bash
WEB_ID=$(api GET /apps | jq -r '.[] | select(.name == "dockpanel-compose-adhoc-myapp-web") | .container_id')
api GET "/apps/$WEB_ID/logs" | jq -r .logs | tail -n 5
```

### Update

Redeploying without deleting first fails: each service returns `status: failed` with a name conflict, while the old version keeps running. `PUT /apps/{id}/image` and `PUT /apps/{id}/env` can change one service on its own: it comes back on the same networks.

The reliable method is to delete the containers, then redeploy. Named volumes are kept. The service is down during the operation.

```bash
sed -i 's/nginx:1.26-alpine/nginx:1.27-alpine/; s/APP_VERSION: "1"/APP_VERSION: "2"/' /tmp/myapp.yml
jq -Rs '{yaml: .}' < /tmp/myapp.yml | api POST /apps/compose/validate -d @- | jq -e .valid
for id in $(api GET /apps | jq -r '.[] | select(.name | startswith("dockpanel-compose-adhoc-myapp-")) | .container_id'); do
  api DELETE "/apps/$id"
done
jq -Rs '{yaml: .}' < /tmp/myapp.yml | api POST /apps/compose/deploy -d @- > /tmp/myapp-deploy.json
jq -e 'all(.services[]; .status == "running")' /tmp/myapp-deploy.json
sleep 3
api GET /apps | jq -r '.[] | select(.name == "dockpanel-compose-adhoc-myapp-web") | .image'
curl -sS -o /dev/null --max-time 15 --resolve "$COMPOSE_DOMAIN:80:$SERVER_IP" -w "$COMPOSE_DOMAIN -> %{http_code}\n" "http://$COMPOSE_DOMAIN/"
```

Expected result: `nginx:1.27-alpine` and a `200` code.

### Delete

```bash
api DELETE "/sites/$COMPOSE_SITE_ID"
for id in $(api GET /apps | jq -r '.[] | select(.name | startswith("dockpanel-compose-adhoc-myapp-")) | .container_id'); do
  api DELETE "/apps/$id"
done
api GET /apps | jq '[.[] | select(.name | startswith("dockpanel-compose-adhoc-myapp-"))] | length'
```

The last call must print `0`. **The volume stays on the server**: the API does not delete it. To erase the data permanently, an administrator runs `sudo docker volume rm adhoc_myapp-data` on the server.

## 10. Deploy from a Git repository

### Check for open incidents

A `major` or `critical` incident declared by a person refuses a Git deployment with a `409`. An incident opened by a monitor only holds back automatic deployments of the same application. If this list is not empty, stop and tell a human: an incident that you did not cause may point to a real outage.

```bash
api GET /incidents | jq '[.[] | select(.status != "resolved" and .status != "postmortem")
  | select(.severity == "major" or .severity == "critical") | {id, severity, title}]'
```

### Create the deployment

The panel assigns a local port between 7000 and 7999, always bound to `127.0.0.1`. The repository must be reachable from the Internet: private addresses and `file://` are refused. For a private repository, use an SSH URL and `POST /git-deploys/{id}/keygen`.

**A `Dockerfile` in the repository is always used.** Without one, Nixpacks detects the language and builds the image. The environment variables are then built into the image too, so do not put secrets in them.

You can change the branch or the URL later with `PUT`: the next deployment follows it.

```bash
export GIT_REPO="${GIT_REPO:-https://github.com/your-account/your-app.git}"
export GIT_BRANCH="${GIT_BRANCH:-main}"
export GIT_CONTEXT="${GIT_CONTEXT:-.}"
export GIT_PORT="${GIT_PORT:-3000}"
export GIT_DOMAIN="${GIT_DOMAIN:-git.example.com}"

GIT_ID=$(api POST /git-deploys -d "$(jq -n --arg r "$GIT_REPO" --arg b "$GIT_BRANCH" --arg c "$GIT_CONTEXT" \
  --argjson p "$GIT_PORT" --arg d "$GIT_DOMAIN" '{
    name: "myapp-git", repo_url: $r, branch: $b, build_context: $c, dockerfile: "Dockerfile",
    container_port: $p, domain: $d, tls_mode: "none", memory_mb: 256,
    env_vars: {APP_MODE: "production"}}')" | jq -r .id)
echo "GIT_ID=$GIT_ID"
```

Expected response: `HTTP 201` and the `pending` status. Set `tls_mode` to `acme` with `ssl_email` to get a certificate, once the DNS is in place.

### Deploy

`HTTP 202` means that the deployment has started. The log closes at the end. Then check `status`.

```bash
git_deploy() {
  local deploy_id
  deploy_id=$(api POST "/git-deploys/$GIT_ID/deploy" | jq -r .deploy_id)
  curl -sSN --max-time 600 ${PANEL_CURL_OPTS:-} "$PANEL_URL/api/git-deploys/deploy/$deploy_id/log" \
    -H "Authorization: Bearer $DP_KEY" | grep '^data:' | tail -n 4
  sleep 3
  api GET "/git-deploys/$GIT_ID" | jq '{status, last_commit, image_tag, build_method}'
}
git_deploy
curl -sS -o /dev/null --max-time 15 --resolve "$GIT_DOMAIN:80:$SERVER_IP" -w "$GIT_DOMAIN -> %{http_code}\n" "http://$GIT_DOMAIN/"
api GET "/git-deploys/$GIT_ID/logs" | jq -r .logs | tail -n 3
```

Expected result: `status` is `running`, `build_method` is `dockerfile` and the code is `200`.

### Deploy a new version

Push your commit to the branch first, then start the deployment again. If it fails, the old version keeps serving and `status` becomes `failed`.

```bash
# GIT_V2: a new commit has just been pushed to the branch
git_deploy
```

### Read the history

```bash
api GET "/git-deploys/$GIT_ID/history" | jq '[.[] | {id, commit_hash, status, triggered_by, image_tag}]'
```

### Roll back to the previous version

The rollback starts the image that was already built, without cloning or rebuilding. It takes the ID of a `success` entry in the history. **It does not restore the environment variables**: the old image starts with the current configuration.

```bash
TARGET=$(api GET "/git-deploys/$GIT_ID/history" | jq -c '[.[] | select(.status == "success")][1]')
ROLLBACK_ID=$(api POST "/git-deploys/$GIT_ID/rollback/$(jq -r .id <<< "$TARGET")" | jq -r .deploy_id)
curl -sSN --max-time 170 ${PANEL_CURL_OPTS:-} "$PANEL_URL/api/git-deploys/deploy/$ROLLBACK_ID/log" \
  -H "Authorization: Bearer $DP_KEY" | grep '^data:' | tail -n 2
sleep 3
echo "expected commit: $(jq -r .commit_hash <<< "$TARGET")"
api GET "/git-deploys/$GIT_ID" | jq '{status, last_commit, image_tag}'
curl -sS -o /dev/null --max-time 15 --resolve "$GIT_DOMAIN:80:$SERVER_IP" -w "$GIT_DOMAIN -> %{http_code}\n" "http://$GIT_DOMAIN/"
```

`last_commit` must match the expected commit.

### Delete

Deletion removes the container, the vhost and the cloned repository, but **leaves the Docker images**. Delete them afterwards to free disk space.

```bash
api GET "/git-deploys/$GIT_ID" | jq -r .name
api DELETE "/git-deploys/$GIT_ID"
for image in $(api GET /apps/images | jq -r '.images[] | select(.repository == "dockpanel-git-myapp-git") | "\(.repository):\(.tag)"'); do
  api DELETE "/apps/images/$image"
done
api GET /apps/images | jq '[.images[] | select(.repository == "dockpanel-git-myapp-git")] | length'
```

## 11. Possible errors

An error body has the form `{"error": "message"}`. Read the message: it usually tells you how to fix the problem.

| Code | Message or case | What to do | Status |
|---|---|---|---|
| 400 | `proxy_port is required for proxy runtime` | Add `proxy_port` | observed |
| 400 | `proxy_port must be between 1024 and 65535...` | Choose an allowed port | observed |
| 400 | `Invalid domain` | Correct the domain name | observed |
| 400 | `Custom nginx config contains dangerous directive` | Remove the refused directive | observed |
| 400 | `Max upload must be between 1 and 10240 MB` | Correct the value | observed |
| 400 | `'proxy_streaming' must be a boolean` | Send `true` or `false` | observed |
| 400 | `www.<domain> is not served by this site: add it as an alias first` | Add the alias, then try again | observed |
| 400 | `this certificate is for <other>, not <domain>` | Upload the right certificate | observed |
| 400 | `Invalid redirect source...` or `Invalid redirect target...` | Source as `/...`, target as a path or `http(s)` | observed |
| 400 | `Type must be 301 or 302` | Correct `redirect_type` | observed |
| 400 | `Invalid app name`, `memory_mb must be between 4 and 65536` | Correct the field | observed |
| 400 | `Invalid container ID` | Use `container_id`, not the name | observed |
| 200 | Compose: `valid: false` with `Invalid YAML` or `No 'services' key found` | Correct the file | observed |
| 201 | Compose: `status: failed` and `The container name ... is already in use` | Delete the containers, then redeploy | observed |
| 400 | `Compose: privileged mode is not allowed` | Remove `privileged` | observed |
| 400 | `Compose: host namespace sharing is not allowed` | Remove `network_mode`, `pid` or `ipc: host` | observed |
| 400 | `Compose: dangerous capability not allowed` | Remove the capability from `cap_add` | observed |
| 400 | `Compose: Docker socket mount is not allowed` or `sensitive host path mount is not allowed` | Use a named volume | observed |
| 400 | `Compose: host device passthrough is not allowed` or `disabling security profiles is not allowed` | Remove `devices` or `security_opt` | observed |
| 400 | `No deployable services found` | Give each service an `image:`. `build:` is not supported | observed |
| 400 | `Missing 'yaml' field` | Send `{"yaml": "..."}` | observed |
| 400 | `Invalid deploy name`, `Repository URL is required` | Correct the field | observed |
| 400 | `Invalid repository URL: Host points to a private/internal address` | Use a repository reachable from the Internet | observed |
| 400 | `Repository URL must use https, http, ssh, or git@host:path` | Correct the protocol | observed |
| 400 | `Invalid volume path` | Give an absolute path inside the container | observed |
| 404 | `Git deploy not found`, `History entry not found` | Read the list or the history again | observed |
| 409 | `A deploy with this name already exists` | Choose another name | observed |
| 409 | `Deploy already in progress` | Wait for the current deployment to finish | observed |
| 409 | `Deploy blocked: active critical/major incident in progress` | Read `GET /api/incidents`. Close an incident only if you caused it or with the agreement of a human | observed |
| 401 | `Invalid or expired token` | The key is wrong or revoked: ask for a new one | observed |
| 401 | `Authentication required` | Add the `Authorization` header | observed |
| 403 | `Not a dockpanel-managed container` | The container is missing or not managed by the panel: read `GET /apps` again | observed |
| 403 | `Admin only` | The key does not belong to an administrator | from the code |
| 404 | `Site not found` | Read the list again, the site may have been deleted | observed |
| 409 | `Domain already in use by a site` | Choose another domain or use the existing site | observed |
| 409 | `SSL is already enabled` | Nothing to do, or upload a replacement certificate | observed |
| 409 | `No free port is left between 5000 and 5999` | Free a port (Node and Python sites) | from the code |
| 412 | `No DNS record was found for <domain>` | Create the DNS record, then try again | observed |
| 412 | Application prerequisites not met | Read `GET /apps/preflight` | from the code |
| 413 | Request body too large on the site | Increase `max_upload_mb` | observed |
| 422 | `A certificate for <domain> could not be issued` | Check the DNS and port 80, do not retry in a loop | from the code |
| 429 | `Site creation rate limit` or `max 10 SSL certificates per hour` | Wait, do not retry immediately | from the code |
| 502 | Agent unreachable or internal agent error | Check the agent service on the server | from the code |
| 503 | `System is in lockdown mode` | The panel is locked: tell an administrator | from the code |

## 12. Final checklist

- [ ] `GET /sites/{id}` shows `status: active`, `enabled: true` and the options you want.
- [ ] The site returns `200` over HTTPS and the certificate is validated without `-k`.
- [ ] HTTP and each alias redirect with a `301` to the canonical domain.
- [ ] The security headers are present.
- [ ] The application receives the right client IP, and WebSockets work if it uses them.
- [ ] Every Docker application is `running` and responds on its domain.
- [ ] Each compose service is `running` in the deployment response, and its port is bound to `127.0.0.1`.
- [ ] A Git deployment shows `status: running` and the expected commit in `last_commit`.
- [ ] No test monitor or test incident is left open.
