#!/usr/bin/env node
'use strict';
/*
 * SYNTH.CONTROL — Android Control Center (standalone blueprint)
 * Zero-dependency Node HTTP server. No express, no node_modules required.
 *
 * Security model (see SECURITY.md):
 *  - Binds 127.0.0.1 by default.
 *  - Mutating endpoints require a token (X-Synth-Token header or ?token=).
 *  - Browser requests with a foreign Origin are rejected (CSRF defense).
 *  - Services are started via argv arrays with spawn() — NO shell, no string exec.
 *  - Service control is limited to the registry; no arbitrary command field.
 *  - Stop uses the recorded PID (targeted kill), never a global pkill.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const discover = require('./discover');

const APP = 'SYNTH.CONTROL';
const VERSION = '0.7.0';
const SCHEMA = 'synth-control-registry/2';

// ---- Paths (Blueprint 3.3) ----
const HOME = os.homedir();
const CONFIG_DIR = process.env.SYNTH_CONTROL_CONFIG_DIR || path.join(HOME, '.config', 'synth', 'control');
const DATA_DIR = process.env.SYNTH_CONTROL_DATA_DIR || path.join(HOME, '.local', 'share', 'synth', 'control');
const WEB_DIR = path.join(__dirname, '..', 'web');
const DEMO_DIR = path.join(__dirname, '..', 'demo');

const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const REGISTRY_FILE = path.join(DATA_DIR, 'registry.json');
const RUNTIME_FILE = path.join(DATA_DIR, 'runtime.json');
const LOG_DIR = path.join(DATA_DIR, 'logs');

for (const d of [CONFIG_DIR, DATA_DIR, LOG_DIR]) {
  try { fs.mkdirSync(d, { recursive: true, mode: 0o700 }); } catch (e) {}
}

// ---- kleine Helfer ----
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
function writeJson(file, obj, mode) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), { mode: mode || 0o600 });
  fs.renameSync(tmp, file);
}
function nowIso() { return new Date().toISOString(); }

// ---- Config ----
function loadConfig() { return readJson(CONFIG_FILE, null); }
function saveConfig(cfg) { writeJson(CONFIG_FILE, cfg, 0o600); }
function makeToken() { return crypto.randomBytes(24).toString('hex'); }
// Display name for the boot intro ("USR  <name> ... FOUND"). Chosen in the setup wizard, purely cosmetic.
const DEFAULT_USER = 'operator';
function cleanUser(v) {
  return String(v == null ? '' : v).normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
}
function userLine(name) {
  const n = (cleanUser(name) || DEFAULT_USER).toLowerCase().replace(/\u0307/g, '').replace(/ /g, '.');
  return 'USR  ' + n + ' ' + '.'.repeat(Math.max(3, 25 - n.length)) + ' FOUND';
}
function currentRoots() { const c = loadConfig() || {}; return (Array.isArray(c.discoverRoots) && c.discoverRoots.length) ? c.discoverRoots : discover.DEFAULT_ROOTS; }

// ---- Universe launcher: catalog + installation of blueprint bundles ----
const UNIVERSE_FILE = path.join(__dirname, '..', 'universe', 'catalog.json');
function loadCatalog() { return readJson(UNIVERSE_FILE, { apps: [] }); }
function universeBase() { const c = loadConfig() || {}; return expandHome(c.universeBase || '~/synth/apps'); }
// Where bundle sources live. Configured dir > dev layout (sibling folders of this app) > ~/.local/share/synth/sources.
const DEFAULT_SOURCES = path.join(HOME, '.local', 'share', 'synth', 'sources');
function universeSource() { const c = loadConfig() || {}; return c.universeSource ? expandHome(c.universeSource) : DEFAULT_SOURCES; }
function bundleDir(repo) {
  const cands = [universeSource(), path.join(__dirname, '..', '..')];
  for (const base of cands) { const d = path.join(base, repo); if (fs.existsSync(path.join(d, 'install.sh'))) return d; }
  return path.join(universeSource(), repo);
}
function runGit(args, cwd) {
  return new Promise((resolve) => {
    let text = ''; const cap = d => { text += d.toString(); if (text.length > 8000) text = text.slice(-8000); };
    const env = Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0' });
    let ch; try { ch = spawn('git', args, { cwd: cwd || undefined, stdio: ['ignore', 'pipe', 'pipe'], env }); }
    catch (e) { return resolve({ code: 1, text: e.message }); }
    ch.stdout.on('data', cap); ch.stderr.on('data', cap);
    ch.on('error', e => resolve({ code: 127, text: text + '\n' + e.message }));
    ch.on('close', c => resolve({ code: c == null ? 1 : c, text }));
    setTimeout(() => { try { ch.kill('SIGTERM'); } catch (e) {} }, 180000);
  });
}
function portSeriesBase() { const c = loadConfig() || {}; const cat = loadCatalog(); return Number(c.portSeriesBase || (cat.defaults && cat.defaults.portSeriesBase) || 4910); }
// Port resolution: fixed apps (CONTROL) keep their port; otherwise user override > series base+index > catalog default.
function resolvedPort(a) {
  if (a.fixedPort) return Number(a.port);
  const c = loadConfig() || {};
  const ov = c.appPorts && c.appPorts[a.slug];
  if (ov) return Number(ov);
  if (typeof a.seriesIndex === 'number') return portSeriesBase() + a.seriesIndex;
  return Number(a.port);
}
// Path to the app's own config (kit convention) + env variable name for the kit.
function appConfigFile(slug) { return path.join(HOME, '.config', 'synth', slug, 'config.json'); }
function appPortEnv(slug) { return 'SYNTH_' + slug.toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_PORT'; }
async function universeState() {
  const cat = loadCatalog();
  const base = universeBase();
  const apps = [];
  for (const a of (cat.apps || [])) {
    const port = resolvedPort(a);
    let installed = false; try { installed = fs.existsSync(path.join(base, a.slug)); } catch (e) {}
    let running = false; if (port) { try { const pr = await probePort(port, 350); running = !!(pr && pr.up); } catch (e) {} }
    apps.push(Object.assign({}, a, { port, installed, running }));
  }
  return { ok: true, universe: cat.universe, tagline: cat.tagline, domain: cat.domain, categories: cat.categories, base, source: universeSource(), portSeriesBase: portSeriesBase(), controlPort: (cat.defaults && cat.defaults.controlPort) || 4900, apps };
}
function runInstall(script, cwd, args) {
  return new Promise((resolve) => {
    let text = ''; const cap = d => { text += d.toString(); if (text.length > 20000) text = text.slice(-20000); };
    const ch = spawn('bash', [script].concat(args || []), { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    ch.stdout.on('data', cap); ch.stderr.on('data', cap);
    ch.on('error', e => resolve({ code: 1, text: text + '\nERROR: ' + e.message }));
    ch.on('close', c => resolve({ code: c == null ? 1 : c, text }));
    setTimeout(() => { try { ch.kill('SIGTERM'); } catch (e) {} }, 120000);
  });
}

// ---- Registry ----
function defaultRegistry() {
  return {
    schema: SCHEMA,
    version: 1,
    created: nowIso(),
    services: []
  };
}
function loadRegistry() {
  const r = readJson(REGISTRY_FILE, null);
  if (!r || !Array.isArray(r.services)) return defaultRegistry();
  return r;
}
function saveRegistry(r) { writeJson(REGISTRY_FILE, r, 0o600); }

// ---- Runtime (PID-Zuordnung) ----
function loadRuntime() { const r = readJson(RUNTIME_FILE, null); return (r && r.pids) ? r : { pids: {} }; }
function saveRuntime(r) { writeJson(RUNTIME_FILE, r, 0o600); }
function recordPid(id, pid) { const r = loadRuntime(); r.pids[id] = { pid, since: nowIso() }; saveRuntime(r); }
function clearPid(id) { const r = loadRuntime(); delete r.pids[id]; saveRuntime(r); }
function pidOf(id) { const r = loadRuntime(); return r.pids[id] ? r.pids[id].pid : null; }

function pidAlive(pid) {
  if (!pid) return false;
  try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// ---- Service validation (registry must not contain a shell string) ----
function expandHome(p) {
  if (typeof p !== 'string') return p;
  if (p === '~') return HOME;
  if (p.startsWith('~/')) return path.join(HOME, p.slice(2));
  return p;
}
function validateService(s) {
  const errs = [];
  if (!s || typeof s !== 'object') return ['Service ist kein Objekt'];
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(String(s.id || ''))) errs.push('Invalid id');
  if (!s.name) errs.push('name missing');
  if (!Array.isArray(s.start) || s.start.length < 1 || s.start.some(x => typeof x !== 'string'))
    errs.push('start muss eine argv-Liste (string[]) sein — kein Shell-String');
  if (s.stop != null && (!Array.isArray(s.stop) || s.stop.some(x => typeof x !== 'string')))
    errs.push('stop must be null or an argv list');
  if (s.port != null && !(Number.isInteger(s.port) && s.port > 0 && s.port < 65536)) errs.push('port invalid');
  return errs;
}

// ---- Port probe (detects a foreign service on the same port) ----
function probePort(port, timeoutMs) {
  return new Promise(resolve => {
    if (!port) return resolve({ up: false, httpStatus: 0 });
    const req = http.get({ host: '127.0.0.1', port, path: '/', timeout: timeoutMs || 1500 }, res => {
      res.resume();
      resolve({ up: true, httpStatus: res.statusCode });
    });
    req.on('timeout', () => { req.destroy(); resolve({ up: false, httpStatus: 0, timeout: true }); });
    req.on('error', () => resolve({ up: false, httpStatus: 0 }));
  });
}

async function serviceStatus(s) {
  const pid = pidOf(s.id);
  const alive = pidAlive(pid);
  let port = null;
  if (s.port) port = await probePort(s.port);
  let state = 'stopped';
  if (alive) state = 'running';
  else if (port && port.up) state = 'foreign-on-port'; // something else holds the port
  return {
    id: s.id, name: s.name, state,
    pid: alive ? pid : null,
    port: s.port || null,
    portUp: port ? port.up : null,
    risk: s.risk || 'normal',
    confirm: !!s.confirm,
    note: s.note || '',
    autostart: s.autostart || 'manual'
  };
}

async function allStatus() {
  const reg = loadRegistry();
  const out = [];
  for (const s of reg.services) out.push(await serviceStatus(s));
  return { app: APP, version: VERSION, time: nowIso(), services: out };
}

// ---- Start / Stop (hardened: argv spawn, no shell) ----
async function startService(s) {
  const pid = pidOf(s.id);
  if (pidAlive(pid)) return { ok: true, message: 'already active', pid };

  // do not adopt a foreign service on the port
  if (s.port) {
    const p = await probePort(s.port);
    if (p.up) throw new Error('Port ' + s.port + ' already responds. Check process assignment before starting again.');
  }
  const errs = validateService(s);
  if (errs.length) throw new Error('Service invalid: ' + errs.join('; '));

  const cwd = s.cwd && fs.existsSync(expandHome(s.cwd)) ? expandHome(s.cwd) : HOME;
  const logFile = path.join(LOG_DIR, s.id + '.log');
  const fd = fs.openSync(logFile, 'a');
  const argv0 = expandHome(s.start[0]);
  const args = s.start.slice(1).map(expandHome);

  const child = spawn(argv0, args, { cwd, detached: true, stdio: ['ignore', fd, fd], env: process.env });
  child.on('error', e => { try { fs.appendFileSync(logFile, '[start-error] ' + e.message + '\n'); } catch (x) {} });
  const childPid = child.pid;
  child.unref();
  try { fs.closeSync(fd); } catch (e) {}
  recordPid(s.id, childPid);
  return { ok: true, message: 'started', pid: childPid };
}

async function stopService(s) {
  const pid = pidOf(s.id);
  if (!pidAlive(pid)) { clearPid(s.id); return { ok: true, message: 'was not active' }; }
  try { process.kill(pid, 'SIGTERM'); } catch (e) {}
  // kurze Nachfrist, dann SIGKILL
  await new Promise(r => setTimeout(r, 900));
  if (pidAlive(pid)) { try { process.kill(pid, 'SIGKILL'); } catch (e) {} }
  clearPid(s.id);
  return { ok: true, message: 'stopped' };
}

// ---- HTTP-Hilfen ----
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(body);
}
function sendFile(res, file, type) {
  try {
    const buf = fs.readFileSync(file);
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' });
    res.end(buf);
  } catch (e) { json(res, 404, { ok: false, message: 'not found' }); }
}
function sendDashboard(res, cfg) {
  try {
    // cleanUser() only lets letters, digits, space . _ - through, so the line is safe to place in HTML
    const html = fs.readFileSync(path.join(WEB_DIR, 'dashboard.html'), 'utf8').replace('{{USER_LINE}}', () => userLine(cfg && cfg.userName));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' });
    res.end(html);
  } catch (e) { json(res, 404, { ok: false, message: 'not found' }); }
}
function readBody(req) {
  return new Promise((resolve) => {
    let raw = ''; let size = 0;
    req.on('data', d => { size += d.length; if (size > 512 * 1024) { req.destroy(); } else raw += d; });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

// timing-safe Token-Vergleich
function tokenOk(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function originOk(req, port) {
  const o = req.headers.origin;
  if (!o) return true; // nicht-Browser (curl/CLI) ohne Origin erlaubt
  try {
    const u = new URL(o);
    const host = u.hostname;
    const okHost = host === '127.0.0.1' || host === 'localhost';
    const okPort = String(u.port || '') === String(port);
    return okHost && okPort;
  } catch (e) { return false; }
}

// ---- Server ----
function startServer() {
  const bootCfg = loadConfig();
  const PORT = Number((bootCfg && bootCfg.port) || process.env.SYNTH_CONTROL_PORT || 4900);
  const HOST = (bootCfg && bootCfg.bind) || process.env.SYNTH_CONTROL_BIND || '127.0.0.1';
  const bootSetup = !bootCfg || !bootCfg.token;

  const handler = async (req, res) => {
    // Re-read config on every request so first-time setup takes effect
    // immediately — without this the server stays frozen in setup mode until
    // a restart (dashboard unreachable, health reports setup:true forever).
    const cfg = loadConfig();
    const setupMode = !cfg || !cfg.token;
    const DISCOVER_ROOTS = (cfg && Array.isArray(cfg.discoverRoots) && cfg.discoverRoots.length) ? cfg.discoverRoots : discover.DEFAULT_ROOTS;
    let u;
    try { u = new URL(req.url, 'http://' + HOST + ':' + PORT); } catch (e) { return json(res, 400, { ok: false }); }
    const p = u.pathname;
    const method = req.method;

    // Health is always open (no secrets)
    if (method === 'GET' && p === '/api/v1/health')
      return json(res, 200, { ok: true, app: APP, version: VERSION, setup: setupMode });

    // ---- Setup-Modus: nur Wizard + Setup-Endpoint ----
    if (setupMode) {
      if (method === 'GET' && (p === '/' || p === '/setup'))
        return sendFile(res, path.join(WEB_DIR, 'setup.html'), 'text/html; charset=utf-8');
      if (method === 'POST' && p === '/api/v1/setup') {
        if (!originOk(req, PORT)) return json(res, 403, { ok: false, message: 'Origin rejected' });
        const body = await readBody(req);
        if (!body) return json(res, 400, { ok: false, message: 'invalid body' });
        const token = makeToken();
        const newCfg = { schema: 'synth-control-config/1', port: Number(body.port) || PORT, bind: '127.0.0.1', token, created: nowIso() };
        if (Array.isArray(body.discoverRoots) && body.discoverRoots.length) newCfg.discoverRoots = body.discoverRoots.filter(x => typeof x === 'string').slice(0, 20);
        const userName = cleanUser(body.userName); if (userName) newCfg.userName = userName;
        saveConfig(newCfg);
        // create demo services if requested and the registry is empty
        const reg = loadRegistry();
        if (body.installDemo && reg.services.length === 0) {
          reg.services = demoServices();
          saveRegistry(reg);
        }
        return json(res, 200, { ok: true, token, port: newCfg.port, message: 'Setup complete. Keep the token safe.' });
      }
      if (p.startsWith('/web/')) return serveAsset(res, p);
      return json(res, 503, { ok: false, message: 'Setup required. Open / in the browser.' });
    }

    // ---- Normalbetrieb ----
    const needsAuth = (method !== 'GET');
    if (needsAuth) {
      if (!originOk(req, PORT)) return json(res, 403, { ok: false, message: 'Origin rejected' });
      const tok = req.headers['x-synth-token'] || u.searchParams.get('token');
      if (!tokenOk(tok, cfg.token)) return json(res, 401, { ok: false, message: 'Token missing or wrong' });
    }

    if (method === 'GET' && p === '/') return sendDashboard(res, cfg);
    if (method === 'GET' && p === '/api/v1/status') return json(res, 200, await allStatus());

    if (method === 'GET' && p === '/api/v1/services') return json(res, 200, loadRegistry());

    if (method === 'PUT' && p === '/api/v1/services') {
      const body = await readBody(req);
      if (!body || !Array.isArray(body.services)) return json(res, 400, { ok: false, message: 'services[] erwartet' });
      const bad = [];
      body.services.forEach((s, i) => { const e = validateService(s); if (e.length) bad.push({ i, e }); });
      if (bad.length) return json(res, 400, { ok: false, message: 'Validierung fehlgeschlagen', details: bad });
      const reg = loadRegistry();
      reg.services = body.services; reg.version = (reg.version || 1) + 1; reg.updated = nowIso();
      saveRegistry(reg);
      return json(res, 200, { ok: true, count: reg.services.length });
    }

    // ---- Config (discovery roots) ----
    if (method === 'GET' && p === '/api/v1/config') {
      const c = loadConfig() || {};
      return json(res, 200, { ok: true, port: c.port, userName: c.userName || '', discoverRoots: currentRoots(), universeBase: universeBase(), universeSource: universeSource(), portSeriesBase: portSeriesBase(), appPorts: c.appPorts || {} });
    }
    if (method === 'POST' && p === '/api/v1/config') {
      const body = await readBody(req);
      if (!body) return json(res, 400, { ok: false, message: 'invalid body' });
      const c = loadConfig() || {};
      if (Array.isArray(body.discoverRoots)) c.discoverRoots = body.discoverRoots.filter(x => typeof x === 'string' && x.trim()).slice(0, 20);
      if (typeof body.userName === 'string') { const n = cleanUser(body.userName); if (n) c.userName = n; else delete c.userName; }
      if (typeof body.universeBase === 'string' && body.universeBase.trim()) c.universeBase = body.universeBase.trim();
      if (typeof body.universeSource === 'string' && body.universeSource.trim()) c.universeSource = body.universeSource.trim();
      if (body.portSeriesBase != null) { const n = Number(body.portSeriesBase); if (Number.isInteger(n) && n >= 1024 && n <= 65000) c.portSeriesBase = n; }
      if (body.appPorts && typeof body.appPorts === 'object') {
        const ap = {};
        for (const k of Object.keys(body.appPorts)) {
          const n = Number(body.appPorts[k]);
          if (/^[a-z0-9-]{1,40}$/.test(k) && Number.isInteger(n) && n >= 1024 && n <= 65535) ap[k] = n;
        }
        c.appPorts = ap;
      }
      saveConfig(c);
      return json(res, 200, { ok: true, userName: c.userName || '', discoverRoots: currentRoots(), universeBase: universeBase(), universeSource: universeSource(), portSeriesBase: portSeriesBase(), appPorts: c.appPorts || {} });
    }

    // ---- Universe-Launcher ----
    if (method === 'GET' && p === '/api/v1/universe') return json(res, 200, await universeState());
    if (method === 'POST' && p === '/api/v1/universe/install') {
      const body = await readBody(req);
      const slug = body && body.slug;
      const cat = loadCatalog();
      const a = (cat.apps || []).find(x => x.slug === slug);
      if (!a) return json(res, 404, { ok: false, message: 'App unknown' });
      if (a.status === 'concept') return json(res, 400, { ok: false, message: 'Concept app — no installation' });
      const owner = (cat.defaults && cat.defaults.githubOwner) || 'SYNTHTECHLABS';
      if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(a.repo) || !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(owner)) return json(res, 400, { ok: false, message: 'Invalid catalog entry' });
      let dir = bundleDir(a.repo);
      let script = path.join(dir, 'install.sh');
      let log = '';
      if (fs.existsSync(script) && fs.existsSync(path.join(dir, '.git'))) {
        // Already downloaded earlier: refresh to the latest published version (best effort — offline just keeps the local copy).
        const g = await runGit(['pull', '--ff-only', '-q'], dir);
        log = g.code === 0 ? 'Updated source from GitHub.\n\n' : 'Could not refresh source (offline?) — using the local copy.\n\n';
      }
      if (!fs.existsSync(script)) {
        // Fetch the bundle from GitHub (public repo, plain https, argv-only git — no shell).
        const url = 'https://github.com/' + owner + '/' + a.repo + '.git';
        const manual = "git clone " + url + " '" + dir.replace(/'/g, "'\\''") + "' && cd '" + dir.replace(/'/g, "'\\''") + "' && bash install.sh";
        if (fs.existsSync(dir) && fs.readdirSync(dir).length) return json(res, 409, { ok: false, slug, message: 'Source folder exists but has no install.sh: ' + dir + ' — remove it and retry.' });
        fs.mkdirSync(path.dirname(dir), { recursive: true });
        const g = await runGit(['clone', '--depth', '1', url, dir]);
        if (g.code !== 0) {
          try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
          const noGit = g.code === 127;
          return json(res, 200, { ok: false, needsFetch: true, slug, repo: a.repo, command: manual,
            message: (noGit ? 'git is not installed (pkg install git). ' : 'Download from GitHub failed (network or repo missing). ') + 'You can fetch it manually in Termux, then tap Install again.', output: g.text.trim() });
        }
        log = 'Downloaded ' + url + '\n\n';
        script = path.join(dir, 'install.sh');
        if (!fs.existsSync(script)) return json(res, 500, { ok: false, slug, message: 'Downloaded repository has no install.sh', output: log });
      }
      const out = await runInstall(script, dir);
      return json(res, out.code === 0 ? 200 : 500, { ok: out.code === 0, slug, code: out.code, output: log + out.text });
    }
    if (method === 'POST' && p === '/api/v1/universe/start') {
      const body = await readBody(req);
      const slug = body && body.slug;
      const cat = loadCatalog();
      const a = (cat.apps || []).find(x => x.slug === slug);
      if (!a) return json(res, 404, { ok: false, message: 'App unknown' });
      if (a.core) return json(res, 400, { ok: false, message: 'CONTROL already running (core)' });
      const port = resolvedPort(a);
      const dir = path.join(universeBase(), slug);
      const cli = path.join(dir, 'scripts', 'synth-' + slug);
      if (!fs.existsSync(cli)) return json(res, 404, { ok: false, message: 'not installed' });
      { const pr = await probePort(port, 350); if (pr && pr.up) return json(res, 200, { ok: true, running: true, port, message: 'already running on :' + port }); }
      // Force the port: write it into the app config (kit prefers config.port) + env as a safeguard.
      try {
        const cf = appConfigFile(slug);
        fs.mkdirSync(path.dirname(cf), { recursive: true });
        const ac = readJson(cf, {}) || {};
        ac.port = port; ac.bind = '127.0.0.1';
        writeJson(cf, ac, 0o600);
      } catch (e) {}
      const env = Object.assign({}, process.env); env[appPortEnv(slug)] = String(port);
      try { const ch = spawn('bash', [cli, 'start'], { cwd: dir, detached: true, stdio: 'ignore', env }); ch.unref(); }
      catch (e) { return json(res, 500, { ok: false, message: e.message }); }
      return json(res, 202, { ok: true, slug, port, message: 'started on :' + port });
    }
    if (method === 'POST' && p === '/api/v1/universe/stop') {
      const body = await readBody(req);
      const slug = body && body.slug;
      const cat = loadCatalog();
      const a = (cat.apps || []).find(x => x.slug === slug);
      if (!a) return json(res, 404, { ok: false, message: 'App unknown' });
      if (a.core) return json(res, 400, { ok: false, message: 'CONTROL cannot stop itself' });
      const dir = path.join(universeBase(), slug);
      const cli = path.join(dir, 'scripts', 'synth-' + slug);
      if (!fs.existsSync(cli)) return json(res, 404, { ok: false, message: 'not installed' });
      const out = await runInstall(cli, dir, ['stop']);
      return json(res, 200, { ok: true, slug, message: 'Stop executed', output: out.text.slice(-2000) });
    }
    if (method === 'POST' && p === '/api/v1/universe/uninstall') {
      const body = await readBody(req);
      const slug = body && body.slug;
      const cat = loadCatalog();
      const a = (cat.apps || []).find(x => x.slug === slug);
      if (!a) return json(res, 404, { ok: false, message: 'App unknown' });
      if (a.core) return json(res, 400, { ok: false, message: 'CONTROL cannot remove itself' });
      const dir = path.join(universeBase(), slug);
      if (!fs.existsSync(dir)) return json(res, 404, { ok: false, message: 'not installed' });
      const script = path.join(dir, 'uninstall.sh');
      // uninstall.sh entfernt nur den Code (App-Dir + CLI-Symlink); Nutzerdaten (~/.config, ~/.local/share) bleiben erhalten.
      if (!fs.existsSync(script)) return json(res, 404, { ok: false, message: 'Uninstaller not found' });
      const out = await runInstall(script, dir, []); // ohne --purge → Nutzerdaten bleiben erhalten
      return json(res, out.code === 0 ? 200 : 500, { ok: out.code === 0, slug, code: out.code, output: out.text });
    }

    // ---- Bridge-Connector / Discovery ----
    if (method === 'GET' && p === '/api/v1/discover') {
      const proposals = discover.annotate(discover.scan(currentRoots(), { maxDepth: 2 }), loadRegistry().services);
      return json(res, 200, { ok: true, roots: currentRoots(), proposals });
    }

    if (method === 'POST' && p === '/api/v1/discover/import') {
      const body = await readBody(req);
      if (!body || !Array.isArray(body.ids)) return json(res, 400, { ok: false, message: 'ids[] erwartet' });
      const byId = new Map(discover.scan(currentRoots(), { maxDepth: 2 }).map(x => [x.id, x]));
      const reg = loadRegistry();
      const have = new Set(reg.services.map(s => s.id));
      const added = [], skipped = [];
      for (const id of body.ids) {
        const prop = byId.get(id);
        if (!prop) { skipped.push({ id, reason: 'not found' }); continue; }
        if (have.has(id)) { skipped.push({ id, reason: 'already present' }); continue; }
        const svc = { id: prop.id, name: prop.name, type: 'service', port: prop.port || null, cwd: prop.cwd, start: prop.start, stop: null, autostart: 'manual', risk: 'normal', confirm: false, note: 'Imported via Bridge (' + prop.source + ')' };
        const errs = validateService(svc);
        if (errs.length) { skipped.push({ id, reason: errs.join('; ') }); continue; }
        reg.services.push(svc); have.add(id); added.push(id);
      }
      reg.version = (reg.version || 1) + 1; reg.updated = nowIso();
      saveRegistry(reg);
      return json(res, 200, { ok: true, added, skipped, count: reg.services.length });
    }

    let m = p.match(/^\/api\/v1\/service\/([a-zA-Z0-9._-]+)\/(start|stop|restart)$/);
    if (method === 'POST' && m) {
      const reg = loadRegistry();
      const s = reg.services.find(x => x.id === m[1]);
      if (!s) return json(res, 404, { ok: false, message: 'Service unknown' });
      try {
        if (m[2] === 'start') return json(res, 200, await startService(s));
        if (m[2] === 'stop') return json(res, 200, await stopService(s));
        if (m[2] === 'restart') { await stopService(s); const r = await startService(s); return json(res, 200, r); }
      } catch (e) { return json(res, 409, { ok: false, message: e.message }); }
    }

    m = p.match(/^\/api\/v1\/service\/([a-zA-Z0-9._-]+)\/log$/);
    if (method === 'GET' && m) {
      const file = path.join(LOG_DIR, m[1] + '.log');
      try {
        const data = fs.readFileSync(file, 'utf8');
        const tail = data.split('\n').slice(-200).join('\n');
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(tail);
      } catch (e) { return json(res, 404, { ok: false, message: 'kein Log' }); }
    }

    if (p.startsWith('/web/')) return serveAsset(res, p);

    return json(res, 404, { ok: false, message: 'not found' });
  };

  http.createServer(handler).listen(PORT, HOST, () => {
    console.log('============================================================');
    console.log(' ' + APP + ' v' + VERSION + (bootSetup ? '  [SETUP]' : ''));
    console.log(' URL : http://127.0.0.1:' + PORT + '/');
    console.log(' DATA: ' + DATA_DIR);
    console.log('============================================================');
    if (bootSetup) console.log('First-time setup: open in the browser.');
  });
}

function serveAsset(res, p) {
  const rel = p.replace(/^\/web\//, '').replace(/\.\./g, '');
  const file = path.join(WEB_DIR, rel);
  const ext = path.extname(file).toLowerCase();
  const types = { '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm' };
  sendFile(res, file, types[ext] || 'application/octet-stream');
}

// ---- Demo services (neutral, for the core flow) ----
function demoServices() {
  const node = process.execPath;
  return [
    { id: 'demo-clock', name: 'Demo · Clock Service', type: 'service', port: 39001,
      start: [node, path.join(DEMO_DIR, 'demo-clock.js')], stop: null,
      cwd: DEMO_DIR, autostart: 'manual', risk: 'normal', confirm: false,
      note: 'Neutraler Testdienst: HTTP-Uhr auf Port 39001.' },
    { id: 'demo-echo', name: 'Demo · Echo Service', type: 'service', port: 39002,
      start: [node, path.join(DEMO_DIR, 'demo-echo.js')], stop: null,
      cwd: DEMO_DIR, autostart: 'manual', risk: 'normal', confirm: false,
      note: 'Neutraler Testdienst: Echo auf Port 39002.' }
  ];
}

module.exports = { startServer, loadConfig, saveConfig, makeToken, loadRegistry, saveRegistry, demoServices, validateService, defaultRegistry, CONFIG_FILE, REGISTRY_FILE, DATA_DIR, CONFIG_DIR };

if (require.main === module) startServer();
