#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — Uninstall. Removes the program only. User data is kept by default.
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
echo "Program removed: $APP_DIR"

if [ "$PURGE" = 1 ]; then
  rm -rf "$DATA_DIR" "$CONFIG_DIR"
  echo "User data REMOVED (--purge): $DATA_DIR , $CONFIG_DIR"
else
  echo "User data kept:"
  echo "  $DATA_DIR"
  echo "  $CONFIG_DIR"
  echo "(Use --purge to delete these too.)"
fi
