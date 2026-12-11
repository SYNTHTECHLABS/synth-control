# SYNTH.UNIVERSE — Katalog (in SYNTH.CONTROL)

**SYNTH.CONTROL ist das Flaggschiff und das Fundament.** Es ist der Launcher: Es installiert, startet, stoppt und entfernt alle Tools des SYNTH.UNIVERSE — und bringt den Katalog gleich mit. „SYNTH.UNIVERSE" ist der Projekt-/Markenname, **kein eigenes Programm und kein eigenes Repo**.

Der Katalog ist die einzige Quelle unter [`universe/catalog.json`](universe/catalog.json) (Schema v2) und wird vom Dashboard direkt gelesen.

## So nutzt man es

1. CONTROL läuft auf dem **festen Port 4900** → Browser `http://127.0.0.1:4900/` → Token einfügen.
2. Tab **🚀 Universe** → Tool wählen → **Installieren** → **Starten** → **Öffnen**.
3. Jedes Tool bekommt einen Port der **49xx-Serie** (Basis + Position, im Tab **⚙️ Einstellungen** frei definierbar, pro Tool überschreibbar).
4. **Entfernen** löscht nur das Programm — Daten/Einstellungen bleiben.

**Design:** Umschalter **SYNTH-Architekt** (Original-Look) ⇄ **Jarvis**.

## Der Katalog (12 Einträge)

| Tool | Port* | Kategorie | Was es macht | Status |
|---|---|---|---|---|
| 🛰️ **SYNTH.CONTROL** | **4900 fix** | Steuerung | Fundament/Launcher: installieren/starten/stoppen/entfernen, Ports, Design | beta |
| 💾 **SYNTH.BACKUP** | 4910 | Betrieb | tar.gz-Backups, SHA256, sicherer Restore ohne Datenverlust | beta |
| ✨ **SYNTH.GEMINI GATEWAY** | 4911 | KI | Sicheres Tor zur Gemini-CLI (read-only Plan-Modus) | beta |
| 🧱 **SYNTH.APPBUILDER** | 4912 | KI | App-Gerüste + APK-Baupläne aus Vorlagen (Signing bleibt lokal) | beta |
| 🔗 **SYNTH.TASKER BRIDGE** | 4913 | Betrieb | Android/Tasker ↔ Universe: Broadcasts, Import-Ordner | beta |
| ❤️‍🩹 **SYNTH.HEALTH** | 4914 | Betrieb | Watchdog über alle Dienste, Alarm via Tasker | beta |
| 💬 **SYNTH.SUBTITLES** | 4915 | Medien | Untertitel/Übersetzung → SRT/VTT | beta |
| 🎬 **SYNTH.MULTI-SHORT** | 4916 | Medien | Aus einem Clip mehrere Shorts planen | beta |
| 🗣️ **SYNTH.VOICE PRO** | 4917 | KI | Text-zu-Sprache mit Job-Queue (keine Keys im Repo) | beta |
| 💳 **SYNTH.PAYPAL SYNC** | 4918 | Business | PayPal ↔ Shopify Abgleich (Demo-Daten, Live confirm-gated) | beta · sensibel |
| ✉️ **SYNTH.MAILER** | 4919 | Business | Vorlagen-Serienmails (Dry-Run; Senden bestätigungspflichtig) | beta · sensibel |
| 🎨 **SYNTH.STUDIO** | 4920 | Medien | Content-Produktion (Assets/Jobs/Pläne, Demo-Inhalte) | beta · sensibel |

*Port = Standard der 49xx-Serie (Basis 4910 + Position). CONTROL bleibt immer 4900.

**Nicht im Store:** GUARD (entfernt) sowie die reinen Konzepte MESH und MOBILE DEVOPS (kein lauffähiger Kern).

## Installation (CLI)

```bash
bash install.sh        # installiert SYNTH.CONTROL
synth-control start    # danach Browser: http://127.0.0.1:4900/
```
