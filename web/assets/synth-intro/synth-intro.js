/*!
 * SYNTH · Intro  v1.0.0
 * Die Kaltstart-Animation von synthtechlabs.com als eigenständiger Baustein (Web Component).
 * Herausgelöst aus SYNTH · SIGNAL (site/js/film.js und site/css/film.css, Fassung v6)
 * von Claude Code Desktop am 18.12.2026.
 *
 * Ohne Abhängigkeiten und ohne Aufrufe nach außen: Logo, Ton und Schriften kommen aus ./assets/.
 * Gespeichert wird nur sessionStorage[storage-key] = "1" (Intro in dieser Sitzung gesehen).
 *
 *   <script src="synth-intro/synth-intro.js"></script>
 *   <synth-intro></synth-intro>
 *
 * Optionen, Ereignisse und JavaScript-Aufrufe: LIESMICH.md
 */
(() => {
  'use strict';
  if (!('customElements' in window) || customElements.get('synth-intro')) return;

  const VERSION = '1.0.0';

  /* Ordner dieses Skripts, damit assets/ ohne Pfadangabe gefunden wird */
  const SCRIPT = document.currentScript || document.querySelector('script[src*="synth-intro"]');
  const HERE = (() => { try { return new URL('.', SCRIPT.src).href; } catch (e) { return ''; } })();

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Knopftexte wie auf der Website: Eintreten · Intro überspringen · System bereit */
  const TEXT = {
    de: ['Eintreten', 'Intro überspringen', 'System bereit'],
    en: ['Enter', 'Skip intro', 'System ready'],
    fr: ['Entrer', 'Passer l’intro', 'Système prêt'],
    it: ['Entra', 'Salta l’intro', 'Sistema pronto'],
    es: ['Entrar', 'Saltar intro', 'Sistema listo'],
    nl: ['Binnengaan', 'Intro overslaan', 'Systeem gereed'],
    ja: ['入る', 'イントロをスキップ', 'システム準備完了'],
    'zh-Hans': ['进入', '跳过开场', '系统就绪'],
    'zh-Hant': ['進入', '略過開場', '系統就緒']
  };

  function pickLang(want) {
    const list = [want, document.documentElement.lang].concat(Array.from(navigator.languages || [navigator.language || 'de']));
    for (const n of list) {
      if (!n) continue;
      if (TEXT[n]) return n;
      const l = String(n).toLowerCase();
      if (l.startsWith('zh')) return /tw|hk|mo|hant/.test(l) ? 'zh-Hant' : 'zh-Hans';
      const b = l.split('-')[0];
      if (TEXT[b]) return b;
    }
    return 'de';
  }

  /* Protokollzeilen der Website (Szene 00) */
  const LINES = [
    'SYNTH//BIOS 2019 · cold start',
    'CPU  architect.core ........... OK',
    'BUS  signal.trace ............. OK',
    'NET  signal.node .............. OK',
    'LAB  galaxy.fold / termux ..... OK',
    'MOD  shopify · wordpress · api  OK',
    'SEC  loopback-only ............ OK',
    'USR  salih.kurtlar ............ FOUND'
  ];

  /* ─── Darstellung (im Shadow DOM, wirkt nicht auf die Seite) ─── */
  const CSS = `
:host { all: initial; position: fixed; inset: 0; z-index: var(--synth-intro-z, 9999); display: block; }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
.boot {
  --sig: var(--synth-intro-signal, #3aa0ff);
  --glow: var(--synth-intro-glow, #7fe7ff);
  --ink: var(--synth-intro-ink, #cfe6ff);
  --dim: var(--synth-intro-dim, #6f8fbf);
  --log: var(--synth-intro-log, #5c7aa6);
  --meta: var(--synth-intro-meta, #4a6390);
  --neon: var(--synth-intro-neon, #5af78e);
  --bg1: var(--synth-intro-bg, #071225);
  --bg2: var(--synth-intro-bg-edge, #02040a);
  --btn-ink: var(--synth-intro-button-ink, #02101a);
  --ease: cubic-bezier(.2, .7, .1, 1);
  --ease-io: cubic-bezier(.7, 0, .2, 1);
  --f-body: "SynthIntro Plex", "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", "Hiragino Sans", "PingFang SC", "Microsoft YaHei", sans-serif;
  --f-disp: "SynthIntro Chakra", "Chakra Petch", var(--f-body);
  --f-mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
  position: absolute; inset: 0; overflow: hidden;
  display: grid; place-items: center;
  background: radial-gradient(ellipse at center, var(--bg1) 0%, var(--bg2) 62%);
  color: var(--ink);
  font: 400 14px/1.5 var(--f-body); letter-spacing: normal; text-align: left;
  -webkit-font-smoothing: antialiased;
  transition: background-color .9s, opacity .9s;
}
.boot-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 3; }
.letterbox { position: absolute; left: 0; right: 0; height: 11vh; background: #000; z-index: 4; transition: transform 1.1s var(--ease-io); }
.lb-top { top: 0; } .lb-bottom { bottom: 0; }
:host([letterbox="off"]) .letterbox { display: none; }
.boot.is-exit .lb-top { transform: translateY(-100%); }
.boot.is-exit .lb-bottom { transform: translateY(100%); }
.boot.is-exit { background: transparent; }
.boot.is-gone { opacity: 0; pointer-events: none; }

.hud {
  --s: min(60vmin, 560px);
  position: relative; width: var(--s); height: var(--s);
  margin-top: -7vh;
  transition: transform 1s var(--ease-io), opacity .8s, filter .6s;
}
.hud-rings { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.hud-rings stop { stop-color: var(--sig); }
.hud-rings .r { fill: none; stroke: var(--sig); transform-box: fill-box; transform-origin: center; }
.r-ticks { stroke-width: 10; stroke-dasharray: .5 2.5; opacity: .45; animation: ring-in .9s .05s var(--ease) both; }
.r-outer { stroke-width: 1; opacity: .35; animation: ring-in .9s .1s var(--ease) both; }
.hud-rings .r-arc { stroke-width: 3; stroke: var(--glow); filter: drop-shadow(0 0 6px var(--glow)); }
.r-arc.a1 { stroke-dasharray: 17 83; animation: ring-in .9s .2s var(--ease) both, spin 5.5s linear infinite; }
.r-arc.a2 { stroke-dasharray: 7 93; stroke-dashoffset: 50; animation: ring-in .9s .25s var(--ease) both, spin-rev 3.6s linear infinite; }
.r-dash { stroke-width: 6; stroke-dasharray: 1 3; opacity: .4; animation: ring-in .9s .3s var(--ease) both, spin-rev 40s linear infinite; }
.r-thin { stroke-width: 1; opacity: .22; animation: ring-in .9s .35s var(--ease) both; }
.r-seg { stroke-width: 16; stroke-dasharray: 21 4; opacity: .14; animation: ring-in .9s .4s var(--ease) both, spin 22s linear infinite; }
.hud-rings .r-prog { stroke-width: 3; stroke: var(--glow); stroke-dasharray: 100; stroke-dashoffset: 100; transform: rotate(-90deg); filter: drop-shadow(0 0 5px var(--glow)); }
.hud-cross line { stroke: var(--sig); stroke-width: 1; opacity: .5; }
.hud-labels text { fill: var(--dim); font: 600 11px var(--f-mono); letter-spacing: .3em; }
.hud-labels .state { fill: var(--glow); }
@keyframes ring-in { from { opacity: 0; transform: scale(.7) rotate(-40deg); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes spin-rev { to { transform: rotate(-360deg); } }

.hud-core {
  position: absolute; inset: 27%;
  border-radius: 50%; overflow: hidden;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--glow) 35%, transparent), 0 0 60px color-mix(in srgb, var(--sig) 45%, transparent), inset 0 0 40px rgba(0, 0, 0, .8);
  animation: core-in 1.3s .3s var(--ease) both;
  transition: opacity .25s;
}
.hud-logo { display: block; width: 100%; height: 100%; object-fit: cover; transform: scale(1.2); }
@keyframes core-in { from { opacity: 0; transform: scale(.6); filter: brightness(3) blur(8px); } }
.hud-pct {
  position: absolute; left: 50%; bottom: 16.5%; transform: translateX(-50%);
  font: 700 15px/1 var(--f-disp); letter-spacing: .2em; color: var(--glow);
}
.hud-pct small { font-size: 10px; margin-left: 3px; opacity: .7; }
.boot.is-lock .hud { transform: scale(1.04); filter: brightness(1.8); }
.boot.is-exit .hud { transform: scale(1.5); opacity: 0; }
.boot.is-exit .hud-core { opacity: 0; }
.boot.is-exit .boot-log, .boot.is-exit .boot-actions, .boot.is-exit .boot-meta { opacity: 0; }

.boot-log {
  position: absolute; left: max(4vw, 20px); bottom: calc(11vh + 22px); z-index: 5;
  margin: 0; padding: 0; list-style: none;
  font: 500 11px/1.75 var(--f-mono); color: var(--log); letter-spacing: .04em; white-space: pre;
  transition: opacity .4s;
}
.boot-log li { animation: log-in .3s var(--ease) both; }
.boot-log li:last-child { color: var(--glow); }
@keyframes log-in { from { opacity: 0; transform: translateX(-8px); } }
.boot-meta {
  position: absolute; top: calc(11vh + 18px); left: max(4vw, 20px); right: max(4vw, 20px); z-index: 5;
  display: flex; justify-content: space-between;
  font: 500 10px/1 var(--f-mono); letter-spacing: .28em; color: var(--meta); transition: opacity .4s;
}
.boot-meta span:last-child { color: var(--neon); animation: blink 1.2s steps(2) infinite; }
@keyframes blink { 50% { opacity: .2; } }
.boot-actions {
  position: absolute; left: 0; right: 0; bottom: calc(11vh + 22px); z-index: 6;
  display: flex; flex-direction: column; align-items: center; gap: 14px;
  transition: opacity .4s;
}
.boot-ready { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

button { margin: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
button:focus-visible { outline: 2px solid var(--glow); outline-offset: 3px; }
.btn {
  --cut: 10px;
  display: inline-flex; align-items: center; gap: 14px;
  padding: 16px 24px; border: 0;
  font: 600 13px/1 var(--f-body); letter-spacing: .14em; text-transform: uppercase;
  clip-path: polygon(0 0, calc(100% - var(--cut)) 0, 100% var(--cut), 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
  transition: transform .35s var(--ease), box-shadow .35s, opacity .6s var(--ease);
}
.btn:hover { transform: translateY(-2px); }
.btn-enter { background: var(--glow); color: var(--btn-ink); opacity: 0; transform: translateY(8px); }
.boot.is-ready .btn-enter { opacity: 1; transform: none; animation: enter-pulse 2s 1s infinite; }
.boot.is-ready .btn-enter:hover { transform: translateY(-2px); }
@keyframes enter-pulse { 50% { box-shadow: 0 0 40px color-mix(in srgb, var(--glow) 55%, transparent); } }
.btn-ico { font-size: 15px; }
:host([sound="off"]) .btn-ico { display: none; }
.btn-text {
  background: none; border: 0; padding: 6px 2px;
  font: 500 12px/1 var(--f-mono); letter-spacing: .14em; text-transform: uppercase;
  color: var(--dim); border-bottom: 1px solid color-mix(in srgb, var(--dim) 35%, transparent);
}
.btn-text:hover { color: var(--ink); border-color: var(--glow); }
@media (max-width: 640px) { .boot-log { display: none; } .boot-meta span:nth-child(2) { display: none; } }
`;

  function markup(o) {
    return `
<div class="boot" part="overlay" role="dialog" aria-modal="true" aria-label="Intro">
  <div class="letterbox lb-top"></div>
  <div class="letterbox lb-bottom"></div>
  <canvas class="boot-canvas" aria-hidden="true"></canvas>
  <div class="hud" aria-hidden="true">
    <svg class="hud-rings" viewBox="0 0 600 600">
      <defs>
        <radialGradient id="si-glow" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stop-opacity="0"/>
          <stop offset="72%" stop-opacity=".22"/>
          <stop offset="100%" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="300" cy="300" r="296" fill="url(#si-glow)"/>
      <circle class="r r-ticks" cx="300" cy="300" r="286" pathLength="360"/>
      <circle class="r r-outer" cx="300" cy="300" r="270"/>
      <circle class="r r-arc a1" cx="300" cy="300" r="252" pathLength="100"/>
      <circle class="r r-arc a2" cx="300" cy="300" r="252" pathLength="100"/>
      <circle class="r r-dash" cx="300" cy="300" r="232" pathLength="200"/>
      <circle class="r r-thin" cx="300" cy="300" r="214"/>
      <circle class="r r-seg" cx="300" cy="300" r="200" pathLength="100"/>
      <circle class="r r-prog" cx="300" cy="300" r="186" pathLength="100"/>
      <g class="hud-cross">
        <line x1="300" y1="0" x2="300" y2="40"/><line x1="300" y1="560" x2="300" y2="600"/>
        <line x1="0" y1="300" x2="40" y2="300"/><line x1="560" y1="300" x2="600" y2="300"/>
      </g>
      <g class="hud-labels">
        <text x="300" y="72" text-anchor="middle">${esc(o.label)}</text>
        <text class="state" x="300" y="540" text-anchor="middle">INIT</text>
        <text x="64" y="304">W</text><text x="528" y="304">E</text>
      </g>
    </svg>
    <div class="hud-core"><img class="hud-logo" src="${esc(o.logo)}" alt="" width="512" height="512" decoding="async"></div>
    <div class="hud-pct"><span class="pct">000</span><small>%</small></div>
  </div>
  <ol class="boot-log" aria-hidden="true"></ol>
  <div class="boot-meta" aria-hidden="true">${o.meta.map(m => `<span>${esc(m)}</span>`).join('')}</div>
  <div class="boot-actions">
    <p class="boot-ready" role="status"></p>
    <button type="button" class="btn btn-enter" part="enter"><span class="btn-ico" aria-hidden="true">♪</span><span>${esc(o.text[0])}</span></button>
    <button type="button" class="btn-text" part="skip">${esc(o.text[1])}</button>
  </div>
</div>`;
  }

  /* ─── Schriften: einmal pro Seite, über die FontFace-Schnittstelle (kein <style> nötig) ─── */
  const fontsDone = new Set();
  function loadFonts(base) {
    if (fontsDone.has(base) || !('FontFace' in window) || !document.fonts) return;
    fontsDone.add(base);
    [['SynthIntro Chakra', 'chakra-petch-700.woff2', '700'], ['SynthIntro Plex', 'ibm-plex-sans.woff2', '100 700']].forEach(([fam, file, weight]) => {
      try {
        const f = new FontFace(fam, `url("${base}fonts/${file}") format("woff2")`, { weight, display: 'swap' });
        document.fonts.add(f);
        f.load().catch(() => { /* Ersatzschrift */ });
      } catch (e) { /* Ersatzschrift */ }
    });
  }

  /* ─── Ton: erst nach „Eintreten“, also nach einer Geste ─── */
  let actx = null;
  function audio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!actx && AC) actx = new AC();
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function blip(freq, dur, type, vol) {
    const c = audio();
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2600;
    o.type = type; o.frequency.value = freq;
    const n = c.currentTime;
    g.gain.setValueAtTime(0, n);
    g.gain.linearRampToValueAtTime(vol, n + .012);
    g.gain.exponentialRampToValueAtTime(.0001, n + dur);
    o.connect(f); f.connect(g); g.connect(c.destination);
    o.start(n); o.stop(n + dur + .03);
  }

  class SynthIntro extends HTMLElement {
    constructor() {
      super();
      this._shadow = this.attachShadow({ mode: 'open' });
      this._running = null;
      this._gen = 0;
      this._lines = null;
    }

    connectedCallback() {
      if (this._connected) return;
      this._connected = true;
      if (this.hasAttribute('manual')) { this.hidden = true; return; }
      this.play();
    }

    disconnectedCallback() { if (this._stop) this._stop(); }

    /* Zeilen: Eigenschaft .lines, sonst <li> im Element, sonst die der Website */
    get lines() {
      if (this._lines) return this._lines.slice();
      const li = Array.from(this.querySelectorAll('li')).map(n => n.textContent.trim()).filter(Boolean);
      return li.length ? li : LINES.slice();
    }
    set lines(v) { this._lines = Array.isArray(v) && v.length ? v.map(String) : null; }

    get version() { return VERSION; }

    _attr(name, def) { const v = this.getAttribute(name); return v == null || v === '' ? def : v; }
    _num(name, def) { const v = parseFloat(this.getAttribute(name)); return Number.isFinite(v) && v >= 0 ? v : def; }
    _key() { return this._attr('storage-key', 'synth-intro-seen'); }

    /* Ob das Intro jetzt laufen soll. null = ja, sonst der Grund */
    _decide(force) {
      let q = null;
      try { q = new URLSearchParams(location.search).get(this._attr('param', 'intro')); } catch (e) { /* ohne URL */ }
      if (!force && q === '0') return 'off';
      if (force || q === '1') return null;
      const full = this._attr('motion', 'auto') === 'full' || document.documentElement.classList.contains('motion-full');
      if (!full && matchMedia('(prefers-reduced-motion: reduce)').matches) return 'reduced';
      if (this._attr('once', 'session') !== 'always') {
        try { if (sessionStorage.getItem(this._key())) return 'seen'; } catch (e) { /* privat */ }
      }
      return null;
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }

    /* Startet das Intro. Ergebnis: Promise mit { how, sound }.
       how: enter | auto | skip | off | reduced | seen */
    play(opts = {}) {
      if (this._running) return this._running;
      const why = this._decide(!!opts.force);
      if (why) {
        this.hidden = true;
        const d = { how: why, sound: false };
        this._emit('synth-intro-done', d);
        return Promise.resolve(d);
      }
      this._running = new Promise(resolve => this._run(resolve));
      return this._running;
    }

    replay() { return this.play({ force: true }); }
    skip() { if (this._stop) this._stop(); }

    _run(resolve) {
      const gen = ++this._gen;
      const base = this._attr('assets', HERE + 'assets/');
      const opt = {
        label: this._attr('label', 'SYNTH//CORE'),
        meta: this._attr('meta', 'SYNTH TECH LABS|SIGNAL · LIVE|REC ●').split('|').slice(0, 3),
        logo: this._attr('logo', base + 'logo.png'),
        text: TEXT[pickLang(this.getAttribute('lang'))]
      };
      const soundOn = this._attr('sound', '') !== 'off';
      const soundUrl = soundOn ? this._attr('sound', base + 'intro.mp3') : null;
      const DUR = this._num('duration', 2900);
      const AUTO = this._num('auto-leave', 3400);
      const motionFull = this._attr('motion', 'auto') === 'full' || document.documentElement.classList.contains('motion-full');
      this._reduce = !motionFull && matchMedia('(prefers-reduced-motion: reduce)').matches;

      loadFonts(base);
      const R = this._shadow;
      if ('adoptedStyleSheets' in R && 'replaceSync' in CSSStyleSheet.prototype) {
        if (!SynthIntro._sheet) { SynthIntro._sheet = new CSSStyleSheet(); SynthIntro._sheet.replaceSync(CSS); }
        R.adoptedStyleSheets = [SynthIntro._sheet];
        R.innerHTML = markup(opt);
      } else {
        R.innerHTML = '<style>' + CSS + '</style>' + markup(opt);
      }

      const $ = s => R.querySelector(s);
      const el = $('.boot'), pct = $('.pct'), prog = $('.r-prog'), log = $('.boot-log'), state = $('.state');
      const enter = $('.btn-enter'), skipBtn = $('.btn-text'), readyEl = $('.boot-ready');
      const html = document.documentElement;
      const prevFocus = document.activeElement;
      const lock = [html.style.overflow, document.body ? document.body.style.overflow : ''];

      this.hidden = false;
      this.setAttribute('playing', '');
      html.classList.add('synth-intro-active');
      html.style.overflow = 'hidden';
      if (document.body) document.body.style.overflow = 'hidden';
      this._emit('synth-intro-start', {});

      let start = 0, finished = false, leaving = false, auto = 0, lines = null, sound = false;

      const step = ts => {
        if (finished || leaving || gen !== this._gen) return;
        if (!start) start = ts;
        if (!lines) lines = this.lines;
        const k = clamp((ts - start) / DUR);
        const e = easeIO(k);
        pct.textContent = String(Math.round(e * 100)).padStart(3, '0');
        prog.style.strokeDashoffset = String(100 - e * 100);
        const want = Math.min(lines.length, Math.floor(k * (lines.length + .6)) + 1);
        while (log.children.length < want) {
          const li = document.createElement('li');
          li.textContent = lines[log.children.length];
          log.appendChild(li);
        }
        if (k < 1) requestAnimationFrame(step); else ready();
      };
      /* <li>-Zeilen erst lesen, wenn der Parser das Element ganz gelesen hat */
      this._whenParsed(() => requestAnimationFrame(step));

      const ready = () => {
        el.classList.add('is-ready');
        state.textContent = 'READY';
        readyEl.textContent = opt.text[2];
        enter.focus({ preventScroll: true });
        this._emit('synth-intro-ready', {});
        if (AUTO > 0) auto = setTimeout(() => leave(false), AUTO);
      };

      const leave = withSound => {
        if (leaving || finished) return;
        leaving = true;
        clearTimeout(auto);
        sound = withSound && soundOn;
        if (sound) {
          audio();
          setTimeout(() => blip(880, .18, 'sine', .05), 30);
          try { const a = new Audio(soundUrl); a.volume = .7; a.play().catch(() => {}); } catch (e) { /* ohne Ton */ }
          blip(110, .5, 'sawtooth', .04);
        }
        el.classList.add('is-lock');
        state.textContent = 'LINK';
        setTimeout(() => {
          if (finished) return;
          el.classList.add('is-exit');
          html.classList.add('synth-intro-exit');
          this._dissolve(() => finish(false, withSound ? 'enter' : 'auto'));
        }, 360);
      };

      const finish = (fast, how) => {
        if (finished) return;
        finished = true;
        clearTimeout(auto);
        document.removeEventListener('keydown', onKey);
        el.classList.add('is-exit', 'is-gone');
        html.classList.remove('synth-intro-active', 'synth-intro-exit');
        html.style.overflow = lock[0];
        if (document.body) document.body.style.overflow = lock[1];
        try { sessionStorage.setItem(this._key(), '1'); } catch (e) { /* privat */ }
        this.removeAttribute('playing');
        this._stop = null;
        this._running = null;
        if (prevFocus && prevFocus !== document.body && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
          try { prevFocus.focus({ preventScroll: true }); } catch (e) { /* egal */ }
        } else if (R.activeElement) R.activeElement.blur();
        setTimeout(() => {
          if (gen !== this._gen) return; /* inzwischen neu gestartet */
          this.hidden = true;
          R.innerHTML = '';
        }, fast ? 350 : 900);
        const d = { how: fast ? 'skip' : how, sound };
        this._emit('synth-intro-done', d);
        resolve(d);
      };
      this._stop = () => finish(true, 'skip');

      const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); finish(true, 'skip'); } };
      document.addEventListener('keydown', onKey);
      enter.addEventListener('click', () => leave(true));
      skipBtn.addEventListener('click', () => finish(true, 'skip'));
    }

    _whenParsed(cb) {
      if (document.readyState !== 'loading' || this.nextSibling || !this.parentNode) { cb(); return; }
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        mo.disconnect();
        document.removeEventListener('DOMContentLoaded', go);
        cb();
      };
      const mo = new MutationObserver(() => { if (this.nextSibling) go(); });
      mo.observe(this.parentNode, { childList: true });
      document.addEventListener('DOMContentLoaded', go);
    }

    /* Das Logo zerfällt in Licht. Mit target fliegen die Teilchen in dieses Element,
       sonst stieben sie nach außen. */
    _dissolve(done) {
      const R = this._shadow;
      const cv = R.querySelector('.boot-canvas'), core = R.querySelector('.hud-core'), img = R.querySelector('.hud-logo');
      if (!cv || !core || this._reduce) { done(); return; }
      const ctx = cv.getContext('2d');
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = innerWidth, H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cs = getComputedStyle(R.querySelector('.boot'));
      const glow = cs.getPropertyValue('--glow').trim() || '#7fe7ff';
      const sig = cs.getPropertyValue('--sig').trim() || '#3aa0ff';

      let tEl = null, tr = null;
      const sel = this.getAttribute('target');
      if (sel) {
        try { tEl = document.querySelector(sel); } catch (e) { tEl = null; }
        if (tEl) {
          const r = tEl.getBoundingClientRect();
          if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W) tr = r;
        }
      }

      const cr = core.getBoundingClientRect();
      const S = 150, sc = 1.2;
      const off = document.createElement('canvas');
      off.width = off.height = S;
      const o = off.getContext('2d');
      o.save(); o.beginPath(); o.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); o.clip();
      try { o.drawImage(img, S / 2 - S * sc / 2, S / 2 - S * sc / 2, S * sc, S * sc); } catch (e) { /* noch nicht geladen */ }
      o.restore();
      let data = null;
      try { data = o.getImageData(0, 0, S, S).data; } catch (e) { data = null; /* fremde Quelle oder file:// */ }

      const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
      const P = [];
      const mk = (x, y, c) => {
        const ang = Math.atan2(y - cy, x - cx) + (Math.random() - .5) * .8;
        const burst = 40 + Math.random() * 120;
        let tx, ty;
        if (tr) { tx = tr.left + Math.random() * tr.width; ty = tr.top + Math.random() * tr.height; }
        else { const a = Math.random() * Math.PI * 2, d = Math.max(W, H); tx = cx + Math.cos(a) * d; ty = cy + Math.sin(a) * d; }
        P.push({ x, y, ox: x, oy: y, bx: x + Math.cos(ang) * burst, by: y + Math.sin(ang) * burst, tx, ty, c, d: Math.random() * .3, s: Math.random() * 1.6 + .6 });
      };
      const k = cr.width / S;
      if (data) {
        for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) {
          const i = (y * S + x) * 4;
          const a = data[i + 3], l = (data[i] + data[i + 1] + data[i + 2]) / 3;
          if (a > 120 && l > 55 && Math.random() < .8) mk(cr.left + x * k, cr.top + y * k, `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`);
        }
      }
      if (P.length < 400) {
        for (let n = 0; n < 2200; n++) {
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * cr.width / 2;
          mk(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.random() < .55 ? glow : (Math.random() < .5 ? sig : '#e8f1ff'));
        }
      }

      const T = 1750, fade = tr ? .5 : .85;
      const gen = this._gen;
      let t0 = 0;
      const frame = ts => {
        if (gen !== this._gen) return;
        if (!t0) t0 = ts;
        const g = clamp((ts - t0) / T);
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        for (const p of P) {
          const l = clamp((g - p.d) / (1 - p.d));
          const b = ease(clamp(l / .28));
          const m = easeIO(clamp((l - .22) / .78));
          const px = p.x, py = p.y;
          const bx = lerp(p.ox, p.bx, b), by = lerp(p.oy, p.by, b);
          p.x = lerp(bx, p.tx, m); p.y = lerp(by, p.ty, m);
          ctx.strokeStyle = p.c;
          ctx.globalAlpha = (1 - m * fade) * (g < .98 ? 1 : 0);
          ctx.lineWidth = p.s;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(p.x + .1, p.y + .1); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (g < 1) { requestAnimationFrame(frame); return; }
        ctx.clearRect(0, 0, W, H);
        /* Ankunft: das Ziel leuchtet kurz auf */
        if (tr && tEl.animate) {
          try { tEl.animate([{ filter: `brightness(2.2) drop-shadow(0 0 10px ${glow})` }, { filter: 'none' }], { duration: 800, easing: 'cubic-bezier(.2,.7,.1,1)' }); } catch (e) { /* egal */ }
        }
        done();
      };
      requestAnimationFrame(frame);
    }
  }

  customElements.define('synth-intro', SynthIntro);

  /* Aufruf ohne Markup: SynthIntro.play({ target: 'header .logo', lang: 'de' }) */
  const ATTR = { assets: 'assets', logo: 'logo', sound: 'sound', label: 'label', lang: 'lang', target: 'target', once: 'once', param: 'param', storageKey: 'storage-key', motion: 'motion', letterbox: 'letterbox', duration: 'duration', autoLeave: 'auto-leave' };
  window.SynthIntro = {
    version: VERSION,
    play(options = {}) {
      const el = document.createElement('synth-intro');
      el.setAttribute('manual', '');
      Object.keys(ATTR).forEach(k => { if (options[k] != null) el.setAttribute(ATTR[k], options[k] === false ? 'off' : String(options[k])); });
      if (Array.isArray(options.meta)) el.setAttribute('meta', options.meta.join('|'));
      if (Array.isArray(options.lines)) el.lines = options.lines;
      (document.body || document.documentElement).appendChild(el);
      return el.play({ force: !!options.force }).then(d => { setTimeout(() => el.remove(), 1000); return d; });
    },
    replay() {
      const el = document.querySelector('synth-intro');
      return el ? el.replay() : this.play({ force: true });
    }
  };
})();
