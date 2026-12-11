# Changelog — SYNTH.CONTROL

Format: [Keep a Changelog](https://keepachangelog.com/) · SemVer.

## [0.4.0] — 2026-12-09 — DRAFT/BETA
Kuratierter Store, 49xx-Portserie, frei definierbare Ports, Install/Entfernen und Design-Umschalter.

### Neu
- **Design wie das produktive Center** mit Umschalter **SYNTH-Architekt ⇄ Jarvis** (Monospace, `#030806`, Grün-Glow `#61ff8b`/Cyan `#69e5ff`; Jarvis = Cyan-Variante). Drei Ansichten: 🚀 Universe, 🛰️ Dienste, ⚙️ Einstellungen.
- **Port-Modell:** CONTROL fest auf 4900; installierbare Apps in der Serie **49xx** (Basis 4910 + Position). `resolvedPort` = Per-App-Override > Serien-Basis+Index > Default.
- **Einstellungsbereich:** Serien-Basis und Ports pro Tool frei definierbar (`portSeriesBase`, `appPorts` in `GET|POST /api/v1/config`).
- **Port-Injektion beim Start:** Launcher schreibt den gewählten Port in die App-Config (+ `SYNTH_<SLUG>_PORT`), damit jede App verbindlich auf ihrem 49xx-Port bindet.
- **Entfernen & Stoppen:** `POST /api/v1/universe/uninstall` (führt `uninstall.sh` ohne `--purge` aus → Nutzerdaten bleiben erhalten) und `POST /api/v1/universe/stop`. CONTROL kann sich nicht selbst entfernen/stoppen.
- **Katalog kuratiert (Schema v2):** 12 Einträge. Raus: GUARD (Wunsch), MESH + MOBILE DEVOPS (reine Konzepte). Business-Tools (PAYPAL SYNC, MAILER, STUDIO) als eigene Kategorie, klar gekennzeichnet.
- `tests/universe-smoke.sh` erweitert (12 Apps, Serien-/Override-Ports, Install-/Uninstall-Gates, echter Uninstall).

### Behoben
- `probePort` liefert `{up,…}`: Lauf-Erkennung und Start-Idempotenz nutzen jetzt `.up` statt des (immer truthy) Objekts.

## [0.3.0] — 2026-12-09 — DRAFT/BETA
Universe-Launcher: CONTROL wird zum Schritt-für-Schritt-Installer für das ganze SYNTH.UNIVERSE — auch für Laien bedienbar.

### Neu
- Eingebetteter Universe-Katalog (`universe/catalog.json`, 15 Apps) als zentrale Manifest-Quelle.
- Endpunkte `GET /api/v1/universe` (Katalog + je App `installed`/`running`), `POST /api/v1/universe/install {slug}` (Token; führt das Bundle-`install.sh` per argv aus), `POST /api/v1/universe/start {slug}` (Token; startet die installierte App-CLI, idempotent via Port-Probe).
- `GET|POST /api/v1/config` um `universeBase` (Installationsziel) und `universeSource` (Bundle-Quelle) erweitert.
- Dashboard komplett überarbeitet: zwei Ansichten **🚀 Universe** (Store/Installer mit 4-Schritt-Onboarding, Kategorien, Status-Badges, Installieren/Starten/Öffnen) und **🛰️ Dienste** (Registry-Steuerung + Bridge).
- Theme-Umschalter (SYNTH ⇄ „Jarvis"-Look) als Vorbereitung für weitere Templates.
- `tests/universe-smoke.sh` (Katalog, Token-Gate, echter Install-Lauf gegen Dummy-Bundle, Start-/Konzept-Checks).

### Sicherheit
- Install/Start sind Token+Origin-pflichtig; Konzept-Apps werden abgelehnt; Installer-Aufruf als argv-`spawn` (kein Shell-String) mit Timeout.

## [0.2.0] — 2026-12-09 — DRAFT/BETA
Bridge-Connector: Dienste im Dateisystem automatisch finden und per Klick in die Registry übernehmen.

### Neu
- Bridge-Scanner (`src/discover.js`), vier Erkennungsstufen: `synth-app.yaml` → `service.conf` → `start.sh` → `package.json`. Liest nur, führt nichts aus.
- Endpunkte `GET /api/v1/discover`, `POST /api/v1/discover/import`, `GET|POST /api/v1/config` (Suchordner `discoverRoots`).
- Dashboard-Abschnitt „Bridge · Dienste entdecken" mit Status-Badges (neu/bekannt/Port belegt) und Einzel- bzw. Sammel-Import.
- Setup-Wizard nimmt Suchordner auf.
- `tests/bridge-smoke.sh` (Fixture → Scan → Import → realer Start → Doppel-Import).

### Sicherheit
- Import erzeugt argv-Startbefehle (kein Shell-String) und läuft durch dieselbe `validateService`-Prüfung wie `PUT /api/v1/services`; Import ist Token-pflichtig und immer explizit.

## [0.1.0] — 2026-12-09 — DRAFT/BETA
Erster eigenständiger Blueprint-Build, abgeleitet aus dem produktiven `~/synth-control` (Audit: `03-private-source-audits/synth-control/SOURCE-AUDIT.md`).

### Neu
- Abhängigkeitsfreier Node-Server (`src/control-server.js`), API unter `/api/v1/*`.
- Setup-Wizard (`web/setup.html`) + Dashboard (`web/dashboard.html`), mobil-first.
- CLI `synth-control start|stop|restart|status|doctor|logs`.
- Installer/Update/Uninstall (idempotent, Rollback, Nutzerdaten getrennt).
- Zwei neutrale Demo-Dienste; Smoke-Test (`tests/smoke.sh`).

### Sicherheit
- Dienststart als argv-`spawn` ohne Shell (ersetzt `bash -lc` der Altversion).
- Token-Pflicht + Origin-Check für mutierende Endpunkte; Registry-Validierung.
- Gezieltes PID-Stop statt `pkill`; Port-Kollisionserkennung.

### Entfernt (gegenüber Produktivstand)
- Alle kundenspezifischen Registry-Einträge entfernt; Auslieferung enthält nur neutrale Demo-Dienste.

### Offen
- Reboot/Resume-, Portkonflikt-UI- und Zwei-Installationen-Tests; Autostart (opt-in); Lizenz/Sichtbarkeit.
