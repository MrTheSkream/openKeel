# Contributing

Bug reports, ideas and changes are welcome. For a security problem, do not open an issue: follow [SECURITY.md](SECURITY.md).

## What is where

```
panel/
  agent/      Rust. Runs as root on each server: Docker, nginx, certificates, files, terminal
  backend/    Rust. The API: accounts, database, schedules, several servers
  cli/        Rust. The `dockpanel` command
  mcp/        Rust. Read-only MCP server
  frontend/   React 19, TypeScript, Tailwind 4
docs/         Guides and references
scripts/      Install, update, uninstall, release
tests/        Shell suites (see below)
```

## Build it

You need Rust 1.94 or newer, Node.js 22, Docker, and `build-essential cmake pkg-config`.

```bash
git clone https://github.com/MrTheSkream/openKeel.git
cd openKeel

docker run -d --name openkeel-db -p 127.0.0.1:5450:5432 \
  -e POSTGRES_USER=dockpanel -e POSTGRES_PASSWORD=dockpanel -e POSTGRES_DB=dockpanel postgres:16

sudo mkdir -p /etc/dockpanel
sudo tee /etc/dockpanel/api.env >/dev/null <<EOF
DATABASE_URL=postgresql://dockpanel:dockpanel@127.0.0.1:5450/dockpanel
JWT_SECRET=$(openssl rand -hex 32)
AGENT_SOCKET=/var/run/dockpanel/agent.sock
AGENT_TOKEN=$(uuidgen)
LISTEN_ADDR=127.0.0.1:3080
EOF

cargo build --release --manifest-path panel/agent/Cargo.toml
cargo build --release --manifest-path panel/backend/Cargo.toml
cd panel/frontend && npm ci && npm run dev
```

The agent changes the machine it runs on: nginx, the firewall, packages. Use a virtual machine, not your computer. The development server sends `/api` to `127.0.0.1:3080`.

## Test it

```bash
cargo test --manifest-path panel/agent/Cargo.toml      # and backend, cli, mcp
cd panel/frontend && npm run build
bash tests/run.sh                                      # the shell suites that need no server
```

`tests/run.sh` reads the source and runs the scripts on temporary folders. Suites that need a real panel are left out, as are the ones listed in `tests/known-stale.txt`: they describe code that has moved since and wait to be rewritten.

Some tests change file owners and need root. Run them in a container, as `.github/workflows/checks.yml` does.

GitHub runs all of this on every push.

The [online demo](https://mrtheskream.github.io/openKeel/) is the same interface with a server that lives in the page (`panel/frontend/src/demo`). When a page asks the API for something new, add the answer there: `npm run build:demo && npm run check:demo` opens every page and names what is missing.

## Rules worth knowing

- **Never edit a migration that was released.** Their checksums are verified at startup, and a changed file stops the panel. Add a new one.
- **Keep the names on the server.** `dockpanel` in paths, services and commands, `cyberhunter` in a few file names and backup archives: servers in use depend on them.
- Run `cargo fmt` on what you touch, and keep TypeScript strict.
- One subject per change. Say what it does, why, and how you checked it.
- Interface, comments and documentation are in English, in plain words.

## Report a bug

Give the version, your system, what you did, what happened, and the logs: `journalctl -u dockpanel-api -u dockpanel-agent -n 100`. Remove domains, addresses and keys first.
