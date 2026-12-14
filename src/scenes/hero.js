/**
 * AETHER — Hero scene: HELIOS CORE 01.
 *
 * A museum-grade, self-sustaining fusion star-core artifact:
 *   - turbulent TSL plasma heart (cream → plasma orange, ion-teal limb)
 *   - dark titanium / obsidian gyro cage: three gimbal bands, three fusion-lattice
 *     hoops, a segmented containment belt with copper inlays, vents, bolts,
 *     knurled collars and a tiny etched "HELIOS CORE 01" plaque
 *   - photonic cap, He-3 inlet cartridge, curved cradle struts
 *   - orbital dust, a huge faint orbit arc with a travelling bead, soft corona,
 *     anamorphic flare, a dark planet limb and sparse procedural stars
 *   - custom dark-studio PMREM environment (warm key strip + cool teal rim)
 *
 * Contract (BRIEF §5A):
 *   createHeroScene(canvas, { reducedMotion?, onBackend?, onReady? })
 *     -> { backend, ready?, setScroll(p), setPointer(nx, ny), ignite(), setVisible(v), dispose() }
 *
 * Everything is procedural; no external textures.
 */
import * as THREE from 'three/webgpu';
import {
  Fn,
  float,
  vec2,
  vec3,
  vec4,
  color,
  mix,
  smoothstep,
  uniform,
  uv,
  screenUV,
  screenCoordinate,
  positionLocal,
  normalView,
  positionViewDirection,
  instancedBufferAttribute,
  triNoise3D,
  texture,
  sin,
  cos,
  exp,
  pow,
  atan,
  dot,
  length,
  normalize,
  fract,
  floor,
  step,
  pass,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createGPU, clamp, lerp, smoothstep as ss } from '../lib/gpu.js';

const TAU = Math.PI * 2;
const FOV = 33;
/** Radius of the solid artifact in world units — used for responsive framing. */
const FRAME_R = 1.67;

/* ------------------------------------------------------------------ */
/* Small math / geometry helpers                                       */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Canvas → texture (sRGB, clamped, anisotropic). */
function makeCanvasTexture(w, h, draw, anisotropy = 8) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Annular-sector band extruded with a small bevel. Centred on +Z (theta = 0). */
function beltArcGeometry(R, thickness, height, half, bevel = 0.006, segments = 28) {
  const ro = R + thickness / 2 - bevel;
  const ri = R - thickness / 2 + bevel;
  const a0 = -Math.PI / 2 - half;
  const a1 = -Math.PI / 2 + half;
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const a = a0 + ((a1 - a0) * i) / segments;
    const x = Math.cos(a) * ro;
    const y = Math.sin(a) * ro;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / segments;
    shape.lineTo(Math.cos(a) * ri, Math.sin(a) * ri);
  }
  shape.closePath();
  const depth = Math.max(0.001, height - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Flat machined ring band (annular washer, beveled) lying in the XY plane. */
function ringBandGeometry(R, width, height, bevel = 0.01, curveSegments = 140) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R + width / 2 - bevel, 0, TAU, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, R - width / 2 + bevel, 0, TAU, true);
  shape.holes.push(hole);
  const depth = Math.max(0.002, height - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

const hexBoltGeoZ = (() => {
  const g = new THREE.CylinderGeometry(0.0125, 0.0125, 0.013, 6, 1);
  g.rotateX(Math.PI / 2);
  return g;
})();

const hexBoltGeoY = (() => {
  const g = new THREE.CylinderGeometry(0.013, 0.013, 0.012, 6, 1);
  return g;
})();

/* ------------------------------------------------------------------ */
/* Label / decal canvases                                              */
/* ------------------------------------------------------------------ */

function makeMainLabelTexture() {
  return makeCanvasTexture(1280, 340, (ctx, W) => {
    const bone = '#efebe2';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(238,234,225,0.60)';
    ctx.font = '500 25px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '4px';
    ctx.fillText('AETHER STELLAR SYSTEMS  /  STELLAR SERIES', 34, 58);
    ctx.textAlign = 'right';
    ctx.fillText('N° 01  ·  SERIAL 0047', W - 34, 58);
    ctx.textAlign = 'left';

    // HELIOS  CORE 01
    ctx.fillStyle = bone;
    ctx.font = '700 150px "Archivo Variable", "Arial Black", sans-serif';
    ctx.letterSpacing = '3px';
    ctx.fillText('HELIOS', 28, 208);
    const wH = ctx.measureText('HELIOS').width;
    let s2 = 70;
    let wC = 0;
    while (s2 >= 40) {
      ctx.font = `600 ${s2}px "Archivo Variable", "Arial Black", sans-serif`;
      ctx.letterSpacing = '8px';
      wC = ctx.measureText('CORE 01').width;
      if (28 + wH + 26 + wC <= 1050) break;
      s2 -= 2;
    }
    ctx.fillStyle = '#ffbd85';
    ctx.fillText('CORE 01', 28 + wH + 26, 208);

    // N° 01 badge
    const bx = W - 174;
    const by = 78;
    const bw = 136;
    const bh = 124;
    ctx.strokeStyle = 'rgba(238,234,225,0.34)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, bx, by, bw, bh, 10);
    ctx.stroke();
    // Aether sun mark inside the badge (a small eclipse glyph — avoids repeating "01")
    {
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      ctx.strokeStyle = '#ffbd85';
      ctx.fillStyle = '#ffbd85';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * TAU;
        const r0 = 25;
        const r1 = i % 3 === 0 ? 39 : 33;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.stroke();
      }
    }

    // hairline + ticks
    ctx.fillStyle = 'rgba(238,234,225,0.24)';
    ctx.fillRect(34, 250, W - 68, 2);
    for (let i = 0; i < 24; i++) {
      const tx = 34 + (i / 23) * 260;
      ctx.fillStyle = 'rgba(238,234,225,0.35)';
      ctx.fillRect(tx, 256, 2, i % 4 === 0 ? 11 : 5);
    }

    // bottom micro row
    ctx.fillStyle = 'rgba(238,234,225,0.62)';
    ctx.font = '500 25px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '3px';
    ctx.fillText('STELLAR SERIES  /  NOW IN PRODUCTION', 34, 302);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(238,234,225,0.84)';
    ctx.fillText('8.6 GW  ·  40 YRS  ·  2.4 KG', W - 34, 302);
    ctx.textAlign = 'left';
  });
}

function makeSideLabelTexture() {
  return makeCanvasTexture(1024, 256, (ctx, W) => {
    const bone = '#efebe2';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(238,234,225,0.58)';
    ctx.font = '500 27px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '4px';
    ctx.fillText('LATTICE TELEMETRY  /  REV. 04', 30, 46);

    ctx.fillStyle = bone;
    ctx.font = '600 112px "Archivo Variable", "Arial Black", sans-serif';
    ctx.letterSpacing = '1px';
    ctx.fillText('99.98', 26, 182);
    const w = ctx.measureText('99.98').width;
    ctx.fillStyle = '#ffbd85';
    ctx.font = '500 48px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '2px';
    ctx.fillText('%', 30 + w, 182);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(238,234,225,0.86)';
    ctx.font = '600 44px "Archivo Variable", sans-serif';
    ctx.letterSpacing = '2px';
    ctx.fillText('12.4 MK', W - 30, 142);
    ctx.fillStyle = 'rgba(238,234,225,0.5)';
    ctx.font = '500 23px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '4px';
    ctx.fillText('LATTICE TEMP', W - 30, 180);
    ctx.fillStyle = 'rgba(238,234,225,0.24)';
    ctx.fillRect(30, 212, W - 60, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(238,234,225,0.48)';
    ctx.font = '500 23px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '4px';
    ctx.fillText('FIELD SYMMETRY  ·  FLUX DRIFT ±0.002 %', 30, 244);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffbd85';
    ctx.fillText('NOMINAL', W - 30, 244);
    ctx.textAlign = 'left';
  });
}

function makeMicroStripTexture() {
  return makeCanvasTexture(1024, 160, (ctx, W) => {
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(238,234,225,0.62)';
    ctx.font = '500 66px "JetBrains Mono Variable", monospace';
    ctx.letterSpacing = '4px';
    ctx.fillText('HELIOS CORE 01', 24, 80);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,189,133,0.9)';
    ctx.fillText('N° 01', W - 24, 80);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(238,234,225,0.3)';
    ctx.fillRect(24, 134, W - 48, 4);
  });
}

/* ------------------------------------------------------------------ */
/* Backdrop shader (full-screen, evaluated as scene.backgroundNode)     */
/* ------------------------------------------------------------------ */

function buildBackdrop(u) {
  const hash21 = Fn(([p]) => {
    const q = vec2(p);
    return fract(sin(dot(q, vec2(127.1, 311.7))).mul(43758.5453));
  });

  // One deterministic star layer in aspect-corrected screen space (y up).
  function starLayer(pW, grid, margin, rMin, rMax, bMin, bMax, off) {
    const q = pW.mul(grid).add(vec2(off, off * 0.37));
    const cell = floor(q);
    const f = fract(q);
    const r1 = hash21(cell.add(vec2(11.3, 7.7)));
    const r2 = hash21(cell.add(vec2(29.1, 3.3)));
    const r3 = hash21(cell.add(vec2(5.7, 41.9)));
    const r4 = hash21(cell.add(vec2(53.2, 17.4)));
    const present = step(margin, r3);
    const center = vec2(0.16).add(vec2(r1, r2).mul(0.68));
    const d = length(f.sub(center));
    const rad = mix(rMin, rMax, r4.mul(r4));
    const dotv = exp(d.mul(d).mul(-1.0).div(rad.mul(rad).mul(0.48)));
    const tw = float(0.72).add(float(0.28).mul(sin(u.uTime.mul(mix(0.3, 1.5, r1)).add(r2.mul(31.0)))));
    const cWarm = vec3(1.0, 0.86, 0.70);
    const cCool = vec3(0.72, 0.86, 0.98);
    return mix(cWarm, cCool, r2).mul(dotv).mul(present).mul(tw).mul(mix(bMin, bMax, r4));
  }

  return Fn(() => {
    // NOTE: inside a WebGPU render-target pass, screenUV.y is top-down. Flip to bottom-up
    // so all composition maths below can use a familiar y-up screen space (0 = bottom).
    const sc = vec2(screenUV.x, screenUV.y.oneMinus());
    const asp = u.uAspect;
    const pW = vec2(sc.x.mul(asp), sc.y);
    const dObj = vec2(sc.x.sub(u.uObjUV.x).mul(asp), sc.y.sub(u.uObjUV.y));
    const rObj2 = dot(dObj, dObj);
    const rObj = rObj2.sqrt();

    // deep ink base, slightly lifted near the horizon
    const col = vec3(0.0058, 0.0066, 0.0076).toVar();

    // warm atmospheric glow, tight + broad
    const gTight = exp(rObj2.mul(-16.0));
    const gBroad = exp(rObj2.mul(-2.3));
    col.addAssign(vec3(1.0, 0.26, 0.07).mul(gTight.mul(0.045).add(gBroad.mul(0.032))).mul(u.uGlow));

    // cool ion-teal wash, upper left of the core
    const dTeal = vec2(sc.x.sub(u.uObjUV.x).mul(asp).add(0.52), sc.y.sub(u.uObjUV.y).sub(0.20));
    col.addAssign(vec3(0.30, 0.72, 0.68).mul(exp(dot(dTeal, dTeal).mul(-2.6)).mul(0.020)).mul(u.uGlow));

    // very subtle wide nebula wash (keeps the black from feeling flat)
    const neb = triNoise3D(vec3(pW.mul(1.7).add(vec2(0.6, 0.2)), 0.37), 0.3, 0.04);
    col.addAssign(vec3(0.004, 0.005, 0.007).mul(smoothstep(0.42, 0.8, neb)));

    // sparse stars — three depths
    const stars = starLayer(pW, 7.5, 0.84, 0.022, 0.048, 0.28, 0.74, 1.7)
      .add(starLayer(pW, 15.0, 0.82, 0.022, 0.042, 0.10, 0.34, 4.3))
      .add(starLayer(pW, 27.0, 0.86, 0.026, 0.044, 0.045, 0.15, 8.9));
    const leftFade = mix(float(1.0), float(0.42).add(float(0.58).mul(smoothstep(0.38, 0.6, sc.x))), u.uVeilAmt);
    col.addAssign(stars.mul(float(0.35).add(float(0.65).mul(u.uIntro))).mul(leftFade));

    // ------- planet limb (screen-space, upper-right; reads as the dark horizon beyond the core) -------
    const pc = u.uPlanetC;
    const R = u.uPlanetR;
    const dv = pW.sub(pc);
    const dd = length(dv);
    const nrm = dv.div(dd.add(0.00001));
    const objP = vec2(u.uObjUV.x.mul(asp), u.uObjUV.y);
    const L = normalize(objP.sub(pc).add(vec2(0.00001, 0.00001)));
    const lit = smoothstep(-0.35, 0.85, dot(nrm, L));
    const inside = float(1).sub(smoothstep(R.sub(0.006), R.add(0.002), dd));
    // dark body with faint banding
    const band = sin(pW.y.mul(64.0).add(sin(pW.x.mul(7.0)).mul(2.2))).mul(0.5).add(0.5);
    const body = vec3(0.0020, 0.0023, 0.0027).add(vec3(0.0035, 0.0022, 0.0014).mul(lit.mul(0.55).add(band.mul(0.12))));
    col.assign(mix(col, body, inside.mul(0.94)));
    // thin lit atmosphere rim
    const rim = smoothstep(R.sub(0.032), R.sub(0.004), dd).mul(float(1).sub(smoothstep(R.sub(0.004), R.add(0.0015), dd)));
    col.addAssign(vec3(1.0, 0.35, 0.13).mul(rim).mul(lit.mul(0.95).add(0.10)).mul(0.30).mul(u.uPlanetAmt));
    // cool unlit rim kiss
    const rimCool = smoothstep(R.sub(0.018), R.sub(0.004), dd).mul(inside);
    col.addAssign(vec3(0.25, 0.6, 0.6).mul(rimCool).mul(float(1).sub(lit)).mul(0.06).mul(u.uPlanetAmt));
    // atmospheric haze outside the limb
    const haze = exp(dd.sub(R).max(0.0).mul(-30.0)).mul(float(1).sub(inside));
    col.addAssign(vec3(1.0, 0.34, 0.12).mul(haze).mul(lit.mul(0.75).add(0.08)).mul(0.045).mul(u.uPlanetAmt));

    // ------- vignette + left legibility veil -------
    const vig = float(1).sub(smoothstep(0.26, 0.88, length(vec2(sc.x.sub(0.5).mul(1.12), sc.y.sub(0.5).mul(1.08)))));
    col.mulAssign(mix(0.42, 1.0, vig));
    const veil = mix(float(1.0).sub(u.uVeilAmt.mul(0.42)), float(1.0), smoothstep(u.uVeilX.x, u.uVeilX.y, sc.x));
    col.mulAssign(veil);

    // ------- fine film grain / dither -------
    const gp = floor(screenCoordinate.div(1.4)).add(vec2(floor(u.uTime.mul(20.0)).mul(1.37), floor(u.uTime.mul(20.0)).mul(2.11)));
    const grain = hash21(gp).sub(0.5).mul(0.006);
    col.addAssign(vec3(grain));

    return vec4(col.max(0.0), 1.0);
  })();
}

/* ------------------------------------------------------------------ */
/* Main factory                                                        */
/* ------------------------------------------------------------------ */

export async function createHeroScene(canvas, options = {}) {
  const tStart = performance.now();
  const reducedMotion =
    options.reducedMotion ??
    !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let readyResolve;
  const ready = new Promise((res) => {
    readyResolve = res;
  });

  const state = { error: null };
  let backend = 'unavailable';
  let backendReported = false;
  const reportBackend = (b) => {
    if (backendReported) return;
    backendReported = true;
    try {
      options.onBackend?.(b);
    } catch (e) {
      console.warn('[hero] onBackend', e);
    }
  };

  const fail = (err, stage = 'init') => {
    state.error = String(err && err.message ? err.message : err);
    console.error(`[hero] ${stage} failed:`, err);
    try {
      document.body.dataset.ready = 'error';
      canvas.dataset.error = state.error;
      window.__heroError = state.error;
    } catch {}
    try {
      options.onError?.(err);
    } catch {}
    readyResolve?.();
    reportBackend(backend);
    return {
      backend,
      error: state.error,
      ready,
      setScroll() {},
      setPointer() {},
      ignite() {
        return Promise.resolve();
      },
      setVisible() {},
      dispose() {},
    };
  };

  let gpu;
  try {
    window.__heroStage = 'gpu:init';
    gpu = await createGPU(canvas, { maxPixelRatio: 1.5, antialias: true, exposure: 1.0, forceWebGL: !!options.forceWebGL });
    window.__heroStage = 'gpu:ready';
  } catch (err) {
    return fail(err, 'gpu');
  }

  const { renderer } = gpu;
  backend = gpu.backend || 'webgl2';

  // Resource registries (for dispose)
  const disposables = [];
  const textures = [];
  let raf = 0;
  let running = false;
  let disposed = false;
  let lastNow = 0;
  let elapsed = 0;
  let bootTime = 0;
  let introDone = false;
  let firstFrameDrawn = false;
  let readyDone = false;
  let dirty = true;
  let inView = true;
  let docVisible = !document.hidden;
  let wantVisible = true;
  let igniteStart = -1e9;
  let igniteActive = false;
  let igniteResolve = null;
  let ignitePromise = null;

  let resizeObserver = null;
  let intersectionObserver = null;
  let onVisibility = null;

  let pipeline = null;
  let scene = null;
  let camera = null;
  let envTarget = null;
  let bloomPass = null;

  // Smoothly-eased inputs
  const ptr = { tx: 0, ty: 0, x: 0, y: 0 };
  let scrollTarget = 0;
  let scrollCur = 0;

  // Framing (world ↔ screen) — recomputed on resize.
  const view = { w: 1440, h: 900, aspect: 1.6, D: 9.4, Vh: 5.57, ox: 0.9, oy: 0.1, camY: 0.42, sx: 0.63, sy: 0.47, fh: 0.6 };

  const tmpV = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _s = new THREE.Vector3(1, 1, 1);
  const _p = new THREE.Vector3();
  const _dummy = new THREE.Object3D();

  try {
    // ----------------------------------------------------------------
    // Fonts (for the etched label canvases). Best effort, bounded.
    // ----------------------------------------------------------------
    try {
      if (document.fonts && document.fonts.load) {
        window.__heroStage = 'fonts';
        await Promise.race([
          Promise.all([
            document.fonts.load('700 100px "Archivo Variable"'),
            document.fonts.load('600 60px "Archivo Variable"'),
            document.fonts.load('500 24px "JetBrains Mono Variable"'),
          ]),
          new Promise((r) => setTimeout(r, 650)),
        ]);
      }
    } catch {}
    window.__heroStage = 'build';

    // ----------------------------------------------------------------
    // Uniforms
    // ----------------------------------------------------------------
    const u = {
      uTime: uniform(0),
      uIntro: uniform(0),
      uScroll: uniform(0),
      uCoreIntensity: uniform(1.0),
      uHot: uniform(0),
      uIgnite: uniform(0),
      uFlash: uniform(0),
      uWave: uniform(0),
      uWaveAmp: uniform(0),
      uEmit: uniform(1.0),
      uDustGain: uniform(0),
      uDustSize: uniform(1.0),
      uAspect: uniform(1.6),
      uObjUV: uniform(new THREE.Vector2(0.63, 0.47)),
      uGlow: uniform(1.0),
      uPlanetC: uniform(new THREE.Vector2(1.57, -0.13)),
      uPlanetR: uniform(0.68),
      uPlanetAmt: uniform(1.0),
      uVeilAmt: uniform(1.0),
      uVeilX: uniform(new THREE.Vector2(0.3, 0.6)),
      uArcGain: uniform(1.0),
      uFlareBase: uniform(1.0),
    };

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#050607');
    camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 90);
    scene.add(camera);

    // ----------------------------------------------------------------
    // Custom dark-studio environment for metal reflections
    // ----------------------------------------------------------------
    {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();

      // dim gradient dome
      const domeMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
      domeMat.colorNode = mix(color('#020304'), color('#0c1015'), smoothstep(-0.5, 0.9, positionLocal.normalize().y));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), domeMat);
      envScene.add(dome);

      const panel = (w, h, x, y, z, r, g, b) => {
        const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
        mat.color.setRGB(r, g, b);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        mesh.position.set(x, y, z);
        mesh.lookAt(0, 0.2, 0);
        envScene.add(mesh);
        return mesh;
      };

      // warm key strip (right / above / toward camera)
      panel(2.4, 8.6, 6.6, 3.2, 4.6, 1.0 * 15, 0.76 * 15, 0.48 * 15);
      panel(0.55, 6.4, 7.6, 3.0, 5.0, 1.0 * 38, 0.9 * 38, 0.72 * 38);
      // cool teal rim strip (left / behind)
      panel(0.9, 6.2, -6.8, 1.8, 2.4, 0.42 * 14, 0.83 * 14, 0.86 * 14);
      // warm back rim
      panel(4.6, 2.2, -1.6, 2.6, -8.0, 1.0 * 11, 0.55 * 11, 0.28 * 11);
      panel(1.2, 3.8, 5.2, 1.4, -6.5, 0.4 * 7, 0.8 * 7, 0.9 * 7);
      // soft top panel
      panel(5.0, 4.2, 0.5, 8.5, 0.6, 1.0 * 4.0, 0.9 * 4.0, 0.8 * 4.0);
      // warm low bounce
      panel(6.0, 6.0, 1.6, -6.5, 2.4, 1.0 * 1.7, 0.45 * 1.7, 0.22 * 1.7);
      // faint front fill so black metal still reads
      panel(8.0, 8.0, 0.0, 0.4, 9.5, 0.45 * 0.65, 0.52 * 0.65, 0.6 * 0.65);
      // small warm kicker left-front
      panel(0.5, 5.0, -4.4, 2.2, 6.0, 0.95 * 5.5, 0.68 * 5.5, 0.42 * 5.5);

      envTarget = pmrem.fromScene(envScene, 0.035);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.95;
      pmrem.dispose();
      envScene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }

    // ----------------------------------------------------------------
    // Direct lights — warm key, teal rim, and a plasma point light
    // ----------------------------------------------------------------
    const keyLight = new THREE.DirectionalLight(0xffe2c0, 2.2);
    keyLight.position.set(4.5, 5.0, 6.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8fe8e1, 3.2);
    rimLight.position.set(-5.0, 2.2, -2.5);
    scene.add(rimLight);

    const backLight = new THREE.DirectionalLight(0xff8a4c, 2.6);
    backLight.position.set(2.5, 3.0, -5.5);
    scene.add(backLight);

    const fillLight = new THREE.DirectionalLight(0x9fb6c8, 0.45);
    fillLight.position.set(-2.5, -2.0, 5.0);
    scene.add(fillLight);

    const coreLight = new THREE.PointLight(0xff7a3a, 6.0, 9.0, 2.0);
    coreLight.position.set(0, 0.05, 0.12);
    scene.add(coreLight);

    const LIGHT_BASE = { key: 2.2, rim: 3.2, back: 2.6, fill: 0.45, core: 6.0 };

    // ----------------------------------------------------------------
    // Materials
    // ----------------------------------------------------------------
    const M = {};
    const std = (o) => new THREE.MeshStandardNodeMaterial(o);
    M.titanium = std({ color: 0x34383e, metalness: 1.0, roughness: 0.32 });
    M.titaniumDark = std({ color: 0x14161a, metalness: 0.95, roughness: 0.38 });
    M.obsidian = std({ color: 0x0a0c0f, metalness: 0.88, roughness: 0.22 });
    M.steel = std({ color: 0x777b80, metalness: 1.0, roughness: 0.23 });
    M.copper = std({ color: 0xc47a48, metalness: 1.0, roughness: 0.27 });
    M.gold = std({ color: 0xe2ab6c, metalness: 1.0, roughness: 0.20 });
    M.brass = std({ color: 0x94703f, metalness: 1.0, roughness: 0.36 });
    M.darkCopper = std({ color: 0x6e4326, metalness: 1.0, roughness: 0.34 });

    const emitMat = new THREE.MeshBasicNodeMaterial();
    emitMat.colorNode = color('#ff7c3a').mul(u.uEmit).mul(1.6);
    const seamMat = new THREE.MeshBasicNodeMaterial();
    seamMat.colorNode = color('#ff9a58').mul(u.uEmit).mul(1.15);
    const sparkMat = new THREE.MeshBasicNodeMaterial();
    sparkMat.colorNode = color('#ffd6a8').mul(u.uEmit).mul(2.2);
    const tealLedMat = new THREE.MeshBasicNodeMaterial();
    tealLedMat.colorNode = color('#9be8df').mul(u.uEmit).mul(1.25);

    // ----------------------------------------------------------------
    // Scene graph
    // ----------------------------------------------------------------
    const root = new THREE.Group();
    scene.add(root);
    const hero = new THREE.Group();
    root.add(hero);

    // ---- Plasma heart -------------------------------------------------
    const plasmaMat = new THREE.MeshBasicNodeMaterial();
    plasmaMat.colorNode = Fn(() => {
      const dir = normalize(positionLocal);
      const t = u.uTime;
      const drift = vec3(0.0, t.mul(0.055), 0.0);
      const p1 = dir.mul(2.0).add(drift);

      // large-scale swirl + domain warp for wispy filaments
      const nA = triNoise3D(p1, 0.55, t.mul(0.22));
      const warp = vec3(
        triNoise3D(p1.add(vec3(1.7, 0.3, 4.1)), 0.6, t.mul(0.17)),
        triNoise3D(p1.add(vec3(7.3, 2.1, 0.7)), 0.6, t.mul(0.15)),
        triNoise3D(p1.add(vec3(3.1, 5.9, 2.3)), 0.6, t.mul(0.19))
      )
        .sub(0.38)
        .mul(0.85);
      const pw = dir.mul(4.1).add(warp);
      const nB = triNoise3D(pw.add(vec3(0.0, t.mul(-0.04), 0.0)), 0.85, t.mul(0.5));
      const nC = triNoise3D(pw.mul(2.2).add(vec3(2.0, 1.0, 3.0)), 0.8, t.mul(0.6));

      const n = nA.mul(0.56).add(nB.mul(0.30)).add(nC.mul(0.14));

      // NOTE: dot(...).abs() is used instead of clamp(); clamp() inside this Fn produced
      // a WGSL NaN const in r187's node builder. The visible hemisphere already has ndv >= 0.
      const ndv = dot(normalView, positionViewDirection).abs();
      const edge = float(1.0).sub(ndv);
      const limb = smoothstep(0.2, 1.0, edge);
      const centerLift = smoothstep(0.25, 0.95, ndv);
      const heat = smoothstep(0.21, 0.535, n.add(u.uHot.mul(0.08)).add(centerLift.mul(0.035)));
      const h = heat.toVar();

      const cEmber = color('#6e1607');
      const cOrange = color('#ff5a2e');
      const cHot = color('#ffb260');
      const cCream = color('#fff3da');

      let c = mix(cEmber, cOrange, smoothstep(0.0, 0.55, h));
      c = mix(c, cHot, smoothstep(0.48, 0.86, h));
      c = mix(c, cCream, smoothstep(0.83, 1.0, h));

      const lum = float(0.58).add(h.mul(1.3)).mul(float(0.86).add(centerLift.mul(0.3)));
      const centerBoost = float(1.18).sub(limb.mul(0.66));
      const col = c.mul(lum.mul(centerBoost).mul(u.uCoreIntensity)).toVar();

      // subtle ion-teal rim on the cold (left) grazing edge
      const tealRim = smoothstep(0.78, 1.0, edge).mul(smoothstep(0.15, 0.9, normalView.x.negate()));
      col.addAssign(color('#9be8df').mul(tealRim).mul(u.uCoreIntensity).mul(0.42));

      // hot filament kiss
      col.addAssign(cCream.mul(smoothstep(0.89, 1.0, h).mul(0.55).mul(u.uCoreIntensity)));
      return col;
    })();

    const plasmaGeo = new THREE.SphereGeometry(0.585, 96, 64);
    const plasma = new THREE.Mesh(plasmaGeo, plasmaMat);
    disposables.push(plasmaGeo, plasmaMat);

    // soft chromosphere shell
    const coronaMat = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    coronaMat.colorNode = mix(color('#ff7a33'), color('#ffe6bd'), pow(float(1).sub(dot(normalView, positionViewDirection).abs()), 3.0)).mul(
      float(1.4).mul(u.uCoreIntensity).mul(0.5)
    );
    coronaMat.opacityNode = pow(float(1).sub(dot(normalView, positionViewDirection).abs()), 2.4).mul(0.55).mul(u.uCoreIntensity);
    const coronaGeo = new THREE.SphereGeometry(0.635, 48, 32);
    const corona = new THREE.Mesh(coronaGeo, coronaMat);
    corona.renderOrder = 1;
    disposables.push(coronaGeo, coronaMat);

    // ---- Core assembly (slightly canted axis) -------------------------
    const core = new THREE.Group();
    core.rotation.set(0.055, 0.0, -0.095);
    hero.add(core);
    core.add(plasma, corona);

    // ---- Fusion lattice hoops ------------------------------------------
    const latticeRings = [];
    {
      const defs = [
        { r: 0.672, tube: 0.0105, mat: M.copper, euler: [0.95, 0.25, 0.55], speed: 0.16, beads: 0 },
        { r: 0.716, tube: 0.0115, mat: M.titanium, euler: [0.35, 0.95, -0.25], speed: -0.11, beads: 3 },
        { r: 0.752, tube: 0.0085, mat: M.gold, euler: [-0.62, -0.35, 0.5], speed: 0.085, beads: 0 },
      ];
      for (let i = 0; i < defs.length; i++) {
        const d = defs[i];
        const pivot = new THREE.Group();
        pivot.rotation.set(d.euler[0], d.euler[1], d.euler[2]);
        const spinner = new THREE.Group();
        spinner.rotation.z = i * 1.3;
        pivot.add(spinner);
        const geo = new THREE.TorusGeometry(d.r, d.tube, 8, 150);
        const ring = new THREE.Mesh(geo, d.mat);
        spinner.add(ring);
        disposables.push(geo);
        if (d.beads) {
          const bg = new THREE.SphereGeometry(0.0155, 10, 8);
          disposables.push(bg);
          for (let b = 0; b < d.beads; b++) {
            const a = (b / d.beads) * TAU + 0.4;
            const bm = new THREE.Mesh(bg, sparkMat);
            bm.position.set(Math.cos(a) * d.r, Math.sin(a) * d.r, 0);
            spinner.add(bm);
          }
        }
        core.add(pivot);
        latticeRings.push({ pivot, spinner, speed: d.speed, phase: i * 1.3, wobble: 0.028 + i * 0.008 });
      }
    }

    // ---- Containment belt: 4 cartridge segments around the equator ----
    const beltGroup = new THREE.Group();
    core.add(beltGroup);

    const BELT_R = 0.867;
    const BELT_T = 0.064;
    const beltDefs = [
      { a: -0.07, half: 0.6, h: 0.25, kind: 'front' },
      { a: 1.57, half: 0.46, h: 0.235, kind: 'right' },
      { a: Math.PI, half: 0.5, h: 0.25, kind: 'back' },
      { a: -1.62, half: 0.46, h: 0.235, kind: 'left' },
    ];
    const beltBoltSpots = [];

    // Shared block geometry for the belt end caps
    const endBlockGeo = new RoundedBoxGeometry(0.078, 0.28, 0.12, 3, 0.013);
    const endPlateGeo = new RoundedBoxGeometry(0.042, 0.14, 0.016, 2, 0.005);
    disposables.push(endBlockGeo, endPlateGeo);

    function addBeltBlock(angle, y = 0) {
      const g = new THREE.Group();
      g.position.set(Math.sin(angle) * 0.888, y, Math.cos(angle) * 0.888);
      g.rotation.y = angle;
      const body = new THREE.Mesh(endBlockGeo, M.titaniumDark);
      g.add(body);
      const plate = new THREE.Mesh(endPlateGeo, M.gold);
      plate.position.set(0, 0.0, 0.062);
      g.add(plate);
      // 2 hex bolts on the outer plate
      for (const sy of [-0.038, 0.038]) {
        const b = new THREE.Mesh(hexBoltGeoZ, M.steel);
        b.position.set(0, sy, 0.07);
        g.add(b);
      }
      beltGroup.add(g);
    }

    for (const d of beltDefs) {
      const bandGeo = beltArcGeometry(BELT_R, BELT_T, d.h, d.half, 0.008, 26);
      const band = new THREE.Mesh(bandGeo, M.titaniumDark);
      band.rotation.y = d.a;
      beltGroup.add(band);
      disposables.push(bandGeo);

      // copper inlay ridges top + bottom
      for (const sy of [1, -1]) {
        const strip = new THREE.Mesh(beltArcGeometry(0.899, 0.015, 0.013, d.half - 0.065, 0.002, 22), M.gold);
        strip.position.y = sy * (d.h / 2 - 0.022);
        strip.rotation.y = d.a;
        beltGroup.add(strip);
        // glowing seam just inside the copper strip
        const seam = new THREE.Mesh(beltArcGeometry(0.897, 0.008, 0.005, d.half - 0.1, 0.001, 20), seamMat);
        seam.position.y = sy * (d.h / 2 - 0.04);
        seam.rotation.y = d.a;
        beltGroup.add(seam);
      }

      // machined end blocks
      addBeltBlock(d.a - d.half + 0.018);
      addBeltBlock(d.a + d.half - 0.018);

      // outer-face hex bolts
      for (const s of [-1, 1]) {
        for (const sy of [-0.052, 0.052]) {
          const a = d.a + s * (d.half - 0.14);
          beltBoltSpots.push({ a, y: sy });
        }
      }
    }

    // vents on right / left / back segments
    const ventGeo = new RoundedBoxGeometry(0.011, 0.085, 0.014, 1, 0.004);
    const ventHGeo = new RoundedBoxGeometry(0.052, 0.011, 0.014, 1, 0.004);
    disposables.push(ventGeo, ventHGeo);
    const addVent = (a, y, geo = ventGeo) => {
      const m = new THREE.Mesh(geo, emitMat);
      m.position.set(Math.sin(a) * 0.899, y, Math.cos(a) * 0.899);
      m.rotation.y = a;
      beltGroup.add(m);
    };
    // right segment: vents row at the bottom, telemetry decal above
    for (let i = 0; i < 6; i++) addVent(1.57 + (i - 2.5) * 0.105, -0.088, ventHGeo);
    // left segment: 5 vertical slits
    for (let i = 0; i < 5; i++) addVent(-1.62 + (i - 2) * 0.105, 0.0, ventGeo);
    // back segment: wide row
    for (let i = 0; i < 8; i++) addVent(Math.PI + (i - 3.5) * 0.085, 0.0, ventGeo);

    // main etched plaque (curved decal)
    const mainTex = makeMainLabelTexture();
    const sideTex = makeSideLabelTexture();
    const microTex = makeMicroStripTexture();
    textures.push(mainTex, sideTex, microTex);

    const makeDecalMat = (tex, gain = 1.05) => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
      const t = texture(tex);
      m.colorNode = t.rgb.mul(gain);
      m.opacityNode = t.a;
      return m;
    };
    const mainDecalMat = makeDecalMat(mainTex, 1.12);
    const sideDecalMat = makeDecalMat(sideTex, 1.05);
    const microDecalMat = makeDecalMat(microTex, 0.95);
    disposables.push(mainDecalMat, sideDecalMat, microDecalMat);

    const addDecal = (mat, angle, half, height, y, radius = 0.9025) => {
      const geo = new THREE.CylinderGeometry(radius, radius, height, 32, 1, true, -half, half * 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      m.rotation.y = angle;
      m.renderOrder = 2;
      beltGroup.add(m);
      disposables.push(geo);
    };
    addDecal(mainDecalMat, -0.07, 0.445, 0.218, -0.003);
    addDecal(sideDecalMat, 1.57, 0.30, 0.125, 0.012);
    addDecal(microDecalMat, -1.62, 0.30, 0.058, 0.062);

    // belt bolts (instanced, shared with cap/collar bolts)
    const beltBoltInst = new THREE.InstancedMesh(hexBoltGeoZ, M.steel, beltBoltSpots.length);
    beltBoltInst.frustumCulled = false;
    beltBoltSpots.forEach((b, i) => {
      _dummy.position.set(Math.sin(b.a) * 0.901, b.y, Math.cos(b.a) * 0.901);
      _dummy.rotation.set(0, b.a, 0);
      _dummy.updateMatrix();
      beltBoltInst.setMatrixAt(i, _dummy.matrix);
    });
    beltBoltInst.instanceMatrix.needsUpdate = true;
    beltGroup.add(beltBoltInst);

    // ---- Cradle struts (4 upper + 4 lower) -----------------------------
    {
      const angles = [0.82, 2.34, 3.94, 5.38];
      for (let k = 0; k < angles.length; k++) {
        const a = angles[k];
        for (const sy of [1, -1]) {
          const pts = [
            new THREE.Vector3(Math.sin(a) * 0.895, sy * 0.1, Math.cos(a) * 0.895),
            new THREE.Vector3(Math.sin(a) * 0.845, sy * 0.355, Math.cos(a) * 0.845),
            new THREE.Vector3(Math.sin(a) * 0.64, sy * 0.6, Math.cos(a) * 0.64),
            new THREE.Vector3(Math.sin(a) * 0.33, sy * 0.75, Math.cos(a) * 0.33),
          ];
          const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
          const geo = new THREE.TubeGeometry(curve, 26, 0.0165, 7, false);
          const m = new THREE.Mesh(geo, M.titanium);
          core.add(m);
          disposables.push(geo);
          // little copper end ferrule where the arm meets the belt
          const fg = new THREE.CylinderGeometry(0.027, 0.03, 0.045, 16);
          disposables.push(fg);
          const f = new THREE.Mesh(fg, M.copper);
          f.position.copy(pts[0]);
          f.position.y -= sy * 0.012;
          f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pts[1].clone().sub(pts[0]).normalize());
          core.add(f);
        }
      }
    }

    // ---- Polar caps ----------------------------------------------------
    const capBolts = [];
    {
      const top = new THREE.Group();
      const bot = new THREE.Group();
      core.add(top, bot);

      const cyl = (parent, rt, rb, h, y, mat, seg = 64) => {
        const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, false);
        const m = new THREE.Mesh(g, mat);
        m.position.y = y;
        parent.add(m);
        disposables.push(g);
        return m;
      };
      const tor = (parent, R, tube, y, mat, rx = Math.PI / 2, seg = 96) => {
        const g = new THREE.TorusGeometry(R, tube, 8, seg);
        g.rotateX(rx);
        const m = new THREE.Mesh(g, mat);
        m.position.y = y;
        parent.add(m);
        disposables.push(g);
        return m;
      };
      const knurlRidgeGeo = new THREE.BoxGeometry(0.013, 0.05, 0.022);
      disposables.push(knurlRidgeGeo);
      const addYknurl = (parent, radius, y, count) => {
        const im = new THREE.InstancedMesh(knurlRidgeGeo, M.steel, count);
        im.frustumCulled = false;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU;
          _dummy.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
          _dummy.rotation.set(0, a, 0);
          _dummy.updateMatrix();
          im.setMatrixAt(i, _dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
        parent.add(im);
        return im;
      };

      // ---------- TOP CAP (photonic crown) ----------
      cyl(top, 0.33, 0.4, 0.065, 0.7725, M.titanium);
      tor(top, 0.332, 0.012, 0.808, M.copper);
      cyl(top, 0.25, 0.285, 0.075, 0.847, M.titaniumDark);
      cyl(top, 0.258, 0.258, 0.055, 0.883, M.steel);
      addYknurl(top, 0.263, 0.883, 46);
      cyl(top, 0.288, 0.255, 0.042, 0.928, M.copper);
      tor(top, 0.291, 0.008, 0.947, M.gold);
      cyl(top, 0.286, 0.286, 0.014, 0.953, M.titaniumDark);
      tor(top, 0.28, 0.007, 0.961, M.gold);
      cyl(top, 0.202, 0.222, 0.032, 0.973, M.titaniumDark);
      tor(top, 0.186, 0.0105, 0.988, M.gold);
      // 4 crown tabs
      {
        const tg = new RoundedBoxGeometry(0.062, 0.055, 0.115, 2, 0.011);
        disposables.push(tg);
        for (let i = 0; i < 4; i++) {
          const a = Math.PI / 4 + (i / 4) * TAU;
          const t = new THREE.Mesh(tg, M.brass);
          t.position.set(Math.sin(a) * 0.26, 0.961, Math.cos(a) * 0.26);
          t.rotation.y = a;
          top.add(t);
        }
      }
      // top lens
      const lensMat = new THREE.MeshBasicNodeMaterial();
      lensMat.colorNode = Fn(() => {
        const d = uv().sub(0.5).length().mul(2.0);
        const core = float(1).sub(smoothstep(0.0, 0.32, d));
        const ringd = smoothstep(0.72, 0.92, d).mul(float(1).sub(smoothstep(0.92, 1.0, d)));
        const c = mix(color('#ff7c3a'), color('#fff0d0'), core.pow(1.6));
        return c.mul(u.uEmit).mul(core.mul(2.3).add(ringd.mul(0.9)).add(0.16));
      })();
      const lensGeo = new THREE.CircleGeometry(0.152, 48);
      lensGeo.rotateX(-Math.PI / 2);
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.y = 0.9905;
      top.add(lens);
      disposables.push(lensGeo, lensMat);

      // cap bolts
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2;
        capBolts.push({ x: Math.sin(a) * 0.243, y: 0.9615, z: Math.cos(a) * 0.243, mat: 'steel' });
      }
      // slim antenna whisker (asymmetric signature)
      {
        const g = new THREE.CylinderGeometry(0.006, 0.008, 0.19, 8);
        const m = new THREE.Mesh(g, M.gold);
        m.position.set(Math.sin(1.95) * 0.25, 1.045, Math.cos(1.95) * 0.25);
        top.add(m);
        const bg = new THREE.SphereGeometry(0.016, 10, 8);
        const bead = new THREE.Mesh(bg, sparkMat);
        bead.position.set(Math.sin(1.95) * 0.25, 1.145, Math.cos(1.95) * 0.25);
        top.add(bead);
        disposables.push(g, bg);
      }

      // ---------- BOTTOM CAP (counterweight + He-3 cartridge) ----------
      cyl(bot, 0.37, 0.395, 0.055, -0.7675, M.titanium);
      tor(bot, 0.34, 0.012, -0.8, M.copper);
      cyl(bot, 0.255, 0.285, 0.075, -0.8425, M.titaniumDark);
      cyl(bot, 0.238, 0.238, 0.052, -0.882, M.steel);
      addYknurl(bot, 0.243, -0.882, 42);
      cyl(bot, 0.285, 0.24, 0.05, -0.934, M.titanium);
      tor(bot, 0.27, 0.009, -0.961, M.gold);
      cyl(bot, 0.16, 0.2, 0.04, -0.982, M.titaniumDark);
      cyl(bot, 0.055, 0.055, 0.026, -1.007, M.gold, 6);
      // cartridge
      cyl(bot, 0.064, 0.07, 0.25, -1.142, M.steel, 28);
      tor(bot, 0.071, 0.008, -1.032, M.gold, Math.PI / 2, 48);
      tor(bot, 0.065, 0.007, -1.16, M.copper, Math.PI / 2, 48);
      tor(bot, 0.074, 0.006, -1.245, tealLedMat, Math.PI / 2, 48);
      cyl(bot, 0.082, 0.078, 0.035, -1.282, M.copper, 28);
      cyl(bot, 0.018, 0.018, 0.05, -1.32, M.gold, 12);
      cyl(bot, 0.03, 0.05, 0.016, -1.293, M.titanium, 20);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.5;
        capBolts.push({ x: Math.sin(a) * 0.31, y: -0.801, z: Math.cos(a) * 0.31, mat: 'copper' });
      }
    }
    // cap bolts as one instanced mesh
    {
      const inst = new THREE.InstancedMesh(hexBoltGeoY, M.steel, capBolts.length);
      inst.frustumCulled = false;
      capBolts.forEach((b, i) => {
        _dummy.position.set(b.x, b.y, b.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        inst.setMatrixAt(i, _dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      core.add(inst);
    }

    // ---- Gyroscopic gimbal rings ---------------------------------------
    const gyro = [];
    {
      const defs = [
        {
          R: 1.54,
          width: 0.082,
          height: 0.11,
          normal: new THREE.Vector3(0.42, 0.28, 0.86),
          speed: 0.048,
          phase: 0.4,
          clamps: [0.85, 4.2],
          knurl: [-0.65, -0.12],
          pod: 1,
          inlay: M.gold,
        },
        {
          R: 1.36,
          width: 0.12,
          height: 0.082,
          normal: new THREE.Vector3(0.1, 0.88, 0.46),
          speed: -0.068,
          phase: 1.7,
          clamps: [0.5, 2.65, 4.6],
          knurl: [0.8, 1.4],
          pod: 0,
          inlay: M.copper,
        },
        {
          R: 1.11,
          width: 0.075,
          height: 0.072,
          normal: new THREE.Vector3(0.78, -0.28, 0.56),
          speed: 0.094,
          phase: 0.9,
          clamps: [1.9, 4.9],
          knurl: [-0.9, -0.42],
          pod: -1,
          inlay: M.gold,
        },
      ];

      for (const d of defs) {
        const pivot = new THREE.Group();
        const baseQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normal.clone().normalize());
        pivot.quaternion.copy(baseQ);
        const spinner = new THREE.Group();
        spinner.rotation.z = d.phase;
        pivot.add(spinner);
        hero.add(pivot);

        // main machined band
        const bandGeo = ringBandGeometry(d.R, d.width, d.height, 0.011, 130);
        const band = new THREE.Mesh(bandGeo, M.titanium);
        spinner.add(band);
        disposables.push(bandGeo);

        // inlaid copper/gold rings on both faces
        for (const s of [1, -1]) {
          const ig = new THREE.TorusGeometry(d.R, 0.0058, 6, 180);
          const im = new THREE.Mesh(ig, d.inlay);
          im.position.z = s * (d.height / 2 + 0.0008);
          spinner.add(im);
          disposables.push(ig);
        }
        // dark inner liner + polished outer rail
        {
          const lg = new THREE.TorusGeometry(d.R - d.width / 2 + 0.006, 0.007, 6, 160);
          const lm = new THREE.Mesh(lg, M.steel);
          spinner.add(lm);
          disposables.push(lg);
        }

        // knurled grip section on the outer cylindrical face
        {
          const [a0, a1] = d.knurl;
          const n = Math.round(((a1 - a0) * d.R) / 0.0165);
          const kg = new THREE.BoxGeometry(0.022, 0.0125, d.height * 0.64);
          const km = new THREE.InstancedMesh(kg, M.steel, n);
          km.frustumCulled = false;
          const rr = d.R + d.width / 2 + 0.003;
          for (let i = 0; i < n; i++) {
            const a = a0 + ((a1 - a0) * i) / Math.max(1, n - 1);
            _dummy.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0);
            _dummy.rotation.set(0, 0, a);
            _dummy.updateMatrix();
            km.setMatrixAt(i, _dummy.matrix);
          }
          km.instanceMatrix.needsUpdate = true;
          spinner.add(km);
          disposables.push(kg);
        }

        // clamps + optional sensor pod
        const W = d.width + 0.1;
        const Hh = 0.155;
        const Dd = d.height + 0.075;
        const bodyGeo = new RoundedBoxGeometry(W, Hh, Dd, 3, 0.014);
        const capGeo = new RoundedBoxGeometry(0.03, 0.1, Dd * 0.72, 2, 0.008);
        const innerGeo = new RoundedBoxGeometry(0.026, 0.11, Dd * 0.8, 2, 0.007);
        const ledGeo = new THREE.BoxGeometry(0.008, 0.042, 0.012);
        const podCylGeo = new THREE.CylinderGeometry(0.038, 0.045, 0.075, 24);
        podCylGeo.rotateZ(-Math.PI / 2);
        const podRingGeo = new THREE.TorusGeometry(0.038, 0.006, 6, 32);
        podRingGeo.rotateY(Math.PI / 2);
        const podLedGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.007, 24);
        podLedGeo.rotateZ(-Math.PI / 2);
        disposables.push(bodyGeo, capGeo, innerGeo, ledGeo, podCylGeo, podRingGeo, podLedGeo);

        d.clamps.forEach((ca, ci) => {
          const cg = new THREE.Group();
          cg.position.set(Math.cos(ca) * d.R, Math.sin(ca) * d.R, 0);
          cg.rotation.z = ca;
          cg.add(new THREE.Mesh(bodyGeo, M.titaniumDark));
          const cap = new THREE.Mesh(capGeo, d.inlay === M.gold ? M.copper : M.gold);
          cap.position.x = W / 2 + 0.007;
          cg.add(cap);
          const inner = new THREE.Mesh(innerGeo, M.titanium);
          inner.position.x = -W / 2 - 0.004;
          cg.add(inner);
          for (const sz of [1, -1]) {
            for (const sx of [-W * 0.24, W * 0.24]) {
              const b = new THREE.Mesh(hexBoltGeoZ, M.steel);
              b.position.set(sx, 0, sz * (Dd / 2 + 0.004));
              cg.add(b);
            }
          }
          const led = new THREE.Mesh(ledGeo, emitMat);
          led.position.x = W / 2 + 0.023;
          cg.add(led);

          if (ci === d.pod) {
            const pc = new THREE.Mesh(podCylGeo, M.brass);
            pc.position.x = W / 2 + 0.05;
            cg.add(pc);
            const pr = new THREE.Mesh(podRingGeo, M.gold);
            pr.position.x = W / 2 + 0.088;
            cg.add(pr);
            const pl = new THREE.Mesh(podLedGeo, tealLedMat);
            pl.position.x = W / 2 + 0.09;
            cg.add(pl);
          }
          spinner.add(cg);
        });

        gyro.push({ pivot, spinner, baseQ, speed: d.speed, phase: d.phase, wob: 0.045 + gyro.length * 0.015 });
      }
    }

    // ---- Huge faint orbit arcs + travelling bead ------------------------
    const arcs = [];
    {
      const addArc = (o) => {
        const pivot = new THREE.Group();
        const n = new THREE.Vector3(...o.normal).normalize();
        pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        hero.add(pivot);
        const geo = new THREE.TorusGeometry(o.R, o.tube, 5, 360, o.arc, 0, TAU);
        const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const uu = uv().x;
        const fade = smoothstep(0.0, 0.09, uu).mul(float(1).sub(smoothstep(0.87, 1.0, uu)));
        let alpha = fade;
        if (o.dash) alpha = alpha.mul(smoothstep(0.32, 0.55, fract(uu.mul(64.0).sub(u.uTime.mul(0.014)))));
        mat.colorNode = color(o.tint || '#ffb47c');
        // keep the left headline zone calm: orbit lines dissolve as they pass behind the type
        const leftFade = mix(float(1.0), float(0.08).add(float(0.92).mul(smoothstep(0.44, 0.63, screenUV.x))), u.uVeilAmt);
        mat.opacityNode = alpha.mul(u.uArcGain).mul(o.opacity).mul(leftFade);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.z = o.theta;
        mesh.renderOrder = 3;
        pivot.add(mesh);
        disposables.push(geo, mat);
        arcs.push({ pivot });
        return { pivot, mesh };
      };
      addArc({ R: 2.42, tube: 0.0065, arc: 5.3, theta: 2.2, normal: [-0.2, 0.93, 0.3], opacity: 0.4 });
      addArc({ R: 2.76, tube: 0.0048, arc: 4.2, theta: 0.7, normal: [-0.48, 0.72, 0.5], opacity: 0.26, dash: true, tint: '#ffc79a' });

      // travelling bead on the main arc
      const beadPivot = new THREE.Group();
      const n = new THREE.Vector3(-0.2, 0.93, 0.3).normalize();
      beadPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      hero.add(beadPivot);
      const beadGeo = new THREE.SphereGeometry(0.024, 14, 10);
      const beadMat = new THREE.MeshBasicNodeMaterial();
      beadMat.colorNode = color('#ffe7c2').mul(4.6);
      const bead = new THREE.Mesh(beadGeo, beadMat);
      const beadHalo = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
      beadHalo.material.colorNode = color('#ff8a4c').mul(2.0);
      bead.add(beadHalo);
      beadPivot.add(bead);
      disposables.push(beadGeo, beadMat, beadHalo.geometry, beadHalo.material);
      arcs.bead = { pivot: beadPivot, mesh: bead, R: 2.42, theta: 2.2, arc: 5.3 };
    }

    // ---- Orbital dust (instanced sprites, TSL animated) ------------------
    function createDust({ count, seed, kind }) {
      const rnd = mulberry32(seed);
      const orbit = new Float32Array(count * 4);
      const props = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        let r, a0, y, sp, size, bright, hue;
        if (kind === 'ring') {
          r = 1.74 + Math.pow(rnd(), 0.8) * 0.9;
          a0 = rnd() * TAU;
          y = (rnd() - 0.5) * 0.085;
          sp = 0.05 + rnd() * 0.035;
          size = 1.6 + Math.pow(rnd(), 2.2) * 4.0;
          bright = 0.22 + rnd() * 0.55;
          hue = rnd() < 0.16 ? 1.0 : rnd() * 0.25;
        } else {
          r = 0.86 + Math.pow(rnd(), 0.72) * 2.3;
          a0 = rnd() * TAU;
          y = (rnd() - 0.5) * (0.32 + (r - 0.86) * 0.3);
          sp = (0.05 + rnd() * 0.07) * (rnd() < 0.1 ? -1 : 1);
          size = rnd() < 0.86 ? 1.6 + Math.pow(rnd(), 2.2) * 3.2 : 6 + rnd() * 8;
          bright = 0.14 + Math.pow(rnd(), 1.6) * 0.56;
          hue = rnd() < 0.16 ? 1.0 : rnd() * 0.25;
        }
        orbit[i * 4] = r;
        orbit[i * 4 + 1] = a0;
        orbit[i * 4 + 2] = y;
        orbit[i * 4 + 3] = sp;
        props[i * 4] = size;
        props[i * 4 + 1] = bright;
        props[i * 4 + 2] = rnd() * TAU;
        props[i * 4 + 3] = hue;
      }

      const mat = new THREE.PointsNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: false,
      });
      const aOrbit = instancedBufferAttribute(new THREE.InstancedBufferAttribute(orbit, 4));
      const aProps = instancedBufferAttribute(new THREE.InstancedBufferAttribute(props, 4));

      const ang = aOrbit.y.add(u.uTime.mul(aOrbit.w));
      const rr = aOrbit.x.mul(u.uWave.mul(u.uWaveAmp.mul(0.11)).add(1.0));
      const px = cos(ang).mul(rr);
      const pz = sin(ang).mul(rr);
      const py = aOrbit.z.add(sin(u.uTime.mul(0.25).add(aProps.z)).mul(0.032));
      mat.positionNode = vec3(px, py, pz);
      const sz = aProps.x.mul(u.uDustSize);
      mat.sizeNode = vec2(sz, sz);
      mat.colorNode = mix(color('#ffc28a'), color('#9be8df'), smoothstep(0.82, 1.0, aProps.w));
      const dmask = float(1).sub(smoothstep(0.04, 0.5, uv().sub(0.5).length()));
      const tw = float(0.72).add(float(0.28).mul(sin(u.uTime.mul(float(0.5).add(aProps.z.mul(0.9))).add(aProps.z.mul(7.0)))));
      const dLeftFade = mix(float(1.0), float(0.18).add(float(0.82).mul(smoothstep(0.4, 0.62, screenUV.x))), u.uVeilAmt);
      mat.opacityNode = dmask.mul(tw).mul(aProps.y).mul(u.uDustGain).mul(0.62).mul(dLeftFade);

      const sprite = new THREE.Sprite(mat);
      sprite.count = count;
      sprite.frustumCulled = false;
      sprite.renderOrder = 6;
      disposables.push(mat);
      return sprite;
    }

    {
      const ambientDust = createDust({ count: 420, seed: 4711, kind: 'ambient' });
      hero.add(ambientDust);

      const ringPivot = new THREE.Group();
      ringPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.24, 0.93, 0.28).normalize());
      ringPivot.rotation.z = 0.7;
      ringPivot.add(createDust({ count: 260, seed: 9017, kind: 'ring' }));
      hero.add(ringPivot);
    }

    // ---- Flare billboards (camera-facing, added to scene) ---------------
    const flareGroup = new THREE.Group();
    scene.add(flareGroup);
    const quadGeo = new THREE.PlaneGeometry(1, 1);
    disposables.push(quadGeo);

    // main corona + anamorphic streak
    {
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      mat.colorNode = Fn(() => {
        const p = uv().sub(0.5).mul(2.0);
        const r2 = dot(p, p);
        const r = r2.sqrt();
        // radial window: guarantees the additive quad reaches exactly zero before its bbox edge
        const win = float(1.0).sub(smoothstep(0.6, 0.96, r));
        const halo = exp(r2.mul(-13.0)).mul(0.3).add(exp(r2.mul(-3.4)).mul(0.085));
        const streak = exp(p.x.mul(p.x).mul(-2.1)).mul(exp(p.y.mul(p.y).mul(-170.0))).mul(0.42);
        const streak2 = exp(p.x.mul(p.x).mul(-4.6)).mul(exp(p.y.mul(p.y).mul(-900.0))).mul(0.52);
        const vstreak = exp(p.x.mul(p.x).mul(-230.0)).mul(exp(p.y.mul(p.y).mul(-5.2))).mul(0.075);
        const ang = atan(p.y, p.x);
        const rayPat = pow(sin(ang.mul(13.0).add(sin(ang.mul(5.0).add(u.uTime.mul(0.13))).mul(1.5))).mul(0.5).add(0.5), 4.0);
        const rays = rayPat.mul(exp(r2.mul(-4.6))).mul(smoothstep(0.02, 0.14, r)).mul(0.055);
        const warmthAmt = float(1.0).sub(smoothstep(0.0, 0.58, r));
        const warm = mix(color('#ff8a4c'), color('#fff1d8'), warmthAmt);
        const base = warm.mul(halo.add(streak).add(streak2).add(vstreak));
        const raysCol = color('#ffd2a0').mul(rays);
        // Idle: essentially off (bloom + plasma + corona carry the glow, no rectangular veil).
        // Ignite: a brief, windowed anamorphic flare bursts out and settles back to zero.
        const gain = float(0.06).add(u.uIgnite.mul(2.3)).add(u.uFlash.mul(1.6));
        return base.add(raysCol).mul(gain).mul(u.uFlareBase).mul(win);
      })();
      const mesh = new THREE.Mesh(quadGeo, mat);
      mesh.scale.set(5.8, 5.8, 1);
      mesh.renderOrder = 40;
      mesh.frustumCulled = false;
      flareGroup.add(mesh);
      disposables.push(mat);
      arcs.flare = mesh;
    }

    // shockwave ring (ignite only)
    {
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      mat.colorNode = Fn(() => {
        const p = uv().sub(0.5).mul(2.0);
        const r = dot(p, p).sqrt();
        const ringR = mix(0.13, 0.9, u.uWave);
        const dd = r.sub(ringR);
        const ring = exp(dd.mul(dd).mul(-850.0)).add(exp(dd.mul(dd).mul(-80.0)).mul(0.22));
        const warm = mix(color('#ffb260'), color('#fff3da'), exp(dd.mul(dd).mul(-3000.0)));
        return warm.mul(ring).mul(u.uWaveAmp).mul(2.2);
      })();
      const mesh = new THREE.Mesh(quadGeo, mat);
      mesh.scale.set(7.4, 7.4, 1);
      mesh.renderOrder = 39;
      mesh.frustumCulled = false;
      flareGroup.add(mesh);
      disposables.push(mat);
      arcs.wave = mesh;
    }

    // ---- Backdrop (screen-space shader) ---------------------------------
    scene.backgroundNode = buildBackdrop(u);

    // ---- Post: bloom ----------------------------------------------------
    window.__heroStage = 'pipeline';
    pipeline = new THREE.RenderPipeline(renderer);
    const passNode = pass(scene, camera);
    const sceneColor = passNode.getTextureNode('output');
    bloomPass = bloom(sceneColor, 0.3, 0.56, 0.9);
    bloomPass.smoothWidth.value = 0.2;
    bloomPass.setResolutionScale(0.5);
    pipeline.outputNode = sceneColor.add(bloomPass);
    pipeline.outputColorTransform = true;

    // ----------------------------------------------------------------
    // Framing / resize
    // ----------------------------------------------------------------
    const host = canvas.parentElement || canvas;

    function updateFraming(w, h) {
      const aspect = Math.max(0.2, w / h);
      view.w = w;
      view.h = h;
      view.aspect = aspect;

      const t = ss(0.72, 1.08, aspect);
      const fhMobile = Math.min(0.5, 0.86 * aspect);
      const fh = lerp(fhMobile, 0.59, t);
      const sx = lerp(0.5, 0.65, t);
      const sy = lerp(0.325, 0.47, t);
      const Vh = (2 * FRAME_R) / fh;
      const D = Vh / (2 * Math.tan((FOV * Math.PI) / 360));
      const camY = lerp(0.26, 0.42, t);

      view.fh = fh;
      view.Vh = Vh;
      view.D = D;
      view.sx = sx;
      view.sy = sy;
      view.camY = camY;
      view.aspect = aspect;

      camera.fov = FOV;
      camera.aspect = aspect;
      camera.near = 0.1;
      camera.far = 90;
      camera.position.set(0, camY, D);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      // solve world offset so that the artifact centre lands on (sx, sy)
      let ox = (sx - 0.5) * Vh * aspect;
      let oy = (0.5 - sy) * Vh;
      const tnx = sx * 2 - 1;
      const tny = 1 - sy * 2;
      for (let i = 0; i < 5; i++) {
        tmpV.set(ox, oy, 0).project(camera);
        ox += (tnx - tmpV.x) * Vh * aspect * 0.5;
        oy += (tny - tmpV.y) * Vh * 0.5;
      }
      view.ox = ox;
      view.oy = oy;

      u.uAspect.value = aspect;
      u.uVeilAmt.value = t;
      u.uVeilX.value.set(0.3, 0.62);

      // planet limb in aspect-corrected, y-up screen units (x: 0..aspect, y: 0..1).
      // Desktop: a huge dark world whose limb sweeps from top-centre down to the right edge.
      const pcx = sx * aspect + lerp(0.55, 0.56, t);
      const pcy = lerp(1.02, 1.13, t);
      u.uPlanetC.value.set(pcx, pcy);
      u.uPlanetR.value = lerp(0.46, 0.68, t);
      u.uDustSize.value = (h / 900) * (fh / 0.6) * (w < 760 ? 0.86 : 1.0);
    }

    function resize() {
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || window.innerWidth));
      const h = Math.max(1, Math.round(rect.height || window.innerHeight));
      const isMobile = w < 760;
      const maxDpr = isMobile ? 1.25 : 1.5;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
      updateFraming(w, h);
      dirty = true;
    }

    resize();
    window.__heroStage = 'resized';
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(host);

    // ----------------------------------------------------------------
    // Animation loop
    // ----------------------------------------------------------------
    const smooth = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    function computeIgnite(now) {
      const e = (now - igniteStart) / 2200;
      let ign = 0;
      let flash = 0;
      let wave = 0;
      let waveAmp = 0;
      igniteActive = e >= 0 && e < 1;
      if (igniteActive) {
        const attack = smooth(0, 0.06, e);
        const tail = 1 - smooth(0.08, 1, e);
        ign = attack * Math.pow(tail, 1.5);
        flash = smooth(0, 0.032, e) * (1 - smooth(0.04, 0.3, e));
        wave = smooth(0.02, 0.62, e);
        waveAmp = attack * (1 - smooth(0.42, 0.95, e));
      } else if (e >= 1 && igniteResolve) {
        const r = igniteResolve;
        igniteResolve = null;
        ignitePromise = null;
        r();
      }
      return { ign, flash, wave, waveAmp };
    }

    function applyState(now, dt) {
      const age = (now - bootTime) / 1000;
      const motion = reducedMotion ? 0.03 : 1;
      elapsed += dt * motion;
      u.uTime.value = elapsed;

      const intro = ss(0.05, 1.8, age);
      u.uIntro.value = intro;
      if (intro >= 0.999) introDone = true;

      // pointer
      if (reducedMotion) {
        ptr.x = ptr.tx;
        ptr.y = ptr.ty;
        scrollCur = scrollTarget;
      } else {
        const pe = 1 - Math.exp(-dt * 3.2);
        ptr.x += (ptr.tx - ptr.x) * pe;
        ptr.y += (ptr.ty - ptr.y) * pe;
        scrollCur += (scrollTarget - scrollCur) * (1 - Math.exp(-dt * 5.0));
      }
      const pe = reducedMotion ? 0.25 : 1;
      const sc = scrollCur;

      // camera parallax (rotate + drift around the look target)
      camera.position.set(ptr.x * 0.34 * pe, view.camY - ptr.y * 0.24 * pe, view.D);
      camera.lookAt(0, 0, 0);

      // scroll: drift up & away, lean a little
      const rise = view.Vh * 0.085;
      root.position.set(view.ox, view.oy + rise * sc, -sc * 0.55);
      root.scale.setScalar(1 - 0.06 * sc);
      root.rotation.set(-ptr.y * 0.07 * pe + sc * 0.06, ptr.x * 0.12 * pe - sc * 0.1, 0);

      const ig = computeIgnite(now);
      const ign = ig.ign;
      const flash = ig.flash;
      u.uIgnite.value = ign;
      u.uFlash.value = flash;
      u.uWave.value = ig.wave;
      u.uWaveAmp.value = ig.waveAmp;

      // breathing plasma
      const breath = 1 + 0.055 * Math.sin(elapsed * 0.7) + 0.025 * Math.sin(elapsed * 1.8 + 1.2);
      const introCore = 0.25 + 0.75 * intro;
      u.uCoreIntensity.value = 1.5 * introCore * (1 - 0.48 * sc) * breath * (1 + 0.85 * ign + 0.55 * flash);
      u.uHot.value = clamp(0.32 * ign + 0.72 * flash, 0, 1);
      u.uEmit.value = (0.85 + 0.22 * Math.sin(elapsed * 1.3 + 0.4)) * introCore * (1 - 0.5 * sc) * (1 + 1.9 * ign + 1.0 * flash);
      u.uDustGain.value = introCore * (1 - 0.55 * sc) * (1 + 0.85 * ign + 0.5 * flash + ig.waveAmp * 0.7);
      u.uGlow.value = introCore * (1 - 0.45 * sc) * (1 + 0.7 * ign + 0.5 * flash);
      u.uArcGain.value = introCore * (1 - 0.55 * sc) * (1 + 0.6 * ign);
      u.uPlanetAmt.value = (0.35 + 0.65 * intro) * (1 - 0.4 * sc) * (1 + 0.5 * ign);
      u.uFlareBase.value = 0.55 + 0.45 * intro;

      hero.scale.setScalar(1 + 0.024 * ign + 0.016 * flash);

      // lattice hoops
      for (const lr of latticeRings) {
        lr.spinner.rotation.z = lr.phase + elapsed * lr.speed + flash * 0.28 + ign * 0.18;
        _e.set(Math.sin(elapsed * 0.13 + lr.phase) * lr.wobble, Math.cos(elapsed * 0.1 + lr.phase) * lr.wobble, 0);
        _q.setFromEuler(_e);
        lr.pivot.quaternion.copy(_q);
      }

      // gyro rings: weighted precession + spin; ignition flares them outward
      for (let i = 0; i < gyro.length; i++) {
        const g = gyro[i];
        const pulse = ign * 0.85 + flash * 0.55;
        g.spinner.rotation.z = g.phase + elapsed * g.speed + pulse * (0.22 + i * 0.05) * (i === 1 ? -1 : 1);
        const amp = g.wob * (1 + 0.8 * flash);
        _e.set(Math.sin(elapsed * 0.071 + g.phase * 1.7) * amp, Math.cos(elapsed * 0.053 + g.phase) * amp * 0.8, 0);
        _q.setFromEuler(_e);
        g.pivot.quaternion.copy(g.baseQ).multiply(_q);
        const s = 1 + 0.05 * pulse;
        g.pivot.scale.setScalar(s);
      }

      // travelling bead on the great arc
      {
        const b = arcs.bead;
        const ang = 2.05 + elapsed * 0.055 + ign * 0.35;
        const rr = b.R + 0.0;
        b.mesh.position.set(Math.cos(ang + b.theta) * rr, Math.sin(ang + b.theta) * rr, 0);
        const bs = 1 + 0.5 * ign + 0.3 * flash;
        b.mesh.scale.setScalar(bs);
      }

      // flare follows the core and faces the camera
      root.getWorldPosition(_p);
      flareGroup.position.copy(_p);
      flareGroup.quaternion.copy(camera.quaternion);
      flareGroup.scale.setScalar(1 + 0.1 * ign);
      // The anamorphic flare + shockwave quad only exist during the ignite burst.
      // At rest the additive billboard is not drawn at all (clean, seam-free backdrop).
      arcs.flare.visible = ign > 0.002 || flash > 0.002;
      arcs.wave.visible = ig.waveAmp > 0.002;

      // lights respond to plasma
      const coreBoost = introCore * (1 - 0.5 * sc) * breath * (1 + 1.9 * ign + 1.2 * flash);
      coreLight.intensity = LIGHT_BASE.core * coreBoost;
      coreLight.position.set(root.position.x, root.position.y + 0.05, root.position.z + 0.12);
      keyLight.intensity = LIGHT_BASE.key * (0.55 + 0.45 * intro) * (1 - 0.35 * sc);
      rimLight.intensity = LIGHT_BASE.rim * (0.55 + 0.45 * intro) * (1 - 0.3 * sc) * (1 + 0.35 * flash);
      backLight.intensity = LIGHT_BASE.back * (0.55 + 0.45 * intro) * (1 - 0.35 * sc);
      fillLight.intensity = LIGHT_BASE.fill * (0.55 + 0.45 * intro);

      // camera lens punch
      const fovNow = FOV - 1.15 * flash;
      if (Math.abs(camera.fov - fovNow) > 0.002) {
        camera.fov = fovNow;
        camera.updateProjectionMatrix();
      }

      // backdrop glow follows the projected core
      tmpV.set(root.position.x, root.position.y, root.position.z).project(camera);
      u.uObjUV.value.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5);
      camera.updateMatrixWorld();
    }

    function draw(now) {
      if (!running) return;
      raf = 0;
      const nowMs = now || performance.now();
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastNow) / 1000));
      lastNow = nowMs;

      // Ignite is always evaluated so promises settle & reduced-motion can respond.
      const ig = computeIgnite(nowMs);
      const reducedIdle = reducedMotion && !ig.ign && !ig.flash && introDone && !dirty;
      if (reducedIdle) {
        raf = requestAnimationFrame(draw);
        return;
      }

      try {
        applyState(nowMs, dt);
        pipeline.render();
        stats.frameMs = stats.frameMs ? stats.frameMs * 0.9 + dt * 1000 * 0.1 : dt * 1000;
        stats.fps = stats.frameMs > 0 ? 1000 / stats.frameMs : 0;
      } catch (err) {
        console.error('[hero] render error', err);
        state.error = String(err && err.message ? err.message : err);
        try {
          document.body.dataset.ready = 'error';
        } catch {}
        running = false;
        readyResolve?.();
        return;
      }
      dirty = false;
      firstFrameDrawn = true;

      if (!readyDone) {
        readyDone = true;
        const finish = () => {
          if (readyResolve) {
            readyResolve();
            readyResolve = null;
          }
          try {
            options.onReady?.();
          } catch (e) {
            console.warn('[hero] onReady', e);
          }
        };
        setTimeout(finish, 90);
      }
      raf = requestAnimationFrame(draw);
    }

    function syncRunning() {
      const should = wantVisible && inView && docVisible && !disposed && !state.error;
      if (should && !running) {
        running = true;
        lastNow = performance.now();
        if (!raf) raf = requestAnimationFrame(draw);
      } else if (!should && running) {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    onVisibility = () => {
      docVisible = !document.hidden;
      syncRunning();
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const e = entries[entries.length - 1];
          if (!e) return;
          inView = e.isIntersecting || e.intersectionRatio > 0;
          syncRunning();
        },
        { threshold: 0.01, rootMargin: '40px 0px 40px 0px' }
      );
      intersectionObserver.observe(canvas);
    }

    // ----------------------------------------------------------------
    // Public API
    // ----------------------------------------------------------------
    bootTime = performance.now();
    lastNow = bootTime;
    reportBackend(backend);
    syncRunning();
    window.__heroStage = 'running';

    function ignite() {
      if (disposed || state.error) return Promise.resolve();
      igniteStart = performance.now();
      dirty = true;
      if (igniteResolve) {
        const prev = igniteResolve;
        igniteResolve = null;
        prev();
      }
      ignitePromise = new Promise((res) => {
        igniteResolve = res;
      });
      syncRunning();
      return ignitePromise;
    }

    const api = {
      backend,
      ready,
      error: null,
      isReducedMotion: reducedMotion,

      setScroll(p) {
        scrollTarget = clamp(Number(p) || 0, 0, 1);
        dirty = true;
      },
      setPointer(nx, ny) {
        ptr.tx = clamp(Number(nx) || 0, -1, 1);
        ptr.ty = clamp(Number(ny) || 0, -1, 1);
        dirty = true;
      },
      ignite,
      setVisible(v) {
        wantVisible = !!v;
        syncRunning();
        if (wantVisible) dirty = true;
      },
      getStats() {
        return {
          backend,
          fps: stats.fps,
          frameMs: stats.frameMs,
          triangles: renderer.info?.render?.triangles ?? 0,
          calls: renderer.info?.render?.drawCalls ?? 0,
          reducedMotion,
          running,
          elapsed,
        };
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        try {
          resizeObserver?.disconnect();
          intersectionObserver?.disconnect();
          if (onVisibility) document.removeEventListener('visibilitychange', onVisibility);
        } catch {}
        if (igniteResolve) {
          const r = igniteResolve;
          igniteResolve = null;
          r();
        }
        try {
          scene.traverse((o) => {
            if (o.geometry) o.geometry.dispose?.();
            const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
            for (const m of ms) m.dispose?.();
          });
          for (const t of textures) t.dispose?.();
          for (const d of disposables) d.dispose?.();
          envTarget?.dispose?.();
          pipeline?.dispose?.();
          renderer.dispose?.();
        } catch (e) {
          console.warn('[hero] dispose', e);
        }
      },
    };

    // Debug handles (dev page & the lead's QA). Not part of the contract.
    api.debug = { renderer, scene, camera, root, hero, core, uniforms: u, bloomPass, light: coreLight, view, flareGroup, arcs, plasma, plasmaMat };
    window.__hero = api.debug;

    return api;
  } catch (err) {
    try {
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      if (onVisibility) document.removeEventListener('visibilitychange', onVisibility);
      if (raf) cancelAnimationFrame(raf);
      pipeline?.dispose?.();
      renderer?.dispose?.();
    } catch {}
    return fail(err, 'build');
  }
}

/* FPS bookkeeping used by getStats (module-level, harmless across instances). */
const stats = { fps: 0, frameMs: 0 };
