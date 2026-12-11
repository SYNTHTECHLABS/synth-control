# BLUEPRINT — SYNTH.CONTROL

## Kurz

SYNTH.CONTROL ist ein lokales Control-Center für Android/Termux: eine Registry eigener Dienste plus ein Web-Dashboard zum Starten/Stoppen/Überwachen. Zielgruppe: Menschen, die mehrere Termux-Dienste/Automatisierungen auf dem Smartphone betreiben und eine verständliche Steuerung statt Shell-Jonglage wollen.

## Problem / Nutzen

Wer auf dem Handy mehrere Hintergrunddienste fährt (Pipelines, Watcher, Gateways), verliert schnell den Überblick: Was läuft? Auf welchem Port? Wie neu starten? SYNTH.CONTROL macht das sichtbar und steuerbar — sicher und ohne globale Kill-Kommandos.

## Architektur

```
Browser (127.0.0.1:PORT)
   │  HTTP + Token (mutierend) / Origin-Check
   ▼
control-server.js  (reines Node, kein node_modules)
   ├─ Registry   ~/.local/share/synth/control/registry.json   (Dienst-Definitionen, argv)
   ├─ Runtime    ~/.local/share/synth/control/runtime.json     (PID-Zuordnung)
   ├─ Config     ~/.config/synth/control/config.json           (Port, Bind, Token; 0600)
   └─ spawn(argv) ─► lokale Dienste (detached, Logs in logs/<id>.log)
```

Keine zentrale Runtime nötig. Optional koppelbar mit anderen SYNTH-Apps, aber nicht erforderlich.

## Dienst-Definition (Registry)

```json
{
  "id": "demo-clock",
  "name": "Demo · Clock Service",
  "type": "service",
  "port": 39001,
  "cwd": "~/pfad",
  "start": ["/usr/bin/node", "/pfad/dienst.js"],
  "stop": null,
  "autostart": "manual",
  "risk": "normal",
  "confirm": false,
  "note": "Kurzbeschreibung"
}
```

`start`/`stop` sind **argv-Listen** (kein Shell-String). `confirm: true` erzwingt im UI eine Rückfrage (für produktive/riskante Dienste).

## API

```
GET  /api/v1/health                         # offen; {ok,app,version,setup}
GET  /api/v1/status                          # offen (nur lesend)
GET  /api/v1/services                        # offen (nur lesend) — Registry
PUT  /api/v1/services                        # Token — Registry validiert ersetzen
POST /api/v1/service/:id/(start|stop|restart)# Token
GET  /api/v1/service/:id/log                 # offen (nur lesend) — letzte 200 Zeilen
GET  /api/v1/config                          # offen (nur lesend) — u.a. discoverRoots
POST /api/v1/config                          # Token — discoverRoots setzen
GET  /api/v1/discover                        # offen (nur lesend) — Bridge-Scan {roots,proposals}
POST /api/v1/discover/import                 # Token — {ids:[]} validiert in Registry übernehmen
GET  /api/v1/universe                         # offen (nur lesend) — Katalog + port/installed/running
POST /api/v1/universe/(install|start|stop|uninstall)  # Token — {slug}

POST /api/v1/setup                           # nur im Setup-Modus
```

## Einrichtung

1. `bash install.sh` → kopiert nach `~/synth/apps/synth-control`, verlinkt CLI.
2. `synth-control start`.
3. Browser `http://127.0.0.1:3030/` → Wizard (Port, Demo-Dienste) → Token notieren.
4. Dashboard: Dienste steuern.

## Normalbetrieb (Beispiel)

Demo-Dienst `demo-clock` starten → Status wird `running`, Port 39001 antwortet; stoppen → `stopped`. Eigene Dienste über `PUT /api/v1/services` oder (später) einen Registry-Editor im UI hinzufügen.

## Universe-Launcher (Apps installieren — für Laien)

CONTROL ist der Einstiegspunkt ins SYNTH.UNIVERSE. Die **Universe-Ansicht** zeigt den kuratierten Katalog (`universe/catalog.json`, Schema v2) nach Kategorie, mit 4-Schritt-Onboarding (Token → Tool wählen → Installieren → Starten & Öffnen). Jede Karte zeigt Zustand (**nicht installiert / installiert / läuft**) + Port und bietet *Installieren*, *Starten/Stoppen*, *Öffnen* und *Entfernen*.

**Design:** Umschalter **SYNTH-Architekt** (Default, wie das produktive Center: Monospace, `#030806`, Grün-Glow `#61ff8b`, Cyan-Akzent) ⇄ **Jarvis** (Cyan-Variante). Drei Ansichten: Universe · Dienste · Einstellungen.

**Ports:** CONTROL hat einen **festen** Port (4900). Installierbare Tools liegen in der **49xx-Serie** (Basis + Position). Auflösung: Per-App-Override > `portSeriesBase`+`seriesIndex` > Katalog-Default. Alles im **Einstellungsbereich** frei definierbar.

- `GET /api/v1/universe` — Katalog + je App aufgelöster `port`, `installed`, `running`, plus `portSeriesBase`/`controlPort`.
- `POST /api/v1/universe/install {slug}` (Token) — führt `install.sh` des Bundles unter `universeSource` per argv-`spawn` (Timeout) aus.
- `POST /api/v1/universe/start {slug}` (Token) — schreibt den aufgelösten Port in die App-Config (+ `SYNTH_<SLUG>_PORT`) und startet die App-CLI; idempotent via `probePort().up`.
- `POST /api/v1/universe/stop {slug}` (Token) — stoppt die App-CLI.
- `POST /api/v1/universe/uninstall {slug}` (Token) — `uninstall.sh` **ohne** `--purge` → Programm weg, **Nutzerdaten bleiben**. CONTROL ist gegen Selbst-Stop/-Uninstall gesperrt.
- `GET|POST /api/v1/config` — `universeBase`, `universeSource`, `portSeriesBase`, `appPorts{slug:port}`.

## Bridge-Connector (Dienste entdecken)

Der Bridge-Connector durchsucht konfigurierte Ordner (`discoverRoots`, Standard `~/synth/apps`) und schlägt gefundene Dienste zur Übernahme in die Registry vor. Er **liest nur** und führt nichts aus; der Import ist immer explizit (Token-pflichtig).

Erkennung in vier Stufen (höchste Priorität zuerst):

1. **`synth-app.yaml`** (Manifest) → `id`, `name`, Port, CLI `scripts/synth-<id> start`.
2. **`service.conf`** (`ID/NAME/MODE/ENTRY/PORT/CWD`) → `node <ENTRY>` bzw. Skript.
3. **`start.sh`** → `bash start.sh`.
4. **`package.json`** (`main`) → `node <main>`.

Jeder Vorschlag enthält einen argv-Startbefehl (kein Shell-String), `cwd`, Port und Quelle. Das UI markiert **neu**, **bekannt** und **Port belegt**; der Import validiert jeden Eintrag über dieselbe `validateService`-Prüfung wie `PUT /api/v1/services` und setzt `risk:normal`, `confirm:false`, `note:"Importiert via Bridge (<Quelle>)"`. Suchordner sind im Setup-Wizard und über `POST /api/v1/config` änderbar.

## Autostart / Lifecycle

- Autostart via Termux:Boot ist **opt-in** (nicht Teil des MVP). Hinweis: Android-Doze/Prozesslimits, Wake-Lock nur bewusst.
- Update: `update.sh` (Code-Backup + Rollback bei Syntaxfehler, Nutzerdaten unangetastet).
- Backup/Restore der App-Konfiguration: Config/Registry liegen als einfache JSON-Dateien unter `~/.config` bzw. `~/.local/share` — sichern = kopieren.

## Getestet

- Gerät: Galaxy Z Fold7, Termux, Node (siehe `synth-control doctor`).
- `tests/smoke.sh`: Setup → Token-Pflicht (401 ohne Token) → Start → Status `running` → Port-Probe → Stop → `stopped`. **grün** (2026-12-09).
- `tests/bridge-smoke.sh`: Fixture mit 4 Dienst-Typen → `GET /api/v1/discover` findet alle (Quellen service.conf/start.sh/manifest/package.json) → Import ohne Token = 401 → Import übernimmt 4 → importierter Dienst startet real (Port-Probe) → Doppel-Import übersprungen. **grün** (2026-12-09).
- Noch offen: Reboot/Resume-Verhalten, Zwei-Installationen-Test, Portkonflikt-UI, reale Mehr-Dienste-Last.

## Grenzen

Siehe README §Grenzen und SECURITY.md. Kein externer Zugriff, kein TLS, kein Root.

## Lizenz

`pending`. Vorschlag MIT oder Apache-2.0 (eigener Code ist abhängigkeitsfrei). Entscheidung durch Auftraggeber vor Veröffentlichung; bis dahin keine Weitergabe-Zusage. Branding (Name „SYNTH") separat regeln.
