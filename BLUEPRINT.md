# BLUEPRINT — SYNTH.CONTROL

## In brief

SYNTH.CONTROL is a local control center for Android/Termux: a registry of your own services plus a web dashboard to start/stop/monitor them. Target audience: people who run several Termux services/automations on their smartphone and want understandable control instead of shell juggling.

## Problem / benefit

Anyone running several background services on their phone (pipelines, watchers, gateways) quickly loses track: What is running? On which port? How to restart it? SYNTH.CONTROL makes this visible and controllable — safely and without global kill commands.

## Architecture

```
Browser (127.0.0.1:PORT)
   │  HTTP + token (mutating) / origin check
   ▼
control-server.js  (pure Node, no node_modules)
   ├─ Registry   ~/.local/share/synth/control/registry.json   (service definitions, argv)
   ├─ Runtime    ~/.local/share/synth/control/runtime.json     (PID mapping)
   ├─ Config     ~/.config/synth/control/config.json           (port, bind, token; 0600)
   └─ spawn(argv) ─► local services (detached, logs in logs/<id>.log)
```

No central runtime required. Optionally couplable with other SYNTH apps, but not required.

## Service definition (registry)

```json
{
  "id": "demo-clock",
  "name": "Demo · Clock Service",
  "type": "service",
  "port": 39001,
  "cwd": "~/path",
  "start": ["/usr/bin/node", "/path/service.js"],
  "stop": null,
  "autostart": "manual",
  "risk": "normal",
  "confirm": false,
  "note": "Short description"
}
```

`start`/`stop` are **argv lists** (not a shell string). `confirm: true` forces a confirmation prompt in the UI (for productive/risky services).

## API

```
GET  /api/v1/health                         # open; {ok,app,version,setup}
GET  /api/v1/status                          # open (read-only)
GET  /api/v1/services                        # open (read-only) — registry
PUT  /api/v1/services                        # Token — replace registry, validated
POST /api/v1/service/:id/(start|stop|restart)# Token
GET  /api/v1/service/:id/log                 # open (read-only) — last 200 lines
GET  /api/v1/config                          # open (read-only) — incl. discoverRoots
POST /api/v1/config                          # Token — set discoverRoots
GET  /api/v1/discover                        # open (read-only) — bridge scan {roots,proposals}
POST /api/v1/discover/import                 # Token — adopt {ids:[]} into registry, validated
GET  /api/v1/universe                         # open (read-only) — catalog + port/installed/running
POST /api/v1/universe/(install|start|stop|uninstall)  # Token — {slug}

POST /api/v1/setup                           # setup mode only
```

## Setup

1. `bash install.sh` → copies to `~/synth/apps/synth-control`, links the CLI.
2. `synth-control start`.
3. Browser `http://127.0.0.1:4900/` → wizard (port, demo services) → note the token.
4. Dashboard: control services.

## Normal operation (example)

Start the demo service `demo-clock` → status becomes `running`, port 39001 responds; stop it → `stopped`. Add your own services via `PUT /api/v1/services` or (later) a registry editor in the UI.

## Universe launcher (installing apps — for non-experts)

CONTROL is the entry point into the SYNTH.UNIVERSE. The **Universe view** shows the curated catalog (`universe/catalog.json`, schema v2) by category, with a 4-step onboarding (token → pick tool → install → start & open). Each card shows state (**not installed / installed / running**) + port and offers *Install*, *Start/Stop*, *Open* and *Remove*.

**Theme:** toggle **SYNTH-Architect** (default, like the productive center: monospace, `#030806`, green glow `#61ff8b`, cyan accent) ⇄ **Jarvis** (cyan variant). Three views: Universe · Services · Settings.

**Ports:** CONTROL has a **fixed** port (4900). Installable tools live in the **49xx series** (base + position). Resolution: per-app override > `portSeriesBase`+`seriesIndex` > catalog default. Everything freely definable in the **Settings** area.

- `GET /api/v1/universe` — catalog + per-app resolved `port`, `installed`, `running`, plus `portSeriesBase`/`controlPort`.
- `POST /api/v1/universe/install {slug}` (Token) — runs the bundle's `install.sh` under `universeSource` via argv `spawn` (timeout).
- `POST /api/v1/universe/start {slug}` (Token) — writes the resolved port into the app config (+ `SYNTH_<SLUG>_PORT`) and starts the app CLI; idempotent via `probePort().up`.
- `POST /api/v1/universe/stop {slug}` (Token) — stops the app CLI.
- `POST /api/v1/universe/uninstall {slug}` (Token) — `uninstall.sh` **without** `--purge` → program gone, **user data stays**. CONTROL is locked against self-stop/self-uninstall.
- `GET|POST /api/v1/config` — `universeBase`, `universeSource`, `portSeriesBase`, `appPorts{slug:port}`.

## Bridge connector (discovering services)

The bridge connector scans configured folders (`discoverRoots`, default `~/synth/apps`) and proposes discovered services for adoption into the registry. It **reads only** and runs nothing; the import is always explicit (token-required).

Detection in four tiers (highest priority first):

1. **`synth-app.yaml`** (manifest) → `id`, `name`, port, CLI `scripts/synth-<id> start`.
2. **`service.conf`** (`ID/NAME/MODE/ENTRY/PORT/CWD`) → `node <ENTRY>` or script.
3. **`start.sh`** → `bash start.sh`.
4. **`package.json`** (`main`) → `node <main>`.

Each proposal contains an argv start command (not a shell string), `cwd`, port and source. The UI marks **new**, **known** and **port in use**; the import validates each entry through the same `validateService` check as `PUT /api/v1/services` and sets `risk:normal`, `confirm:false`, `note:"Imported via bridge (<source>)"`. Search folders are changeable in the setup wizard and via `POST /api/v1/config`.

## Autostart / lifecycle

- Autostart via Termux:Boot is **opt-in** (not part of the installer). Note: Android Doze/process limits, wake-lock only deliberately.
- Update: `update.sh` (code backup + rollback on syntax error, user data untouched).
- Backup/restore of the app configuration: config/registry are plain JSON files under `~/.config` and `~/.local/share` — back up = copy.

## Tested

- Device: Galaxy Z Fold7, Termux, Node (see `synth-control doctor`).
- `tests/smoke.sh`: setup → token requirement (401 without token) → start → status `running` → port probe → stop → `stopped`. **green** (2026-12-09).
- `tests/bridge-smoke.sh`: fixture with 4 service types → `GET /api/v1/discover` finds all (sources service.conf/start.sh/manifest/package.json) → import without token = 401 → import adopts 4 → imported service starts for real (port probe) → double import skipped. **green** (2026-12-09).
- Still open: reboot/resume behavior, two-installation test, port-conflict UI, real multi-service load.

## Limits

See README §Limits and SECURITY.md. No external access, no TLS, no root.

## License

`pending`. Proposal MIT or Apache-2.0 (own code is dependency-free). Decision by the client before publication; until then no redistribution commitment. Branding (the name "SYNTH") to be handled separately.
