# Changelog — SYNTH.CONTROL

Format: [Keep a Changelog](https://keepachangelog.com/) · SemVer.

## [0.7.0] — 2026-12-25

### Added
- **Your own name in the start animation.** The setup wizard asks for a display name (optional, max. 20 characters); the intro then shows `USR  your.name … FOUND`. It can be changed later under Settings and stays on the device. Without a name the intro shows `operator`.

### Changed
- Catalog and README no longer carry a maturity label; the README says what was tested instead.

## [0.6.0] — 2026-12-25

### Changed
- **New boot intro.** The image-sequence intro (`web/assets/boot/frame-NN`, `web/assets/boot.mp3`) is replaced by the SYNTH cold-start animation from synthtechlabs.com (`web/assets/synth-intro/`, a zero-dependency Web Component): HUD rings, progress and boot log; "Enter" continues with sound; the logo then dissolves into light that flies into the header logo. Still once per browser session, `?boot=1` / `?boot=0`, tap the header logo to replay. Sound now starts only after the tap on "Enter" (no autoplay attempt). Not shown when the system asks for reduced motion.

## [0.5.1] — 2026-12-19

### Fixed
- Installing a tool that was downloaded earlier now refreshes its source first (`git pull --ff-only`), so a repeated Install picks up the latest published version instead of a stale copy.

## [0.5.0] — 2026-12-17

### Changed
- **One-tap install now really installs.** `POST /api/v1/universe/install` downloads the tool's public repository from GitHub (`git clone --depth 1`, argv-only, no shell, `GIT_TERMINAL_PROMPT=0`) into the source folder (default `~/.local/share/synth/sources/`) and runs its `install.sh`. If git or the network is missing, the response still carries the manual command (`needsFetch`) plus the git output. Repo/owner names are validated.
- **Catalog reduced to the 9 tools that have a public repository.** Subtitles, Multi-Short, Voice Pro, Mailer and Studio are removed until they are published. Their ports stay reserved (port = series base + fixed index).
- README: step-by-step setup with screenshots (browser chrome cropped, token blurred); note on reserved ports.
- Remaining German server messages translated (`started`, `Concept app — no installation`, `ERROR:`).

### Added
- `tests/setup-live.sh` regression test (setup must take effect without a restart), run in CI.

### Fixed
- Dashboard wording: theme button "Architekt" → "Architect"; onboarding step 1 no longer says "paste the token above" (the token is already stored in the browser after setup); KPI label "Tools" → "installable tools".
- **CLI printed/checked the wrong port (3030).** `synth-control start|status|doctor` fell back to 3030 before setup. It now uses config port > `SYNTH_CONTROL_PORT` > 4900, like the server. `BLUEPRINT.md` corrected as well.

## [0.4.1] — 2026-12-12

Bug fixes found during a full isolated on-device install test.

### Fixed
- **First-time setup no longer loops.** The server computed `setupMode`/`cfg` once at startup, so after finishing setup the process stayed frozen in setup mode (dashboard unreachable, `/api/v1/health` reported `setup:true` forever) until a restart. Config is now re-read per request.
- **Catalog no longer empty after install.** `install.sh` did not copy the `universe/` directory, so an installed Control had no `catalog.json` ("Catalog empty", "-1 Tools"). `universe/` is now included in the copy step.

### Added
- **Hybrid install.** When an app's bundle is not yet on the device, `POST /api/v1/universe/install` returns the exact `git clone … && bash install.sh` command (`needsFetch: true`), which the dashboard shows and copies to the clipboard — instead of a dead-end "Installer not found". If the bundle is already present, one-tap install runs as before. GitHub owner is read from `catalog.defaults.githubOwner`.

## [0.4.0] — 2026-12-09 — DRAFT/BETA
Curated store, 49xx port series, freely definable ports, install/remove and theme toggle.

### Added
- **Theme matching the productive center** with a **SYNTH-Architect ⇄ Jarvis** toggle (monospace, `#030806`, green glow `#61ff8b`/cyan `#69e5ff`; Jarvis = cyan variant). Three views: 🚀 Universe, 🛰️ Services, ⚙️ Settings.
- **Port model:** CONTROL fixed at 4900; installable apps in the **49xx** series (base 4910 + position). `resolvedPort` = per-app override > series base+index > default.
- **Settings area:** series base and per-tool ports freely definable (`portSeriesBase`, `appPorts` in `GET|POST /api/v1/config`).
- **Port injection at start:** the launcher writes the chosen port into the app config (+ `SYNTH_<SLUG>_PORT`), so each app reliably binds on its 49xx port.
- **Remove & stop:** `POST /api/v1/universe/uninstall` (runs `uninstall.sh` without `--purge` → user data is preserved) and `POST /api/v1/universe/stop`. CONTROL cannot remove/stop itself.
- **Curated catalog (schema v2):** 12 entries. Dropped: GUARD (by request), MESH + MOBILE DEVOPS (pure concepts). Business tools (PAYPAL SYNC, MAILER, STUDIO) as their own category, clearly marked.
- `tests/universe-smoke.sh` extended (12 apps, series/override ports, install/uninstall gates, real uninstall).

### Fixed
- `probePort` returns `{up,…}`: run detection and start idempotency now use `.up` instead of the (always truthy) object.

## [0.3.0] — 2026-12-09 — DRAFT/BETA
Universe launcher: CONTROL becomes a step-by-step installer for the whole SYNTH.UNIVERSE — usable even by non-experts.

### Added
- Embedded Universe catalog (`universe/catalog.json`, 15 apps) as the central manifest source.
- Endpoints `GET /api/v1/universe` (catalog + per-app `installed`/`running`), `POST /api/v1/universe/install {slug}` (Token; runs the bundle's `install.sh` via argv), `POST /api/v1/universe/start {slug}` (Token; starts the installed app CLI, idempotent via port probe).
- `GET|POST /api/v1/config` extended with `universeBase` (installation target) and `universeSource` (bundle source).
- Dashboard fully reworked: two views **🚀 Universe** (store/installer with 4-step onboarding, categories, status badges, install/start/open) and **🛰️ Services** (registry control + bridge).
- Theme toggle (SYNTH ⇄ "Jarvis" look) as preparation for further templates.
- `tests/universe-smoke.sh` (catalog, token gate, real install run against a dummy bundle, start/concept checks).

### Security
- Install/start require token+origin; concept apps are rejected; the installer is invoked as argv `spawn` (not a shell string) with a timeout.

## [0.2.0] — 2026-12-09 — DRAFT/BETA
Bridge connector: automatically find services in the filesystem and adopt them into the registry with a click.

### Added
- Bridge scanner (`src/discover.js`), four detection tiers: `synth-app.yaml` → `service.conf` → `start.sh` → `package.json`. Reads only, runs nothing.
- Endpoints `GET /api/v1/discover`, `POST /api/v1/discover/import`, `GET|POST /api/v1/config` (search folders `discoverRoots`).
- Dashboard section "Bridge · Discover services" with status badges (new/known/port in use) and single or bulk import.
- Setup wizard takes in search folders.
- `tests/bridge-smoke.sh` (fixture → scan → import → real start → double import).

### Security
- Import produces argv start commands (not a shell string) and runs through the same `validateService` check as `PUT /api/v1/services`; import is token-required and always explicit.

## [0.1.0] — 2026-12-09 — DRAFT/BETA
First standalone blueprint build, derived from the productive `~/synth-control` (audit: `03-private-source-audits/synth-control/SOURCE-AUDIT.md`).

### Added
- Dependency-free Node server (`src/control-server.js`), API under `/api/v1/*`.
- Setup wizard (`web/setup.html`) + dashboard (`web/dashboard.html`), mobile-first.
- CLI `synth-control start|stop|restart|status|doctor|logs`.
- Installer/update/uninstall (idempotent, rollback, user data separated).
- Two neutral demo services; smoke test (`tests/smoke.sh`).

### Security
- Service start as argv `spawn` without a shell (replaces the old version's `bash -lc`).
- Token requirement + origin check for mutating endpoints; registry validation.
- Targeted PID stop instead of `pkill`; port-collision detection.

### Removed (compared to the productive state)
- All customer-specific registry entries removed; the delivery contains only neutral demo services.

### Open
- Reboot/resume, port-conflict UI and two-installation tests; autostart (opt-in); license/visibility.
