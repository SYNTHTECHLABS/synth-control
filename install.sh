#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — Installer (idempotent, Termux/Android)
# Installs to ~/synth/apps/synth-control and links the CLI.
# No global package upgrades, no root, no remote pipe-to-shell.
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

# 1) Prerequisites
command -v node >/dev/null 2>&1 || { echo "ERROR: node not found. In Termux: pkg install nodejs"; exit 1; }
say "node    : $(node -v)"
case "$(uname -o 2>/dev/null)-$PREFIX" in
  *com.termux*) say "env     : Termux detected";;
  *) say "env     : WARNING — no Termux detected, continuing anyway";;
esac

# 2) Check storage (soft)
AVAIL=$(df -k "$HOME" 2>/dev/null | awk 'NR==2{print $4}')
if [ -n "${AVAIL:-}" ] && [ "$AVAIL" -lt 20480 ]; then say "WARNING: low free storage (<20MB)"; fi

# 3) Copy files (idempotent)
mkdir -p "$APP_DIR"
for d in src web universe demo scripts tests docs; do
  [ -d "$SRC/$d" ] || continue
  mkdir -p "$APP_DIR/$d"
  cp -R "$SRC/$d/." "$APP_DIR/$d/"
done
for f in synth-app.yaml config.example.json README.md BLUEPRINT.md SECURITY.md CHANGELOG.md THIRD_PARTY_NOTICES.md; do
  [ -f "$SRC/$f" ] && cp "$SRC/$f" "$APP_DIR/"
done
chmod +x "$APP_DIR/scripts/synth-control" 2>/dev/null || true
say "installed: $APP_DIR"

# 4) Link CLI
mkdir -p "$BIN_DIR"
ln -sf "$APP_DIR/scripts/synth-control" "$BIN_DIR/synth-control"
say "CLI     : $BIN_DIR/synth-control"
case ":$PATH:" in *":$BIN_DIR:"*) :;; *) say "NOTE: $BIN_DIR is not in PATH. Add it in ~/.bashrc";; esac

# 5) Syntax check
node -e "require('$APP_DIR/src/control-server.js')" >/dev/null 2>&1 && say "syntax  : OK" || { echo "ERROR: server syntax"; exit 1; }

echo "------------------------------------------------------------"
if [ "$START" = 1 ]; then
  "$APP_DIR/scripts/synth-control" start
else
  echo " Next steps:"
  echo "   synth-control start      # start the service"
  echo "   Browser: http://127.0.0.1:4900/   (first-time setup)"
fi
echo "============================================================"
