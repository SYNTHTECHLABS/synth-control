#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — Update (sichert Config/Registry, ersetzt nur Programmcode, rückrollbar)
set -Eeuo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${SYNTH_CONTROL_APP_DIR:-$HOME/synth/apps/synth-control}"
DATA_DIR="${SYNTH_CONTROL_DATA_DIR:-$HOME/.local/share/synth/control}"
TS="$(date +%Y%m%d-%H%M%S)"

[ -d "$APP_DIR" ] || { echo "Nicht installiert. Nutze install.sh"; exit 1; }

# 1) Backup des bisherigen Codes (Nutzerdaten liegen separat in DATA_DIR/CONFIG_DIR und werden nicht angefasst)
BK="$APP_DIR/../synth-control.backup-$TS"
cp -R "$APP_DIR" "$BK"
echo "Backup: $BK"

# 2) War der Dienst aktiv?
WAS_RUNNING=0
"$APP_DIR/scripts/synth-control" status 2>/dev/null | grep -q RUNNING && { WAS_RUNNING=1; "$APP_DIR/scripts/synth-control" stop; }

# 3) Nur Programmverzeichnisse ersetzen
for d in src web demo scripts tests docs; do
  [ -d "$SRC/$d" ] || continue
  rm -rf "$APP_DIR/$d"; mkdir -p "$APP_DIR/$d"; cp -R "$SRC/$d/." "$APP_DIR/$d/"
done
for f in synth-app.yaml config.example.json README.md BLUEPRINT.md SECURITY.md CHANGELOG.md THIRD_PARTY_NOTICES.md; do
  [ -f "$SRC/$f" ] && cp "$SRC/$f" "$APP_DIR/"
done
chmod +x "$APP_DIR/scripts/synth-control" 2>/dev/null || true

# 4) Syntax-Check, sonst Rollback
if node -e "require('$APP_DIR/src/control-server.js')" >/dev/null 2>&1; then
  echo "Update OK."
else
  echo "FEHLER nach Update → Rollback"
  rm -rf "$APP_DIR"; mv "$BK" "$APP_DIR"
fi
[ "$WAS_RUNNING" = 1 ] && "$APP_DIR/scripts/synth-control" start || true
