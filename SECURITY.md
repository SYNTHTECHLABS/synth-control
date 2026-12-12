# Security — SYNTH.CONTROL

## Threat model

SYNTH.CONTROL can start/stop local processes. It runs on a multi-user-capable Android/Termux device that also runs a browser. Loopback alone is **not** a complete boundary: other local apps and browser pages can reach `127.0.0.1`.

## Safeguards (implemented)

| Risk | Measure |
|---|---|
| Arbitrary command execution | Services only as an **argv list** from the registry, started via `spawn(argv0, args)` **without a shell**. No `bash -lc`, no free-form command field in the UI. |
| CSRF from the browser | Mutating methods (POST/PUT) check the `Origin` header: only `127.0.0.1`/`localhost` on the app's own port. |
| Unauthorized control | Mutating endpoints require a **token** (`X-Synth-Token`), compared timing-safe. The token is generated randomly during setup (24 bytes). |
| Token leak | Token only in `~/.config/synth/control/config.json` with `0600`, outside the web root. Never in logs, never in URLs in the UI (CLI/query only as a fallback). |
| Registry tampering | `PUT /api/v1/services` validates every entry (id pattern, argv type, port range) before writing. |
| Wrong process attribution | Port probe before start; if the port already responds, the service is **not** started but a warning is shown. |
| Global kill | Stop uses the PID recorded in `runtime.json` (`process.kill(pid)`), **never** `pkill -f`. |
| Large request body | Body limit 512 KB. |

## Deliberate limits / open items

- No TLS (pure loopback operation). External access is **not** intended; if ever wanted, it would require pairing/auth/TLS (separate).
- The token lives in the user's browser `localStorage` (convenience). Anyone who can read the device's browser storage sees it — the device is the trust boundary.
- Autostart/boot is opt-in and not enabled here.

## Secrets & publication

- `.gitignore` excludes `config.json`, `*.token`, logs, `runtime.json`, `.env*`.
- Before every release: secret scan including git history/backups. No real services, paths or tokens in demos/screenshots.

## Contact

Security reports: *(add support contact before release).*
