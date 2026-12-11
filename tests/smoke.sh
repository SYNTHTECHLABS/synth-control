#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — Smoke-Test in isolierter Umgebung (keine echten Dienste, kein globaler Kill).
# Deckt MVP-Abnahme ab: Setup → Registry → Start → Status(running) → Stop → Status(stopped) → fremder Port.
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER="$HERE/src/control-server.js"
TMP="$(mktemp -d "${TMPDIR:-$HOME/.cache}/synthctl-smoke.XXXXXX")"
export SYNTH_CONTROL_CONFIG_DIR="$TMP/config"
export SYNTH_CONTROL_DATA_DIR="$TMP/data"
PORT=$(node -e "const n=require('net');const s=n.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>console.log(p))})")
FAIL=0
pass(){ echo "  ✓ $*"; }
fail(){ echo "  ✗ $*"; FAIL=1; }
wait_port(){ for i in $(seq 1 30); do curl -s -m1 "http://127.0.0.1:$1/api/v1/health" >/dev/null 2>&1 && return 0; node -e "setTimeout(function(){},300)" 2>/dev/null; done; return 1; }

echo "== SYNTH.CONTROL Smoke =="
echo "tmp: $TMP"

SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/server.log" 2>&1 < /dev/null &
SRV=$!
wait_port "$PORT" || { fail "Server kam nicht hoch"; cat "$TMP/server.log"; kill $SRV 2>/dev/null; exit 1; }
pass "Server läuft (Setup-Modus)"

H=$(curl -s "http://127.0.0.1:$PORT/api/v1/health"); echo "$H" | grep -q '"setup":true' && pass "health meldet setup" || fail "health setup-flag"

# Setup abschließen (mit Demo-Diensten)
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/setup" -H 'Content-Type: application/json' -d "{\"port\":$PORT,\"installDemo\":true}")
TOKEN=$(echo "$R" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).token)}catch(e){console.log('')}})")
[ -n "$TOKEN" ] && pass "Setup lieferte Token" || fail "kein Token"

# Server neu starten, damit Config greift (Setup-Modus→Normal)
kill $SRV 2>/dev/null; node -e "setTimeout(function(){},500)" 2>/dev/null
setsid nohup node "$SERVER" >"$TMP/server2.log" 2>&1 < /dev/null &
SRV=$!
wait_port "$PORT" || { fail "Neustart fehlgeschlagen"; cat "$TMP/server2.log"; kill $SRV 2>/dev/null; exit 1; }
curl -s "http://127.0.0.1:$PORT/api/v1/health" | grep -q '"setup":false' && pass "Normalbetrieb aktiv" || fail "nicht im Normalbetrieb"

# Ohne Token muss Start scheitern
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/service/demo-clock/start")
[ "$C" = "401" ] && pass "Start ohne Token abgelehnt (401)" || fail "Start ohne Token nicht abgelehnt (bekam $C)"

# Mit Token starten
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/service/demo-clock/start" -H "X-Synth-Token: $TOKEN" >/dev/null
node -e "setTimeout(function(){},1200)" 2>/dev/null
ST=$(curl -s "http://127.0.0.1:$PORT/api/v1/status")
echo "$ST" | grep -q '"id":"demo-clock"' && echo "$ST" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{let j=JSON.parse(s);let c=j.services.find(x=>x.id=='demo-clock');process.exit(c&&c.state=='running'?0:1)})" && pass "demo-clock läuft" || fail "demo-clock nicht running"

# demo-clock Port antwortet?
curl -s -m2 "http://127.0.0.1:39001/" | grep -q demo-clock && pass "demo-clock Port 39001 antwortet" || fail "demo-clock Port tot"

# Stoppen
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/service/demo-clock/stop" -H "X-Synth-Token: $TOKEN" >/dev/null
node -e "setTimeout(function(){},1500)" 2>/dev/null
ST=$(curl -s "http://127.0.0.1:$PORT/api/v1/status")
echo "$ST" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{let j=JSON.parse(s);let c=j.services.find(x=>x.id=='demo-clock');process.exit(c&&c.state=='stopped'?0:1)})" && pass "demo-clock gestoppt" || fail "demo-clock nicht gestoppt"

# Aufräumen
kill $SRV 2>/dev/null
curl -s -m2 "http://127.0.0.1:39001/" >/dev/null 2>&1 && { curl -s "http://127.0.0.1:39001/" >/dev/null 2>&1; }
rm -rf "$TMP"
echo "========================"
[ "$FAIL" = 0 ] && { echo "ALLE TESTS BESTANDEN"; exit 0; } || { echo "TESTS FEHLGESCHLAGEN"; exit 1; }
