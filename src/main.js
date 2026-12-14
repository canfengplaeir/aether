/* ─────────────────────────────────────────────────────────────
   AETHER — experience conductor
   Boot · scenes · scroll choreography · navigation · dialogs · sound
   ───────────────────────────────────────────────────────────── */
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './style.css';

import Lenis from 'lenis';
import { TIMELINE_STAGES, TECH_TABS } from './data.js';
import { AetherAudio } from './audio.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const pad2 = (n) => String(n).padStart(2, '0');
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarseQuery = window.matchMedia('(hover: none), (pointer: coarse)');

const root = document.documentElement;
const state = {
  reduced: reducedQuery.matches,
  booted: false,
  allReady: false,
  menuOpen: false,
  activeSection: 'hero',
  activeNode: null,
  activeTech: 0,
  activeStage: -1,
  backends: {},
  pointer: { x: 0, y: 0 },
  lenis: null,
  audio: null,
  lastFocus: null,
  briefingTimer: null,
  evoStageEls: [],
  evoStageIndex: -1,
  actions: {},
};

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ── error ledger (helpful for QA; harmless in production) ─── */
window.__aetherErrors = [];
window.addEventListener('error', (event) => {
  window.__aetherErrors.push(String(event.message || event.error || event));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__aetherErrors.push(String(event.reason?.stack || event.reason || event));
});

const audio = new AetherAudio();
state.audio = audio;

/* ════════════════════════════════════════════════════════════
   MODULE LOADING
   ════════════════════════════════════════════════════════════ */
async function loadModules() {
  const names = ['hero', 'grid', 'evolution', 'signal', 'tech', 'ethos'];
  const paths = {
    hero: './scenes/hero.js',
    grid: './scenes/grid.js',
    evolution: './scenes/evolution.js',
    signal: './scenes/signal.js',
    tech: './scenes/tech.js',
    ethos: './scenes/ethos.js',
  };
  // import.meta.glob lets Vite split + bundle every scene while still letting
  // the shell boot if a half-finished scene is absent during development.
  const sceneLoaders = import.meta.glob('./scenes/*.js');
  const results = await Promise.allSettled(
    names.map(async (key) => {
      const loader = sceneLoaders[paths[key]];
      if (!loader) throw new Error(`Scene module ${paths[key]} is not present yet`);
      return loader();
    }),
  );
  const exportNames = {
    hero: 'createHeroScene',
    grid: 'createGridScene',
    evolution: 'createEvolutionScene',
    signal: 'createSignalFeed',
    tech: 'createTechLab',
    ethos: 'createEthosSky',
  };
  const factories = {};
  results.forEach((result, i) => {
    const key = names[i];
    if (result.status === 'fulfilled') {
      const mod = result.value || {};
      const fn = mod[exportNames[key]] || mod.default;
      if (typeof fn === 'function') factories[key] = fn;
      else console.warn(`[AETHER] module ${paths[key]} has no ${exportNames[key]} export`);
    } else {
      console.warn(`[AETHER] scene module ${paths[key]} not available:`, result.reason);
    }
  });
  return factories;
}

const factories = await loadModules();

/* ════════════════════════════════════════════════════════════
   BACKEND / RENDER STATUS
   ════════════════════════════════════════════════════════════ */
function recordBackend(key, backend) {
  if (backend) state.backends[key] = backend;
  updateRendererStatus();
}
function updateRendererStatus() {
  const vals = Object.values(state.backends);
  let label = 'RENDER PATH / INITIALIZING';
  if (vals.includes('webgpu')) {
    label = vals.every((v) => v === 'webgpu')
      ? 'RENDER PATH / WEBGPU ACTIVE'
      : 'RENDER PATH / WEBGPU + WEBGL 2';
  } else if (vals.includes('webgl2') || vals.includes('webgl')) {
    label = 'RENDER PATH / WEBGL 2 FALLBACK';
  } else if (state.allReady) {
    label = 'RENDER PATH / 2D ONLY';
  }
  const statusEl = $('#render-status');
  if (statusEl && statusEl.textContent !== label) statusEl.textContent = label;
  const bootPath = $('#boot-render-path');
  if (bootPath) {
    bootPath.textContent = vals.includes('webgpu')
      ? 'RENDER PATH / WEBGPU'
      : vals.length
        ? 'RENDER PATH / WEBGL 2'
        : 'RENDER PATH / WEBGPU';
  }
  if (vals.length) root.dataset.renderer = vals.includes('webgpu') ? 'webgpu' : 'webgl2';
}

/* ════════════════════════════════════════════════════════════
   SCENES
   ════════════════════════════════════════════════════════════ */
const scenes = { hero: null, grid: null, evolution: null, signal: null, tech: null, ethos: null };
const heroEl = $('#hero');
const heroCanvas = $('#hero-canvas');
const gridEl = $('#grid');
const gridCanvas = $('#grid-canvas');
const evolutionEl = $('#evolution');
const evolutionCanvas = $('#evolution-canvas');
const signalCanvas = $('#signal-canvas');
const techCanvas = $('#tech-canvas');
const ethosEl = $('#ethos');
const ethosCanvas = $('#ethos-canvas');
const visibility = { hero: null, grid: null, evolution: null, ethos: null };

let heroJob = Promise.resolve(null);

function startHero() {
  if (!factories.hero || !heroCanvas) return Promise.resolve(null);
  heroJob = (async () => {
    try {
      const scene = await factories.hero(heroCanvas, {
        reducedMotion: state.reduced,
        onBackend: (b) => recordBackend('hero', b),
        onReady: () => {},
      });
      scenes.hero = scene;
      if (scene?.backend) recordBackend('hero', scene.backend);
      scene?.setVisible?.(true);
      return scene;
    } catch (error) {
      console.warn('[AETHER] Hero scene failed:', error);
      heroEl?.classList.add('is-fallback');
      return null;
    }
  })();
  return heroJob;
}

async function startOtherScenes() {
  const jobs = [];

  if (factories.signal && signalCanvas) {
    jobs.push((async () => {
      try {
        const feed = await factories.signal(signalCanvas, {
          reducedMotion: state.reduced,
          onTimecode: (clock) => {
            const el = $('#feed-time');
            if (el && clock) el.textContent = `${clock} UTC`;
          },
        });
        scenes.signal = feed;
        const tc = feed?.getTimecode?.();
        if (tc) { const el = $('#feed-time'); if (el) el.textContent = `${tc} UTC`; }
        syncSignalUI();
      } catch (error) { console.warn('[AETHER] Signal feed failed:', error); }
    })());
  }

  if (factories.tech && techCanvas) {
    jobs.push((async () => {
      try {
        const lab = await factories.tech(techCanvas, { reducedMotion: state.reduced });
        scenes.tech = lab;
        applyTechTab(state.activeTech, { silent: true, skipFocus: true });
      } catch (error) { console.warn('[AETHER] Tech lab failed:', error); }
    })());
  }

  if (factories.ethos && ethosCanvas) {
    jobs.push((async () => {
      try {
        const sky = await factories.ethos(ethosCanvas, { reducedMotion: state.reduced });
        scenes.ethos = sky;
      } catch (error) { console.warn('[AETHER] Ethos sky failed:', error); }
    })());
  }

  if (factories.grid && gridCanvas) {
    jobs.push((async () => {
      try {
        const map = await factories.grid(gridCanvas, {
          labelsEl: $('#grid-labels'),
          reducedMotion: state.reduced,
          onBackend: (b) => recordBackend('grid', b),
          onSelect: (node) => { if (node?.id) selectNode(node.id, true); },
          onHover: (node) => {
            $$('.node-row').forEach((row) => row.classList.toggle('is-preview', Boolean(node && row.dataset.node === node.id)));
          },
        });
        scenes.grid = map;
        if (map?.backend) recordBackend('grid', map.backend);
        // The label's visible text (01 SOL — Helios Prime) is already a
        // complete accessible name; avoid overriding it with a mismatched one.
        $$('.grid-label').forEach((label) => label.removeAttribute('aria-label'));
      } catch (error) { console.warn('[AETHER] Grid scene failed:', error); }
    })());
  }

  if (factories.evolution && evolutionCanvas) {
    jobs.push((async () => {
      try {
        const evo = await factories.evolution(evolutionCanvas, {
          reducedMotion: state.reduced,
          onBackend: (b) => recordBackend('evolution', b),
        });
        scenes.evolution = evo;
        if (evo?.backend) recordBackend('evolution', evo.backend);
        evo?.setProgress?.(0);
      } catch (error) { console.warn('[AETHER] Evolution scene failed:', error); }
    })());
  }

  return Promise.allSettled(jobs);
}

/* ════════════════════════════════════════════════════════════
   BOOT
   ════════════════════════════════════════════════════════════ */
const bootEl = $('#boot');
const bootBar = $('#boot-bar');
const bootPercent = $('#boot-percent');
const bootStatus = $('#boot-status');
const BOOT_LABELS = [
  [0, 'ALIGNING ORBITS'],
  [18, 'WARMING LATTICE'],
  [38, 'OPENING CHANNEL'],
  [57, 'CALIBRATING LIGHT'],
  [75, 'STABILIZING FIELD'],
  [91, 'HELIOS CORE ONLINE'],
  [99.5, 'ALL SYSTEMS NOMINAL'],
];
let bootDisplay = 0;
let bootReady = false;
let bootDone = false;
let bootTick = 0;
const bootStart = performance.now();
const bootMin = state.reduced ? 600 : 2050;

function bootLabel(p) {
  let label = BOOT_LABELS[0][1];
  for (const [at, text] of BOOT_LABELS) if (p >= at) label = text;
  return label;
}
function paintBoot(p) {
  const rounded = Math.min(100, Math.round(p));
  if (bootBar) bootBar.style.width = `${Math.min(100, p)}%`;
  if (bootPercent) bootPercent.textContent = String(rounded).padStart(3, '0');
  if (bootStatus) {
    const label = bootLabel(p);
    if (bootStatus.textContent !== label) bootStatus.textContent = label;
  }
}

startHero();
const heroBoot = Promise.race([heroJob, delay(5200)]);
// Never let a stalled font promise hold the curtain shut.
const fontBoot = Promise.race([document.fonts?.ready ?? Promise.resolve(), delay(2400)]);
Promise.allSettled([fontBoot, heroBoot]).then(() => { bootReady = true; });

bootTick = window.setInterval(() => {
  if (bootDone) return;
  const elapsed = performance.now() - bootStart;
  // Deterministic progress (doesn't depend on timer density): walk to 86,
  // then finish over 400ms once the hero is on its feet.
  const readyTarget = bootReady && elapsed >= bootMin ? Math.min(100, 86 + ((elapsed - bootMin) / 360) * 14) : Math.min(86, (elapsed / bootMin) * 86);
  bootDisplay = Math.max(bootDisplay, readyTarget);
  paintBoot(bootDisplay);
  if (readyTarget >= 100) {
    clearInterval(bootTick);
    finishBoot();
  }
}, 40);

window.__aetherBootDebug = { get ready() { return bootReady; }, get display() { return bootDisplay; }, get done() { return bootDone; }, get elapsed() { return performance.now() - bootStart; } };

function finishBoot() {
  if (bootDone) return;
  bootDone = true;
  state.booted = true;
  bootDisplay = 100;
  paintBoot(100);
  bootEl?.classList.add('is-done');
  bootEl?.setAttribute('aria-hidden', 'true');
  root.classList.add('is-loaded');
  root.classList.remove('is-booting');
  document.body.dataset.booted = 'true';
  if (!state.reduced) initLenis();
  initReveals();
  initCounters();
  if (location.hash && location.hash.length > 1) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) window.setTimeout(() => scrollToHash(location.hash, { immediate: true }), 700);
  }
  window.setTimeout(() => {
    if (bootEl) bootEl.hidden = true;
  }, state.reduced ? 300 : 1400);
  if (window.__aether) window.__aether.booted = true;
}

paintBoot(0);

/* start all scene work immediately after module load */
const otherJob = startOtherScenes();

/* ════════════════════════════════════════════════════════════
   LENIS SMOOTH SCROLL
   ════════════════════════════════════════════════════════════ */
function initLenis() {
  if (state.lenis || state.reduced) return;
  try {
    state.lenis = new Lenis({
      lerp: 0.092,
      wheelMultiplier: 0.96,
      smoothWheel: true,
      syncTouch: false,
      touchMultiplier: 1.5,
      autoRaf: false,
    });
    state.lenis.start();
  } catch (error) {
    console.warn('[AETHER] Lenis unavailable:', error);
    state.lenis = null;
  }
}

function scrollToHash(hash, { immediate = false } = {}) {
  if (!hash || hash === '#') return;
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  if (state.menuOpen) closeMenu(false);
  const toTop = hash === '#hero' || hash === '#top';
  const y = toTop ? 0 : target.getBoundingClientRect().top + window.scrollY;
  if (state.lenis) {
    if (immediate) state.lenis.scrollTo(y, { immediate: true, force: true });
    else state.lenis.scrollTo(y, { duration: 1.45, easing: (t) => 1 - Math.pow(1 - t, 4) });
  } else {
    window.scrollTo({ top: y, behavior: immediate || state.reduced ? 'auto' : 'smooth' });
  }
}

/* ════════════════════════════════════════════════════════════
   REVEALS · COUNTERS
   ════════════════════════════════════════════════════════════ */
let revealObserver = null;
function initReveals() {
  const items = $$('[data-reveal]');
  if (!items.length) return;
  if (state.reduced || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-inview'));
    return;
  }
  if (revealObserver) revealObserver.disconnect();
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-inview');
      revealObserver.unobserve(entry.target);
    }
  }, { threshold: 0.1, rootMargin: '0px 0px -7% 0px' });
  items.forEach((el) => revealObserver.observe(el));
}

let countObserver = null;
function formatCount(value, decimals = 0, comma = false) {
  if (comma) {
    return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  return value.toFixed(decimals);
}
function animateCount(el) {
  if (el.dataset.counted === '1') return;
  el.dataset.counted = '1';
  const target = parseFloat(el.dataset.count || '0');
  const decimals = parseInt(el.dataset.decimals || '0', 10) || 0;
  const comma = el.dataset.format === 'comma';
  if (state.reduced || !Number.isFinite(target)) {
    el.textContent = formatCount(target, decimals, comma);
    return;
  }
  const duration = 1500 + Math.min(700, target > 100 ? 300 : 0);
  const start = performance.now();
  const step = (now) => {
    const t = clamp((now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 4);
    el.textContent = formatCount(target * eased, decimals, comma);
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = formatCount(target, decimals, comma);
  };
  requestAnimationFrame(step);
}
function initCounters() {
  const items = $$('[data-count]');
  if (!items.length || state.reduced || !('IntersectionObserver' in window)) {
    items.forEach((el) => animateCount(el));
    return;
  }
  if (countObserver) countObserver.disconnect();
  countObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      animateCount(entry.target);
      countObserver.unobserve(entry.target);
    }
  }, { threshold: 0.45 });
  items.forEach((el) => countObserver.observe(el));
}

/* ════════════════════════════════════════════════════════════
   EVOLUTION STAGE DOM
   ════════════════════════════════════════════════════════════ */
function buildEvolutionDOM() {
  const copies = $('#evolution-copies');
  const ticks = $('#evolution-ticks');
  if (!copies || !ticks) return;
  copies.innerHTML = TIMELINE_STAGES.map((s, i) => `
    <article class="evo-stage${i === 0 ? ' is-active' : ''}" data-stage="${i}" aria-hidden="${i === 0 ? 'false' : 'true'}">
      <div class="evo-stage__year">${s.year}</div>
      <div class="evo-stage__meta mono"><span>${s.index}</span><span>${s.era}</span></div>
      <h3 class="evo-stage__title">${s.title}</h3>
      <p class="evo-stage__body">${s.body}</p>
    </article>
  `).join('');
  ticks.innerHTML = TIMELINE_STAGES.map((s, i) => `
    <button class="evo-tick${i === 0 ? ' is-active' : ''}" type="button" data-evo-tick="${i}" aria-label="Jump to ${s.year} — ${s.era}"><span>${s.year}</span></button>
  `).join('');
  state.evoStageEls = $$('.evo-stage', copies);
  state.evoStageIndex = 0;
  $$('.evo-tick', ticks).forEach((tick) => {
    tick.addEventListener('click', () => jumpToStage(parseInt(tick.dataset.evoTick, 10)));
  });
  const copyEl = $('#evo-count');
  if (copyEl) copyEl.textContent = '01';
}
function setEvoStage(index) {
  const next = clamp(index, 0, TIMELINE_STAGES.length - 1);
  if (next === state.evoStageIndex) return;
  state.evoStageIndex = next;
  state.evoStageEls.forEach((el, i) => {
    el.classList.toggle('is-active', i === next);
    el.setAttribute('aria-hidden', i === next ? 'false' : 'true');
  });
  $$('.evo-tick').forEach((tick, i) => tick.classList.toggle('is-active', i === next));
  const counter = $('#evo-count');
  if (counter) counter.textContent = pad2(next + 1);
}
function jumpToStage(index) {
  if (!evolutionEl) return;
  const p = clamp((index + 0.5) / TIMELINE_STAGES.length, 0, 1);
  const top = evolutionEl.getBoundingClientRect().top + window.scrollY;
  const y = top + p * Math.max(0, evolutionEl.offsetHeight - window.innerHeight);
  if (state.lenis) state.lenis.scrollTo(y, { duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else window.scrollTo({ top: y, behavior: state.reduced ? 'auto' : 'smooth' });
}
buildEvolutionDOM();

/* ════════════════════════════════════════════════════════════
   GRID NODE INDEX
   ════════════════════════════════════════════════════════════ */
function selectNode(id, fromGrid = false) {
  state.activeNode = id;
  $$('.node-row').forEach((row) => row.classList.toggle('is-active', row.dataset.node === id));
  if (!fromGrid) scenes.grid?.focusNode?.(id);
}
$$('.node-row').forEach((row) => {
  row.addEventListener('click', () => selectNode(row.dataset.node));
});
function setGridHover(id) {
  $$('.node-row').forEach((row) => row.classList.toggle('is-preview', row.dataset.node === id));
}

/* ════════════════════════════════════════════════════════════
   SIGNAL FEED TOGGLE
   ════════════════════════════════════════════════════════════ */
const signalToggle = $('#signal-toggle');
function syncSignalUI() {
  if (!signalToggle) return;
  const playing = scenes.signal ? scenes.signal.isPlaying !== false : true;
  signalToggle.classList.toggle('is-paused', !playing);
  signalToggle.setAttribute('aria-label', playing ? 'Pause optical feed' : 'Play optical feed');
}
signalToggle?.addEventListener('click', () => {
  if (!scenes.signal) return;
  scenes.signal.toggle?.();
  syncSignalUI();
});

/* ════════════════════════════════════════════════════════════
   TECH TABS
   ════════════════════════════════════════════════════════════ */
const tabs = $$('.tab');
const techPanels = $$('.tech-panel');
const TECH_INSTRUMENTS = [
  'containment field lattice around a glowing fusion core',
  'precision foundry grid traced by a scanning ring',
  'long-burn endurance waveform with thermal contours',
];
// The panels are stacked in CSS; all remain present once JS takes over.
techPanels.forEach((p) => { p.hidden = false; });

function applyTechTab(index, { silent = false, skipFocus = false } = {}) {
  const next = clamp(index, 0, tabs.length - 1);
  state.activeTech = next;
  tabs.forEach((tab, i) => {
    const on = i === next;
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && !skipFocus && !silent) tab.focus({ preventScroll: true });
  });
  techPanels.forEach((panel, i) => {
    panel.classList.toggle('is-active', i === next);
    panel.setAttribute('aria-hidden', String(i !== next));
  });
  techCanvas?.setAttribute('aria-label', `Live instrument visualisation: ${TECH_INSTRUMENTS[next]}.`);
  scenes.tech?.setMode?.(next);
  if (!silent) audio.tick('tab');
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => {
    if (state.activeTech !== i) applyTechTab(i, { skipFocus: true });
  });
  tab.addEventListener('keydown', (event) => {
    let next = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (state.activeTech + 1) % tabs.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (state.activeTech - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    applyTechTab(next);
  });
});
applyTechTab(0, { silent: true, skipFocus: true });

/* ════════════════════════════════════════════════════════════
   SOUND
   ════════════════════════════════════════════════════════════ */
const soundToggle = $('#sound-toggle');
let soundBusy = false;
soundToggle?.addEventListener('click', async () => {
  if (soundBusy) return;
  soundBusy = true;
  try {
    const on = await audio.toggle();
    state.sound = Boolean(on);
    soundToggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    // Name comes from the visible SOUND / ON-OFF micro-label; aria-pressed
    // carries the toggle state, so no separate aria-label is needed.
    const label = $('#sound-state');
    if (label) label.textContent = on ? 'ON' : 'OFF';
    if (on) audio.tick('open');
  } catch (error) {
    console.warn('[AETHER] Sound toggle failed:', error);
  } finally {
    soundBusy = false;
  }
});

// soft interface tones when sound is on
document.addEventListener('pointerdown', (event) => {
  if (!audio.enabled) return;
  const target = event.target instanceof Element ? event.target.closest('button, a[href]') : null;
  if (!target) return;
  if (target.id === 'sound-toggle' || target.id === 'ignite-button') return;
  if (target.matches('.tab, .evo-tick')) audio.tick('tab');
  else audio.tick('soft');
}, { passive: true });

/* ════════════════════════════════════════════════════════════
   IGNITE SEQUENCE
   ════════════════════════════════════════════════════════════ */
const igniteButton = $('#ignite-button');
const igniteLabel = $('#ignite-label');
let igniteTimer = null;
igniteButton?.addEventListener('click', () => {
  if (igniteButton.classList.contains('is-firing')) return;
  igniteButton.classList.add('is-firing');
  igniteButton.setAttribute('aria-label', 'Ignition sequence in progress');
  if (igniteLabel) igniteLabel.textContent = 'IGNITION SEQUENCE';
  audio.ignite();
  try { scenes.hero?.ignite?.(); } catch (error) { console.warn('[AETHER] ignite failed:', error); }
  window.clearTimeout(igniteTimer);
  igniteTimer = window.setTimeout(() => {
    igniteButton.classList.remove('is-firing');
    igniteButton.setAttribute('aria-label', 'Initiate ignition');
    if (igniteLabel) igniteLabel.textContent = 'INITIATE IGNITION';
  }, 2600);
});

/* ════════════════════════════════════════════════════════════
   MOBILE MENU
   ════════════════════════════════════════════════════════════ */
const mobileMenu = $('#mobile-menu');
const menuToggle = $('#menu-toggle');
function focusableIn(rootEl) {
  return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', rootEl)
    .filter((el) => el.offsetParent !== null || el === document.activeElement);
}
function openMenu() {
  if (!mobileMenu || state.menuOpen) return;
  closeDialogs();
  state.menuOpen = true;
  state.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  mobileMenu.classList.add('is-open');
  mobileMenu.setAttribute('aria-hidden', 'false');
  menuToggle?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('is-locked');
  state.lenis?.stop();
  audio.whoosh('in');
  window.setTimeout(() => {
    const first = $('.mobile-menu__list a', mobileMenu);
    first?.focus({ preventScroll: true });
  }, 80);
}
function closeMenu(restoreFocus = true) {
  if (!mobileMenu || !state.menuOpen) return;
  state.menuOpen = false;
  mobileMenu.classList.remove('is-open');
  mobileMenu.setAttribute('aria-hidden', 'true');
  menuToggle?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('is-locked');
  if (!anyDialogOpen()) state.lenis?.start();
  if (restoreFocus) {
    const target = state.lastFocus && state.lastFocus.isConnected ? state.lastFocus : menuToggle;
    window.setTimeout(() => target?.focus?.({ preventScroll: true }), 30);
  }
}
menuToggle?.addEventListener('click', () => {
  if (state.menuOpen) closeMenu();
  else openMenu();
});
mobileMenu?.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') {
    const list = focusableIn(mobileMenu);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
mobileMenu?.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', () => closeMenu(false));
});
window.addEventListener('resize', () => {
  if (window.innerWidth > 1020 && state.menuOpen) closeMenu(false);
});

/* ════════════════════════════════════════════════════════════
   DIALOGS
   ════════════════════════════════════════════════════════════ */
const briefingDialog = $('#briefing-dialog');
const dossierDialog = $('#dossier-dialog');
const dialogs = [briefingDialog, dossierDialog].filter(Boolean);
$$('.dialog__panel').forEach((panel) => panel.setAttribute('data-lenis-prevent', ''));

function anyDialogOpen() { return dialogs.some((d) => d.open); }
function closeDialogs() {
  dialogs.forEach((d) => { if (d.open) d.close(); });
}
function openDialog(dialog) {
  if (!dialog) return;
  const anotherOpen = anyDialogOpen();
  if (!anotherOpen) {
    // If a menu hands off to a dialog, the menu closes — return focus to its
    // toggle rather than a hidden menu link.
    state.lastFocus = state.menuOpen
      ? menuToggle
      : document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  if (state.menuOpen) closeMenu(false);
  dialogs.forEach((d) => { if (d !== dialog && d.open) d.close(); });
  if (!dialog.open) dialog.showModal();
  root.classList.add('has-dialog');
  document.body.classList.add('is-locked');
  state.lenis?.stop();
  audio.whoosh('in');
}
function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}
function onDialogClosed() {
  if (anyDialogOpen()) return;
  root.classList.remove('has-dialog');
  if (!state.menuOpen) {
    document.body.classList.remove('is-locked');
    state.lenis?.start();
  }
  audio.whoosh('out');
  let target = state.lastFocus && state.lastFocus.isConnected && !state.lastFocus.closest('dialog') ? state.lastFocus : null;
  if (target && target !== menuToggle && target.offsetParent === null) target = menuToggle;
  if (target) window.setTimeout(() => target.focus?.({ preventScroll: true }), 20);
}
dialogs.forEach((dialog) => {
  dialog.addEventListener('close', onDialogClosed);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
});

/* ── briefing form ─────────────────────────────────────────── */
const briefingForm = $('#briefing-form');
const briefingSuccess = $('#briefing-success');
const briefingName = $('#bf-name');
const briefingEmail = $('#bf-email');
const briefingTopic = $('#bf-topic');
const briefingSubmit = briefingForm ? $('.form__submit', briefingForm) : null;
const briefingSubmitLabel = briefingSubmit ? $('.form__submit-label', briefingSubmit) : null;
let lastBriefingTrigger = null;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function resetBriefingForm(topic) {
  if (!briefingForm) return;
  window.clearTimeout(state.briefingTimer);
  briefingForm.reset();
  briefingForm.hidden = false;
  briefingForm.classList.remove('is-sending');
  if (briefingSuccess) briefingSuccess.hidden = true;
  if (briefingSubmit) { briefingSubmit.disabled = false; briefingSubmit.classList.remove('is-loading'); }
  if (briefingSubmitLabel) briefingSubmitLabel.textContent = 'Transmit request';
  $$('.field', briefingForm).forEach((field) => {
    field.classList.remove('is-invalid');
    const input = $('input, textarea, select', field);
    if (input) input.removeAttribute('aria-invalid');
    const error = $('.field__error', field);
    if (error) error.textContent = '';
  });
  if (briefingTopic) {
    const wanted = topic && [...briefingTopic.options].some((o) => o.value === topic) ? topic : '';
    briefingTopic.value = wanted;
  }
}
function setFieldError(input, message) {
  if (!input) return;
  const field = input.closest('.field');
  const error = field ? $('.field__error', field) : null;
  if (field) field.classList.toggle('is-invalid', Boolean(message));
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  if (error) error.textContent = message || '';
}
function validateBriefing() {
  let firstInvalid = null;
  const name = (briefingName?.value || '').trim();
  const email = (briefingEmail?.value || '').trim();
  const topic = briefingTopic?.value || '';
  let nameError = '';
  let emailError = '';
  let topicError = '';
  if (name.length < 2) nameError = 'Please tell us your name.';
  if (!email) emailError = 'Please add an email address.';
  else if (!emailPattern.test(email)) emailError = 'That address doesn’t look right. Please check it.';
  if (!topic) topicError = 'Please choose a subject so we can route your message.';
  setFieldError(briefingName, nameError);
  setFieldError(briefingEmail, emailError);
  setFieldError(briefingTopic, topicError);
  if (nameError && briefingName) firstInvalid = briefingName;
  if (emailError && !firstInvalid) firstInvalid = briefingEmail;
  if (topicError && !firstInvalid) firstInvalid = briefingTopic;
  if (firstInvalid) { firstInvalid.focus({ preventScroll: false }); return false; }
  return true;
}
[briefingName, briefingEmail, briefingTopic].forEach((input) => {
  input?.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') setFieldError(input, '');
  });
});
[briefingTopic].forEach((input) => {
  input?.addEventListener('change', () => {
    if (input.getAttribute('aria-invalid') === 'true') setFieldError(input, '');
  });
});

briefingForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (briefingForm.classList.contains('is-sending')) return;
  if (!validateBriefing()) return;
  briefingForm.classList.add('is-sending');
  if (briefingSubmit) { briefingSubmit.disabled = true; briefingSubmit.classList.add('is-loading'); }
  if (briefingSubmitLabel) briefingSubmitLabel.textContent = 'Transmitting';
  audio.tick('open');
  state.briefingTimer = window.setTimeout(() => {
    if (!briefingDialog?.open || briefingForm.hidden) return;
    briefingForm.classList.remove('is-sending');
    if (briefingSubmit) { briefingSubmit.disabled = false; briefingSubmit.classList.remove('is-loading'); }
    if (briefingSubmitLabel) briefingSubmitLabel.textContent = 'Transmit request';
    briefingForm.hidden = true;
    if (briefingSuccess) {
      briefingSuccess.hidden = false;
      const ref = $('#briefing-ref');
      if (ref) ref.textContent = `ATH-2189-${String(1000 + Math.floor(Math.random() * 9000))}`;
      const closeBtn = $('.btn', briefingSuccess);
      window.setTimeout(() => closeBtn?.focus({ preventScroll: true }), 60);
      briefingSuccess.scrollIntoView({ block: 'nearest', behavior: state.reduced ? 'auto' : 'smooth' });
    }
    audio.tick('open');
  }, 1050 + Math.random() * 450);
});

function openBriefing(topic) {
  resetBriefingForm(topic);
  lastBriefingTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  openDialog(briefingDialog);
  if (briefingDialog?.open) {
    window.setTimeout(() => {
      if (briefingDialog.open && briefingForm && !briefingForm.hidden) {
        briefingName?.focus({ preventScroll: true });
      }
    }, 90);
  }
}

function openDossier() {
  openDialog(dossierDialog);
}

// dossier still reveal
const dossierImg = $('.dossier__img');
if (dossierImg) {
  const markLoaded = () => dossierImg.classList.add('is-loaded');
  if (dossierImg.complete && dossierImg.naturalWidth) markLoaded();
  else {
    dossierImg.addEventListener('load', markLoaded, { once: true });
    dossierImg.addEventListener('error', () => { dossierImg.style.display = 'none'; }, { once: true });
  }
}

/* global click wiring for dialogs + anchors */
document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;

  const opener = target.closest('[data-open-briefing]');
  if (opener) {
    event.preventDefault();
    const topic = opener.getAttribute('data-topic') || undefined;
    openBriefing(topic);
    return;
  }
  const dossierOpener = target.closest('[data-open-dossier]');
  if (dossierOpener) {
    event.preventDefault();
    openDossier();
    return;
  }
  const closer = target.closest('[data-close-dialog]');
  if (closer) {
    event.preventDefault();
    closeDialog(closer.closest('dialog'));
    return;
  }
  const anchor = target.closest('a[href^="#"]');
  if (anchor) {
    const hash = anchor.getAttribute('href');
    if (!hash || hash.length < 2) return;
    const dest = document.getElementById(hash.slice(1));
    if (!dest) return;
    event.preventDefault();
    if (state.menuOpen) closeMenu(false);
    scrollToHash(hash);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (state.menuOpen) {
    event.preventDefault();
    closeMenu();
  }
});

/* ════════════════════════════════════════════════════════════
   CUSTOM CURSOR
   ════════════════════════════════════════════════════════════ */
function initCursor() {
  if (state.reduced || coarseQuery.matches || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const cursor = $('.cursor');
  const dot = $('.cursor-dot');
  const label = $('.cursor__label');
  if (!cursor || !dot) return;
  root.classList.add('has-cursor');
  let tx = window.innerWidth / 2;
  let ty = window.innerHeight / 2;
  let cx = tx;
  let cy = ty;
  let seen = false;
  let hovering = false;

  const write = () => {
    cx += (tx - cx) * 0.2;
    cy += (ty - cy) * 0.2;
    cursor.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
    dot.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
    requestAnimationFrame(write);
  };
  requestAnimationFrame(write);

  const classify = (target) => {
    if (!(target instanceof Element)) {
      cursor.classList.remove('is-hover', 'is-label');
      if (label) label.textContent = '';
      return;
    }
    const labelZone = target.closest('[data-cursor-label]');
    const interactive = target.closest('a, button, [role="button"], input, select, textarea, .grid-label');
    if (labelZone && !interactive) {
      cursor.classList.add('is-label');
      cursor.classList.remove('is-hover');
      if (label) label.textContent = labelZone.getAttribute('data-cursor-label') || 'DRAG';
    } else if (interactive) {
      cursor.classList.add('is-hover');
      cursor.classList.remove('is-label');
      if (label) label.textContent = '';
    } else {
      cursor.classList.remove('is-hover', 'is-label');
      if (label) label.textContent = '';
    }
  };

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    tx = event.clientX;
    ty = event.clientY;
    if (!seen) { seen = true; cx = tx; cy = ty; }
    classify(event.target);
  }, { passive: true });
  document.addEventListener('pointerover', (event) => classify(event.target), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    cursor.style.opacity = '0';
    dot.style.opacity = '0';
  });
  document.documentElement.addEventListener('pointerenter', () => {
    cursor.style.opacity = '';
    dot.style.opacity = '';
  });
  window.addEventListener('pointerdown', () => { cursor.classList.add('is-down'); }, { passive: true });
  window.addEventListener('pointerup', () => { cursor.classList.remove('is-down'); }, { passive: true });
  void hovering;
  void hovering;
}

/* ════════════════════════════════════════════════════════════
   SCROLL CHOREOGRAPHY
   ════════════════════════════════════════════════════════════ */
const sectionEls = $$('[data-section]');
const navLinks = $$('.nav__links a');
const rail = $('#section-rail');
const railLinks = $$('.rail__list a');
const dockCta = $('#dock-cta');
const navWrap = $('#site-header');
const feedClockEl = $('#feed-time');
const missionClockEl = $('#mission-clock');
let lastScrolled = null;
let lastDock = null;
let lastRailKey = null;

function inViewport(rect, pad = 80) {
  return rect.bottom > -pad && rect.top < window.innerHeight + pad;
}

function updateScrollUI() {
  const vh = window.innerHeight;
  const sy = window.scrollY || window.pageYOffset || 0;

  if (navWrap) {
    const scrolled = sy > 26;
    if (lastScrolled !== scrolled) {
      lastScrolled = scrolled;
      navWrap.classList.toggle('is-scrolled', scrolled);
    }
  }

  // current section
  const probe = vh * 0.42;
  let active = 'hero';
  let activeEl = heroEl;
  for (const sec of sectionEls) {
    const r = sec.getBoundingClientRect();
    if (r.top <= probe && r.bottom > probe) {
      active = sec.dataset.section || 'hero';
      activeEl = sec;
      break;
    }
  }
  if (active !== state.activeSection) {
    state.activeSection = active;
    navLinks.forEach((a) => {
      const on = a.dataset.nav === active;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    railLinks.forEach((a) => {
      const on = a.dataset.rail === active;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }

  // rail — a whisper-quiet tick index; names surface on hover/focus only
  const railKey = `${active}|${activeEl?.dataset.theme || 'dark'}`;
  if (rail && lastRailKey !== railKey) {
    lastRailKey = railKey;
    const visible = ['standard', 'evolution', 'technology', 'ethos'].includes(active);
    rail.classList.toggle('is-visible', visible);
    rail.dataset.theme = activeEl?.dataset.theme || 'dark';
    rail.setAttribute('aria-hidden', String(!visible));
  }

  // dock CTA
  if (dockCta) {
    const show = sy > vh * 0.55 && active !== 'contact' && active !== 'ethos';
    if (lastDock !== show) {
      lastDock = show;
      dockCta.classList.toggle('is-visible', show);
      dockCta.setAttribute('aria-hidden', String(!show));
      dockCta.tabIndex = show ? 0 : -1;
    }
  }

  // scenes
  const px = state.pointer.x;
  const py = state.pointer.y;
  if (scenes.hero && heroEl) {
    const r = heroEl.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height));
    scenes.hero.setScroll?.(p);
    scenes.hero.setPointer?.(px, py);
    const vis = inViewport(r, 20);
    if (visibility.hero !== vis) { visibility.hero = vis; scenes.hero.setVisible?.(vis); }
  }

  if (scenes.grid && gridEl) {
    const r = gridEl.getBoundingClientRect();
    const p = clamp((vh - r.top) / Math.max(1, r.height + vh));
    scenes.grid.setProgress?.(p);
    const vis = inViewport(r, 80);
    if (visibility.grid !== vis) { visibility.grid = vis; scenes.grid.setVisible?.(vis); }
  }

  if (scenes.evolution && evolutionEl) {
    const r = evolutionEl.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    scenes.evolution.setProgress?.(p);
    scenes.evolution.setPointer?.(px, py);
    const vis = inViewport(r, 40);
    if (visibility.evolution !== vis) { visibility.evolution = vis; scenes.evolution.setVisible?.(vis); }
    setEvoStage(Math.min(TIMELINE_STAGES.length - 1, Math.floor(p * TIMELINE_STAGES.length)));
    const bar = $('#evo-progress');
    if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  if (scenes.ethos && ethosEl) {
    const r = ethosEl.getBoundingClientRect();
    const p = clamp((vh - r.top) / Math.max(1, r.height + vh));
    scenes.ethos.setProgress?.(p);
    const vis = inViewport(r, 100);
    if (visibility.ethos !== vis) { visibility.ethos = vis; scenes.ethos.setVisible?.(vis); }
  }
}

function frame(now) {
  state.lenis?.raf(now);
  updateScrollUI();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* pointer feed for hero + evolution */
window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  state.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  state.pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
}, { passive: true });
window.addEventListener('pointerleave', () => {
  state.pointer.x = 0;
  state.pointer.y = 0;
});

/* feed time fallback (in case the signal module doesn't emit onTimecode) */
let feedSeconds = 29;
window.setInterval(() => {
  if (scenes.signal && scenes.signal.isPlaying === false) return;
  if (feedClockEl && !scenes.signal) {
    feedSeconds = (feedSeconds + 1) % 60;
    feedClockEl.textContent = `04:17:${pad2(feedSeconds)} UTC`;
  }
}, 1000);

/* mission clock */
function paintMissionClock() {
  if (!missionClockEl) return;
  try {
    missionClockEl.textContent = new Date().toISOString().slice(11, 19);
  } catch { missionClockEl.textContent = '04:17:32'; }
}
paintMissionClock();
window.setInterval(paintMissionClock, 1000);

/* ════════════════════════════════════════════════════════════
   READY + PUBLIC API
   ════════════════════════════════════════════════════════════ */
const readyPromise = Promise.allSettled([heroJob, otherJob]).then(() => {
  state.allReady = true;
  updateRendererStatus();
  document.body.dataset.ready = 'true';
  if (window.__aether) window.__aether.allReady = true;
  return state;
});

window.__aether = {
  state,
  scenes,
  booted: false,
  allReady: false,
  ready: readyPromise,
  errors: window.__aetherErrors,
  openBriefing,
  openDossier,
  closeDialogs,
  closeMenu,
  selectNode,
  setGridHover,
  applyTechTab,
  jumpToStage,
  scrollToHash,
  getLenis: () => state.lenis,
  getHero: () => scenes.hero,
  getGrid: () => scenes.grid,
  getEvolution: () => scenes.evolution,
  getSignal: () => scenes.signal,
  getTech: () => scenes.tech,
  getEthos: () => scenes.ethos,
  audio,
};

initCursor();

/* keep body dataset backend up to date for QA */
const backendWatch = window.setInterval(() => {
  if (Object.keys(state.backends).length) {
    document.body.dataset.backend = root.dataset.renderer || '';
    window.clearInterval(backendWatch);
  }
}, 250);

/* close menu if reduced-motion preference flips while open */
reducedQuery.addEventListener?.('change', (event) => {
  state.reduced = event.matches;
});
