#!/data/data/com.termux/files/usr/bin/bash
# SYNTH.CONTROL Bridge-Connector — Discovery-Test.
# Fixture mit 4 Dienst-Typen → /api/v1/discover findet sie → Import → einen echten Dienst starten/stoppen.
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER="$HERE/src/control-server.js"
TMP="$(mktemp -d "${TMPDIR:-$HOME/.cache}/bridge-smoke.XXXXXX")"
export SYNTH_CONTROL_CONFIG_DIR="$TMP/config"
export SYNTH_CONTROL_DATA_DIR="$TMP/data"
PORT=$(node -e "const n=require('net');const s=n.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>console.log(p))})"); FAIL=0
pass(){ echo "  ✓ $*"; }; fail(){ echo "  ✗ $*"; FAIL=1; }
wait_port(){ for i in $(seq 1 30); do curl -s -m1 "http://127.0.0.1:$1/api/v1/health" >/dev/null 2>&1 && return 0; node -e "setTimeout(function(){},300)" 2>/dev/null; done; return 1; }
jget(){ node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{let v=JSON.parse(s);for(const k of process.argv[1].split('.'))v=v&&v[k];console.log(typeof v==='object'?JSON.stringify(v):v)}catch(e){console.log('')}})" "$1"; }

# ---- Fixture-Baum ----
ROOT="$TMP/apps"; NODE="$(command -v node)"
mkdir -p "$ROOT"/svc-a "$ROOT"/svc-b "$ROOT"/svc-c/scripts "$ROOT"/svc-d
# svc-a: service.conf + lauffähiger node-Dienst
printf 'ID=svc-a\nNAME=Demo A\nMODE=node\nENTRY=app.js\nPORT=39010\n' > "$ROOT/svc-a/service.conf"
printf "const http=require('http');http.createServer((q,r)=>{r.end('a')}).listen(39010,'127.0.0.1',()=>console.log('svc-a up'));\n" > "$ROOT/svc-a/app.js"
# svc-b: start.sh
printf '#!/data/data/com.termux/files/usr/bin/bash\necho svc-b\n' > "$ROOT/svc-b/start.sh"; chmod +x "$ROOT/svc-b/start.sh"
# svc-c: Manifest + CLI
printf 'schema: 1\nid: svc-c\nname: Demo C\nweb:\n  default_port: 39011\n' > "$ROOT/svc-c/synth-app.yaml"
printf '#!/data/data/com.termux/files/usr/bin/bash\necho svc-c $1\n' > "$ROOT/svc-c/scripts/synth-svc-c"; chmod +x "$ROOT/svc-c/scripts/synth-svc-c"
# svc-d: package.json + main
printf '{"name":"svc-d","main":"index.js"}\n' > "$ROOT/svc-d/package.json"
printf "console.log('svc-d');\n" > "$ROOT/svc-d/index.js"

echo "== Bridge Smoke =="; echo "tmp: $TMP"
# Setup-Server starten, Setup mit discoverRoots
SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s1.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Start"; cat "$TMP/s1.log"; kill $SRV 2>/dev/null; exit 1; }
R=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/setup" -H 'Content-Type: application/json' -d "{\"port\":$PORT,\"installDemo\":false,\"discoverRoots\":[\"$ROOT\"]}")
TOKEN=$(echo "$R" | jget token)
[ -n "$TOKEN" ] && pass "Setup (mit discoverRoots)" || fail "kein Token"
kill $SRV 2>/dev/null; node -e "setTimeout(function(){},500)" 2>/dev/null
SYNTH_CONTROL_PORT=$PORT setsid nohup node "$SERVER" >"$TMP/s2.log" 2>&1 < /dev/null & SRV=$!
wait_port "$PORT" || { fail "Neustart"; cat "$TMP/s2.log"; kill $SRV 2>/dev/null; exit 1; }

# Discovery
D=$(curl -s "http://127.0.0.1:$PORT/api/v1/discover")
N=$(echo "$D" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).proposals.length)}catch(e){console.log(0)}})")
[ "${N:-0}" -ge 4 ] && pass "Discovery fand $N Dienste (≥4)" || fail "Discovery fand nur ${N:-0}"
for src in service.conf start.sh manifest package.json; do echo "$D" | grep -q "\"source\":\"$src\"" && pass "Quelle erkannt: $src" || fail "Quelle fehlt: $src"; done
echo "$D" | grep -q '"status":"new"' && pass "Vorschläge als 'new' markiert" || fail "keine new-Markierung"

# Import ohne Token → 401
C=$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/v1/discover/import" -H 'Content-Type: application/json' -d '{"ids":["svc-a"]}')
[ "$C" = "401" ] && pass "Import ohne Token → 401" || fail "Import-Token-Gate ($C)"

# Import aller 4
I=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/discover/import" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"ids":["svc-a","svc-b","svc-c","svc-d"]}')
ADDED=$(echo "$I" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).added.length)}catch(e){console.log(0)}})")
[ "${ADDED:-0}" -ge 4 ] && pass "Import: $ADDED Dienste in Registry" || fail "Import nur ${ADDED:-0}"

# Registry enthält svc-a als argv (kein Shell-String)
ST=$(curl -s "http://127.0.0.1:$PORT/api/v1/services")
echo "$ST" | grep -q '"id":"svc-a"' && pass "svc-a in Registry" || fail "svc-a fehlt in Registry"

# Importierten, echten Dienst starten
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/service/svc-a/start" -H "X-Synth-Token: $TOKEN" >/dev/null
node -e "setTimeout(function(){},1200)" 2>/dev/null
curl -s -m2 "http://127.0.0.1:39010/" | grep -q 'a' && pass "importierter svc-a läuft (Port 39010)" || fail "svc-a startete nicht"
curl -s -X POST "http://127.0.0.1:$PORT/api/v1/service/svc-a/stop" -H "X-Synth-Token: $TOKEN" >/dev/null

# erneuter Import → als bereits vorhanden übersprungen
I2=$(curl -s -X POST "http://127.0.0.1:$PORT/api/v1/discover/import" -H "X-Synth-Token: $TOKEN" -H 'Content-Type: application/json' -d '{"ids":["svc-a"]}')
echo "$I2" | grep -q 'bereits vorhanden' && pass "Doppel-Import übersprungen" || fail "Doppel-Import nicht erkannt"

kill $SRV 2>/dev/null; rm -rf "$TMP"
echo "========================"
[ "$FAIL" = 0 ] && { echo "ALLE TESTS BESTANDEN"; exit 0; } || { echo "FEHLGESCHLAGEN"; exit 1; }
