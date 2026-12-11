# SYNTH.CONTROL

**Android Control Center** — verwalte deine lokalen Termux-Dienste, Hintergrundprozesse und Automatisierungen über ein zentrales Dashboard, direkt auf deinem Smartphone. Von hier aus installierst und steuerst du auch die übrigen SYNTH-Tools.

> Teil von **SYNTH.UNIVERSE** · *Build your own mobile infrastructure.*
> Status: **BETA** — auf echtem Gerät (Galaxy Z Fold7, Termux) getestet, Smoke-Test grün.

<p align="center">
  <img src="web/assets/logo.jpg" alt="SYNTH Logo" width="120">
</p>

**Dashboard — zwei Designs per Umschalter:**

| SYNTH-Architekt | Jarvis |
|:---:|:---:|
| ![Architekt-Design](docs/screenshot-architekt.jpg) | ![Jarvis-Design](docs/screenshot-jarvis.jpg) |

## Was es kann

- Lokale Dienste registrieren, **starten / stoppen / neu starten** — über eine klare Weboberfläche.
- **Universe-Launcher:** weitere SYNTH-Tools per Klick installieren, starten, stoppen, entfernen.
- **Live-Status** je Dienst: läuft / gestoppt / *fremder Prozess am Port*.
- **Zwei Designs** per Umschalter: original *SYNTH-Architekt* oder *Jarvis*.
- Reines **Node, keine Abhängigkeiten** — kein `npm install`, läuft sofort in Termux.

## Sicherheit auf einen Blick

- Bindet nur an `127.0.0.1` (nur dein Gerät, nichts geht nach außen).
- Dienste werden als **argv-Liste** gestartet (`spawn`, **keine Shell**) — kein beliebiger Shell-Befehl aus dem Browser.
- Verändernde Aktionen brauchen ein **Zugriffs-Token** (beim Setup erzeugt); Browser-Anfragen mit fremdem Origin werden abgelehnt.
- Stop nutzt die **gemerkte PID** (gezielt), nie ein globales `pkill`.
- Fremder Prozess am selben Port wird erkannt und **nicht** als eigener Dienst übernommen.

Details: [SECURITY.md](SECURITY.md).

---

## Installation auf Android (Schritt für Schritt)

Für Einsteiger gedacht — kein Root, keine Cloud, keine Kosten.

### 1. Termux installieren

Installiere **Termux** von [F-Droid](https://f-droid.org/packages/com.termux/) oder [GitHub Releases](https://github.com/termux/termux-app/releases) (nicht aus dem Play Store — die Version dort ist veraltet).

### 2. Grundpakete einrichten

Termux öffnen und eingeben:

```bash
pkg update && pkg upgrade -y
pkg install -y nodejs git
```

Prüfen, dass Node ≥ 18 da ist:

```bash
node -v
```

### 3. SYNTH.CONTROL holen

```bash
git clone https://github.com/<DEIN-GITHUB-NAME>/synth-control.git
cd synth-control
```

> Solange das Repo **privat** ist, fragt Git nach Login — einmalig `gh auth login` (GitHub CLI) oder ein Personal Access Token. Sobald es öffentlich ist, klappt der Clone ohne Login.

### 4. Installieren und starten

```bash
bash install.sh
synth-control start
```

### 5. Dashboard öffnen

Im Browser auf dem Gerät:

```
http://127.0.0.1:4900/
```

Beim ersten Mal führt dich der **Setup-Wizard** durch Port + optionale Demo-Dienste und zeigt dein **Token** an. Nichts von Hand editieren.

> **Tipp Galaxy Fold:** Das Dashboard ist für faltbare Displays optimiert und passt sich dem aufgeklappten Bildschirm an.

---

## Bedienung

- **Dashboard** `http://127.0.0.1:4900/` — Dienste und Universe-Tools sehen und steuern.
- **CLI** (Notfallzugang, falls das Webinterface aus ist):
  ```bash
  synth-control start|stop|restart|status|doctor|logs
  ```

## Weitere Tools installieren (Universe-Launcher)

Im Dashboard unter **Universe** siehst du den Katalog ([CATALOG.md](CATALOG.md)). Pro Tool gibt es *Installieren / Starten / Stoppen / Entfernen*. CONTROL hat den festen Port **4900**; alle installierbaren Tools laufen in der **49xx-Serie** (4910 +), die du im Bereich **Einstellungen** frei anpassen kannst.

## Update / Deinstallation

```bash
bash update.sh              # sichert Code, ersetzt nur Programm, Rollback bei Fehler
bash uninstall.sh           # entfernt Programm, behält Nutzerdaten
bash uninstall.sh --purge   # entfernt auch Config/Registry
```

Nutzerdaten liegen getrennt vom Programm:
`~/.config/synth/control/` (Config) und `~/.local/share/synth/control/` (Registry, Logs, PIDs).

## Grenzen (ehrlich)

- Autostart über Termux:Boot ist **opt-in** und nicht Teil des MVP-Installers (Android-Doze/Prozesslimits beachten).
- Port-Änderung im Wizard wirkt erst nach `synth-control restart`.
- „Dienst läuft" = eigener PID lebt bzw. Port antwortet; das ist kein Beweis fachlicher Korrektheit des Dienstes.

## Tests

```bash
bash tests/smoke.sh    # isolierte Umgebung: Setup→Token→Start→Status→Stop
```

## Lizenz

[Apache-2.0](LICENSE) — frei nutzbar, veränderbar und weitergebbar, mit ausdrücklichem Patentschutz. Siehe auch [NOTICE](NOTICE).
