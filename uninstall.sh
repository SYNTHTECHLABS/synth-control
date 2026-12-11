#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — Uninstall. Entfernt nur das Programm. Nutzerdaten bleiben standardmäßig erhalten.
set -Eeuo pipefail
APP_DIR="${SYNTH_CONTROL_APP_DIR:-$HOME/synth/apps/synth-control}"
DATA_DIR="${SYNTH_CONTROL_DATA_DIR:-$HOME/.local/share/synth/control}"
CONFIG_DIR="${SYNTH_CONTROL_CONFIG_DIR:-$HOME/.config/synth/control}"
BIN="$HOME/.local/bin/synth-control"
PURGE=0
[ "${1:-}" = "--purge" ] && PURGE=1

[ -x "$APP_DIR/scripts/synth-control" ] && "$APP_DIR/scripts/synth-control" stop 2>/dev/null || true
rm -f "$BIN"
rm -rf "$APP_DIR"
echo "Programm entfernt: $APP_DIR"

if [ "$PURGE" = 1 ]; then
  rm -rf "$DATA_DIR" "$CONFIG_DIR"
  echo "Nutzerdaten ENTFERNT (--purge): $DATA_DIR , $CONFIG_DIR"
else
  echo "Nutzerdaten behalten:"
  echo "  $DATA_DIR"
  echo "  $CONFIG_DIR"
  echo "(Mit --purge auch diese löschen.)"
fi
