#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL — smoke test in an isolated environment (no real services, no global kill).
# Covers the core flow: Setup → Registry → Start → Status(running) → Stop → Status(stopped) → foreign port.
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
wait_port "$PORT" || { fail "Server did not come up"; cat "$TMP/server.log"; kill $SRV 2>/dev/null; exit 1; }
pass "Server running (setup mode)"

H=$(curl -s "http://127.0.0.1:$PORT/api/v1/health"); echo "$H" | grep -q '"setup":true' && pass "health reports setup" || fail "health setup flag"

# Finish setup (with demo services)
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/setup" -H 'Content-Type: application/json' -d "{\"port\":$PORT,\"installDemo\":true,\"userName\":\"Grace Hopper\"}")
TOKEN=$(echo "$R" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).token)}catch(e){console.log('')}})")
[ -n "$TOKEN" ] && pass "Setup returned token" || fail "no token"

# Restart server so config takes effect (setup mode -> normal)
kill $SRV 2>/dev/null; node -e "setTimeout(function(){},500)" 2>/dev/null
setsid nohup node "$SERVER" >"$TMP/server2.log" 2>&1 < /dev/null &
SRV=$!
wait_port "$PORT" || { fail "Restart failed"; cat "$TMP/server2.log"; kill $SRV 2>/dev/null; exit 1; }
curl -s "http://127.0.0.1:$PORT/api/v1/health" | grep -q '"setup":false' && pass "Normal operation active" || fail "not in normal operation"

# Display name in the boot intro: default, save, clean-up of unsafe characters, token required
page(){ curl -s "http://127.0.0.1:$PORT/"; }
page | grep -q '<li>USR  grace.hopper \.* FOUND</li>' && pass "name from setup shown in intro" || fail "name from setup"
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"userName":""}' >/dev/null
page | grep -q '<li>USR  operator \.* FOUND</li>' && pass "intro shows default name" || fail "intro default name"
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/config" -H 'Content-Type: application/json' -d '{"userName":"x"}')
[ "$C" = "401" ] && pass "name change without token rejected (401)" || fail "name change without token (got $C)"
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/config" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"userName":"  Ada <b>$& Lovelace "}' >/dev/null
page | grep -q '<li>USR  ada.b.lovelace \.* FOUND</li>' && pass "own name shown, unsafe characters removed" || fail "own name in intro"
page | grep -q '{{USER_LINE}}' && fail "placeholder left in page" || pass "no placeholder left"

# Start must fail without a token
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/service/demo-clock/start")
[ "$C" = "401" ] && pass "Start without token rejected (401)" || fail "Start without token not rejected (got $C)"

# Start with token
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/service/demo-clock/start" -H "X-Synth-Token: $TOKEN" >/dev/null
node -e "setTimeout(function(){},1200)" 2>/dev/null
ST=$(curl -s "http://127.0.0.1:$PORT/api/v1/status")
echo "$ST" | grep -q '"id":"demo-clock"' && echo "$ST" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{let j=JSON.parse(s);let c=j.services.find(x=>x.id=='demo-clock');process.exit(c&&c.state=='running'?0:1)})" && pass "demo-clock running" || fail "demo-clock not running"

# demo-clock port responds?
curl -s -m2 "http://127.0.0.1:39001/" | grep -q demo-clock && pass "demo-clock port 39001 responds" || fail "demo-clock port dead"

# Stop
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/service/demo-clock/stop" -H "X-Synth-Token: $TOKEN" >/dev/null
node -e "setTimeout(function(){},1500)" 2>/dev/null
ST=$(curl -s "http://127.0.0.1:$PORT/api/v1/status")
echo "$ST" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{let j=JSON.parse(s);let c=j.services.find(x=>x.id=='demo-clock');process.exit(c&&c.state=='stopped'?0:1)})" && pass "demo-clock stopped" || fail "demo-clock not stopped"

# Cleanup
kill $SRV 2>/dev/null
curl -s -m2 "http://127.0.0.1:39001/" >/dev/null 2>&1 && { curl -s "http://127.0.0.1:39001/" >/dev/null 2>&1; }
rm -rf "$TMP"
echo "========================"
[ "$FAIL" = 0 ] && { echo "ALL TESTS PASSED"; exit 0; } || { echo "TESTS FAILED"; exit 1; }
