# Security — SYNTH.CONTROL

## Bedrohungsmodell

SYNTH.CONTROL kann lokale Prozesse starten/stoppen. Es läuft auf einem Mehrbenutzer-fähigen Android/Termux-Gerät, auf dem auch ein Browser läuft. Loopback allein ist **keine** vollständige Grenze: andere lokale Apps und Browser-Seiten können `127.0.0.1` erreichen.

## Schutzmaßnahmen (implementiert)

| Risiko | Maßnahme |
|---|---|
| Beliebige Befehlsausführung | Dienste nur als **argv-Liste** aus der Registry, Start via `spawn(argv0, args)` **ohne Shell**. Kein `bash -lc`, kein freies Command-Feld in der UI. |
| CSRF aus dem Browser | Verändernde Methoden (POST/PUT) prüfen den `Origin`-Header: nur `127.0.0.1`/`localhost` auf dem eigenen Port. |
| Unbefugte Steuerung | Mutierende Endpunkte erfordern ein **Token** (`X-Synth-Token`), timing-safe verglichen. Token wird beim Setup zufällig erzeugt (24 Bytes). |
| Token-Leak | Token nur in `~/.config/synth/control/config.json` mit `0600`, außerhalb des Webroots. Nie in Logs, nie in URLs in der UI (nur CLI/Query als Fallback). |
| Registry-Manipulation | `PUT /api/v1/services` validiert jeden Eintrag (id-Muster, argv-Typ, Portbereich) vor dem Schreiben. |
| Falsche Prozesszuordnung | Vor Start Port-Probe; antwortet der Port bereits, wird **nicht** gestartet, sondern gewarnt. |
| Globaler Kill | Stop nutzt die in `runtime.json` gemerkte PID (`process.kill(pid)`), **nie** `pkill -f`. |
| Großer Request-Body | Body-Limit 512 KB. |

## Bewusste Grenzen / offen

- Kein TLS (reiner Loopback-Betrieb). Externer Zugriff ist **nicht** vorgesehen; falls je gewünscht, braucht es Pairing/Auth/TLS (separat).
- Token liegt im Browser-`localStorage` des Nutzers (Komfort). Wer den Browserspeicher des Geräts lesen kann, sieht es — das Gerät ist die Vertrauensgrenze.
- Autostart/Boot ist opt-in und hier nicht aktiviert.

## Secrets & Veröffentlichung

- `.gitignore` schließt `config.json`, `*.token`, Logs, `runtime.json`, `.env*` aus.
- Vor jedem Release: Secret-Scan inkl. Git-Historie/Backups. Keine echten Dienste, Pfade oder Tokens in Demos/Screenshots.

## Kontakt

Sicherheitshinweise: *(Support-Kontakt vor Release eintragen).*
