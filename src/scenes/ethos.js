/**
 * AETHER — Ethos sky (dependency-free Canvas2D).
 *
 * A full-bleed cinematic sunrise: an enormous soft sun clearing a dark
 * planetary limb in the lower third, thin orbital arcs, distant stars,
 * layered atmospheric bands and slow drifting embers. The upper ~60% is
 * deliberately held dark (plus a soft left veil) so large DOM type stays
 * legible over it. Parallax is driven by setProgress(0..1).
 *
 * API
 *   const sky = createEthosSky(canvas, { reducedMotion })
 *   sky.setProgress(p)      // 0..1 as the section enters / leaves; eased
 *   sky.setVisible(bool)    // manual visibility override (lead's scroll hooks)
 *   sky.dispose()
 *
 * DPR-aware, sized from its CSS box (ResizeObserver), pauses offscreen and
 * when document.hidden. With prefers-reduced-motion the sky holds a composed
 * still, parallax snaps, and no ambient motion loop runs.
 */

const TAU = Math.PI * 2;
const MONO =
  "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace";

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

/* ------------------------------------------------------- scene seed data */

// Distant stars — scattered, denser above the horizon, a few with glints.
const STARS = (() => {
  const rnd = mulberry32(0xe7a051);
  const out = [];
  for (let i = 0; i < 250; i++) {
    const ny = 0.012 + Math.pow(rnd(), 1.28) * 0.68;
    const nx = rnd();
    out.push({
      nx,
      ny,
      r: 0.34 + Math.pow(rnd(), 2.3) * 1.05,
      al: 0.16 + rnd() * 0.62,
      warm: rnd() < 0.24,
      glow: rnd() < 0.055,
      glint: rnd() < 0.022,
      sp: 0.35 + rnd() * 1.3,
      ph: rnd() * TAU,
    });
  }
  return out;
})();

// Embedded galactic dust — very faint, cached into the base layer.
const BAND = (() => {
  const rnd = mulberry32(0xba4d77);
  const out = [];
  for (let i = 0; i < 220; i++) {
    const u = rnd();
    const nx = 0.02 + u * 0.96;
    const ny = 0.43 - 0.3 * u + (rnd() + rnd() + rnd() - 1.5) * 0.115;
    out.push({ nx, ny, r: 0.25 + rnd() * 0.75, al: 0.03 + rnd() * 0.1, warm: rnd() < 0.33 });
  }
  return out;
})();

// Drifting embers: slow rising sparks, a few broad soft bokeh motes.
const EMBERS = (() => {
  const rnd = mulberry32(0x0eb3a7);
  const out = [];
  for (let i = 0; i < 58; i++) {
    out.push({
      bx: 0.12 + rnd() * 0.88,
      phase: rnd(),
      speed: 0.013 + rnd() * 0.021,
      rise: 0.1 + rnd() * 0.34,
      sway: 8 + rnd() * 34,
      drift: (rnd() - 0.5) * 70,
      size: 0.6 + Math.pow(rnd(), 2) * 2.1,
      alpha: 0.2 + rnd() * 0.6,
      bokeh: rnd() < 0.2,
      warm: rnd() < 0.62,
      ph: rnd() * TAU,
    });
  }
  return out;
})();

/* ---------------------------------------------------------------- factory */

export function createEthosSky(canvas, opts = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('createEthosSky(canvas, opts): a canvas element is required');
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('createEthosSky: 2D canvas context unavailable');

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

  // progress 0..1 as the section enters/leaves; target/current for easing
  let target = 0.5;
  let cur = 0.5;

  let simT = 9.6;
  let visibleManual = true;
  let inView = true;
  let hidden = typeof document !== 'undefined' ? document.hidden : false;

  let raf = 0;
  let lastNow = 0;

  let bgLayer = null;
  let veilLayer = null;
  let grainTiles = [];
  let grainPatterns = [];

  /* ----------------------------------------------------------- geometry */

  function G() {
    // generous "wide" threshold so a 1440×1100–1200 ethos section keeps the
    // lower-right sun placement rather than switching to the tall mobile layout
    const wide = W / H >= 1.05 && W >= 640;
    const pp = cur - 0.5; // -0.5..0.5
    const hy0 = H * (wide ? 0.845 : 0.875);
    const hx = W * 0.44;
    const Rp = wide ? W * 1.02 : W * 1.9;
    const hy = hy0 + pp * H * 0.026;
    const horizonAt = (x) => hy + Rp - Math.sqrt(Math.max(0, Rp * Rp - (x - hx) * (x - hx)));
    const sunX = W * (wide ? 0.65 : 0.6) + pp * W * 0.018;
    const sunR = (wide ? Math.min(H * 0.42, W * 0.36) : Math.min(H * 0.4, W * 0.86)) * (1 + pp * 0.045);
    const hzSun = horizonAt(sunX);
    // sun centre sits below the limb; ~two-thirds of the disc clears the horizon
    const sunY = hzSun + sunR * 0.34 + pp * H * 0.05;
    return { wide, pp, hx, hy, hy0, Rp, horizonAt, sunX, sunR, sunY, hzSun };
  }

  function ellipsePoint(cx, cy, rx, ry, rot, a) {
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    return [cx + lx * Math.cos(rot) - ly * Math.sin(rot), cy + lx * Math.sin(rot) + ly * Math.cos(rot)];
  }

  /* ------------------------------------------------------- cached layers */

  function buildLayers() {
    const dw = Math.max(1, Math.round(W * DPR));
    const dh = Math.max(1, Math.round(H * DPR));
    const g0 = G();
    const { sunX, hzSun } = g0;

    // --- deep-space base ------------------------------------------------
    bgLayer = makeCanvas(dw, dh);
    let g = bgLayer.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    let lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, '#050607');
    lg.addColorStop(0.55, '#060708');
    lg.addColorStop(1, '#070505');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H);

    // cool ion wash, upper left
    let rg = g.createRadialGradient(W * 0.06, H * 0.04, 0, W * 0.06, H * 0.04, W * 0.62);
    rg.addColorStop(0, 'rgba(26,60,70,0.3)');
    rg.addColorStop(0.46, 'rgba(18,40,48,0.13)');
    rg.addColorStop(1, 'rgba(8,14,18,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);

    // faint warm pre-glow near the rising sun
    rg = g.createRadialGradient(sunX, hzSun, 0, sunX, hzSun, Math.max(W * 0.6, H * 0.8));
    rg.addColorStop(0, 'rgba(96,40,20,0.34)');
    rg.addColorStop(0.45, 'rgba(48,24,14,0.14)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);

    // embedded dust band
    g.save();
    g.translate(W * 0.42, H * 0.24);
    g.rotate(-0.34);
    g.scale(1, 0.2);
    rg = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.46);
    rg.addColorStop(0, 'rgba(110,110,122,0.085)');
    rg.addColorStop(0.55, 'rgba(74,74,88,0.04)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(-W * 0.5, -W * 0.5, W, W);
    g.restore();

    for (const s of BAND) {
      const x = s.nx * W;
      const y = s.ny * H;
      if (y > g0.horizonAt(x) - 14) continue;
      g.fillStyle = s.warm ? rgba(236, 200, 172, s.al * 0.85) : rgba(198, 214, 218, s.al);
      g.beginPath();
      g.arc(x, y, s.r, 0, TAU);
      g.fill();
    }

    // --- legibility veil + vignette --------------------------------------
    veilLayer = makeCanvas(dw, dh);
    g = veilLayer.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    // top veil: keeps the upper 60% quiet for large type
    lg = g.createLinearGradient(0, 0, 0, H * 0.66);
    lg.addColorStop(0, 'rgba(4,5,6,0.62)');
    lg.addColorStop(0.26, 'rgba(4,5,6,0.42)');
    lg.addColorStop(0.52, 'rgba(4,5,6,0.2)');
    lg.addColorStop(0.78, 'rgba(4,5,6,0.045)');
    lg.addColorStop(1, 'rgba(4,5,6,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H * 0.66);

    // left veil: protects the copy column, darkens the cool side
    lg = g.createLinearGradient(0, 0, W * 0.64, 0);
    lg.addColorStop(0, 'rgba(4,5,6,0.58)');
    lg.addColorStop(0.42, 'rgba(4,5,6,0.34)');
    lg.addColorStop(0.72, 'rgba(4,5,6,0.1)');
    lg.addColorStop(1, 'rgba(4,5,6,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W * 0.64, H);

    // bottom weight
    lg = g.createLinearGradient(0, H * 0.78, 0, H);
    lg.addColorStop(0, 'rgba(2,3,4,0)');
    lg.addColorStop(1, 'rgba(2,3,4,0.42)');
    g.fillStyle = lg;
    g.fillRect(0, H * 0.78, W, H * 0.22);

    // edge vignette
    rg = g.createRadialGradient(W * 0.56, H * 0.62, Math.min(W, H) * 0.42, W * 0.56, H * 0.62, Math.hypot(W, H) * 0.62);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.64, 'rgba(0,0,0,0.1)');
    rg.addColorStop(0.88, 'rgba(0,0,0,0.4)');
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
      const rnd = mulberry32(0x5ea1 + k * 821);
      for (let i = 0; i < d.length; i += 4) {
        const v = rnd();
        const a = Math.pow(rnd(), 2.2);
        if (v < 0.55) {
          d[i] = 255;
          d[i + 1] = 243;
          d[i + 2] = 228;
          d[i + 3] = a * 36;
        } else {
          d[i] = 0;
          d[i + 1] = 0;
          d[i + 2] = 0;
          d[i + 3] = a * 56;
        }
      }
      g.putImageData(im, 0, 0);
      grainTiles.push(c);
      grainPatterns.push(ctx.createPattern(c, 'repeat'));
    }
  }

  /* -------------------------------------------------------------- stars */

  function drawStars(tm, gm) {
    const { pp, sunX, sunY, sunR, horizonAt } = gm;
    const ox = pp * W * 0.014;
    const oy = pp * H * 0.03;
    for (const s of STARS) {
      const x = s.nx * W + ox;
      const y = s.ny * H + oy;
      if (y > horizonAt(clamp(x, 0, W)) - 26) continue;
      if (y < -4 || x < -4 || x > W + 4) continue;
      const d = Math.hypot(x - sunX, y - sunY) / sunR;
      const fade = smoothstep(0.95, 1.85, d);
      if (fade <= 0.015) continue;
      const tw = 0.7 + 0.3 * Math.sin(tm * s.sp + s.ph);
      const a = s.al * fade * tw;
      if (a < 0.012) continue;
      ctx.fillStyle = s.warm ? rgba(255, 228, 202, a) : rgba(214, 226, 230, a);
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, TAU);
      ctx.fill();
      if (s.glow || s.glint) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rr = s.glint ? 14 + s.r * 8 : 7 + s.r * 5;
        const gg = ctx.createRadialGradient(x, y, 0, x, y, rr);
        gg.addColorStop(0, rgba(255, 240, 222, a * (s.glint ? 0.42 : 0.28)));
        gg.addColorStop(1, 'rgba(255,240,222,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU);
        ctx.fill();
        if (s.glint) {
          ctx.strokeStyle = rgba(255, 238, 218, a * 0.55);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x - 7 - s.r * 3, y);
          ctx.lineTo(x + 7 + s.r * 3, y);
          ctx.moveTo(x, y - 7 - s.r * 3);
          ctx.lineTo(x, y + 7 + s.r * 3);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  /* -------------------------------------------------------------- orbits */

  function drawOrbits(tm, gm) {
    const { wide, pp, horizonAt, sunX, sunY, sunR } = gm;
    const hy = gm.hy;
    ctx.save();
    ctx.lineCap = 'round';

    // nested orbital arcs around the sun (hidden under the planet below the limb)
    const arcs = [
      { dx: 0.0, dy: 0.075, rx: 0.4, ry: 0.1, rot: -0.14, a: 0.17, lw: 1, dash: null, sat: true },
      { dx: -0.02, dy: 0.13, rx: 0.6, ry: 0.155, rot: -0.07, a: 0.115, lw: 0.9, dash: [1.6, 5.5], sat: false },
      { dx: -0.05, dy: 0.2, rx: 0.8, ry: 0.24, rot: 0.05, a: 0.08, lw: 0.9, dash: null, sat: true },
    ];
    for (const arc of arcs) {
      const cx = sunX + arc.dx * W + pp * W * 0.018 + (arc.dx === 0 ? 0 : 0);
      const cy = hy + arc.dy * H;
      const rx = arc.rx * W;
      const ry = arc.ry * H;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(arc.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.strokeStyle = rgba(234, 232, 225, arc.a);
      ctx.lineWidth = arc.lw;
      if (arc.dash) ctx.setLineDash(arc.dash);
      ctx.stroke();
      ctx.setLineDash([]);

      // small orbital node marks
      for (const na of [Math.PI * 0.18, Math.PI * 0.5, Math.PI * 0.8]) {
        const nx = Math.cos(na) * rx;
        const ny = -Math.sin(na) * ry;
        ctx.strokeStyle = rgba(234, 232, 225, arc.a * 1.6);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(nx - 3, ny);
        ctx.lineTo(nx + 3, ny);
        ctx.moveTo(nx, ny - 3);
        ctx.lineTo(nx, ny + 3);
        ctx.stroke();
      }

      if (arc.sat) {
        // slow satellite + short trail along the arc
        const sa = Math.PI + 0.35 + (((tm * 0.014 + (arc.sat === true ? 0.32 : 0.7)) % 1) + 1) % 1 * Math.PI * 0.85;
        const sx = Math.cos(sa) * rx;
        const sy = Math.sin(sa) * ry;
        for (let k = 0; k < 10; k++) {
          const a0 = sa - (k + 1) * 0.017;
          const a1 = sa - k * 0.017;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, Math.min(a0, a1), Math.max(a0, a1));
          ctx.strokeStyle = rgba(255, 208, 160, (1 - k / 10) * 0.42);
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 10);
        sg.addColorStop(0, 'rgba(255,232,204,0.9)');
        sg.addColorStop(0.35, 'rgba(255,170,110,0.35)');
        sg.addColorStop(1, 'rgba(255,140,80,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, 10, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,242,224,0.96)';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // upper-right transfer arcs: only on wide screens, where the top-right is open sky
    if (wide) {
      const ox = pp * W * 0.02;
      const oy = pp * H * 0.03;
      ctx.save();
      ctx.strokeStyle = 'rgba(234,232,225,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(W * 0.6 + ox, H * 0.31 + oy);
      ctx.bezierCurveTo(W * 0.79 + ox, H * 0.3 + oy, W * 0.96 + ox, H * 0.49 + oy, W * 1.02 + ox, H * 0.73 + oy);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(234,232,225,0.065)';
      ctx.beginPath();
      ctx.moveTo(W * 0.73 + ox, H * 0.15 + oy);
      ctx.bezierCurveTo(W * 0.89 + ox, H * 0.19 + oy, W * 1.01 + ox, H * 0.31 + oy, W * 1.05 + ox, H * 0.43 + oy);
      ctx.stroke();

      // node mark on the first transfer arc
      ctx.strokeStyle = 'rgba(234,232,225,0.24)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(W * 0.885 + ox - 3, H * 0.422 + oy);
      ctx.lineTo(W * 0.885 + ox + 3, H * 0.422 + oy);
      ctx.moveTo(W * 0.885 + ox, H * 0.422 + oy - 3);
      ctx.lineTo(W * 0.885 + ox, H * 0.422 + oy + 3);
      ctx.stroke();

      // a slow satellite on the outer arc (cubic bezier evaluated directly)
      const u = (((tm * 0.012 + 0.2) % 1) + 1) % 1;
      const p0 = [W * 0.6 + ox, H * 0.31 + oy];
      const p1 = [W * 0.79 + ox, H * 0.3 + oy];
      const p2 = [W * 0.96 + ox, H * 0.49 + oy];
      const p3 = [W * 1.02 + ox, H * 0.73 + oy];
      const iu = 1 - u;
      const bx = iu * iu * iu * p0[0] + 3 * iu * iu * u * p1[0] + 3 * iu * u * u * p2[0] + u * u * u * p3[0];
      const by = iu * iu * iu * p0[1] + 3 * iu * iu * u * p1[1] + 3 * iu * u * u * p2[1] + u * u * u * p3[1];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sg2 = ctx.createRadialGradient(bx, by, 0, bx, by, 12);
      sg2.addColorStop(0, 'rgba(255,226,196,0.85)');
      sg2.addColorStop(0.4, 'rgba(255,160,100,0.28)');
      sg2.addColorStop(1, 'rgba(255,140,80,0)');
      ctx.fillStyle = sg2;
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,222,0.95)';
      ctx.beginPath();
      ctx.arc(bx, by, 1.6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /* --------------------------------------------------------- sun + bands */

  function drawAtmosphere(tm, gm) {
    const { sunX, sunY, sunR, hzSun, horizonAt, wide } = gm;
    const breath = 1 + 0.035 * Math.sin(tm * 0.34) + 0.015 * Math.sin(tm * 0.83 + 1.1);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // enormous outer atmosphere
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.scale(1, 0.72);
    let g = ctx.createRadialGradient(0, 0, sunR * 0.3, 0, 0, sunR * 3.3);
    g.addColorStop(0, rgba(255, 140, 80, 0.4 * breath));
    g.addColorStop(0.16, rgba(255, 118, 64, 0.26 * breath));
    g.addColorStop(0.38, rgba(214, 88, 48, 0.125 * breath));
    g.addColorStop(0.62, rgba(120, 52, 30, 0.045 * breath));
    g.addColorStop(0.84, rgba(60, 30, 22, 0.014 * breath));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-sunR * 3.3, -sunR * 3.3, sunR * 6.6, sunR * 6.6);
    ctx.restore();

    // mid glow hugging the sun
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.scale(1, 0.62);
    g = ctx.createRadialGradient(0, 0, sunR * 0.2, 0, 0, sunR * 2.05);
    g.addColorStop(0, rgba(255, 186, 124, 0.46 * breath));
    g.addColorStop(0.34, rgba(255, 136, 80, 0.26 * breath));
    g.addColorStop(0.66, rgba(220, 90, 48, 0.085 * breath));
    g.addColorStop(1, 'rgba(180,70,38,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-sunR * 2.05, -sunR * 2.05, sunR * 4.1, sunR * 4.1);
    ctx.restore();

    // horizon-wide warm haze band
    ctx.save();
    ctx.translate(sunX, hzSun + H * 0.005);
    ctx.scale(1, 0.14);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.68);
    g.addColorStop(0, rgba(255, 164, 102, 0.32 * breath));
    g.addColorStop(0.4, rgba(255, 120, 68, 0.14 * breath));
    g.addColorStop(0.75, rgba(180, 74, 40, 0.04 * breath));
    g.addColorStop(1, 'rgba(120,50,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-W * 0.68, -W * 0.68, W * 1.36, W * 1.36);
    ctx.restore();

    // anamorphic streak across the sun
    ctx.save();
    ctx.translate(sunX, sunY - sunR * 0.1);
    ctx.scale(1, 0.085);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.52);
    g.addColorStop(0, rgba(255, 214, 168, 0.36 * breath));
    g.addColorStop(0.35, rgba(255, 150, 92, 0.14 * breath));
    g.addColorStop(1, 'rgba(255,110,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-W * 0.52, -W * 0.52, W * 1.04, W * 1.04);
    ctx.restore();

    ctx.restore();

    // --- sun disc (soft, source-over for colour depth) ---------------------
    // The cap is held bright almost to its limb so the orb reads clearly above
    // the horizon, then falls off over a soft ~30px edge into the corona.
    const dr = sunR * 0.97;
    g = ctx.createRadialGradient(sunX, sunY, sunR * 0.04, sunX, sunY, dr);
    g.addColorStop(0, 'rgba(255,244,226,0.98)');
    g.addColorStop(0.3, 'rgba(255,222,172,0.98)');
    g.addColorStop(0.54, 'rgba(255,186,124,0.96)');
    g.addColorStop(0.72, 'rgba(255,144,86,0.92)');
    g.addColorStop(0.84, 'rgba(255,112,64,0.82)');
    g.addColorStop(0.92, 'rgba(244,88,48,0.56)');
    g.addColorStop(0.965, 'rgba(210,74,40,0.22)');
    g.addColorStop(0.99, 'rgba(170,62,34,0.05)');
    g.addColorStop(1, 'rgba(150,56,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sunX, sunY, dr, 0, TAU);
    ctx.fill();

    // subtle granulation / limb shells on the visible cap
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const rr = sunR * (0.58 + k * 0.14);
      const a0 = Math.PI + 0.32 + 0.04 * Math.sin(tm * 0.11 + k);
      const a1 = TAU - 0.32 - 0.04 * Math.sin(tm * 0.085 + k * 1.4);
      ctx.beginPath();
      ctx.arc(sunX, sunY, rr, a0, a1);
      ctx.strokeStyle = rgba(255, 236, 204, 0.055 - k * 0.01);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();

    // --- atmospheric bands following the horizon curve ----------------------
    const hs = H / 900;
    const offs = [3, 10, 22, 40, 64, 96, 140, 196];
    const alphas = [0.34, 0.3, 0.24, 0.185, 0.135, 0.095, 0.062, 0.036];
    const widths = [2.2, 1.9, 1.6, 1.4, 1.2, 1, 0.9, 0.85];
    const f = clamp01(sunX / W);
    for (let k = 0; k < offs.length; k++) {
      ctx.beginPath();
      for (let x = -6; x <= W + 6; x += 12) {
        const y = horizonAt(clamp(x, 0, W)) - offs[k] * hs + Math.sin(x * 0.0045 + k * 1.3 + tm * 0.12) * (1.2 + k * 0.35);
        if (x === -6) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const lg = ctx.createLinearGradient(0, 0, W, 0);
      const a = alphas[k] * breath;
      lg.addColorStop(0, 'rgba(255,170,110,0)');
      lg.addColorStop(Math.max(0, f - 0.44), `rgba(255,170,110,${(a * 0.2).toFixed(3)})`);
      lg.addColorStop(Math.max(0.01, f - 0.2), `rgba(255,196,140,${(a * 0.68).toFixed(3)})`);
      lg.addColorStop(Math.min(0.99, f), `rgba(255,206,158,${a.toFixed(3)})`);
      lg.addColorStop(Math.min(0.995, f + 0.16), `rgba(255,164,106,${(a * 0.5).toFixed(3)})`);
      lg.addColorStop(Math.min(1, f + 0.44), `rgba(255,146,92,${(a * 0.1).toFixed(3)})`);
      lg.addColorStop(1, 'rgba(255,140,90,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = widths[k];
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // drifting soft haze bands
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const dx = Math.sin(tm * 0.055 + k * 1.9) * W * 0.055 + (k - 1.5) * W * 0.06;
      const yy = horizonAt(clamp(sunX + dx, 0, W)) - H * (0.018 + k * 0.043);
      ctx.save();
      ctx.translate(sunX + dx, yy);
      ctx.scale(1, 0.065 + k * 0.014);
      const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, W * (0.3 + k * 0.055));
      hg.addColorStop(0, rgba(255, 168, 108, 0.085 * breath * (1 - k * 0.15)));
      hg.addColorStop(0.45, rgba(255, 128, 78, 0.04 * breath));
      hg.addColorStop(1, 'rgba(255,110,60,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(-W * 0.6, -W * 0.6, W * 1.2, W * 1.2);
      ctx.restore();
    }
    ctx.restore();
  }

  /* -------------------------------------------------------------- planet */

  function drawPlanet(tm, gm) {
    const { sunX, sunR, horizonAt, hzSun, pp } = gm;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-4, horizonAt(0) + 2);
    for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(Math.min(W, x), horizonAt(Math.min(W, x)) + 2);
    ctx.lineTo(W + 4, H + 4);
    ctx.lineTo(-4, H + 4);
    ctx.closePath();

    const lg = ctx.createLinearGradient(0, gm.hy - 10, 0, H);
    lg.addColorStop(0, '#0c0908');
    lg.addColorStop(0.22, '#080707');
    lg.addColorStop(0.62, '#050506');
    lg.addColorStop(1, '#030304');
    ctx.fillStyle = lg;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // warm scatter under the limb, strongest below the sun
    ctx.save();
    ctx.translate(sunX, hzSun);
    ctx.scale(1, 0.42);
    let rg = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.64);
    rg.addColorStop(0, 'rgba(255,126,68,0.25)');
    rg.addColorStop(0.34, 'rgba(220,92,48,0.12)');
    rg.addColorStop(0.68, 'rgba(130,54,30,0.035)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-W * 0.7, -W * 0.7, W * 1.4, W * 1.4);
    ctx.restore();

    // surface contour bands: quiet topographic echoes of the atmosphere
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 1; k <= 5; k++) {
      ctx.beginPath();
      for (let x = -6; x <= W + 6; x += 14) {
        const y =
          horizonAt(clamp(x, 0, W)) +
          k * (H * 0.045) +
          Math.sin(x * 0.006 + k * 1.4) * (4 + k * 1.4) +
          k * k * 0.9;
        if (x === -6) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(255, 148, 96, Math.max(0.012, 0.062 - k * 0.011));
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // very soft light column on the surface under the sun
    ctx.save();
    ctx.translate(sunX, hzSun);
    ctx.scale(1, 0.32);
    rg = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.16);
    rg.addColorStop(0, 'rgba(255,140,82,0.2)');
    rg.addColorStop(1, 'rgba(255,110,60,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-W * 0.25, -W * 0.25, W * 0.5, W * 0.5);
    ctx.restore();

    ctx.restore();

    // --- limb rim light -----------------------------------------------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const f = clamp01(sunX / W);
    const rim = ctx.createLinearGradient(0, 0, W, 0);
    rim.addColorStop(0, 'rgba(255,150,96,0.05)');
    rim.addColorStop(Math.max(0, f - 0.46), 'rgba(255,150,96,0.15)');
    rim.addColorStop(Math.max(0.01, f - 0.22), 'rgba(255,166,106,0.46)');
    rim.addColorStop(Math.max(0.02, f - 0.07), 'rgba(255,206,158,0.92)');
    rim.addColorStop(Math.min(0.99, f + 0.01), 'rgba(255,232,200,1)');
    rim.addColorStop(Math.min(0.995, f + 0.13), 'rgba(255,168,108,0.6)');
    rim.addColorStop(Math.min(1, f + 0.32), 'rgba(255,140,90,0.16)');
    rim.addColorStop(1, 'rgba(255,130,84,0.04)');

    ctx.beginPath();
    for (let x = -2; x <= W + 2; x += 4) {
      const y = horizonAt(clamp(x, 0, W));
      if (x === -2) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 0.26;
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.globalAlpha = 0.1;
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  /* -------------------------------------------------------------- embers */

  function drawEmbers(tm, gm) {
    const { pp, horizonAt, sunX, sunY, sunR } = gm;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of EMBERS) {
      const life = (((e.phase + tm * e.speed) % 1) + 1) % 1;
      const bx = e.bx * W;
      const sx = bx + Math.sin(life * TAU * 1.25 + e.ph) * e.sway + (life - 0.5) * e.drift + pp * W * 0.03;
      const sy = horizonAt(clamp(bx, 0, W)) - 4 - Math.pow(life, 1.16) * e.rise * H + pp * H * 0.04;
      const env = Math.pow(Math.sin(Math.PI * life), 1.5);
      const fadeNearSun = 0.55 + 0.45 * smoothstep(0.6, 1.8, Math.hypot(sx - sunX, sy - sunY) / sunR);
      const a = e.alpha * env * fadeNearSun;
      if (a < 0.012) continue;
      const warm = e.warm;
      if (e.bokeh) {
        const rr = e.size * 7.5;
        const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
        gg.addColorStop(0, warm ? rgba(255, 196, 138, a * 0.3) : rgba(206, 228, 224, a * 0.22));
        gg.addColorStop(0.5, warm ? rgba(255, 150, 92, a * 0.11) : rgba(186, 212, 212, a * 0.07));
        gg.addColorStop(1, 'rgba(255,150,90,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, TAU);
        ctx.fill();
      } else {
        const rr = e.size * 4.6;
        const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
        gg.addColorStop(0, warm ? rgba(255, 218, 174, a * 0.72) : rgba(220, 240, 236, a * 0.55));
        gg.addColorStop(0.42, warm ? rgba(255, 160, 100, a * 0.24) : rgba(180, 214, 212, a * 0.16));
        gg.addColorStop(1, 'rgba(255,140,84,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, TAU);
        ctx.fill();
        ctx.fillStyle = warm ? rgba(255, 238, 210, a) : rgba(230, 246, 240, a * 0.9);
        ctx.beginPath();
        ctx.arc(sx, sy, e.size * 0.62, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ----------------------------------------------------------- main draw */

  function draw() {
    if (disposed || !W || !H || !bgLayer) return;
    const tm = reduced ? 0 : simT;
    const gm = G();

    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(bgLayer, 0, 0, W, H);

    drawStars(tm, gm);
    drawOrbits(tm, gm);
    drawAtmosphere(tm, gm);
    drawPlanet(tm, gm);
    drawEmbers(tm, gm);

    if (veilLayer) ctx.drawImage(veilLayer, 0, 0, W, H);

    // film grain (animated at low frame rate; frozen under reduced motion)
    if (grainPatterns.length) {
      const gt = reduced ? 0 : simT;
      const fi = Math.floor(gt * 8) % grainPatterns.length;
      const ox = Math.floor((gt * 29) % 128);
      const oy = Math.floor((gt * 43) % 128);
      ctx.save();
      ctx.globalAlpha = 0.85;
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

  const allowRun = () => !disposed && visibleManual && inView && !hidden && !reduced;

  function frame(now) {
    raf = 0;
    if (!allowRun()) return;
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    simT += dt;
    // ease the parallax toward the requested scroll progress
    cur += (target - cur) * (1 - Math.exp(-dt * 4.6));
    if (Math.abs(target - cur) < 0.0004) cur = target;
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
    }
    if (!run) draw();
  }

  function setProgress(p) {
    if (disposed) return;
    const next = clamp01(Number(p) || 0);
    target = next;
    if (reduced) {
      cur = next;
      draw();
    } else {
      sync();
    }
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
          { root: null, rootMargin: '80px 0px', threshold: 0 }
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
      cur = target;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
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
    setProgress,
    setVisible,
    get progress() {
      return cur;
    },
    get reducedMotion() {
      return reduced;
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
      veilLayer = null;
    },
  };
}
