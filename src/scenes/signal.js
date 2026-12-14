/**
 * AETHER — Premise "optical feed" (dependency-free Canvas2D).
 *
 * A cinematic, looping telescope feed: a total eclipse rising over the dark
 * limb of a planet — hot photosphere ring, wind-bent corona, drifting dust,
 * sparse stars, fine sensor texture and a slow orbital tracker.
 *
 * API
 *   const feed = createSignalFeed(canvas, { reducedMotion, onTimecode })
 *   feed.toggle()            // flip play/pause, returns the new state
 *   feed.setPlaying(bool)    // explicit play/pause
 *   feed.isPlaying           // getter -> boolean
 *   feed.setVisible(bool)    // manual visibility override (lead's scroll hooks)
 *   feed.getTimecode()       // current '04:17:SS' string
 *   feed.dispose()
 *
 * opts.onTimecode(clock) is called whenever the displayed feed second changes.
 * The canvas is DPR-aware and sizes itself from its CSS box (ResizeObserver).
 * It pauses when scrolled out of view, when the document is hidden, when
 * setPlaying(false) / setVisible(false), and honours prefers-reduced-motion
 * (starts on a composed still frame; explicit play still works).
 */

const TAU = Math.PI * 2;
const MONO =
  "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace";

const BONE = '234,232,225';
const ORANGE = '255,90,46';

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
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgba = (r, g, b, a) => `rgba(${r},${g},${b},${clamp01(a).toFixed(3)})`;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function text(c, str, x, y, o = {}) {
  const size = o.size ?? 9;
  c.save();
  c.font = `${o.weight ?? 500} ${size}px ${MONO}`;
  c.textAlign = o.align ?? 'left';
  c.textBaseline = o.baseline ?? 'middle';
  try {
    c.letterSpacing = `${(size * (o.spacing ?? 0.14)).toFixed(2)}px`;
  } catch (e) {
    /* letterSpacing not supported — fine */
  }
  c.fillStyle = o.fill ?? rgba(234, 232, 225, o.alpha ?? 0.4);
  c.fillText(str, x, y);
  c.restore();
}

/* ------------------------------------------------------- scene seed data */

// Sparse stars: normalised coordinates so they survive resizes.
const STARS = (() => {
  const rnd = mulberry32(0x57a29c);
  const out = [];
  for (let i = 0; i < 116; i++) {
    const ny = 0.02 + Math.pow(rnd(), 1.32) * 0.72;
    const nx = rnd();
    out.push({
      nx,
      ny,
      r: 0.36 + Math.pow(rnd(), 2.2) * 1.05,
      al: 0.16 + rnd() * 0.6,
      warm: rnd() < 0.22,
      glow: rnd() < 0.075,
      sp: 0.5 + rnd() * 1.7,
      ph: rnd() * TAU,
    });
  }
  return out;
})();

// Faint galactic dust band running low-left → high-right.
const BAND = (() => {
  const rnd = mulberry32(0xba4d21);
  const out = [];
  for (let i = 0; i < 170; i++) {
    const u = rnd();
    const nx = 0.02 + u * 0.97;
    const ny = 0.43 - 0.35 * u + (rnd() + rnd() + rnd() - 1.5) * 0.105;
    out.push({ nx, ny, r: 0.28 + rnd() * 0.72, al: 0.035 + rnd() * 0.115, warm: rnd() < 0.35 });
  }
  return out;
})();

// Coronal streamers (angle / length / width / alpha in units of sun radius).
const STREAMERS = (() => {
  const rnd = mulberry32(0x51a7e3);
  const out = [];
  const N = 46;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + (rnd() - 0.5) * 0.115;
    out.push({
      a,
      len: 0.3 + Math.pow(rnd(), 1.7) * 1.85,
      w: 0.011 + rnd() * 0.042,
      alpha: 0.065 + rnd() * 0.185,
      curve: (rnd() - 0.5) * 1.05,
      speed: 0.1 + rnd() * 0.22,
      phase: rnd() * TAU,
      filament: rnd() < 0.2,
    });
  }
  return out;
})();

// Small limb prominences arcing off the photosphere.
const PROMINENCES = [
  { a: -0.32, h: 0.17, w: 0.17, ph: 0.4 },
  { a: 2.42, h: 0.12, w: 0.14, ph: 2.1 },
  { a: 0.64, h: 0.085, w: 0.1, ph: 4.0 },
  { a: -2.5, h: 0.07, w: 0.11, ph: 1.4 },
];

// Dust motes: a mix of sharp specks and soft out-of-focus bokeh.
const DUST = (() => {
  const rnd = mulberry32(0xd0570a);
  const out = [];
  for (let i = 0; i < 58; i++) {
    out.push({
      nx: rnd(),
      ny: 0.1 + rnd() * 0.72,
      r: 0.5 + Math.pow(rnd(), 2.1) * 1.9,
      a: 0.1 + rnd() * 0.44,
      vx: 0.003 + rnd() * 0.009,
      vy: -(0.004 + rnd() * 0.012),
      ph: rnd() * TAU,
      sp: 0.32 + rnd() * 0.85,
      wob: 3 + rnd() * 9,
      soft: rnd() < 0.24,
      warm: rnd() < 0.6,
    });
  }
  return out;
})();

/* ---------------------------------------------------------------- factory */

export function createSignalFeed(canvas, opts = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('createSignalFeed(canvas, opts): a canvas element is required');
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('createSignalFeed: 2D canvas context unavailable');

  const onTimecode = typeof opts.onTimecode === 'function' ? opts.onTimecode : null;
  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const reducedOverride = typeof opts.reducedMotion === 'boolean' ? opts.reducedMotion : null;
  let reduced = reducedOverride === null ? !!(mq && mq.matches) : reducedOverride;

  let W = 0;
  let H = 0;
  let DPR = 1;
  let disposed = false;

  // Playback / visibility state.
  let playing = !reduced;
  let visibleManual = true;
  let inView = true;
  let hidden = typeof document !== 'undefined' ? document.hidden : false;

  let raf = 0;
  let lastNow = 0;
  let simT = 7.4; // open on a composed frame

  let bgLayer = null;
  let vigLayer = null;
  let scanLayer = null;
  let grainTiles = [];
  let grainPatterns = [];
  let lastClock = '';

  /* ----------------------------------------------------------- geometry */

  function getGeom() {
    const wide = W / H >= 1.15;
    const cx = W * (wide ? 0.635 : 0.61);
    const R = Math.min(H * 0.255, W * 0.27);
    const hzApex = H * 0.775;
    const hx = W * 0.42;
    const Rp = W * 0.98;
    const horizonAt = (x) => hzApex + Rp - Math.sqrt(Math.max(0, Rp * Rp - (x - hx) * (x - hx)));
    const cy = horizonAt(cx) - R * 0.94; // sun rises from behind the limb
    return { cx, cy, R, horizonAt, hzApex, wide };
  }

  /* ------------------------------------------------------- cached layers */

  function buildLayers() {
    const { cx, cy, R, horizonAt } = getGeom();
    const dw = Math.max(1, Math.round(W * DPR));
    const dh = Math.max(1, Math.round(H * DPR));

    // --- deep-space base + faint band --------------------------------
    bgLayer = makeCanvas(dw, dh);
    let g = bgLayer.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    let lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#050607');
    lg.addColorStop(0.58, '#060607');
    lg.addColorStop(1, '#070505');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H);

    // cool ion wash, upper left
    let rg = g.createRadialGradient(W * 0.04, 0, 0, W * 0.04, 0, W * 0.64);
    rg.addColorStop(0, 'rgba(30,68,78,0.34)');
    rg.addColorStop(0.48, 'rgba(20,44,54,0.16)');
    rg.addColorStop(1, 'rgba(8,14,18,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);

    // warm halo wash around the sun position
    rg = g.createRadialGradient(cx, cy, R * 0.4, cx, cy, Math.max(W, H) * 0.92);
    rg.addColorStop(0, 'rgba(104,42,18,0.42)');
    rg.addColorStop(0.38, 'rgba(52,24,13,0.2)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);

    // soft diagonal dust haze + specks
    g.save();
    g.translate(W * 0.44, H * 0.26);
    g.rotate(-0.35);
    g.scale(1, 0.2);
    rg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.46);
    rg.addColorStop(0, 'rgba(118,110,116,0.09)');
    rg.addColorStop(0.5, 'rgba(80,76,88,0.045)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(-W * 0.5, -W * 0.5, W, W);
    g.restore();

    for (const s of BAND) {
      const x = s.nx * W;
      const y = s.ny * H;
      if (y > horizonAt(x) - 12) continue;
      g.fillStyle = s.warm
        ? rgba(236, 200, 170, s.al * 0.9)
        : rgba(198, 214, 218, s.al);
      g.beginPath();
      g.arc(x, y, s.r, 0, TAU);
      g.fill();
    }

    // --- vignette + framing gradients --------------------------------
    vigLayer = makeCanvas(dw, dh);
    g = vigLayer.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    rg = g.createRadialGradient(cx, cy * 0.95, Math.min(W, H) * 0.26, cx, cy * 0.95, Math.hypot(W, H) * 0.62);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.58, 'rgba(0,0,0,0.1)');
    rg.addColorStop(0.84, 'rgba(0,0,0,0.42)');
    rg.addColorStop(1, 'rgba(0,0,0,0.7)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);

    lg = g.createLinearGradient(0, 0, 0, H * 0.32);
    lg.addColorStop(0, 'rgba(3,4,5,0.44)');
    lg.addColorStop(1, 'rgba(3,4,5,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H * 0.32);

    lg = g.createLinearGradient(0, H * 0.72, 0, H);
    lg.addColorStop(0, 'rgba(3,4,5,0)');
    lg.addColorStop(1, 'rgba(3,4,5,0.48)');
    g.fillStyle = lg;
    g.fillRect(0, H * 0.72, W, H * 0.28);

    // --- sensor scanlines (device pixels for crispness) ---------------
    scanLayer = makeCanvas(dw, dh);
    g = scanLayer.getContext('2d');
    const step = Math.max(2, Math.round(3 * DPR));
    const lh = Math.max(1, Math.round(DPR * 0.85));
    for (let y = 0; y < dh; y += step) {
      g.fillStyle = 'rgba(0,0,0,0.14)';
      g.fillRect(0, y, dw, lh);
    }
    for (let y = Math.round(step * 1.5); y < dh; y += step * 2) {
      g.fillStyle = 'rgba(255,246,232,0.018)';
      g.fillRect(0, y, dw, 1);
    }
  }

  function buildGrain() {
    if (grainTiles.length) return;
    for (let k = 0; k < 3; k++) {
      const c = makeCanvas(128, 128);
      const g = c.getContext('2d');
      const im = g.createImageData(128, 128);
      const d = im.data;
      const rnd = mulberry32(0x6a1 + k * 977);
      for (let i = 0; i < d.length; i += 4) {
        const v = rnd();
        const a = Math.pow(rnd(), 2.1);
        if (v < 0.56) {
          d[i] = 255;
          d[i + 1] = 243;
          d[i + 2] = 228;
          d[i + 3] = a * 42;
        } else {
          d[i] = 0;
          d[i + 1] = 0;
          d[i + 2] = 0;
          d[i + 3] = a * 66;
        }
      }
      g.putImageData(im, 0, 0);
      grainTiles.push(c);
      grainPatterns.push(ctx.createPattern(c, 'repeat'));
    }
  }

  /* --------------------------------------------------------- draw: sky */

  function drawStars(t) {
    const { cx, cy, R, horizonAt } = getGeom();
    const tm = reduced ? 0 : t;
    for (const s of STARS) {
      const x = s.nx * W;
      const y = s.ny * H;
      if (y > horizonAt(x) - 9) continue;
      const d = Math.hypot(x - cx, y - cy) / R;
      const fade = smoothstep(0.98, 2.6, d);
      if (fade <= 0.012) continue;
      const tw = 0.68 + 0.32 * Math.sin(tm * s.sp + s.ph);
      const a = s.al * fade * tw;
      if (a < 0.012) continue;
      ctx.fillStyle = s.warm ? rgba(255, 226, 200, a) : rgba(218, 230, 231, a);
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, TAU);
      ctx.fill();
      if (s.glow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(x, y, 0, x, y, 8 + s.r * 5);
        gg.addColorStop(0, rgba(255, 240, 220, a * 0.32));
        gg.addColorStop(1, 'rgba(255,240,220,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(x, y, 8 + s.r * 5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawBloom(t) {
    const { cx, cy, R, horizonAt } = getGeom();
    const breath = reduced
      ? 1
      : 1 + 0.045 * Math.sin(t * 0.42) + 0.022 * Math.sin(t * 1.07 + 1.3);
    const hz = horizonAt(cx);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // enormous atmosphere bloom around the eclipse
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.86);
    let g = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 4.8);
    g.addColorStop(0, rgba(255, 150, 88, 0.34 * breath));
    g.addColorStop(0.15, rgba(255, 120, 64, 0.21 * breath));
    g.addColorStop(0.36, rgba(228, 92, 46, 0.1 * breath));
    g.addColorStop(0.64, rgba(124, 50, 26, 0.038 * breath));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-R * 4.8, -R * 4.8, R * 9.6, R * 9.6);
    ctx.restore();

    // horizon haze
    ctx.save();
    ctx.translate(cx - W * 0.03, hz + H * 0.012);
    ctx.scale(1, 0.25);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.62);
    g.addColorStop(0, rgba(255, 126, 68, 0.27 * breath));
    g.addColorStop(0.45, rgba(255, 104, 54, 0.11 * breath));
    g.addColorStop(1, 'rgba(255,90,46,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-W * 0.62, -W * 0.62, W * 1.24, W * 1.24);
    ctx.restore();

    // anamorphic horizontal bloom
    ctx.save();
    ctx.translate(cx, cy + R * 0.18);
    ctx.scale(1, 0.11);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.52);
    g.addColorStop(0, rgba(255, 176, 112, 0.2 * breath));
    g.addColorStop(0.4, rgba(255, 124, 68, 0.075 * breath));
    g.addColorStop(1, 'rgba(255,90,46,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-W * 0.52, -W * 0.52, W * 1.04, W * 1.04);
    ctx.restore();

    // thin lens streak across the frame
    const sg = ctx.createLinearGradient(cx - W * 0.55, 0, cx + W * 0.55, 0);
    sg.addColorStop(0, 'rgba(255,190,130,0)');
    sg.addColorStop(0.42, rgba(255, 186, 126, 0.12 * breath));
    sg.addColorStop(0.5, rgba(255, 224, 184, 0.42 * breath));
    sg.addColorStop(0.58, rgba(255, 186, 126, 0.12 * breath));
    sg.addColorStop(1, 'rgba(255,190,130,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - W * 0.55, cy - 0.8, W * 1.1, 1.6);

    ctx.restore();
  }

  function drawCorona(t) {
    const { cx, cy, R } = getGeom();
    const tm = reduced ? 0 : t;
    const breath = reduced
      ? 1
      : 1 + 0.045 * Math.sin(t * 0.42) + 0.022 * Math.sin(t * 1.07 + 1.3);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // --- wind-bent streamers --------------------------------------------
    const N = 8;
    for (const s of STREAMERS) {
      const sway = Math.sin(tm * s.speed + s.phase) * 0.04;
      const a = s.a + sway;
      const len = R * s.len * (1 + 0.1 * Math.sin(tm * 0.33 + s.phase));
      const curve = s.curve + Math.sin(tm * 0.17 + s.phase * 0.7) * 0.08;
      const alpha =
        s.alpha * breath * (0.86 + 0.14 * Math.sin(tm * 0.55 + s.phase * 1.7));
      if (alpha <= 0.004) continue;
      const r0 = R * 0.975;

      if (s.filament) {
        ctx.beginPath();
        for (let k = 0; k <= N; k++) {
          const u = k / N;
          const aa = a + curve * u * u;
          const rr = r0 + len * u;
          const x = cx + Math.cos(aa) * rr;
          const y = cy + Math.sin(aa) * rr;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(255, 184, 124, alpha * 1.6);
        ctx.lineWidth = 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();
        continue;
      }

      // tapered wedge: left edge forward, right edge backward
      ctx.beginPath();
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const aa = a + curve * u * u;
        const rr = r0 + len * u;
        const hw = s.w * R * Math.pow(1 - u, 1.35) + 0.25;
        const x = cx + Math.cos(aa) * rr - Math.sin(aa) * hw;
        const y = cy + Math.sin(aa) * rr + Math.cos(aa) * hw;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let k = N; k >= 0; k--) {
        const u = k / N;
        const aa = a + curve * u * u;
        const rr = r0 + len * u;
        const hw = s.w * R * Math.pow(1 - u, 1.35) + 0.25;
        ctx.lineTo(
          cx + Math.cos(aa) * rr + Math.sin(aa) * hw,
          cy + Math.sin(aa) * rr - Math.cos(aa) * hw
        );
      }
      ctx.closePath();
      const bx = cx + Math.cos(a) * r0;
      const by = cy + Math.sin(a) * r0;
      const tx = cx + Math.cos(a + curve) * (r0 + len);
      const ty = cy + Math.sin(a + curve) * (r0 + len);
      const gr = ctx.createLinearGradient(bx, by, tx, ty);
      gr.addColorStop(0, rgba(255, 198, 138, alpha));
      gr.addColorStop(0.32, rgba(255, 136, 80, alpha * 0.58));
      gr.addColorStop(0.72, rgba(255, 108, 60, alpha * 0.2));
      gr.addColorStop(1, 'rgba(255,100,55,0)');
      ctx.fillStyle = gr;
      ctx.fill();
    }

    // --- prominences -----------------------------------------------------
    for (const p of PROMINENCES) {
      const puls = 0.85 + 0.15 * Math.sin(tm * 0.5 + p.ph);
      const a0 = p.a - p.w;
      const a1 = p.a + p.w;
      const steps = 18;
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const aa = a0 + (a1 - a0) * u;
          const rr = R * 0.955 + R * p.h * Math.pow(Math.sin(Math.PI * u), 0.82) * puls;
          const x = cx + Math.cos(aa) * rr;
          const y = cy + Math.sin(aa) * rr;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          pass === 0 ? 'rgba(255,140,84,0.10)' : 'rgba(255,204,150,0.55)';
        ctx.lineWidth = pass === 0 ? Math.max(3, R * 0.04) : 1.15;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // --- chromosphere halo behind the ring --------------------------------
    let g = ctx.createRadialGradient(cx, cy, R * 0.84, cx, cy, R * 1.68);
    g.addColorStop(0, 'rgba(255,176,110,0)');
    g.addColorStop(0.1, rgba(255, 186, 116, 0.22 * breath));
    g.addColorStop(0.24, rgba(255, 224, 176, 0.62 * breath));
    g.addColorStop(0.34, rgba(255, 150, 86, 0.38 * breath));
    g.addColorStop(0.62, rgba(248, 104, 54, 0.12 * breath));
    g.addColorStop(1, 'rgba(255,90,46,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.68, 0, TAU);
    ctx.fill();

    // --- photosphere ring (angular brightness variation) -----------------
    const HOT = -0.72;
    const segs = 96;
    ctx.lineCap = 'round';
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * TAU;
      const a1 = ((i + 1.12) / segs) * TAU;
      const am = (a0 + a1) / 2;
      const hot = Math.pow(0.5 + 0.5 * Math.cos(am - HOT), 2.5);
      const low = Math.pow(Math.max(0, Math.sin(am - 0.34)), 2.4);
      const al = Math.min(1, 0.3 + 0.64 * hot + 0.22 * low) * breath;

      ctx.strokeStyle = rgba(255, 176, 108, 0.3 * al);
      ctx.lineWidth = R * 0.1;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.937, a0, a1);
      ctx.stroke();

      ctx.strokeStyle = rgba(255, 220, 174, 0.86 * al);
      ctx.lineWidth = R * 0.043;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.944, a0, a1);
      ctx.stroke();

      ctx.strokeStyle = rgba(255, 249, 234, 0.8 * al);
      ctx.lineWidth = R * 0.016;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.948, a0, a1);
      ctx.stroke();
    }

    // --- diamond-ring hotspot --------------------------------------------
    const R0 = R * 0.945;
    const px = cx + Math.cos(HOT) * R0;
    const py = cy + Math.sin(HOT) * R0;
    g = ctx.createRadialGradient(px, py, 0, px, py, R * 0.74);
    g.addColorStop(0, rgba(255, 248, 230, 0.95 * breath));
    g.addColorStop(0.1, rgba(255, 224, 178, 0.62 * breath));
    g.addColorStop(0.36, rgba(255, 156, 94, 0.2 * breath));
    g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, R * 0.74, 0, TAU);
    ctx.fill();

    const dx = Math.cos(HOT);
    const dy = Math.sin(HOT);
    const tx = -dy;
    const ty = dx;
    // radial ray
    let streak = ctx.createLinearGradient(px - dx * R * 0.22, py - dy * R * 0.22, px + dx * R * 1.1, py + dy * R * 1.1);
    streak.addColorStop(0, rgba(255, 240, 214, 0.88 * breath));
    streak.addColorStop(0.22, rgba(255, 198, 140, 0.36 * breath));
    streak.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px - dx * R * 0.22, py - dy * R * 0.22);
    ctx.lineTo(px + dx * R * 1.1, py + dy * R * 1.1);
    ctx.stroke();
    // tangential ray
    streak = ctx.createLinearGradient(px - tx * R * 0.7, py - ty * R * 0.7, px + tx * R * 0.7, py + ty * R * 0.7);
    streak.addColorStop(0, 'rgba(255,190,130,0)');
    streak.addColorStop(0.42, rgba(255, 228, 190, 0.62 * breath));
    streak.addColorStop(0.58, rgba(255, 228, 190, 0.62 * breath));
    streak.addColorStop(1, 'rgba(255,190,130,0)');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px - tx * R * 0.7, py - ty * R * 0.7);
    ctx.lineTo(px + tx * R * 0.7, py + ty * R * 0.7);
    ctx.stroke();
    // two short diagonal cross-rays make the diamond-ring glint read
    for (const ang of [HOT + 0.82, HOT - 0.82]) {
      const ex = Math.cos(ang) * R * 0.44;
      const ey = Math.sin(ang) * R * 0.44;
      const dg = ctx.createLinearGradient(px - ex, py - ey, px + ex, py + ey);
      dg.addColorStop(0, 'rgba(255,210,160,0)');
      dg.addColorStop(0.5, rgba(255, 238, 210, 0.55 * breath));
      dg.addColorStop(1, 'rgba(255,210,160,0)');
      ctx.strokeStyle = dg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - ex, py - ey);
      ctx.lineTo(px + ex, py + ey);
      ctx.stroke();
    }
    // hard little glint core
    ctx.fillStyle = rgba(255, 252, 242, 0.95 * breath);
    ctx.beginPath();
    ctx.arc(px, py, R * 0.017, 0, TAU);
    ctx.fill();

    // --- horizon-contact flare where the sun clears the limb -------------
    g = ctx.createRadialGradient(cx, cy + R * 0.93, 0, cx, cy + R * 0.93, R * 0.8);
    g.addColorStop(0, rgba(255, 224, 174, 0.62 * breath));
    g.addColorStop(0.24, rgba(255, 156, 92, 0.28 * breath));
    g.addColorStop(0.6, rgba(255, 116, 62, 0.08 * breath));
    g.addColorStop(1, 'rgba(255,100,55,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy + R * 0.93, R * 0.8, 0, TAU);
    ctx.fill();

    ctx.restore();
  }

  function drawOcculter(t) {
    const { cx, cy, R } = getGeom();
    const tm = reduced ? 0 : t;
    const or = R * 0.862;
    const ox = cx + R * 0.006;
    const oy = cy + R * 0.012;

    // dark lunar / occluder disc with a faint warm edge
    const g = ctx.createRadialGradient(ox - or * 0.22, oy - or * 0.26, or * 0.1, ox, oy, or);
    g.addColorStop(0, '#040405');
    g.addColorStop(0.68, '#050506');
    g.addColorStop(0.9, '#080606');
    g.addColorStop(1, '#0f0a08');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, or, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // earthshine: cool, very faint rim on the shadow side
    const g2 = ctx.createLinearGradient(ox - or, oy + or * 0.2, ox + or * 0.2, oy + or);
    g2.addColorStop(0, 'rgba(150,196,204,0.16)');
    g2.addColorStop(1, 'rgba(150,196,204,0)');
    ctx.strokeStyle = g2;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(ox, oy, or - 0.5, 1.9, 3.42);
    ctx.stroke();

    // inner warm rim light from the photosphere
    ctx.strokeStyle = 'rgba(255,170,104,0.2)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(ox, oy, or - 1.2, 0, TAU);
    ctx.stroke();

    // a slow star glint just off the dark limb
    const glintA = 0.62 + 0.1 * Math.sin(tm * 0.22);
    const gx = ox + Math.cos(glintA) * or * 0.58;
    const gy = oy + Math.sin(glintA) * or * 0.58;
    const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 12);
    gg.addColorStop(0, 'rgba(210,228,230,0.34)');
    gg.addColorStop(1, 'rgba(210,228,230,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(gx, gy, 12, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPlanet(t) {
    const { cx, R, horizonAt } = getGeom();
    const hzC = horizonAt(cx);

    // --- planet silhouette ------------------------------------------------
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, horizonAt(0) + 2);
    for (let x = 0; x <= W + 4; x += 6) ctx.lineTo(Math.min(W, x), horizonAt(Math.min(W, x)));
    ctx.lineTo(W, H + 2);
    ctx.lineTo(0, H + 2);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, H * 0.74, 0, H);
    g.addColorStop(0, '#0c0807');
    g.addColorStop(0.3, '#070606');
    g.addColorStop(1, '#030304');
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // warm scatter just under the limb
    ctx.save();
    ctx.translate(cx - R * 0.12, hzC);
    ctx.scale(1, 0.5);
    let rg = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.6);
    rg.addColorStop(0, 'rgba(255,112,58,0.18)');
    rg.addColorStop(0.45, 'rgba(176,68,34,0.07)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-W * 0.7, -W * 0.7, W * 1.4, W * 1.4);
    ctx.restore();

    // faint topographic bands on the dark surface
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 1; k <= 4; k++) {
      ctx.beginPath();
      for (let x = -4; x <= W + 4; x += 14) {
        const y = horizonAt(clamp(x, 0, W)) + k * (H * 0.047) + Math.sin(x * 0.008 + k * 1.7) * 3 + k * k * 0.7;
        if (x === -4) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(255, 152, 100, Math.max(0, 0.058 - k * 0.011));
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();

    // --- limb rim light ----------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const f = cx / W;
    const rim = ctx.createLinearGradient(0, 0, W, 0);
    rim.addColorStop(0, 'rgba(255,150,96,0.05)');
    rim.addColorStop(Math.max(0, f - 0.34), 'rgba(255,150,96,0.16)');
    rim.addColorStop(Math.max(0.01, f - 0.13), 'rgba(255,184,124,0.58)');
    rim.addColorStop(Math.min(0.99, f + 0.02), 'rgba(255,222,180,0.96)');
    rim.addColorStop(Math.min(0.995, f + 0.16), 'rgba(255,152,96,0.42)');
    rim.addColorStop(1, 'rgba(255,140,90,0.07)');

    ctx.beginPath();
    for (let x = 0; x <= W; x += 5) {
      const y = horizonAt(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawDust(t) {
    const tm = reduced ? 0 : t;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const d of DUST) {
      const xn = ((d.nx + tm * d.vx) % 1 + 1) % 1;
      const yn = ((d.ny + tm * d.vy) % 1 + 1) % 1;
      const x = xn * W + Math.sin(tm * d.sp * 0.5 + d.ph) * d.wob;
      const y = (0.08 + yn * 0.78) * H;
      const tw = 0.62 + 0.38 * Math.sin(tm * d.sp + d.ph * 1.7);
      const a = d.a * tw;
      if (a < 0.015) continue;
      if (d.soft) {
        const rr = d.r * 6.5;
        const gg = ctx.createRadialGradient(x, y, 0, x, y, rr);
        gg.addColorStop(0, d.warm ? rgba(255, 196, 138, a * 0.34) : rgba(214, 230, 228, a * 0.26));
        gg.addColorStop(0.45, d.warm ? rgba(255, 150, 90, a * 0.12) : rgba(190, 214, 214, a * 0.08));
        gg.addColorStop(1, 'rgba(255,150,90,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = d.warm ? rgba(255, 214, 168, a) : rgba(220, 232, 230, a * 0.85);
        ctx.beginPath();
        ctx.arc(x, y, d.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawLensGhosts(t) {
    if (reduced) return;
    const { cx, cy, R } = getGeom();
    // ghosts fall on the axis from the sun through the frame centre
    const dx = W * 0.44 - cx;
    const dy = H * 0.6 - cy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ghosts = [
      { d: 1.35, r: 0.2, a: 0.05 },
      { d: 2.1, r: 0.075, a: 0.09 },
      { d: 2.85, r: 0.32, a: 0.032 },
      { d: 3.5, r: 0.12, a: 0.045 },
    ];
    for (const gh of ghosts) {
      const gx = cx + ux * R * gh.d;
      const gy = cy + uy * R * gh.d;
      const rr = R * gh.r;
      const a = gh.a * (0.85 + 0.15 * Math.sin(t * 0.4 + gh.d));
      const gg = ctx.createRadialGradient(gx, gy, rr * 0.2, gx, gy, rr);
      gg.addColorStop(0, rgba(255, 176, 116, a * 0.35));
      gg.addColorStop(0.72, rgba(255, 150, 96, a * 0.8));
      gg.addColorStop(0.9, rgba(255, 150, 96, a));
      gg.addColorStop(1, 'rgba(255,140,90,0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, rr, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTracker(t) {
    const { cx, cy, R } = getGeom();
    const tm = reduced ? 0 : t;
    const rot = tm * 0.055;
    const r1 = R * 1.62;
    const r2 = R * 2.02;

    ctx.save();
    ctx.lineCap = 'round';

    // broken tracker ring
    const arcs = [
      [0.18, 1.22],
      [1.46, 2.28],
      [2.66, 3.08],
    ];
    for (const [a, b] of arcs) {
      ctx.beginPath();
      ctx.arc(cx, cy, r1, a + rot, b + rot);
      ctx.strokeStyle = rgba(234, 232, 225, 0.32);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // ticks along the main arc
    for (let k = 0; k < 30; k++) {
      const a = 0.18 + rot + (k / 29) * 1.04;
      const long = k % 5 === 0;
      const tick = long ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * (r1 + tick), cy + Math.sin(a) * (r1 + tick));
      ctx.strokeStyle = rgba(234, 232, 225, long ? 0.44 : 0.25);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // outer dashed arc
    ctx.save();
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, r2, 3.45 + rot * 0.5, 4.85 + rot * 0.5);
    ctx.strokeStyle = rgba(234, 232, 225, 0.2);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // orbiting tracker marker
    const ma = 0.18 + rot + ((tm * 0.07) % 1) * 1.04;
    const mx = cx + Math.cos(ma) * r1;
    const my = cy + Math.sin(ma) * r1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, 12);
    mg.addColorStop(0, 'rgba(255,220,176,0.95)');
    mg.addColorStop(0.32, 'rgba(255,140,80,0.4)');
    mg.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,236,212,0.96)';
    ctx.beginPath();
    ctx.arc(mx, my, 1.8, 0, TAU);
    ctx.fill();

    // framing brackets near the outer corners
    const bh = R * 1.42;
    const bl = Math.max(6, R * 0.06);
    ctx.strokeStyle = rgba(234, 232, 225, 0.38);
    ctx.lineWidth = 1;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const x = cx + sx * bh;
      const y = cy + sy * bh;
      ctx.beginPath();
      ctx.moveTo(x - sx * bl, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - sy * bl);
      ctx.stroke();
    }

    // micro labels (kept in the lower / outer zone, clear of the top overlay)
    text(ctx, 'TRK 04 / LOCK', cx - R * 1.68, cy + R * 1.13, {
      size: 7.4,
      alpha: 0.5,
      spacing: 0.16,
    });
    text(ctx, 'RNG 04.2 AU', cx + R * 1.68, cy - R * 0.84, {
      size: 7.4,
      alpha: 0.44,
      spacing: 0.16,
      align: 'right',
    });
    ctx.restore();
  }

  function drawEdges() {
    ctx.save();
    // top / bottom rulers
    for (let x = 24; x <= W - 24; x += 14) {
      const major = Math.round((x - 24) / 14) % 4 === 0;
      ctx.fillStyle = rgba(234, 232, 225, major ? 0.22 : 0.1);
      ctx.fillRect(x, 11, 1, major ? 7 : 3);
      ctx.fillRect(x, H - 11 - (major ? 7 : 3), 1, major ? 7 : 3);
    }
    // left / right rulers
    for (let y = 24; y <= H - 24; y += 14) {
      const major = Math.round((y - 24) / 14) % 4 === 0;
      ctx.fillStyle = rgba(234, 232, 225, major ? 0.2 : 0.09);
      ctx.fillRect(11, y, major ? 7 : 3, 1);
      ctx.fillRect(W - 11 - (major ? 7 : 3), y, major ? 7 : 3, 1);
    }

    // corner registration marks
    ctx.strokeStyle = rgba(234, 232, 225, 0.3);
    ctx.lineWidth = 1;
    const inset = 16;
    const arm = 6;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const x = W / 2 + sx * (W / 2 - inset);
      const y = H / 2 + sy * (H / 2 - inset);
      ctx.beginPath();
      ctx.moveTo(x - sx * arm, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - sy * arm);
      ctx.stroke();
    }

    // side feed label (vertical, unobtrusive)
    ctx.save();
    ctx.translate(W - 14, H * 0.5);
    ctx.rotate(Math.PI / 2);
    text(ctx, 'OPTICAL BAND 620–740 nm  ·  F/2.8  ·  1/240', 0, 0, {
      size: 7.1,
      alpha: 0.3,
      spacing: 0.16,
      align: 'center',
    });
    ctx.restore();

    ctx.restore();
  }

  function drawScanBand(t) {
    if (reduced) return;
    const sy = ((t * 24) % (H + 140)) - 70;
    const lg = ctx.createLinearGradient(0, sy - 36, 0, sy + 36);
    lg.addColorStop(0, 'rgba(255,214,178,0)');
    lg.addColorStop(0.5, 'rgba(255,214,178,0.032)');
    lg.addColorStop(1, 'rgba(255,214,178,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, sy - 36, W, 72);
  }

  /* ----------------------------------------------------------- main draw */

  function draw() {
    if (disposed || !W || !H || !bgLayer) return;
    const t = simT;

    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    ctx.drawImage(bgLayer, 0, 0, W, H);

    drawStars(t);
    drawBloom(t);
    drawCorona(t);
    drawLensGhosts(t);
    drawOcculter(t);
    drawPlanet(t);
    drawDust(t);
    drawTracker(t);
    drawEdges();
    drawScanBand(t);
    ctx.restore();

    // sensor scanlines, device-pixel aligned
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (scanLayer) ctx.drawImage(scanLayer, 0, 0);
    ctx.restore();

    // film grain + vignette
    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (grainPatterns.length) {
      const fi = Math.floor(t * 9) % grainPatterns.length;
      const ox = Math.floor((t * 37) % 128);
      const oy = Math.floor((t * 53) % 128);
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.translate(ox, oy);
      ctx.fillStyle = grainPatterns[fi];
      ctx.fillRect(-ox, -oy, W, H);
      ctx.restore();
    }
    if (vigLayer) ctx.drawImage(vigLayer, 0, 0, W, H);
    ctx.restore();

    // timecode callback (seconds tick — advances with the feed clock)
    const sec = Math.floor((simT + 3) % 60);
    const clock = `04:17:${String(sec).padStart(2, '0')}`;
    if (clock !== lastClock) {
      lastClock = clock;
      if (onTimecode) {
        try {
          onTimecode(clock);
        } catch (e) {
          /* listener errors must not break the feed */
        }
      }
    }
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

  const allowRun = () => !disposed && playing && visibleManual && inView && !hidden;

  function frame(now) {
    raf = 0;
    if (!allowRun()) return;
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    simT += dt;
    draw();
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (disposed) return;
    const run = allowRun();
    if (run && !raf) {
      lastNow = 0;
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!playing) draw(); // keep current frame visible while paused
    }
  }

  function setPlaying(v) {
    if (disposed) return;
    const next = !!v;
    if (next === playing) return;
    playing = next;
    lastNow = 0;
    if (playing) sync();
    else {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      draw(); // render current state once; clock holds
    }
  }

  function toggle() {
    setPlaying(!playing);
    return playing;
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
            const e = entries[entries.length - 1];
            inView = !!e.isIntersecting;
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

  function onMqChange(e) {
    if (reducedOverride !== null) return;
    reduced = !!e.matches;
    if (reduced) {
      playing = false;
      lastNow = 0;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      draw();
    } else {
      playing = true;
      sync();
    }
  }
  if (mq && typeof mq.addEventListener === 'function') mq.addEventListener('change', onMqChange);

  // Fonts may arrive after the first paint; redraw once they do.
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!disposed) draw();
    });
  }

  buildGrain();
  resize();
  if (W === 0 || H === 0) {
    // laid out later? the ResizeObserver will catch it.
  }
  sync();
  if (!raf && !playing) draw();

  return {
    get isPlaying() {
      return playing;
    },
    get timecode() {
      return lastClock || '04:17:03';
    },
    toggle,
    setPlaying,
    setVisible,
    getTimecode() {
      return lastClock || '04:17:03';
    },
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
      vigLayer = null;
      scanLayer = null;
    },
  };
}
