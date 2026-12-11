#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL Universe-Launcher — Test (Schema v2).
# Katalog (12 Apps, 49xx) → Port-Auflösung (Serie + Override) → Install/Uninstall-Gates → echter Install-Lauf.
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER="$HERE/src/control-server.js"
TMP="$(mktemp -d "${TMPDIR:-$HOME/.cache}/uni-smoke.XXXXXX")"
export SYNTH_CONTROL_CONFIG_DIR="$TMP/config"
export SYNTH_CONTROL_DATA_DIR="$TMP/data"
PORT=$(node -e "const n=require('net');const s=n.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>console.log(p))})"); FAIL=0
pass(){ echo "  ✓ $*"; }; fail(){ echo "  ✗ $*"; FAIL=1; }
wait_port(){ for i in $(seq 1 30); do curl -s -m1 "http://127.0.0.1:$1/api/v1/health" >/dev/null 2>&1 && return 0; node -e "setTimeout(function(){},300)" 2>/dev/null; done; return 1; }
jget(){ node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{let v=JSON.parse(s);for(const k of process.argv[1].split('.'))v=v&&v[k];console.log(typeof v==='object'?JSON.stringify(v):v)}catch(e){console.log('')}})" "$1"; }
appport(){ node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const a=JSON.parse(s).apps.find(x=>x.slug==='$1');console.log(a?a.port:'')}catch(e){console.log('')}})"; }

SRC="$TMP/bundles"; BASE="$TMP/apps"
mkdir -p "$SRC/synth-backup" "$BASE/subtitles/scripts"
printf '#!/data/data/com.termux/files/usr/bin/bash\necho "DUMMY-INSTALL ok"\nexit 0\n' > "$SRC/synth-backup/install.sh"
# vorinstalliertes subtitles mit uninstall.sh (Datenerhalt) für Uninstall-Test
printf '#!/data/data/com.termux/files/usr/bin/bash\nrm -rf "%s/subtitles"; echo "entfernt"\nexit 0\n' "$BASE" > "$BASE/subtitles/uninstall.sh"

echo "== Universe Smoke v2 =="; echo "tmp: $TMP port: $PORT"
SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s1.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Start"; cat "$TMP/s1.log"; kill $SRV 2>/dev/null; exit 1; }
TOKEN=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/setup" -H 'Content-Type: application/json' -d "{\"port\":$PORT,\"installDemo\":false}" | jget token)
[ -n "$TOKEN" ] && pass "Setup/Token" || fail "kein Token"
kill $SRV 2>/dev/null; node -e "setTimeout(function(){},500)" 2>/dev/null
SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s2.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Neustart"; cat "$TMP/s2.log"; kill $SRV 2>/dev/null; exit 1; }

curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d "{\"universeSource\":\"$SRC\",\"universeBase\":\"$BASE\"}" >/dev/null

U=$(curl -s "http://127.0.0.1:$PORT/api/v1/universe")
N=$(echo "$U" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).apps.length)}catch(e){console.log(0)}})")
[ "${N:-0}" = "12" ] && pass "Katalog: 12 Apps" || fail "Katalog hat ${N:-0} Apps (erwartet 12)"
# GUARD/MESH/MOBILE-DEVOPS raus
echo "$U" | grep -q '"slug":"guard"' && fail "guard noch im Katalog" || pass "GUARD entfernt"
echo "$U" | grep -q '"slug":"mesh"' && fail "mesh noch im Katalog" || pass "MESH/Konzepte entfernt"
# CONTROL fix 4900
[ "$(echo "$U" | appport control)" = "4900" ] && pass "CONTROL fester Port 4900" || fail "CONTROL-Port falsch"
# Serie: backup (seriesIndex 0) = 4910
[ "$(echo "$U" | appport backup)" = "4910" ] && pass "Serien-Port backup=4910" || fail "Serien-Port backup falsch ($(echo "$U" | appport backup))"
# Business-Kategorie vorhanden
echo "$U" | grep -q '"category":"business"' && pass "Business-Kategorie vorhanden" || fail "Business-Kategorie fehlt"

# Serien-Basis ändern → backup folgt
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"portSeriesBase":4950}' >/dev/null
[ "$(curl -s "http://127.0.0.1:$PORT/api/v1/universe" | appport backup)" = "4950" ] && pass "Serien-Basis wirkt (backup=4950)" || fail "Serien-Basis wirkungslos"
# Per-App-Override
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"appPorts":{"backup":4999}}' >/dev/null
[ "$(curl -s "http://127.0.0.1:$PORT/api/v1/universe" | appport backup)" = "4999" ] && pass "Per-App-Port-Override wirkt (backup=4999)" || fail "Override wirkungslos"

# Gates
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/universe/install" -H 'Content-Type: application/json' -d '{"slug":"backup"}')
[ "$C" = "401" ] && pass "Install ohne Token → 401" || fail "Install-Gate ($C)"
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/universe/uninstall" -H 'Content-Type: application/json' -d '{"slug":"subtitles"}')
[ "$C" = "401" ] && pass "Uninstall ohne Token → 401" || fail "Uninstall-Gate ($C)"
# CONTROL selbst nicht entfernbar
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/universe/uninstall" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"slug":"control"}')
[ "$C" = "400" ] && pass "CONTROL nicht selbst entfernbar → 400" || fail "CONTROL-Uninstall nicht blockiert ($C)"

# Echter Install-Lauf (Dummy-Bundle)
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/universe/install" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"slug":"backup"}')
echo "$R" | grep -q '"ok":true' && echo "$R" | grep -q 'DUMMY-INSTALL ok' && pass "Install-Lauf (argv) ok" || { fail "Install-Lauf"; echo "    $R"; }

# Uninstall des vorinstallierten subtitles (führt uninstall.sh aus, Datenerhalt-Variante)
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/universe/uninstall" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"slug":"subtitles"}')
echo "$R" | grep -q '"ok":true' && [ ! -d "$BASE/subtitles" ] && pass "Uninstall entfernt Programm-Dir" || { fail "Uninstall"; echo "    $R"; }

kill $SRV 2>/dev/null; rm -rf "$TMP"
echo "========================"
[ "$FAIL" = 0 ] && { echo "ALLE TESTS BESTANDEN"; exit 0; } || { echo "FEHLGESCHLAGEN"; exit 1; }
