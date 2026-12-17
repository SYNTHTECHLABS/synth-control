#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL Universe launcher — test (schema v2).
# Catalog (9 apps, 49xx) -> port resolution (series + override) -> install/uninstall gates -> real install run.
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
mkdir -p "$SRC/synth-backup" "$BASE/health/scripts"
printf '#!/data/data/com.termux/files/usr/bin/bash\necho "DUMMY-INSTALL ok"\nexit 0\n' > "$SRC/synth-backup/install.sh"
# pre-installed health with uninstall.sh (data-preserving) for the uninstall test
printf '#!/data/data/com.termux/files/usr/bin/bash\nrm -rf "%s/health"; echo "removed"\nexit 0\n' "$BASE" > "$BASE/health/uninstall.sh"

echo "== Universe Smoke v2 =="; echo "tmp: $TMP port: $PORT"
SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s1.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Start"; cat "$TMP/s1.log"; kill $SRV 2>/dev/null; exit 1; }
TOKEN=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/setup" -H 'Content-Type: application/json' -d "{\"port\":$PORT,\"installDemo\":false}" | jget token)
[ -n "$TOKEN" ] && pass "Setup/Token" || fail "no token"
kill $SRV 2>/dev/null; node -e "setTimeout(function(){},500)" 2>/dev/null
SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s2.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Restart"; cat "$TMP/s2.log"; kill $SRV 2>/dev/null; exit 1; }

curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d "{\"universeSource\":\"$SRC\",\"universeBase\":\"$BASE\"}" >/dev/null

U=$(curl -s "http://127.0.0.1:$PORT/api/v1/universe")
N=$(echo "$U" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).apps.length)}catch(e){console.log(0)}})")
[ "${N:-0}" = "9" ] && pass "Catalog: 9 apps" || fail "Catalog has ${N:-0} apps (expected 9)"
# GUARD/MESH/MOBILE-DEVOPS removed
echo "$U" | grep -q '"slug":"guard"' && fail "guard still in catalog" || pass "GUARD removed"
echo "$U" | grep -q '"slug":"mesh"' && fail "mesh still in catalog" || pass "MESH/concepts removed"
for x in subtitles multi-short voice-pro mailer studio; do echo "$U" | grep -q "\"slug\":\"$x\"" && fail "$x still in catalog"; done; pass "Unpublished apps not in catalog"
# CONTROL fix 4900
[ "$(echo "$U" | appport control)" = "4900" ] && pass "CONTROL fixed port 4900" || fail "CONTROL port wrong"
# Series: backup (seriesIndex 0) = 4910
[ "$(echo "$U" | appport backup)" = "4910" ] && pass "Series port backup=4910" || fail "Series port backup wrong ($(echo "$U" | appport backup))"
# Business-Kategorie vorhanden
echo "$U" | grep -q '"category":"business"' && pass "Business category present" || fail "Business category missing"

# Change series base -> backup follows
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"portSeriesBase":4950}' >/dev/null
[ "$(curl -s "http://127.0.0.1:$PORT/api/v1/universe" | appport backup)" = "4950" ] && pass "Series base takes effect (backup=4950)" || fail "Series base ineffective"
# Per-App-Override
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"appPorts":{"backup":4999}}' >/dev/null
[ "$(curl -s "http://127.0.0.1:$PORT/api/v1/universe" | appport backup)" = "4999" ] && pass "Per-app port override takes effect (backup=4999)" || fail "Override ineffective"

# Gates
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/universe/install" -H 'Content-Type: application/json' -d '{"slug":"backup"}')
[ "$C" = "401" ] && pass "Install without token -> 401" || fail "Install gate ($C)"
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/universe/uninstall" -H 'Content-Type: application/json' -d '{"slug":"health"}')
[ "$C" = "401" ] && pass "Uninstall without token -> 401" || fail "Uninstall gate ($C)"
# CONTROL cannot remove itself
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/universe/uninstall" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"slug":"control"}')
[ "$C" = "400" ] && pass "CONTROL cannot remove itself -> 400" || fail "CONTROL uninstall not blocked ($C)"

# Real install run (dummy bundle)
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/universe/install" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"slug":"backup"}')
echo "$R" | grep -q '"ok":true' && echo "$R" | grep -q 'DUMMY-INSTALL ok' && pass "Install run (argv) ok" || { fail "Install run"; echo "    $R"; }

# Uninstall the pre-installed health (runs uninstall.sh, data-preserving variant)
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/universe/uninstall" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"slug":"health"}')
echo "$R" | grep -q '"ok":true' && [ ! -d "$BASE/health" ] && pass "Uninstall removes program dir" || { fail "Uninstall"; echo "    $R"; }

kill $SRV 2>/dev/null; rm -rf "$TMP"
echo "========================"
[ "$FAIL" = 0 ] && { echo "ALL TESTS PASSED"; exit 0; } || { echo "FAILED"; exit 1; }
