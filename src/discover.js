'use strict';
/*
 * SYNTH.CONTROL — Bridge-Connector / Discovery.
 * Durchsucht konfigurierte Wurzelverzeichnisse nach lauffähigen Diensten und
 * erzeugt VORSCHLÄGE für Registry-Einträge (argv-basiert). Führt NICHTS aus.
 *
 * Erkennungs-Stufen (nach Vertrauen):
 *   1. synth-app.yaml   (Manifest: id/name/port; Start über CLI scripts/synth-<id>)
 *   2. service.conf     (KEY=VALUE: ENTRY/PORT/MODE/cwd)   — SYNTH-Pipeline-Konvention
 *   3. start.sh         (Start: bash start.sh)
 *   4. package.json     (name; scripts.start → npm start; sonst main → node main)
 *
 * Sicherheit: nur argv-Listen; keine Shell-Strings; Discovery liest nur Metadaten/Dateien,
 * startet keine Prozesse; Import erfolgt separat und explizit.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

const SKIP = new Set(['node_modules', '.git', 'backups', 'logs', 'runtime', '.cache', 'dist', 'build', '.gradle']);
const NODE = process.execPath;

function expandHome(p) { if (!p) return p; if (p === '~') return os.homedir(); if (p.startsWith('~/')) return path.join(os.homedir(), p.slice(2)); return p; }
function sanitizeId(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64); }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
function readText(p) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } }

function parseConf(text) { // einfache KEY=VALUE-Konfig
  const out = {};
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/); if (!m) continue;
    let v = m[2].trim().replace(/^["']|["']$/g, '');
    out[m[1]] = v;
  }
  return out;
}

function parseYamlPort(text) { // nur die paar Felder, die wir brauchen — kein YAML-Parser
  const get = re => { const m = String(text || '').match(re); return m ? m[1].trim().replace(/^["']|["']$/g, '') : null; };
  return { id: get(/^\s*id:\s*(.+)$/m), name: get(/^\s*name:\s*(.+)$/m), port: get(/default_port:\s*([0-9]+)/) };
}

// Erkennt EINEN Dienst in einem Verzeichnis → Vorschlag oder null.
function detect(dir) {
  const base = path.basename(dir);

  // 1) Manifest
  const yaml = readText(path.join(dir, 'synth-app.yaml'));
  if (yaml) {
    const y = parseYamlPort(yaml);
    const id = sanitizeId(y.id || base);
    const cli = path.join(dir, 'scripts', 'synth-' + id);
    let start = null;
    if (isFile(cli)) start = [cli, 'start'];
    else if (isFile(path.join(dir, 'src', 'server.js'))) start = [NODE, path.join(dir, 'src', 'server.js')];
    if (start) return { id, name: y.name || id, start, cwd: dir, port: y.port ? Number(y.port) : null, source: 'manifest', path: dir };
  }

  // 2) service.conf
  const confText = readText(path.join(dir, 'service.conf'));
  if (confText) {
    const c = parseConf(confText);
    const entry = c.ENTRY || c.MAIN;
    const cwd = expandHome(c.CWD || c.ROOT || c.WA_ROOT || dir);
    let start = null;
    if ((c.MODE || 'node').toLowerCase() === 'node' && entry) start = [NODE, path.isAbsolute(entry) ? entry : path.join(cwd, entry)];
    else if (isFile(path.join(dir, 'start.sh'))) start = [process.env.SHELL || '/data/data/com.termux/files/usr/bin/bash', path.join(dir, 'start.sh')];
    if (start) return { id: sanitizeId(c.ID || base), name: c.NAME || base, start, cwd, port: c.PORT ? Number(c.PORT) : null, source: 'service.conf', path: dir };
  }

  // 3) start.sh
  if (isFile(path.join(dir, 'start.sh'))) {
    return { id: sanitizeId(base), name: base, start: ['/data/data/com.termux/files/usr/bin/bash', path.join(dir, 'start.sh')], cwd: dir, port: null, source: 'start.sh', path: dir };
  }

  // 4) package.json
  const pkgText = readText(path.join(dir, 'package.json'));
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText);
      let start = null;
      if (pkg.scripts && pkg.scripts.start) start = ['npm', 'start'];
      else if (pkg.main && isFile(path.join(dir, pkg.main))) start = [NODE, path.join(dir, pkg.main)];
      if (start) return { id: sanitizeId(pkg.name || base), name: pkg.name || base, start, cwd: dir, port: null, source: 'package.json', path: dir };
    } catch (e) {}
  }

  return null;
}

// Scannt Wurzeln bis maxDepth und sammelt Vorschläge (ein Dienst je Verzeichnis).
function scan(roots, opts) {
  opts = opts || {};
  const maxDepth = opts.maxDepth == null ? 2 : opts.maxDepth;
  const seen = new Set();
  const found = [];
  function walk(dir, depth) {
    if (depth > maxDepth) return;
    if (!isDir(dir)) return;
    const prop = detect(dir);
    if (prop && !seen.has(prop.path)) { seen.add(prop.path); found.push(prop); }
    // tiefer gehen (auch wenn hier schon etwas gefunden wurde: Unterprojekte möglich)
    let entries = [];
    try { entries = fs.readdirSync(dir); } catch (e) { return; }
    for (const name of entries) {
      if (name.startsWith('.') || SKIP.has(name)) continue;
      const full = path.join(dir, name);
      if (isDir(full)) walk(full, depth + 1);
    }
  }
  for (const r of (roots || [])) walk(expandHome(r), 0);
  return found;
}

// Markiert Vorschläge gegen eine bestehende Registry (new/known) und validiert grob.
function annotate(proposals, existingServices) {
  const have = new Set((existingServices || []).map(s => s.id));
  const havePorts = new Map();
  for (const s of (existingServices || [])) if (s.port) havePorts.set(Number(s.port), s.id);
  return proposals.map(p => {
    const portClash = p.port && havePorts.has(Number(p.port)) && havePorts.get(Number(p.port)) !== p.id;
    return Object.assign({}, p, { status: have.has(p.id) ? 'known' : 'new', portClash: !!portClash });
  });
}

module.exports = { scan, detect, annotate, DEFAULT_ROOTS: ['~/synth/apps'] };
