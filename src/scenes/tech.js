/**
 * AETHER — Technology "instrument lab" (dependency-free Canvas2D).
 *
 * One dark instrument plate, three bespoke vector instruments, crossfaded:
 *   0 — IGNITION   containment dipole field, lattice, gyro rings, hot core
 *   1 — PRECISION  radial micro-component array traced by a scanning ring
 *   2 — ENDURANCE  long-burn oscilloscope trace, stress isolines, 40-year ring
 *
 * API
 *   const lab = createTechLab(canvas, { reducedMotion })
 *   lab.setMode(0 | 1 | 2)   // 0.68 s eased crossfade between instruments
 *   lab.setVisible(bool)     // manual visibility override (lead's scroll hooks)
 *   lab.dispose()
 *
 * The canvas is DPR-aware, sizes itself from its CSS box (ResizeObserver),
 * pauses when offscreen / document.hidden / setVisible(false), and honours
 * prefers-reduced-motion by holding a composed still frame (mode switches are
 * instant under reduced motion). Shared chrome (header, plate rulers, mode
 * index, footer) stays fixed while instruments crossfade beneath it.
 */

const TAU = Math.PI * 2;
const MONO =
  "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace";
const DISP = "'Archivo Variable', 'Archivo', 'Arial Narrow', 'Helvetica Neue', sans-serif";

/* ------------------------------------------------------------------ utils */

function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rgba = (r, g, b, a) => `rgba(${r},${g},${b},${clamp01(a).toFixed(3)})`;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function text(c, str, x, y, o = {}) {
  const size = o.size ?? 8.5;
  c.save();
  c.font = `${o.weight ?? 500} ${size}px ${o.family ?? MONO}`;
  c.textAlign = o.align ?? 'left';
  c.textBaseline = o.baseline ?? 'middle';
  try {
    c.letterSpacing = `${(size * (o.spacing ?? 0.12)).toFixed(2)}px`;
  } catch (e) {
    /* no letterSpacing support */
  }
  c.fillStyle = o.fill ?? rgba(234, 232, 225, o.alpha ?? 0.45);
  c.fillText(str, x, y);
  c.restore();
}

function rrect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

function dash(c, arr) {
  c.setLineDash(arr);
}

/* ---------------------------------------------------------------- factory */

export function createTechLab(canvas, opts = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('createTechLab(canvas, opts): a canvas element is required');
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('createTechLab: 2D canvas context unavailable');

  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const reducedOverride = typeof opts.reducedMotion === 'boolean' ? opts.reducedMotion : null;
  let reduced = reducedOverride === null ? !!(mq && mq.matches) : reducedOverride;

  const TRANS_MS = 680;
  const STILL_T = 3.4;

  let W = 0;
  let H = 0;
  let DPR = 1;
  let disposed = false;

  let mode = 0;
  let from = 0;
  let transitionStart = -1e9;
  let simT = STILL_T;

  let visibleManual = true;
  let inView = true;
  let hidden = typeof document !== 'undefined' ? document.hidden : false;

  let raf = 0;
  let lastNow = 0;

  let bgLayer = null;
  let grainTiles = [];
  let grainPatterns = [];

  /* ----------------------------------------------------------- geometry */

  function L() {
    const U = Math.min(W, H);
    // Short or narrow plates (the ~700×480 integration card and the ~350×390
    // mobile card) use a tighter vertical rhythm so HUD rows never collide.
    const compact = H < 500 || W < 480;
    const cx = W * 0.5;
    const cy = H * (compact ? 0.545 : 0.512);
    const R = U * (compact ? 0.295 : 0.335);
    return { U, cx, cy, R, compact };
  }

  /* ------------------------------------------------------- cached layers */

  function buildLayers() {
    const dw = Math.max(1, Math.round(W * DPR));
    const dh = Math.max(1, Math.round(H * DPR));
    bgLayer = makeCanvas(dw, dh);
    const g = bgLayer.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const { cx, cy } = L();

    // instrument plate base
    let lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#0a0d0f');
    lg.addColorStop(0.48, '#090c0e');
    lg.addColorStop(1, '#060809');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H);

    let rg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.72);
    rg.addColorStop(0, 'rgba(48,54,56,0.36)');
    rg.addColorStop(0.5, 'rgba(28,33,35,0.18)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);

    // etched dot grid
    const step = 20;
    for (let y = 58; y < H - 50; y += step) {
      for (let x = 26; x < W - 26; x += step) {
        g.fillStyle = 'rgba(234,232,225,0.052)';
        g.beginPath();
        g.arc(x + 0.5, y + 0.5, 0.85, 0, TAU);
        g.fill();
      }
    }
    // sparse registration crosses
    g.strokeStyle = 'rgba(234,232,225,0.085)';
    g.lineWidth = 0.8;
    for (let y = 98; y < H - 70; y += 80) {
      for (let x = 126; x < W - 60; x += 160) {
        g.beginPath();
        g.moveTo(x - 2.5, y);
        g.lineTo(x + 2.5, y);
        g.moveTo(x, y - 2.5);
        g.lineTo(x, y + 2.5);
        g.stroke();
      }
    }

    // edge rulers
    for (let x = 26; x <= W - 26; x += 12) {
      const major = Math.round((x - 26) / 12) % 5 === 0;
      g.fillStyle = `rgba(234,232,225,${major ? 0.2 : 0.085})`;
      g.fillRect(x, 12, 1, major ? 6 : 3);
    }
    for (let y = 64; y <= H - 52; y += 12) {
      const major = Math.round((y - 64) / 12) % 5 === 0;
      g.fillStyle = `rgba(234,232,225,${major ? 0.18 : 0.075})`;
      g.fillRect(12, y, major ? 6 : 3, 1);
      g.fillRect(W - 12 - (major ? 6 : 3), y, major ? 6 : 3, 1);
    }

    // corner crop marks
    g.strokeStyle = 'rgba(234,232,225,0.26)';
    g.lineWidth = 1;
    const arm = 6;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const x = W / 2 + sx * (W / 2 - 15);
      const y = H / 2 + sy * (H / 2 - 15);
      g.beginPath();
      g.moveTo(x - sx * arm, y);
      g.lineTo(x, y);
      g.lineTo(x, y - sy * arm);
      g.stroke();
    }

    // vignette
    rg = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.32, cx, cy, Math.hypot(W, H) * 0.6);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.62, 'rgba(0,0,0,0.12)');
    rg.addColorStop(0.88, 'rgba(0,0,0,0.42)');
    rg.addColorStop(1, 'rgba(0,0,0,0.66)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  }

  function buildGrain() {
    if (grainTiles.length) return;
    for (let k = 0; k < 3; k++) {
      const c = makeCanvas(128, 128);
      const g = c.getContext('2d');
      const im = g.createImageData(128, 128);
      const d = im.data;
      const rnd = mulberry32(0x9e11 + k * 733);
      for (let i = 0; i < d.length; i += 4) {
        const v = rnd();
        const a = Math.pow(rnd(), 2.2);
        if (v < 0.5) {
          d[i] = 255;
          d[i + 1] = 244;
          d[i + 2] = 230;
          d[i + 3] = a * 36;
        } else {
          d[i] = 0;
          d[i + 1] = 0;
          d[i + 2] = 0;
          d[i + 3] = a * 52;
        }
      }
      g.putImageData(im, 0, 0);
      grainTiles.push(c);
      grainPatterns.push(ctx.createPattern(c, 'repeat'));
    }
  }

  /* ------------------------------------------------------- shared chrome */

  function drawChrome(t, blend) {
    const { cx } = L();
    const tm = reduced ? 0 : t;

    // header
    text(ctx, 'AETHER', 26, 27, { size: 8.4, weight: 650, spacing: 0.2, alpha: 0.93 });
    text(ctx, '/ INSTRUMENT LAB', 88, 27, { size: 7.4, alpha: 0.38, spacing: 0.14 });

    // live indicator
    text(ctx, 'SIMULATION LIVE', W - 26, 27, { size: 7.4, alpha: 0.5, spacing: 0.16, align: 'right' });
    const pulse = 0.55 + 0.35 * Math.sin(tm * 1.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dx = W - 26 - 96;
    const gg = ctx.createRadialGradient(dx, 27, 0, dx, 27, 7);
    gg.addColorStop(0, rgba(255, 150, 92, 0.8 * pulse));
    gg.addColorStop(1, 'rgba(255,120,70,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(dx, 27, 7, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = rgba(255, 170, 112, 0.7 + 0.3 * pulse);
    ctx.beginPath();
    ctx.arc(dx, 27, 1.8, 0, TAU);
    ctx.fill();

    // hairline
    ctx.fillStyle = 'rgba(234,232,225,0.085)';
    ctx.fillRect(26, 39, W - 52, 1);

    // footer plate line — shortened on narrow plates so it clears the mode index
    const tiny = W < 480;
    text(ctx, tiny ? 'HELIOS WORKS / L2' : 'HELIOS WORKS / L2 — 47.2°N', 26, H - 16, {
      size: tiny ? 7.2 : 7,
      alpha: 0.32,
      spacing: 0.13,
    });
    text(ctx, tiny ? 'REV. 04 — 2189' : 'REV. 04 — 2189.11.03', W - 26, H - 16, {
      size: tiny ? 7.2 : 7,
      alpha: 0.32,
      spacing: 0.13,
      align: 'right',
    });

    // mode index: three little bars, active one stretches
    for (let k = 0; k < 3; k++) {
      const strength = Math.max(0, 1 - Math.abs(k - blend));
      const wBar = 9 + 13 * strength;
      const x = cx + (k - 1) * 17 - wBar / 2;
      ctx.fillStyle =
        strength > 0.08
          ? rgba(255, 138, 76, 0.25 + 0.62 * strength)
          : 'rgba(234,232,225,0.22)';
      ctx.fillRect(x, H - 17, wBar, 1.6);
    }
  }

  function modeHead(leftTitle, leftSub, rightA, rightB) {
    const narrow = W < 470;
    text(ctx, leftTitle, 26, 58, { size: narrow ? 8.8 : 8.4, weight: 600, spacing: 0.18, fill: 'rgba(255,146,84,0.92)' });
    text(ctx, leftSub, 26, 74, { size: narrow ? 8.9 : 8.8, alpha: 0.52, spacing: 0.1 });
    text(ctx, rightA, W - 26, 58, { size: narrow ? 8.4 : 8.2, alpha: 0.62, spacing: 0.12, align: 'right' });
    text(ctx, rightB, W - 26, 74, { size: narrow ? 8.4 : 8.2, alpha: 0.4, spacing: 0.12, align: 'right' });
  }

  function diagRow(items) {
    const fs = W < 470 ? 7.7 : 7.4;
    text(ctx, items[0], 26, H - 40, { size: fs, alpha: 0.44, spacing: 0.11 });
    if (W >= 470) text(ctx, items[1], W * 0.5, H - 40, { size: fs, alpha: 0.44, spacing: 0.11, align: 'center' });
    text(ctx, items[2], W - 26, H - 40, { size: fs, alpha: 0.44, spacing: 0.11, align: 'right' });
  }

  // Mode caption data lives outside the instruments so the caption block can
  // switch quickly (with a short clean gap) while the artwork crossfades.
  function modeMeta(i, tm) {
    const narrow = W < 470; // ~350px-wide mobile plates get shorter captions
    if (i === 0) {
      const sec = Math.floor(tm) % 60;
      const tenth = Math.floor(((tm % 1) + 1) % 1 * 10);
      return {
        title: '01 — IGNITION',
        sub: narrow ? 'CONTAINMENT GEOM 0412' : 'CONTAINMENT GEOMETRY 0412',
        a: `T+ 00:${String(sec).padStart(2, '0')}.${tenth}`,
        b: narrow ? 'B_T 12.4 T' : 'B_T 12.4 T · LATTICE 11',
        diag: ['FIELD SYMMETRY 99.98%', 'LATTICE TEMP 12.4 MK', 'FLUX DRIFT ±0.002%'],
      };
    }
    if (i === 1) {
      const period = 8.5;
      const ph = ((tm % period) + period) % period;
      const scan = -Math.PI / 2 + (ph / period) * TAU;
      const deg = Math.round((((scan + Math.PI / 2) % TAU + TAU) % TAU) * (180 / Math.PI)) % 360;
      return {
        title: '02 — PRECISION',
        sub: narrow ? 'RADIAL ARRAY 0311' : 'RADIAL ARRAY 0311 · 78 SITES',
        a: `SCAN ${String(deg).padStart(3, '0')}°`,
        b: 'PASS 100.00 %',
        diag: ['LINE TOLERANCE 0.4 µm', 'UNITS / DAY 75.8', 'HUMAN TOUCHPOINTS 0'],
      };
    }
    return {
      title: '03 — ENDURANCE',
      sub: narrow ? 'LONG-BURN TRIAL 0415' : 'LONG-BURN TRIAL 0415 · 40 YR BASE',
      a: 'T+ 40.00 YR',
      b: narrow ? 'PEAK 9.0 g' : 'PEAK 9.0 g · 40,000 CYCLES',
      diag: ['THERMAL CYCLES 40,000', 'PEAK LOAD 9.0 g', 'BURN VERIFIED 350,400 h'],
    };
  }

  function drawModeText(i, tm) {
    const m = modeMeta(i, tm);
    modeHead(m.title, m.sub, m.a, m.b);
    diagRow(m.diag);
  }

  function drawDial(t, R, cx, cy, opts = {}) {
    const dial = R * 1.09;
    const tm = reduced ? 0 : t;
    ctx.save();
    ctx.strokeStyle = 'rgba(234,232,225,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, dial, 0, TAU);
    ctx.stroke();

    const n = 120;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * TAU;
      const major = i % 10 === 0;
      const mid = i % 5 === 0;
      const len = major ? 8 : mid ? 5 : 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * dial, cy + Math.sin(a) * dial);
      ctx.lineTo(cx + Math.cos(a) * (dial + len), cy + Math.sin(a) * (dial + len));
      ctx.strokeStyle = rgba(234, 232, 225, major ? 0.34 : mid ? 0.23 : 0.11);
      ctx.lineWidth = major ? 1 : 0.8;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, dial - 7, 0, TAU);
    ctx.strokeStyle = 'rgba(234,232,225,0.055)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // cardinal labels (kept off the bottom edge where diagnostics sit);
    // the top one is dropped on compact plates, where the title row lives.
    if (H >= 500 && W >= 480) {
      text(ctx, '000', cx, cy - dial - 14, { size: 6.8, alpha: 0.32, align: 'center', spacing: 0.1 });
    }
    text(ctx, '090', cx + dial + 14, cy, { size: 6.8, alpha: 0.32, align: 'center', spacing: 0.1 });
    text(ctx, '270', cx - dial - 14, cy, { size: 6.8, alpha: 0.32, align: 'center', spacing: 0.1 });

    // slow sweep arc
    if (opts.sweep !== false) {
      const sa = tm * 0.42 - Math.PI / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, dial, sa, sa + 0.7);
      ctx.strokeStyle = 'rgba(255,138,76,0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const tx = cx + Math.cos(sa + 0.7) * dial;
      const ty = cy + Math.sin(sa + 0.7) * dial;
      const gg = ctx.createRadialGradient(tx, ty, 0, tx, ty, 9);
      gg.addColorStop(0, 'rgba(255,220,180,0.9)');
      gg.addColorStop(1, 'rgba(255,140,80,0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(tx, ty, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,232,204,0.96)';
      ctx.beginPath();
      ctx.arc(tx, ty, 1.9, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /* =====================================================================
     MODE 0 — IGNITION
     ===================================================================== */

  function drawIgnition(t) {
    const { cx, cy, R } = L();
    const tm = reduced ? 0 : t;

    // warm ambient
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.05);
    g.addColorStop(0, 'rgba(255,116,62,0.16)');
    g.addColorStop(0.3, 'rgba(255,100,52,0.085)');
    g.addColorStop(0.64, 'rgba(120,52,28,0.032)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.05, 0, TAU);
    ctx.fill();
    ctx.restore();

    drawDial(tm, R, cx, cy);

    const pole = R * 0.7;
    const Ls = [0.3, 0.44, 0.58, 0.73, 0.88, 1.02];
    const loopPt = (L, s) => {
      if (s < 1) {
        const u = s;
        return [cx + L * Math.pow(Math.sin(Math.PI * u), 0.78), cy - pole * Math.cos(Math.PI * u)];
      }
      const u = s - 1;
      return [cx - L * Math.pow(Math.sin(Math.PI * u), 0.78), cy + pole * Math.cos(Math.PI * u)];
    };

    // --- lattice guide ring + spokes around the core ---------------------
    ctx.save();
    ctx.strokeStyle = 'rgba(155,232,223,0.12)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.23, 0, TAU);
    ctx.stroke();
    dash(ctx, [1.5, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.31, 0, TAU);
    ctx.stroke();
    dash(ctx, []);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + tm * 0.03;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.235, cy + Math.sin(a) * R * 0.235);
      ctx.lineTo(cx + Math.cos(a) * R * 0.29, cy + Math.sin(a) * R * 0.29);
      ctx.strokeStyle = 'rgba(234,232,225,0.24)';
      ctx.stroke();
    }
    ctx.restore();

    // --- dipole field loops ----------------------------------------------
    const uDots = [0.2, 0.32, 0.5, 0.68, 0.8];
    for (let i = 0; i < Ls.length; i++) {
      const Lb = Ls[i] * R * (1 + 0.024 * Math.sin(tm * 0.6 + i * 0.7));
      ctx.beginPath();
      const N = 70;
      for (let k = 0; k <= N; k++) {
        const [x, y] = loopPt(Lb, (k / N) * 2);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = rgba(234, 232, 225, 0.12 + i * 0.014);
      ctx.lineWidth = i === 0 ? 0.8 : 0.95;
      ctx.stroke();

      // lattice nodes pinned to the flux surface
      for (const u of uDots) {
        for (const s of [u, 2 - u]) {
          const [x, y] = loopPt(Lb, s);
          if (u === 0.5) {
            ctx.fillStyle = 'rgba(255,170,110,0.62)';
            ctx.fillRect(x - 2.2, y - 0.6, 4.4, 1.2);
            ctx.fillRect(x - 0.6, y - 2.2, 1.2, 4.4);
          } else {
            ctx.fillStyle = i >= 4 ? 'rgba(155,232,223,0.4)' : 'rgba(234,232,225,0.34)';
            ctx.beginPath();
            ctx.arc(x, y, 1.15, 0, TAU);
            ctx.fill();
          }
        }
      }

      // flowing beads (closed-loop param, so they pass through the poles continuously)
      const nBeads = 3;
      const dir = i % 2 === 0 ? 1 : -1;
      const spd = (0.3 + 0.075 * (i % 3)) * dir;
      const warm = i < 4;
      for (let b = 0; b < nBeads; b++) {
        const phase = i * 0.37 + b * (2 / nBeads);
        const head = (((phase + tm * spd) % 2) + 2) % 2;
        const trail = 0.16;
        const segs = 7;
        const bob = 0.72 + 0.28 * Math.sin(tm * 1.8 + b * 1.4 + i);
        for (let s = 0; s < segs; s++) {
          const p0 = (((head - trail + (s / segs) * trail) % 2) + 2) % 2;
          const p1 = (((head - trail + ((s + 1) / segs) * trail) % 2) + 2) % 2;
          // skip segments that wrap across the loop seam (they'd cut through space)
          if (p1 < p0) continue;
          const [x0, y0] = loopPt(Lb, p0);
          const [x1, y1] = loopPt(Lb, p1);
          const a = Math.pow((s + 1) / segs, 2.4) * bob;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineCap = 'round';
          ctx.lineWidth = 1.1 + 1.6 * ((s + 1) / segs);
          ctx.strokeStyle = warm
            ? rgba(255, 178, 116, 0.14 * a + 0.06)
            : rgba(155, 232, 223, 0.14 * a + 0.05);
          ctx.stroke();
        }
        const [hx, hy] = loopPt(Lb, head);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 8);
        gg.addColorStop(0, warm ? rgba(255, 214, 166, 0.8 * bob) : rgba(186, 242, 234, 0.7 * bob));
        gg.addColorStop(1, 'rgba(255,160,100,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(hx, hy, 8, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = warm ? 'rgba(255,238,214,0.95)' : 'rgba(214,248,242,0.92)';
        ctx.beginPath();
        ctx.arc(hx, hy, 1.45, 0, TAU);
        ctx.fill();
      }
    }

    // --- gyro containment rings -------------------------------------------
    const rings = [
      { r: R * 0.6, rot: -0.42 + 0.1 * Math.sin(tm * 0.2), ph: 0.4 },
      { r: R * 0.8, rot: 0.46 + 0.08 * Math.sin(tm * 0.17 + 1.2), ph: 2.1 },
    ];
    for (const rg of rings) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rg.rot);
      ctx.scale(1, 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, rg.r, 0, TAU);
      ctx.strokeStyle = 'rgba(155,232,223,0.16)';
      ctx.lineWidth = 1;
      dash(ctx, [2, 5]);
      ctx.stroke();
      dash(ctx, []);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rg.r, Math.sin(a) * rg.r);
        ctx.lineTo(Math.cos(a) * (rg.r + 9), Math.sin(a) * (rg.r + 9));
        ctx.strokeStyle = 'rgba(155,232,223,0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, rg.r, tm * 0.28 + rg.ph, tm * 0.28 + rg.ph + 0.62);
      ctx.strokeStyle = 'rgba(155,232,223,0.62)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // --- pole coils (N / S) ------------------------------------------------
    for (const sign of [-1, 1]) {
      const py = cy + sign * (pole + 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(234,232,225,0.44)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 11, py + sign * 7);
      ctx.lineTo(cx + 11, py + sign * 7);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,150,90,0.85)';
      ctx.beginPath();
      ctx.arc(cx - 11, py + sign * 7, 2.1, 0, TAU);
      ctx.arc(cx + 11, py + sign * 7, 2.1, 0, TAU);
      ctx.fill();
      text(ctx, sign < 0 ? 'N' : 'S', cx, py + sign * 18, {
        size: 7.4,
        alpha: 0.44,
        align: 'center',
        spacing: 0.08,
      });
      ctx.restore();
    }

    // --- hot core ----------------------------------------------------------
    const breath = 1 + 0.07 * Math.sin(tm * 1.15) + 0.035 * Math.sin(tm * 2.6 + 0.6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.86);
    g.addColorStop(0, 'rgba(255,247,232,0.96)');
    g.addColorStop(0.055, 'rgba(255,226,184,0.85)');
    g.addColorStop(0.14, rgba(255, 152, 88, 0.5 * breath));
    g.addColorStop(0.33, rgba(255, 102, 54, 0.2 * breath));
    g.addColorStop(0.62, 'rgba(255,84,42,0.06)');
    g.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.86, 0, TAU);
    ctx.fill();

    // short light streaks off the core
    for (let k = 0; k < 4; k++) {
      const a = 0.34 + (k * Math.PI) / 2 + tm * 0.05;
      const r0 = R * 0.06;
      const r1 = R * (0.2 + 0.035 * Math.sin(tm * 1.3 + k * 1.7));
      const x0 = cx + Math.cos(a) * r0;
      const y0 = cy + Math.sin(a) * r0;
      const x1 = cx + Math.cos(a) * r1;
      const y1 = cy + Math.sin(a) * r1;
      const lg = ctx.createLinearGradient(x0, y0, x1, y1);
      lg.addColorStop(0, 'rgba(255,220,180,0.6)');
      lg.addColorStop(1, 'rgba(255,150,90,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // containment rings hugging the core
    ctx.strokeStyle = 'rgba(255,206,158,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.086, 0, TAU);
    ctx.stroke();
    dash(ctx, [2, 4]);
    ctx.strokeStyle = 'rgba(255,180,120,0.36)';
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.132, 0, TAU);
    ctx.stroke();
    dash(ctx, []);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.158, tm * 0.7, tm * 0.7 + 0.9);
    ctx.strokeStyle = 'rgba(255,138,80,0.62)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // core disc
    ctx.fillStyle = 'rgba(255,249,238,0.97)';
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.042, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,170,104,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.062, 0, TAU);
    ctx.stroke();

  }

  /* =====================================================================
     MODE 1 — PRECISION
     ===================================================================== */

  function drawPrecision(t) {
    const { cx, cy, R } = L();
    const tm = reduced ? 0 : t;
    const dial = R * 1.09;

    // cool ambient
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.0);
    ag.addColorStop(0, 'rgba(150,220,214,0.075)');
    ag.addColorStop(0.35, 'rgba(110,180,178,0.04)');
    ag.addColorStop(0.72, 'rgba(60,100,100,0.016)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.0, 0, TAU);
    ctx.fill();
    ctx.restore();

    drawDial(tm, R, cx, cy, { sweep: false });

    // calibration arcs in ion teal, three at 120° spacing outside the dial
    ctx.save();
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const a = 0.62 + (k / 3) * TAU;
      ctx.beginPath();
      ctx.arc(cx, cy, dial + 13, a, a + 0.34);
      ctx.strokeStyle = 'rgba(155,232,223,0.52)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();

    const period = 8.5;
    const ph = ((tm % period) + period) % period;
    const scan = -Math.PI / 2 + (ph / period) * TAU;
    const ringR = [0.31, 0.49, 0.67, 0.85].map((v) => v * R);
    const ringN = [6, 12, 24, 36];
    const compactP = H < 500 || W < 480;
    const ringSize = [0.058, 0.05, 0.043, 0.037].map((v) => Math.max(compactP ? 5.2 : 6, v * R));

    // guide circles + spokes + a fine wafer-edge tick ring
    ctx.save();
    for (let i = 0; i < ringR.length; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, ringR[i], 0, TAU);
      ctx.strokeStyle = i === 2 ? 'rgba(155,232,223,0.16)' : 'rgba(234,232,225,0.105)';
      ctx.lineWidth = 0.85;
      if (i === 2) dash(ctx, [2, 5]);
      ctx.stroke();
      dash(ctx, []);
    }
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2);
      ctx.lineTo(cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93);
      ctx.strokeStyle = 'rgba(234,232,225,0.062)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    // wafer edge: 72 minor ticks just inside the dial
    for (let k = 0; k < 72; k++) {
      const a = -Math.PI / 2 + (k / 72) * TAU;
      const r0 = R * 0.975;
      const r1 = r0 + (k % 6 === 0 ? 7 : 3);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.strokeStyle = rgba(155, 232, 223, k % 6 === 0 ? 0.34 : 0.16);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();

    // --- scanning trail wedge -------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const spokes = 30;
    for (let k = 0; k < spokes; k++) {
      const a = scan - k * 0.03;
      const al = Math.pow(1 - k / spokes, 2.1) * 0.085;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.17, cy + Math.sin(a) * R * 0.17);
      ctx.lineTo(cx + Math.cos(a) * dial * 0.995, cy + Math.sin(a) * dial * 0.995);
      ctx.strokeStyle = rgba(255, 132, 74, al);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // trailing arc on the dial
    const arcN = 38;
    for (let k = 0; k < arcN; k++) {
      const a1 = scan - k * 0.028;
      const a0 = a1 - 0.028;
      const al = Math.pow(1 - k / arcN, 2.2) * 0.62;
      ctx.beginPath();
      ctx.arc(cx, cy, dial, a0, a1 + 0.003);
      ctx.strokeStyle = rgba(255, 152, 92, al);
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();

    // --- micro-component array -------------------------------------------
    for (let i = 0; i < ringR.length; i++) {
      const count = ringN[i];
      const rr = ringR[i];
      const baseS = ringSize[i];
      for (let k = 0; k < count; k++) {
        const th = -Math.PI / 2 + (k / count) * TAU;
        const d = ((scan - th) % TAU + TAU) % TAU;
        const hot = Math.exp(-Math.pow(d / 0.19, 2));
        const after = Math.exp(-d * 0.9);
        const x = cx + Math.cos(th) * rr;
        const y = cy + Math.sin(th) * rr;
        const s = baseS * (1 + 0.5 * hot);

        if (hot > 0.05) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const gg = ctx.createRadialGradient(x, y, 0, x, y, s * 2.8);
          gg.addColorStop(0, rgba(255, 140, 80, 0.42 * hot));
          gg.addColorStop(1, 'rgba(255,120,60,0)');
          ctx.fillStyle = gg;
          ctx.beginPath();
          ctx.arc(x, y, s * 2.8, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(th + Math.PI / 2);
        rrect(ctx, -s / 2, -s / 2, s, s, s * 0.22);
        ctx.lineWidth = 1;
        if (hot > 0.02) {
          ctx.fillStyle = rgba(255, 118, 64, 0.86 * hot);
          ctx.fill();
          ctx.strokeStyle = rgba(255, 224, 184, 0.92 * hot);
          ctx.stroke();
        } else {
          // freshly inspected components cool from orange to a restrained ion teal
          const verified = smoothstep(0.4, 0.82, after);
          ctx.fillStyle = verified > 0.5 ? 'rgba(155,232,223,0.05)' : 'rgba(234,232,225,0.045)';
          ctx.fill();
          ctx.strokeStyle =
            verified > 0.5
              ? rgba(170, 236, 230, 0.3 + 0.36 * after)
              : rgba(234, 232, 225, 0.31 + 0.2 * after);
          ctx.stroke();
        }
        // tiny machined inner square + centre dot: cool once inspected, white when hot
        rrect(ctx, -s * 0.19, -s * 0.19, s * 0.38, s * 0.38, s * 0.07);
        ctx.strokeStyle = hot > 0.16 ? rgba(255, 248, 236, 0.85 * hot) : rgba(234, 232, 225, 0.24 + 0.14 * after);
        ctx.lineWidth = 0.75;
        ctx.stroke();
        ctx.fillStyle =
          hot > 0.16
            ? rgba(255, 246, 232, 0.95 * Math.max(0.45, hot))
            : rgba(155, 232, 223, 0.24 + 0.66 * after);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.05, s * 0.125), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    // --- scan bar + tip ----------------------------------------------------
    const tipX = cx + Math.cos(scan) * dial;
    const tipY = cy + Math.sin(scan) * dial;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createLinearGradient(
      cx + Math.cos(scan) * R * 0.18,
      cy + Math.sin(scan) * R * 0.18,
      tipX,
      tipY
    );
    bg.addColorStop(0, 'rgba(255,126,68,0)');
    bg.addColorStop(0.45, 'rgba(255,126,68,0.3)');
    bg.addColorStop(1, 'rgba(255,206,158,0.92)');
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(scan) * R * 0.18, cy + Math.sin(scan) * R * 0.18);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = bg;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.stroke();

    const tg = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 18);
    tg.addColorStop(0, 'rgba(255,226,190,0.9)');
    tg.addColorStop(0.3, 'rgba(255,140,82,0.4)');
    tg.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,228,0.98)';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 2.4, 0, TAU);
    ctx.fill();

    // outer diamond marker
    const mx = cx + Math.cos(scan) * (dial + 12);
    const my = cy + Math.sin(scan) * (dial + 12);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(scan + Math.PI / 4);
    ctx.fillStyle = 'rgba(255,150,92,0.9)';
    ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
    ctx.restore();
    ctx.restore();

    // --- centre reticle -----------------------------------------------------
    ctx.save();
    ctx.strokeStyle = 'rgba(234,232,225,0.2)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.2, cy);
    ctx.lineTo(cx + R * 0.2, cy);
    ctx.moveTo(cx, cy - R * 0.2);
    ctx.lineTo(cx, cy + R * 0.2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.13, cy + Math.sin(a) * R * 0.13);
      ctx.lineTo(cx + Math.cos(a) * R * 0.17, cy + Math.sin(a) * R * 0.17);
      ctx.strokeStyle = 'rgba(234,232,225,0.3)';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.115, 0, TAU);
    ctx.strokeStyle = 'rgba(234,232,225,0.22)';
    dash(ctx, [2, 4]);
    ctx.stroke();
    dash(ctx, []);
    rrect(ctx, cx - 4.5, cy - 4.5, 9, 9, 1.5);
    ctx.strokeStyle = 'rgba(255,150,92,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,170,110,0.95)';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8, 0, TAU);
    ctx.fill();
    ctx.restore();

    // --- corner fiducial brackets ------------------------------------------
    ctx.save();
    ctx.strokeStyle = 'rgba(234,232,225,0.28)';
    ctx.lineWidth = 1;
    const hx = R * 0.985;
    const arm = 8;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const x = cx + sx * hx;
      const y = cy + sy * hx;
      ctx.beginPath();
      ctx.moveTo(x - sx * arm, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - sy * arm);
      ctx.stroke();
    }
    ctx.restore();

    // tiny scan caption under the array (desktop plates only — compact plates
    // need that strip for the diagnostics row)
    if (!compactP) {
      text(ctx, 'LIGHTS-OUT FOUNDRY / NO HANDS ON THE LINE', cx, H - 54, {
        size: 6.6,
        alpha: 0.3,
        spacing: 0.16,
        align: 'center',
      });
    }
  }

  /* =====================================================================
     MODE 2 — ENDURANCE
     ===================================================================== */

  function drawEndurance(t) {
    const { cx, cy, R } = L();
    const tm = reduced ? 0 : t;

    // warm ambient, offset toward the trace
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(cx, cy + R * 0.35, 0, cx, cy + R * 0.35, R * 1.9);
    ag.addColorStop(0, 'rgba(255,110,58,0.1)');
    ag.addColorStop(0.42, 'rgba(255,96,50,0.045)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, cy + R * 0.35, R * 1.9, 0, TAU);
    ctx.fill();
    ctx.restore();

    /* ---------- stress isolines (upper left) ----------------------------- */
    const fcx = cx - R * 0.56;
    const fcy = cy - R * 0.47;
    const fr = R * 0.4;
    text(ctx, 'STRESS ISOLINES / g', fcx - fr * 0.96, fcy - fr * 0.96, {
      size: 6.8,
      alpha: 0.38,
      spacing: 0.14,
    });
    ctx.save();
    for (let k = 0; k < 6; k++) {
      const rr = fr * (0.22 + k * 0.155);
      ctx.beginPath();
      const pts = 72;
      for (let j = 0; j <= pts; j++) {
        const a = (j / pts) * TAU;
        const wob =
          1 +
          0.1 * Math.sin(3 * a + 0.6 + tm * 0.15 + k * 0.5) +
          0.055 * Math.sin(5 * a + 1.2 - tm * 0.1) +
          0.035 * Math.sin(2 * a + k * 0.9);
        const x = fcx + Math.cos(a) * rr * wob * 1.12;
        const y = fcy + Math.sin(a) * rr * wob * 0.86;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      if (k === 3) {
        ctx.strokeStyle = 'rgba(255,152,94,0.52)';
        ctx.lineWidth = 1.1;
      } else {
        ctx.strokeStyle = rgba(234, 232, 225, 0.09 + k * 0.026);
        ctx.lineWidth = 0.8;
      }
      ctx.stroke();
    }
    // travelling marker on the emphasised contour
    const ma = tm * 0.4 + 0.7;
    const mr = fr * (0.22 + 3 * 0.155);
    const mw = 1 + 0.1 * Math.sin(3 * ma + 0.6 + tm * 0.15 + 1.5) + 0.055 * Math.sin(5 * ma + 1.2 - tm * 0.1) + 0.035 * Math.sin(2 * ma + 2.7);
    const mxx = fcx + Math.cos(ma) * mr * mw * 1.12;
    const myy = fcy + Math.sin(ma) * mr * mw * 0.86;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const mg = ctx.createRadialGradient(mxx, myy, 0, mxx, myy, 9);
    mg.addColorStop(0, 'rgba(255,190,130,0.8)');
    mg.addColorStop(1, 'rgba(255,130,70,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mxx, myy, 9, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,228,196,0.95)';
    ctx.beginPath();
    ctx.arc(mxx, myy, 1.7, 0, TAU);
    ctx.fill();

    // hotspot core + crosshair
    const hg = ctx.createRadialGradient(fcx, fcy, 0, fcx, fcy, fr * 0.42);
    hg.addColorStop(0, 'rgba(255,166,104,0.5)');
    hg.addColorStop(0.4, 'rgba(255,120,66,0.15)');
    hg.addColorStop(1, 'rgba(255,100,50,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(fcx, fcy, fr * 0.42, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,150,0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fcx - 7, fcy);
    ctx.lineTo(fcx + 7, fcy);
    ctx.moveTo(fcx, fcy - 7);
    ctx.lineTo(fcx, fcy + 7);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,180,0.95)';
    ctx.beginPath();
    ctx.arc(fcx, fcy, 2.2, 0, TAU);
    ctx.fill();
    // contour labels
    text(ctx, '0.2', fcx + fr * 0.3, fcy - fr * 0.48, { size: 6, alpha: 0.34, spacing: 0.04 });
    text(ctx, '0.6', fcx + fr * 0.66, fcy + fr * 0.34, { size: 6, alpha: 0.38, spacing: 0.04 });
    text(ctx, '9.0', fcx + fr * 0.98, fcy + fr * 0.2, { size: 6, alpha: 0.44, spacing: 0.04, fill: 'rgba(255,170,110,0.6)' });
    ctx.restore();

    /* ---------- 40-year ring counter (upper right) ------------------------ */
    const compact = H < 500 || W < 480;
    const rr = compact ? Math.max(22, R * 0.24) : Math.max(31, R * 0.235);
    const rcx = W - 26 - rr - 8;
    const rcy = (compact ? 108 : 118) + rr;
    const rScale = rr / 44;
    ctx.save();
    ctx.strokeStyle = 'rgba(234,232,225,0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr - 5, 0, TAU);
    ctx.strokeStyle = 'rgba(234,232,225,0.055)';
    ctx.stroke();

    // 40 year ticks (all earned; newer years sit a little hotter)
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (i / 40) * TAU;
      const major = i % 5 === 0;
      const len = major ? 7.5 : 3.4;
      ctx.beginPath();
      ctx.moveTo(rcx + Math.cos(a) * rr, rcy + Math.sin(a) * rr);
      ctx.lineTo(rcx + Math.cos(a) * (rr + len), rcy + Math.sin(a) * (rr + len));
      ctx.strokeStyle = rgba(255, 156, 96, 0.46 + 0.4 * (i / 39));
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    // full outer year arc + bright completion notch at year 40
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr + 11, -Math.PI / 2, -Math.PI / 2 + TAU * 0.985);
    ctx.strokeStyle = 'rgba(255,126,70,0.48)';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    // an orbiting highlight on the year arc (full plates only — on compact
    // plates it would graze the caption directly under the counter)
    if (!compact) {
      const ma2 = -Math.PI / 2 + ((tm * 0.5) % TAU);
      const mvx = rcx + Math.cos(ma2) * (rr + 11);
      const mvy = rcy + Math.sin(ma2) * (rr + 11);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rg2 = ctx.createRadialGradient(mvx, mvy, 0, mvx, mvy, 9);
      rg2.addColorStop(0, 'rgba(255,214,170,0.85)');
      rg2.addColorStop(1, 'rgba(255,130,70,0)');
      ctx.fillStyle = rg2;
      ctx.beginPath();
      ctx.arc(mvx, mvy, 9, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,236,212,0.96)';
      ctx.beginPath();
      ctx.arc(mvx, mvy, 1.8, 0, TAU);
      ctx.fill();
    }

    // year 40 notch
    const nx = rcx + Math.cos(-Math.PI / 2) * (rr + 11);
    const ny = rcy + Math.sin(-Math.PI / 2) * (rr + 11);
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(255,170,108,0.95)';
    ctx.fillRect(-2.8, -2.8, 5.6, 5.6);
    ctx.restore();

    // centre readout
    const cSize = Math.max(17, 25 * rScale);
    text(ctx, '40', rcx, rcy - (compact ? 1 : 2), {
      size: cSize,
      family: DISP,
      weight: 640,
      spacing: 0,
      align: 'center',
      fill: 'rgba(244,241,234,0.95)',
    });
    text(ctx, 'YRS', rcx, rcy + (compact ? cSize * 0.62 + 1 : 16 * rScale), {
      size: 6.8,
      alpha: 0.5,
      spacing: 0.22,
      align: 'center',
    });

    text(ctx, 'CONTINUOUS BURN', rcx, rcy + rr + (compact ? 18 : 24), {
      size: compact ? 6.7 : 6.9,
      alpha: 0.46,
      spacing: 0.15,
      align: 'center',
    });
    text(ctx, '350,400 h VERIFIED', rcx, rcy + rr + (compact ? 27 : 35), {
      size: 6.5,
      alpha: 0.5,
      spacing: 0.13,
      align: 'center',
      fill: 'rgba(155,232,223,0.62)',
    });
    ctx.restore();

    /* ---------- oscilloscope plate --------------------------------------- */
    const gx0 = 54;
    const gx1 = W - 26;
    const gy0 = compact ? cy + R * 0.05 : Math.max(cy + R * 0.1, H * 0.41);
    const gy1 = compact ? H - 58 : H - 84;
    const span = gx1 - gx0;
    const hgt = gy1 - gy0;
    const y0 = gy0 + hgt * 0.44;
    const lim = Math.min(36, hgt * 0.22);
    const yTeal = y0 + hgt * 0.38;
    const k = lim / 36;

    ctx.save();
    // graticule
    ctx.strokeStyle = 'rgba(234,232,225,0.11)';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, span, hgt);
    for (let i = 1; i < 8; i++) {
      const x = gx0 + (i / 8) * span;
      ctx.fillStyle = 'rgba(234,232,225,0.04)';
      ctx.fillRect(x, gy0, 1, hgt);
      ctx.fillStyle = 'rgba(234,232,225,0.2)';
      ctx.fillRect(x, gy0 - 3, 1, 3);
      ctx.fillRect(x, gy1, 1, 3);
    }
    for (let i = 1; i < 4; i++) {
      const y = gy0 + (i / 4) * hgt;
      ctx.fillStyle = 'rgba(234,232,225,0.035)';
      ctx.fillRect(gx0, y, span, 1);
      ctx.fillStyle = 'rgba(234,232,225,0.16)';
      ctx.fillRect(gx0 - 3, y, 3, 1);
      ctx.fillRect(gx1, y, 3, 1);
    }
    // centre vertical rule
    ctx.fillStyle = 'rgba(234,232,225,0.06)';
    ctx.fillRect(gx0 + span / 2, gy0, 1, hgt);

    // axis labels — under the graticule on full plates, inside its lower edge
    // on compact plates where the strip below belongs to diagnostics.
    for (let i = 0; i <= 4; i++) {
      const x = gx0 + (i / 4) * span;
      const label = i === 4 ? '40 YR' : String(i * 10);
      text(ctx, label, x, compact ? gy1 - 7 : gy1 + 12, {
        size: compact ? 6.3 : 6.8,
        alpha: compact ? 0.42 : 0.34,
        spacing: 0.08,
        align: i === 0 ? 'left' : i === 4 ? 'right' : 'center',
      });
    }
    text(ctx, '+9.0', gx0 - 7, y0 - lim, { size: 6.5, alpha: 0.4, align: 'right', spacing: 0.02 });
    text(ctx, '0.0', gx0 - 7, y0, { size: 6.5, alpha: 0.36, align: 'right', spacing: 0.02 });
    text(ctx, '−9.0', gx0 - 7, y0 + lim, { size: 6.5, alpha: 0.3, align: 'right', spacing: 0.02 });

    // limit lines
    dash(ctx, [3, 5]);
    ctx.strokeStyle = 'rgba(255,150,96,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx0, y0 - lim);
    ctx.lineTo(gx1, y0 - lim);
    ctx.stroke();
    dash(ctx, []);
    text(ctx, 'LIMIT 9.0 g', gx1 - 2, y0 - lim - 8, {
      size: 6.4,
      alpha: 0.46,
      spacing: 0.1,
      align: 'right',
      fill: 'rgba(255,176,116,0.6)',
    });

    // channel labels + trigger — CH 01 sits just above the graticule so the
    // travelling PEAK callout never has to fight it for the same strip.
    text(ctx, 'CH 01 — BURN STABILITY', gx0, gy0 - 6, { size: 6.8, alpha: 0.56, spacing: 0.12, fill: 'rgba(255,180,124,0.66)' });
    text(ctx, 'CH 02 — THERMAL ENVELOPE', gx0 + 8, yTeal - 19, { size: 6.6, alpha: 0.4, spacing: 0.12, fill: 'rgba(155,232,223,0.5)' });
    if (!compact) {
      text(ctx, 'TRIG', gx1 - 3, gy0 + 13, { size: 6.3, alpha: 0.34, spacing: 0.14, align: 'right' });
      ctx.fillStyle = 'rgba(155,232,223,0.7)';
      ctx.beginPath();
      ctx.moveTo(gx1 - 2, gy0 + 6);
      ctx.lineTo(gx1 - 7, gy0 + 6);
      ctx.lineTo(gx1 - 2, gy0 + 11);
      ctx.closePath();
      ctx.fill();
    }

    // --- trace functions ------------------------------------------------
    const eventPos = (idx) => {
      const raw = idx * 197 + 311 - tm * 44;
      const m = ((raw % (span + 130)) + (span + 130)) % (span + 130);
      return gx0 - 65 + m;
    };
    const ampA = [24, 33, 19];
    const widthA = [16, 10, 21];
    const evPos = [eventPos(0), eventPos(1), eventPos(2)];
    const evAmp = [0, 1, 2].map((i) => ampA[i] * (0.86 + 0.14 * Math.sin(tm * 0.7 + i * 1.9)));
    const yAt = (x) => {
      const u = x - gx0;
      const wx = u + tm * 44;
      const v = wx * 0.045;
      const wave =
        8.6 * Math.sin(v * 1.0 + 0.4) +
        3.1 * Math.sin(v * 2.7 + 1.3) +
        1.4 * Math.sin(v * 6.3 + tm * 0.8) +
        0.8 * Math.sin(v * 13.7 + 2.0);
      let spikes = 0;
      for (let i = 0; i < 3; i++) {
        const dx = x - evPos[i];
        if (dx > -70 && dx < 70) spikes += evAmp[i] * Math.exp(-Math.pow(dx / widthA[i], 2));
      }
      return { y: y0 - (wave + spikes) * k, wave: wave * k, spikes: spikes * k };
    };

    // stress zone under the tallest event when it is on-screen
    const tEvent = evPos[1];
    if (tEvent > gx0 + 30 && tEvent < gx1 - 36) {
      const py = yAt(tEvent).y;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,150,94,0.4)';
      ctx.lineWidth = 0.8;
      dash(ctx, [2, 4]);
      ctx.beginPath();
      ctx.moveTo(tEvent, py + 8);
      ctx.lineTo(tEvent, y0);
      ctx.stroke();
      dash(ctx, []);
      ctx.translate(tEvent, py - 7);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(255,184,124,0.95)';
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
      // small dark backing so the peak callout stays readable even when the
      // event scrolls under the CH 01 caption (compact plates)
      const pX = Math.min(tEvent + 9, gx1 - 54);
      const pY = py - 10;
      rrect(ctx, pX - 4, pY - 5.5, 55, 11, 2.5);
      ctx.fillStyle = 'rgba(7,9,11,0.84)';
      ctx.fill();
      text(ctx, 'PEAK 9.0 g', pX, pY, {
        size: 6.5,
        alpha: 0.72,
        spacing: 0.1,
        fill: 'rgba(255,194,136,0.82)',
      });
    }

    // --- main burn trace --------------------------------------------------
    const path1 = new Path2D();
    const path2 = new Path2D();
    const stepPx = 2;
    for (let x = gx0; x <= gx1; x += stepPx) {
      const q = yAt(x);
      if (x === gx0) path1.moveTo(x, q.y);
      else path1.lineTo(x, q.y);
    }
    const lead = yAt(gx1);
    path1.lineTo(gx1, lead.y);

    for (let x = gx0; x <= gx1; x += stepPx) {
      const u = x - gx0;
      const wx = u + tm * 44;
      const v = wx * 0.045;
      const wave = 5.4 * Math.sin(v * 0.9 + 1.1) + 2.4 * Math.sin(v * 2.3 + 0.3) + 1.15 * Math.sin(v * 5.1 + tm * 0.6);
      const yy = yTeal - wave * k;
      if (x === gx0) path2.moveTo(x, yy);
      else path2.lineTo(x, yy);
    }

    const traceGrad = ctx.createLinearGradient(gx0, 0, gx1, 0);
    traceGrad.addColorStop(0, 'rgba(255,112,64,0.62)');
    traceGrad.addColorStop(0.55, 'rgba(255,146,88,0.9)');
    traceGrad.addColorStop(1, 'rgba(255,230,198,1)');

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // glow passes
    ctx.strokeStyle = 'rgba(255,104,58,0.1)';
    ctx.lineWidth = 8;
    ctx.stroke(path1);
    ctx.strokeStyle = 'rgba(255,126,74,0.26)';
    ctx.lineWidth = 3.4;
    ctx.stroke(path1);
    // core trace
    ctx.strokeStyle = traceGrad;
    ctx.lineWidth = 1.35;
    ctx.stroke(path1);

    // teal trace
    ctx.strokeStyle = 'rgba(155,232,223,0.09)';
    ctx.lineWidth = 6;
    ctx.stroke(path2);
    ctx.strokeStyle = 'rgba(155,232,223,0.5)';
    ctx.lineWidth = 1.15;
    ctx.stroke(path2);

    // trigger / leading-edge marker
    ctx.strokeStyle = 'rgba(234,232,225,0.18)';
    ctx.lineWidth = 0.8;
    dash(ctx, [2, 4]);
    ctx.beginPath();
    ctx.moveTo(gx1 - 1, gy0);
    ctx.lineTo(gx1 - 1, gy1);
    ctx.stroke();
    dash(ctx, []);

    // leading dot
    const lx = gx1 - 1;
    const ly = lead.y;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 15);
    lg.addColorStop(0, 'rgba(255,236,206,0.95)');
    lg.addColorStop(0.25, 'rgba(255,160,100,0.5)');
    lg.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,236,1)';
    ctx.beginPath();
    ctx.arc(lx, ly, 2.1, 0, TAU);
    ctx.fill();

    // teal leading dot
    const ty1 = yTeal - (5.4 * Math.sin((gx1 - gx0 + tm * 44) * 0.045 * 0.9 + 1.1) + 2.4 * Math.sin((gx1 - gx0 + tm * 44) * 0.045 * 2.3 + 0.3) + 1.15 * Math.sin((gx1 - gx0 + tm * 44) * 0.045 * 5.1 + tm * 0.6)) * k;
    ctx.fillStyle = 'rgba(190,240,234,0.85)';
    ctx.beginPath();
    ctx.arc(lx, ty1, 1.6, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  /* ----------------------------------------------------------- main draw */

  function draw() {
    if (disposed || !W || !H || !bgLayer) return;
    const t = simT;
    const now = performance.now();
    let raw = reduced ? 1 : clamp01((now - transitionStart) / TRANS_MS);
    if (raw >= 1) from = mode;
    const e = easeInOutCubic(raw);

    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(bgLayer, 0, 0, W, H);

    if (from === mode) {
      ctx.save();
      ctx.globalAlpha = 1;
      if (mode === 0) drawIgnition(t);
      else if (mode === 1) drawPrecision(t);
      else drawEndurance(t);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = 1 - e;
      if (from === 0) drawIgnition(t);
      else if (from === 1) drawPrecision(t);
      else drawEndurance(t);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = e;
      if (mode === 0) drawIgnition(t);
      else if (mode === 1) drawPrecision(t);
      else drawEndurance(t);
      ctx.restore();
    }

    // captions switch on a faster, cleaner beat than the artwork crossfade:
    // old copy leaves during the first 40%, new copy arrives in the last 50%.
    if (from === mode) {
      drawModeText(mode, t);
    } else {
      const ta = Math.max(0, 1 - e / 0.4);
      const tb = clamp01((e - 0.48) / 0.52);
      if (ta > 0.01) {
        ctx.save();
        ctx.globalAlpha = ta;
        drawModeText(from, t);
        ctx.restore();
      }
      if (tb > 0.01) {
        ctx.save();
        ctx.globalAlpha = tb;
        drawModeText(mode, t);
        ctx.restore();
      }
    }

    drawChrome(t, from === mode ? mode : lerp(from, mode, e));

    // grain
    if (grainPatterns.length) {
      const fi = Math.floor(t * 8) % grainPatterns.length;
      const ox = Math.floor((t * 31) % 128);
      const oy = Math.floor((t * 47) % 128);
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.translate(ox, oy);
      ctx.fillStyle = grainPatterns[fi];
      ctx.fillRect(-ox, -oy, W, H);
      ctx.restore();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------- sizing */

  function resize() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.round(rect.width * 100) / 100;
    const h = Math.round(rect.height * 100) / 100;
    if (w < 2 || h < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 520 ? 1.25 : 1.5);
    if (Math.abs(w - W) < 0.6 && Math.abs(h - H) < 0.6 && dpr === DPR) return;
    W = w;
    H = h;
    DPR = dpr;
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    buildLayers();
    draw();
  }

  /* ---------------------------------------------------------- loop state */

  const allowRun = () => !disposed && visibleManual && inView && !hidden;

  function frame(now) {
    raf = 0;
    if (!allowRun() || reduced) return;
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    simT += dt;
    // finish a crossfade even if the tab was hidden mid-transition
    if (from !== mode && now - transitionStart >= TRANS_MS) from = mode;
    draw();
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (disposed) return;
    const run = allowRun() && !reduced;
    if (run && !raf) {
      lastNow = 0;
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!run) {
      // one clean still frame (covers reduced motion, hidden, offscreen, pause)
      draw();
    }
  }

  function setMode(index) {
    if (disposed) return;
    const next = clamp(Math.round(Number(index) || 0), 0, 2);
    if (next === mode && from === next) return;
    from = mode;
    mode = next;
    if (reduced) {
      from = next;
      transitionStart = -1e9;
      draw();
      return;
    }
    transitionStart = performance.now();
    sync();
  }

  function setVisible(v) {
    if (disposed) return;
    visibleManual = !!v;
    sync();
  }

  /* ------------------------------------------------------ observers + init */

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize();
        })
      : null;
  if (ro) ro.observe(canvas);

  const io =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const en = entries[entries.length - 1];
            inView = !!en.isIntersecting;
            sync();
          },
          { root: null, rootMargin: '64px 0px', threshold: 0 }
        )
      : null;
  if (io) io.observe(canvas);

  function onVisibility() {
    hidden = document.hidden;
    sync();
  }
  document.addEventListener('visibilitychange', onVisibility);
  // DPR / zoom changes don't always fire ResizeObserver — catch them here.
  window.addEventListener('resize', resize);

  function onMqChange(ev) {
    if (reducedOverride !== null) return;
    reduced = !!ev.matches;
    if (reduced) {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      from = mode;
      transitionStart = -1e9;
      draw();
    } else {
      sync();
    }
  }
  if (mq && typeof mq.addEventListener === 'function') mq.addEventListener('change', onMqChange);

  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!disposed) draw();
    });
  }

  buildGrain();
  resize();
  sync();

  return {
    setMode,
    setVisible,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', resize);
      if (mq && typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onMqChange);
      grainTiles = [];
      grainPatterns = [];
      bgLayer = null;
    },
  };
}
