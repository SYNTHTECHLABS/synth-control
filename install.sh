#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — Installer (idempotent, Termux/Android)
# Installiert nach ~/synth/apps/synth-control und verlinkt die CLI.
# Keine globalen Paket-Upgrades, kein Root, keine Remote-Pipe-in-Shell.
set -Eeuo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${SYNTH_CONTROL_APP_DIR:-$HOME/synth/apps/synth-control}"
BIN_DIR="$HOME/.local/bin"
START=0
[ "${1:-}" = "--start" ] && START=1

say(){ printf '  %s\n' "$*"; }
echo "============================================================"
echo " SYNTH.CONTROL · Installation"
echo "============================================================"

# 1) Voraussetzungen
command -v node >/dev/null 2>&1 || { echo "FEHLER: node nicht gefunden. In Termux: pkg install nodejs"; exit 1; }
say "node    : $(node -v)"
case "$(uname -o 2>/dev/null)-$PREFIX" in
  *com.termux*) say "umgebung: Termux erkannt";;
  *) say "umgebung: WARNUNG — kein Termux erkannt, fahre dennoch fort";;
esac

# 2) Speicher prüfen (weich)
AVAIL=$(df -k "$HOME" 2>/dev/null | awk 'NR==2{print $4}')
if [ -n "${AVAIL:-}" ] && [ "$AVAIL" -lt 20480 ]; then say "WARNUNG: wenig freier Speicher (<20MB)"; fi

# 3) Dateien kopieren (idempotent)
mkdir -p "$APP_DIR"
for d in src web demo scripts tests docs; do
  [ -d "$SRC/$d" ] || continue
  mkdir -p "$APP_DIR/$d"
  cp -R "$SRC/$d/." "$APP_DIR/$d/"
done
for f in synth-app.yaml config.example.json README.md BLUEPRINT.md SECURITY.md CHANGELOG.md THIRD_PARTY_NOTICES.md; do
  [ -f "$SRC/$f" ] && cp "$SRC/$f" "$APP_DIR/"
done
chmod +x "$APP_DIR/scripts/synth-control" 2>/dev/null || true
say "installiert: $APP_DIR"

# 4) CLI verlinken
mkdir -p "$BIN_DIR"
ln -sf "$APP_DIR/scripts/synth-control" "$BIN_DIR/synth-control"
say "CLI     : $BIN_DIR/synth-control"
case ":$PATH:" in *":$BIN_DIR:"*) :;; *) say "HINWEIS: $BIN_DIR ist nicht im PATH. Ergänze es in ~/.bashrc";; esac

# 5) Syntax-Check
node -e "require('$APP_DIR/src/control-server.js')" >/dev/null 2>&1 && say "syntax  : OK" || { echo "FEHLER: Server-Syntax"; exit 1; }

echo "------------------------------------------------------------"
if [ "$START" = 1 ]; then
  "$APP_DIR/scripts/synth-control" start
else
  echo " Nächste Schritte:"
  echo "   synth-control start      # Dienst starten"
  echo "   Browser: http://127.0.0.1:4900/   (Ersteinrichtung)"
fi
echo "============================================================"
