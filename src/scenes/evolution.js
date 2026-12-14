/**
 * AETHER — Evolution scene / "The Long Arc".
 *
 * One continuous, scroll-driven transformation of the Helios Core across
 * seven epochs, 2047 → 2189. Built with Three.js WebGPU + TSL, rendered
 * through a RenderPipeline with restrained bloom and an in-scene
 * legibility mask so the editorial copy on the left stays crisp.
 *
 * Public API (see BRIEF §5C):
 *   const scene = await createEvolutionScene(canvas, { reducedMotion, onBackend, onReady });
 *   scene.setProgress(p)   // 0..1
 *   scene.setPointer(nx, ny) // -1..1
 *   scene.setVisible(bool)
 *   scene.dispose()
 *   scene.backend, scene.ready
 */

import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGPU } from '../lib/gpu.js';

// ---------------------------------------------------------------------------
// constants + tiny math helpers
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const FOV = 32;
const BASE_DIST = 12.2;
const HALO_RADIUS = 3.12;
const STAGE_COUNT = 7;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const pulse = (p, a, b, c, d) => ss(a, b, p) * (1 - ss(c, d, p));
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);

// The integrated page switches its stage copy on `floor(p * 7)` (seven equal
// windows, centred at (i + 0.5) / 7). Internally the acts peak at i / 6
// (0 … 1). These knots re-time lead progress → act progress so every act
// peaks in the middle of its copy window while p = 0 and p = 1 remain the
// pure seed and pure dawn states.
const LEAD_KNOTS = [0, 1 / 14, 3 / 14, 5 / 14, 7 / 14, 9 / 14, 11 / 14, 13 / 14, 1];
const ACT_KNOTS = [0, 0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1, 1];
// direction of travel for the 2112 crossing (screen-space: back and down, so
// the tail leaves the frame at the bottom without crossing the copy column)
const WAKE_DIR = new THREE.Vector3(-0.5, -0.82, -0.3).normalize();
function leadToAct(p) {
  for (let i = 0; i < LEAD_KNOTS.length - 1; i++) {
    if (p <= LEAD_KNOTS[i + 1]) {
      const t = (p - LEAD_KNOTS[i]) / (LEAD_KNOTS[i + 1] - LEAD_KNOTS[i]);
      return ACT_KNOTS[i] + (ACT_KNOTS[i + 1] - ACT_KNOTS[i]) * t;
    }
  }
  return 1;
}

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r) {
  // Box–Muller-ish (sum of uniforms is plenty for dust scatter)
  return (r() + r() + r() + r() - 2) * 0.85;
}

// ---------------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------------

function mergeGeos(geos) {
  if (!geos.length) return new THREE.BufferGeometry();
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) throw new Error('evolution: mergeGeometries returned null');
  return merged;
}

function transformGeo(geo, matrix) {
  geo.applyMatrix4(matrix);
  return geo;
}

function boxAt(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
}

/** Flat ring of tick marks in the XY plane. */
function tickRingGeo(radius, count, opts = {}) {
  const {
    majorEvery = 6,
    tickLen = 0.06,
    majorLen = 0.125,
    width = 0.012,
    depth = 0.012,
    start = 0,
    arc = TAU,
    radialOffset = 0,
  } = opts;
  const geos = [];
  for (let i = 0; i < count; i++) {
    const a = start + (i / count) * arc;
    const major = majorEvery > 0 && i % majorEvery === 0;
    const len = major ? majorLen : tickLen;
    const g = new THREE.BoxGeometry(len, width, depth);
    g.rotateZ(a);
    g.translate(Math.cos(a) * (radius + radialOffset), Math.sin(a) * (radius + radialOffset), 0);
    geos.push(g);
  }
  return mergeGeos(geos);
}

/** Dashed ring in the XY plane, built from short torus arcs. */
function dashRingGeo(radius, count, fill = 0.42, tube = 0.005, start = 0) {
  const geos = [];
  const step = TAU / count;
  const arc = step * fill;
  for (let i = 0; i < count; i++) {
    const g = new THREE.TorusGeometry(radius, tube, 4, Math.max(2, Math.ceil(arc * 30)), arc);
    g.rotateZ(start + i * step);
    geos.push(g);
  }
  return mergeGeos(geos);
}

/** Thin cylinder between two points. */
function strutGeo(a, b, radius, radial = 5) {
  const delta = b.clone().sub(a);
  const len = delta.length();
  const g = new THREE.CylinderGeometry(radius, radius, len, radial, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  return g.applyMatrix4(m);
}

/** Torus arc: in XY plane, starting at +X, sweeping CCW. */
function torusGeo(radius, tube, arc = TAU, radial = 8, tubular = null) {
  const tubularSegments = tubular ?? Math.max(10, Math.ceil(180 * (arc / TAU)));
  return new THREE.TorusGeometry(radius, tube, radial, tubularSegments, arc);
}

// ---------------------------------------------------------------------------
// procedural additive billboard shaders (no textures — TSL only)
// ---------------------------------------------------------------------------

/**
 * kinds: 'glow' | 'ring' | 'streak' | 'rays' | 'bokeh'
 * Returns { mat, uIntensity }. rgb is pre-multiplied by falloff, alpha = 1,
 * additive blending => predictable HDR accumulation.
 */
function additiveQuadMaterial(hex, kind = 'glow') {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const p = TSL.uv().sub(0.5).mul(2.0);
  const r = TSL.length(p);
  let a;

  if (kind === 'glow') {
    a = TSL.exp(r.mul(r).mul(-5.4)).mul(TSL.smoothstep(1.0, 0.82, r));
  } else if (kind === 'glow-soft') {
    a = TSL.exp(r.mul(r).mul(-2.6)).mul(TSL.smoothstep(1.0, 0.68, r));
  } else if (kind === 'ring') {
    const d = r.sub(0.63);
    a = TSL.exp(d.mul(d).mul(-62.0))
      .add(TSL.exp(d.mul(d).mul(-9.0)).mul(0.26))
      .mul(TSL.smoothstep(1.0, 0.84, r));
  } else if (kind === 'streak') {
    const ax = TSL.abs(p.x);
    const ay = TSL.abs(p.y);
    const long = TSL.pow(TSL.max(TSL.float(0.0), TSL.float(1.0).sub(ax)), 2.8);
    a = long.mul(TSL.exp(ay.mul(ay).mul(-24.0)));
    a = a.add(TSL.exp(ay.mul(ay).mul(-85.0)).mul(long.pow(2.0)).mul(0.55));
  } else if (kind === 'rays') {
    const ang = TSL.mx_atan2(p.y, p.x);
    const rays = TSL.pow(TSL.max(TSL.float(0.0), TSL.cos(ang.mul(7.0).add(0.4))), 28.0).mul(0.85)
      .add(TSL.pow(TSL.max(TSL.float(0.0), TSL.cos(ang.mul(11.0).add(1.7))), 38.0).mul(0.55))
      .add(TSL.pow(TSL.max(TSL.float(0.0), TSL.cos(ang.mul(5.0).add(2.6))), 16.0).mul(0.45));
    a = rays.mul(TSL.pow(TSL.float(1.0).sub(r), 2.4)).mul(TSL.smoothstep(0.03, 0.18, r).mul(0.78).add(0.22));
  } else {
    a = TSL.exp(r.mul(r).mul(-4.0)).mul(TSL.smoothstep(1.0, 0.8, r));
  }

  const uIntensity = TSL.uniform(0.0);
  mat.colorNode = TSL.color(hex).mul(a).mul(uIntensity);
  return { mat, uIntensity };
}

function makeQuad(hex, kind, sx, sy, opts = {}) {
  const { depthTest = true, renderOrder = 0 } = opts;
  const { mat, uIntensity } = additiveQuadMaterial(hex, kind);
  mat.depthTest = depthTest;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.scale.set(sx, sy, 1);
  mesh.renderOrder = renderOrder;
  mesh.frustumCulled = false;
  return { mesh, mat, uIntensity };
}

// ---------------------------------------------------------------------------
// environment: dark studio with warm + ion-teal strips for metal reflections
// ---------------------------------------------------------------------------

function buildEnvTexture(renderer) {
  const envScene = new THREE.Scene();

  const panel = (w, h, pos, rgb) => {
    const c = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.012, 0.016, 0.024), side: THREE.BackSide })
  );
  envScene.add(dome);

  panel(28, 14, [20, 8, 14], [2.6, 1.25, 0.5]);      // big warm softbox (front-right)
  panel(12, 22, [14, 3, 18], [4.2, 1.55, 0.62]);     // warm vertical strip
  panel(20, 22, [-22, 5, -6], [0.22, 0.72, 0.82]);   // teal panel (back-left)
  panel(5, 24, [-12, 6, 12], [0.35, 1.1, 1.15]);     // teal strip (front-left)
  panel(30, 10, [0, 24, 6], [0.85, 0.78, 0.68]);     // soft top
  panel(18, 8, [6, -14, 10], [0.8, 0.3, 0.09]);      // warm bounce from below
  panel(4, 12, [5, 4, -16], [1.4, 1.25, 1.05]);      // cool back pin

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.05);
  pmrem.dispose();
  envScene.traverse((o) => {
    o.geometry?.dispose?.();
    o.material?.dispose?.();
  });
  return rt.texture;
}

// ---------------------------------------------------------------------------
// GPU-instanced halo sprites: orbital relays, dust, harvesting swarm
// ---------------------------------------------------------------------------

/**
 * A single-draw-call cloud of glowing points orbiting in the XY plane of
 * whatever group you add the mesh to (tilt the group for 3D orbits).
 * Per-instance: radius, start angle, angular speed, size (+ z offset, phase).
 */
function makeOrbitSprites(uT, opts = {}) {
  const {
    count = 80,
    rMin = 2.0, rMax = 3.0, radialPow = 1,
    sMin = 0.035, sMax = 0.1, sizePow = 2.4,
    speed = 0.15, speedJitter = 0.05,
    radialWobble = 0.0, zJitter = 0.0, phase = 0,
    rngSeed = 1, tints = [{ hex: '#ffe1bc', w: 1 }], brightness = 2.0,
    twinkle = 0.22,
  } = opts;

  const rr = rng(rngSeed);
  const seed = new Float32Array(count * 4);
  const extra = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = tints.map((t) => ({ c: new THREE.Color(t.hex), w: t.w }));
  const totalW = palette.reduce((a, b) => a + b.w, 0);

  for (let i = 0; i < count; i++) {
    const rad = rMin + Math.pow(rr(), radialPow) * (rMax - rMin);
    const a0 = rr() * TAU + phase;
    const w = speed + (rr() * 2 - 1) * speedJitter;
    const sz = sMin + Math.pow(rr(), sizePow) * (sMax - sMin);
    seed[i * 4] = rad;
    seed[i * 4 + 1] = a0;
    seed[i * 4 + 2] = w;
    seed[i * 4 + 3] = sz;
    extra[i * 3] = (rr() * 2 - 1) * zJitter;
    extra[i * 3 + 1] = rr() * TAU;
    extra[i * 3 + 2] = rr();

    let t = rr() * totalW;
    let tint = palette[0];
    for (const p of palette) { if (t < p.w) { tint = p; break; } t -= p.w; }
    col[i * 3] = tint.c.r * brightness;
    col[i * 3 + 1] = tint.c.g * brightness;
    col[i * 3 + 2] = tint.c.b * brightness;
  }

  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.SpriteNodeMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  // NOTE: three r187's instancedBufferAttribute(rawArray) forgets to flag the
  // node as instanced (only the mat3/mat4 branches call setInstanced), which
  // makes the GPU read the buffer as per-vertex data. Passing a real
  // InstancedBufferAttribute takes the supported path and steps per instance.
  const aSeed = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(seed, 4), 'vec4');
  const aExtra = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(extra, 3), 'vec3');
  const aCol = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(col, 3), 'vec3');

  const ang = aSeed.y.add(uT.mul(aSeed.z));
  const rad = aSeed.x.add(TSL.sin(uT.mul(0.37).add(aExtra.y)).mul(radialWobble));
  const pos = TSL.vec3(
    TSL.cos(ang).mul(rad),
    TSL.sin(ang).mul(rad),
    aExtra.x.add(TSL.sin(uT.mul(0.52).add(aExtra.y)).mul(zJitter * 0.35))
  );
  const d = TSL.uv().sub(0.5).length();
  const soft = TSL.smoothstep(0.5, 0.035, d).pow(1.9);
  const tw = TSL.sin(uT.mul(aExtra.z.mul(2.2).add(0.9)).add(aExtra.y)).mul(twinkle * 0.5).add(1 - twinkle * 0.5);
  const uVis = TSL.uniform(0.0);
  const uScale = TSL.uniform(1.0);

  mat.positionNode = pos;
  mat.scaleNode = aSeed.w.mul(tw).mul(uScale);
  mat.colorNode = TSL.vec4(aCol.mul(soft.mul(tw)).mul(uVis), TSL.float(1.0));

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, mat, uVis, uScale, count };
}

/** Static glowing motes for the crossing wake (positions baked in local space). */
function makeWakeSprites(uT, { count = 150, length = 4.6, rngSeed = 311 } = {}) {
  const rr = rng(rngSeed);
  const seed = new Float32Array(count * 4);
  const extra = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = [
    { c: new THREE.Color('#ffe2be'), w: 0.34 },
    { c: new THREE.Color('#ff9a58'), w: 0.36 },
    { c: new THREE.Color('#ff6a30'), w: 0.22 },
    { c: new THREE.Color('#fff2dc'), w: 0.08 },
  ];
  for (let i = 0; i < count; i++) {
    const u = Math.pow(rr(), 0.82);
    const x = 0.14 + u * length;
    const spread = 0.07 + u * 0.42;
    seed[i * 4] = x;
    seed[i * 4 + 1] = gauss(rr) * spread * 0.5;
    seed[i * 4 + 2] = gauss(rr) * 0.18;
    seed[i * 4 + 3] = (0.03 + Math.pow(rr(), 2.2) * 0.105) * (1 - u * 0.3);
    extra[i * 3] = rr() * TAU;
    extra[i * 3 + 1] = rr();
    const t = rr();
    let acc = 0;
    let tint = palette[0];
    for (const p of palette) { if (t < acc + p.w) { tint = p; break; } acc += p.w; }
    const bright = 1.3 + rr() * 1.7;
    col[i * 3] = tint.c.r * bright;
    col[i * 3 + 1] = tint.c.g * bright;
    col[i * 3 + 2] = tint.c.b * bright;
  }
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const aSeed = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(seed, 4), 'vec4');
  const aExtra = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(extra, 3), 'vec3');
  const aCol = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(col, 3), 'vec3');
  const pos = aSeed.xyz.add(TSL.vec3(
    TSL.sin(uT.mul(0.9).add(aExtra.x)).mul(0.06),
    TSL.sin(uT.mul(0.7).add(aExtra.x.mul(1.7))).mul(0.05),
    TSL.cos(uT.mul(0.6).add(aExtra.x)).mul(0.04)
  ));
  const d = TSL.uv().sub(0.5).length();
  const soft = TSL.smoothstep(0.5, 0.035, d).pow(1.9);
  const tw = TSL.sin(uT.mul(aExtra.y.mul(2.4).add(1.2)).add(aExtra.x)).mul(0.3).add(0.7);
  const uVis = TSL.uniform(0.0);
  mat.positionNode = pos;
  mat.scaleNode = aSeed.w.mul(tw.mul(0.45).add(0.55));
  mat.colorNode = TSL.vec4(aCol.mul(soft.mul(tw)).mul(uVis), TSL.float(1.0));
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, mat, uVis };
}

/** Tapered, slightly curved ribbon for the crossing wake. u along, v across. */
function ribbonGeo(length, width, seed = 0.3, segs = 48) {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uv = new Float32Array((segs + 1) * 2 * 2);
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = u * length;
    const taper = 0.14 + 0.86 * Math.pow(1 - u, 0.68);
    const w = width * taper * (0.82 + 0.18 * Math.sin(u * 7.3 + seed * 9.1));
    const cy = Math.sin(u * 2.7 + seed * 5.3) * 0.2 * u * (0.5 + width);
    pos.set([x, cy - w, 0, x, cy + w, 0], i * 6);
    uv.set([u, 0, u, 1], i * 4);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

export async function createEvolutionScene(canvas, options = {}) {
  const { reducedMotion = false, onBackend, onReady } = options;
  const reduced = !!reducedMotion || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  let disposed = false;
  let rafId = 0;
  let visible = true;
  let inView = true;
  let readyFired = false;
  let resolveReady;
  const ready = new Promise((res) => { resolveReady = res; });

  let renderer, backend;
  try {
    const gpu = await createGPU(canvas, { maxPixelRatio: 1.5, exposure: 1.06 });
    renderer = gpu.renderer;
    backend = gpu.backend;
  } catch (err) {
    if (typeof document !== 'undefined') document.body.dataset.ready = 'error';
    canvas.dataset.error = String(err?.message || err);
    throw err;
  }
  if (disposed) {
    renderer.dispose?.();
    return { backend, ready, setProgress() {}, setVisible() {}, setPointer() {}, dispose() {}, snapProgress() {} };
  }
  onBackend?.(backend);

  // Surface WebGPU validation errors into the same diagnostic buffer the dev
  // page installs (and log them), instead of letting them vanish silently.
  {
    const gpuDevice = renderer.backend?.device;
    gpuDevice?.addEventListener?.('uncapturederror', (ev) => {
      const msg = ev.error?.message || String(ev.error);
      try { (window.__errors ||= []).push('[webgpu] ' + msg.slice(0, 1600)); } catch {}
      console.error('[evolution][WebGPU validation]', msg);
    });
  }

  // -------------------------------------------------------------------------
  // scene, camera, clock state
  // -------------------------------------------------------------------------

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050607');
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 180);

  const world = new THREE.Group();
  world.name = 'evolution-world';
  scene.add(world);

  const skyGroup = new THREE.Group();
  skyGroup.name = 'evolution-sky';
  scene.add(skyGroup);

  const backdrop = new THREE.Group();
  backdrop.name = 'evolution-backdrop';
  scene.add(backdrop);

  const uT = TSL.uniform(0.0); // scene time (slowed for reduced motion)

  // -------------------------------------------------------------------------
  // layout / responsive framing
  // -------------------------------------------------------------------------

  const layout = {
    w: 1, h: 1, dpr: 1, mobile: false, fit: 1, sx: 0.635, sy: 0.47, pxPerWorld: 128,
  };

  function applyLayout() {
    const host = canvas.parentElement || canvas;
    const rect = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const mobile = w < 760;
    const dprCap = mobile ? 1.25 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const pxPerWorld = (h / 2) / (Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * BASE_DIST);
    let fit;
    if (mobile) {
      fit = Math.min(1, (0.452 * w) / (3.15 * pxPerWorld), (0.43 * h) / (3.15 * pxPerWorld));
    } else {
      fit = Math.min(1, (0.35 * w) / (3.15 * pxPerWorld), (0.45 * h) / (3.15 * pxPerWorld));
    }

    layout.w = w;
    layout.h = h;
    layout.dpr = dpr;
    layout.mobile = mobile;
    layout.fit = Math.max(0.2, fit);
    layout.sx = mobile ? 0.5 : 0.635;
    layout.sy = mobile ? 0.235 : 0.47;
    layout.pxPerWorld = pxPerWorld;

    uMobile.value = mobile ? 1 : 0;
    uCenter.value.set(layout.sx, layout.sy);
    uAspect.value = w / h;
  }

  // -------------------------------------------------------------------------
  // environment + lights
  // -------------------------------------------------------------------------

  scene.environment = buildEnvTexture(renderer);
  scene.environmentIntensity = 0.95;

  const keyLight = new THREE.DirectionalLight(0xffc79a, 2.4);
  keyLight.position.set(5, 6, 7);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x7fe6dd, 2.0);
  rimLight.position.set(-6, 2, -5);
  scene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xff7a3c, 1.1);
  fillLight.position.set(-3, -4, 5);
  scene.add(fillLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.07));

  // -------------------------------------------------------------------------
  // sky: persistent stars + faint galactic drift + soft atmosphere
  // -------------------------------------------------------------------------

  function buildStars() {
    const count = 2300;
    const r = rng(2047);
    const seeds = new Float32Array(count * 4);
    const cols = new Float32Array(count * 3);
    const palette = [
      { c: new THREE.Color('#f1ebde'), w: 0.55 },
      { c: new THREE.Color('#ffd6a8'), w: 0.17 },
      { c: new THREE.Color('#a8ece5'), w: 0.12 },
      { c: new THREE.Color('#fff8ee'), w: 0.16 },
    ];
    const pickTint = () => {
      let t = r();
      for (const p of palette) { if (t < p.w) return p.c; t -= p.w; }
      return palette[0].c;
    };
    for (let i = 0; i < count; i++) {
      // sample a broad cone behind the stage so no star lands between camera and core
      const theta = r() * TAU;
      const u = r() * 2 - 1;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const dirZ = -Math.abs(u);
      const rad = 15 + Math.pow(r(), 0.72) * 42;
      let x = Math.cos(theta) * s * rad * 0.92;
      let y = Math.sin(theta) * s * rad * 0.62;
      let z = dirZ * rad - 2.0;
      // sparse diagonal band for a faint "galactic" concentration
      if (i % 5 === 0) {
        const k = (r() - 0.5) * 56;
        x = k * 0.8 + gauss(r) * 3.5;
        y = k * 0.32 + gauss(r) * 2.2;
        z = -10 - r() * 34;
      }
      const size = 0.03 + Math.pow(r(), 3.2) * 0.15;
      const bright = 0.32 + Math.pow(r(), 2.9) * 1.55;
      seeds[i * 4] = x;
      seeds[i * 4 + 1] = y;
      seeds[i * 4 + 2] = z;
      seeds[i * 4 + 3] = size;
      const tint = pickTint();
      cols[i * 3] = tint.r * bright;
      cols[i * 3 + 1] = tint.g * bright;
      cols[i * 3 + 2] = tint.b * bright;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const aSeed = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 4), 'vec4');
    const aCol = TSL.instancedBufferAttribute(new THREE.InstancedBufferAttribute(cols, 3), 'vec3');
    const d = TSL.uv().sub(0.5).length();
    const soft = TSL.smoothstep(0.5, 0.04, d).pow(1.9);
    const tw = TSL.sin(uT.mul(aSeed.w.mul(0.7).add(0.35)).add(aSeed.x.mul(2.3).add(aSeed.y.mul(1.7)))).mul(0.24).add(0.76);
    mat.positionNode = aSeed.xyz.add(TSL.vec3(TSL.sin(uT.mul(0.05).add(aSeed.y)).mul(0.12), 0.0, 0.0));
    mat.scaleNode = aSeed.w.mul(tw.mul(0.55).add(0.45));
    mat.colorNode = TSL.vec4(aCol.mul(soft.mul(tw)), TSL.float(1.0));

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = -5;
    skyGroup.add(mesh);
    return mesh;
  }

  const starMesh = buildStars();

  // soft atmospheric haze behind everything (very low intensity, biased toward the object)
  const hazeTeal = makeQuad('#7bded8', 'glow-soft', 17, 12, { renderOrder: -8 });
  hazeTeal.mesh.position.set(2.6, 1.4, -8.5);
  hazeTeal.uIntensity.value = 0.16;
  backdrop.add(hazeTeal.mesh);

  const hazeWarm = makeQuad('#ff8a45', 'glow-soft', 16, 12, { renderOrder: -8 });
  hazeWarm.mesh.position.set(1.5, -2.1, -9.5);
  hazeWarm.uIntensity.value = 0.14;
  backdrop.add(hazeWarm.mesh);

  const hazeCore = makeQuad('#ffb375', 'glow-soft', 9, 8, { renderOrder: -7 });
  hazeCore.mesh.position.set(0, 0, -5);
  hazeCore.uIntensity.value = 0.14;
  backdrop.add(hazeCore.mesh);

  // -------------------------------------------------------------------------
  // epoch halo: big tilted orbit, tick ring, scroll-linked progress arc + bead
  // -------------------------------------------------------------------------

  const halo = new THREE.Group();
  halo.rotation.set(1.08, 0.02, 0.14);
  world.add(halo);

  const haloBaseMat = new THREE.MeshBasicNodeMaterial({
    color: 0xe8dbc4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloBase = new THREE.Mesh(torusGeo(HALO_RADIUS, 0.0045, TAU, 5, 320), haloBaseMat);
  halo.add(haloBase);

  const haloOuterMat = new THREE.MeshBasicNodeMaterial({
    color: 0xcfc2ac, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloOuter = new THREE.Mesh(torusGeo(HALO_RADIUS + 0.17, 0.003, TAU, 4, 320), haloOuterMat);
  halo.add(haloOuter);

  const haloTicksMat = new THREE.MeshBasicNodeMaterial({
    color: 0xe8dbc4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const haloTicks = new THREE.Mesh(
    tickRingGeo(HALO_RADIUS, 72, { majorEvery: 6, tickLen: 0.055, majorLen: 0.125, width: 0.011, depth: 0.011, radialOffset: -0.045 }),
    haloTicksMat
  );
  haloTicks.renderOrder = 1;
  halo.add(haloTicks);

  const haloProgressMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff6a34, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const HALO_PROGRESS_SEGS = 360;
  const haloProgressGeo = new THREE.TorusGeometry(HALO_RADIUS, 0.011, 6, HALO_PROGRESS_SEGS, TAU);
  const haloProgress = new THREE.Mesh(haloProgressGeo, haloProgressMat);
  haloProgress.frustumCulled = false;
  halo.add(haloProgress);

  const beadMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffc58a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), beadMat);
  bead.frustumCulled = false;
  halo.add(bead);

  const beadGlow = makeQuad('#ffb066', 'glow', 0.62, 0.62, { depthTest: false, renderOrder: 5 });
  beadGlow.uIntensity.value = 2.2;
  world.add(beadGlow.mesh);

  // second, very faint drafting arc — rotates slowly, opposite the progress
  const draftArcMat = new THREE.MeshBasicNodeMaterial({
    color: 0x7fbab5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const draftArc = new THREE.Mesh(
    dashRingGeo(HALO_RADIUS + 0.5, 48, 0.16, 0.004),
    draftArcMat
  );
  draftArc.rotation.set(1.35, 0.25, -0.22);
  draftArc.renderOrder = 1;
  world.add(draftArc);

  // -------------------------------------------------------------------------
  // plasma heart + rim auras + corona billboards
  // -------------------------------------------------------------------------

  const plasmaMat = new THREE.MeshBasicNodeMaterial();
  const uPlasma = TSL.uniform(1.0);
  {
    const dir = TSL.positionLocal.normalize();
    const flow = TSL.vec3(uT.mul(0.17), uT.mul(0.11), uT.mul(-0.13));
    const warp = TSL.mx_fractal_noise_vec3(dir.mul(1.8).add(flow), 3, 2.0, 0.55, 0.7);
    const q = dir.mul(2.4).add(warp.mul(0.6));
    const n = TSL.mx_fractal_noise_float(q.add(TSL.vec3(0.0, uT.mul(0.16), 0.0)), 4, 2.05, 0.52, 1.0).mul(0.5).add(0.5);
    const heat = TSL.smoothstep(0.32, 0.82, n);
    const vn = TSL.mx_fractal_noise_float(dir.mul(6.0).add(warp.mul(1.4)).add(TSL.vec3(uT.mul(0.22))), 3, 2.0, 0.5, 1.0).mul(0.5).add(0.5);
    const vein = TSL.pow(TSL.saturate(vn), 3.0);
    const facing = TSL.abs(TSL.dot(TSL.normalView, TSL.positionViewDirection));
    const rim = TSL.pow(TSL.float(1.0).sub(facing), 2.4);
    const deep = TSL.color('#4a0f03');
    const mid = TSL.color('#ff4f18');
    const hot = TSL.color('#ffb066');
    const white = TSL.color('#fff0d4');
    let c = TSL.mix(deep, mid, TSL.saturate(heat.add(0.12)));
    c = TSL.mix(c, hot, TSL.saturate(vein.mul(0.95).add(heat.mul(0.25))));
    c = TSL.mix(c, white, TSL.saturate(heat.pow(3.0).mul(0.5)));
    c = c.add(hot.mul(rim.mul(0.55)));
    c = c.mul(TSL.smoothstep(0.0, 0.45, facing).mul(0.5).add(0.56));
    plasmaMat.colorNode = c.mul(uPlasma);
  }

  const plasma = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), plasmaMat);
  plasma.frustumCulled = false;
  world.add(plasma);

  // rim auras (fresnel shells)
  const uAura = TSL.uniform(1.0);
  const auraMat = new THREE.MeshBasicNodeMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
  });
  {
    const fres = TSL.pow(TSL.float(1.0).sub(TSL.abs(TSL.dot(TSL.normalView, TSL.positionViewDirection))), 2.7);
    auraMat.colorNode = TSL.color('#ff7a35').mul(fres).mul(uAura);
  }
  const auraA = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 48), auraMat);
  auraA.frustumCulled = false;
  const auraB = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 48), auraMat);
  auraB.frustumCulled = false;
  world.add(auraA, auraB);

  // corona + light flare billboards (rounded, camera-facing every frame)
  const corona = makeQuad('#ff8a45', 'glow-soft', 5.6, 5.6, { renderOrder: 0 });
  world.add(corona.mesh);
  const coronaTight = makeQuad('#ffb46f', 'glow', 2.9, 2.9, { renderOrder: 0 });
  world.add(coronaTight.mesh);
  const sunriseRing = makeQuad('#ffb680', 'ring', 8.6, 8.6, { renderOrder: 0 });
  world.add(sunriseRing.mesh);
  const rays = makeQuad('#ffc38a', 'rays', 9.4, 9.4, { renderOrder: 0 });
  world.add(rays.mesh);
  const streak = makeQuad('#ffd0a0', 'streak', 8.2, 0.9, { depthTest: false, renderOrder: 4 });
  world.add(streak.mesh);

  // -------------------------------------------------------------------------
  // seed lattice (2047 → 2058): sparse icosahedral scaffold + dim embers
  // -------------------------------------------------------------------------

  const lattice = new THREE.Group();
  lattice.rotation.set(0.18, 0, 0.06);
  world.add(lattice);

  const latticeBaseMat = new THREE.MeshStandardNodeMaterial({
    color: '#6a5744', metalness: 0.85, roughness: 0.42, emissive: '#ff5a2e', emissiveIntensity: 0.4,
    transparent: true, opacity: 1,
  });
  const latticeFillMat = new THREE.MeshStandardNodeMaterial({
    color: '#7a5a3c', metalness: 0.8, roughness: 0.4, emissive: '#ff6a30', emissiveIntensity: 0.5,
    transparent: true, opacity: 1,
  });
  const latticeNodeMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff7a3c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });

  let latticeNodeColor = new THREE.Color(1, 0.35, 0.12);
  {
    const ico = new THREE.IcosahedronGeometry(1.62, 1);
    const eg = new THREE.EdgesGeometry(ico, 1);
    const pos = eg.attributes.position;
    const edges = [];
    for (let i = 0; i < pos.count; i += 2) {
      edges.push([
        new THREE.Vector3().fromBufferAttribute(pos, i),
        new THREE.Vector3().fromBufferAttribute(pos, i + 1),
      ]);
    }
    const r = rng(88);
    // deterministic shuffle
    for (let i = edges.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [edges[i], edges[j]] = [edges[j], edges[i]];
    }
    const split = Math.round(edges.length * 0.58);
    const baseGeos = [];
    const fillGeos = [];
    edges.forEach((e, i) => {
      const g = strutGeo(e[0], e[1], 0.011 + (i % 4) * 0.0018, 5);
      (i < split ? baseGeos : fillGeos).push(g);
    });
    const baseMesh = new THREE.Mesh(mergeGeos(baseGeos), latticeBaseMat);
    const fillMesh = new THREE.Mesh(mergeGeos(fillGeos), latticeFillMat);
    baseMesh.frustumCulled = false;
    fillMesh.frustumCulled = false;
    lattice.add(baseMesh, fillMesh);

    // vertex embers on the base scaffold
    const allVerts = [];
    const seen = new Set();
    for (const e of edges) for (const v of e) {
      const k = `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
      if (!seen.has(k)) { seen.add(k); allVerts.push(v); }
    }
    for (let i = allVerts.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [allVerts[i], allVerts[j]] = [allVerts[j], allVerts[i]];
    }
    const chosen = allVerts.slice(0, 22);
    const nodeGeos = chosen.map((v) => {
      const g = new THREE.SphereGeometry(0.036 + r() * 0.02, 8, 6);
      g.translate(v.x, v.y, v.z);
      return g;
    });
    const nodeMesh = new THREE.Mesh(mergeGeos(nodeGeos), latticeNodeMat);
    nodeMesh.frustumCulled = false;
    lattice.add(nodeMesh);
    ico.dispose();
    eg.dispose();
  }

  // -------------------------------------------------------------------------
  // gimbal rings (2058 arc fragments → 2069 closed gyroscope → onward)
  // -------------------------------------------------------------------------

  const gimbals = new THREE.Group();
  gimbals.name = 'gimbals';
  world.add(gimbals);

  const gimbalDefs = [
    {
      radius: 1.44, tube: 0.034, tilt: [1.16, 0.0, 0.16], spin: 0.16, phase: 0.4,
      body: '#3b3732', rough: 0.3, rimCol: '#ff7a3a', rimTube: 0.0065, close: [0.04, 0.345],
    },
    {
      radius: 1.65, tube: 0.024, tilt: [0.55, 0.42, 0.28], spin: -0.11, phase: 1.2,
      body: '#c18b52', rough: 0.22, rimCol: '#ffd09a', rimTube: 0.0045, close: [0.06, 0.36],
    },
    {
      radius: 1.88, tube: 0.028, tilt: [1.78, -0.35, 0.08], spin: 0.08, phase: 2.1,
      body: '#34393c', rough: 0.32, rimCol: '#9be8df', rimTube: 0.0055, close: [0.08, 0.385],
    },
  ];

  const gimbalsRig = gimbalDefs.map((def) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(def.tilt[0], def.tilt[1], def.tilt[2]);
    const spinner = new THREE.Group();
    pivot.add(spinner);
    gimbals.add(pivot);

    const tubular = 220;
    const radial = 10;
    const bodyGeo = new THREE.TorusGeometry(def.radius, def.tube, radial, tubular, TAU);
    const bodyMat = new THREE.MeshStandardNodeMaterial({
      color: def.body, metalness: 1.0, roughness: def.rough, transparent: true, opacity: 1,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.frustumCulled = false;
    spinner.add(body);

    const rimGeo = new THREE.TorusGeometry(def.radius + def.tube * 0.92, def.rimTube, 5, tubular, TAU);
    const rimMat = new THREE.MeshBasicNodeMaterial({
      color: def.rimCol, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.frustumCulled = false;
    spinner.add(rim);

    // an ember marks the hot, not-yet-closed end of each arc
    const tipMat = new THREE.MeshBasicNodeMaterial({
      color: def.rimCol, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 8), tipMat);
    tip.frustumCulled = false;
    tip.visible = false;
    spinner.add(tip);

    // machined clasps — they only appear once the ring is nearly closed
    const claspMat = new THREE.MeshStandardNodeMaterial({
      color: '#b98752', metalness: 1.0, roughness: 0.26, transparent: true, opacity: 1,
    });
    const clasps = new THREE.Group();
    [0.35, 2.5, 4.55].forEach((a) => {
      const g = new THREE.BoxGeometry(def.tube * 3.1, def.tube * 3.6, def.tube * 4.6);
      const m = new THREE.Mesh(g, claspMat);
      m.position.set(Math.cos(a) * def.radius, Math.sin(a) * def.radius, 0);
      m.rotation.z = a;
      clasps.add(m);
    });
    spinner.add(clasps);

    return { def, pivot, spinner, body, bodyMat, rim, rimMat, tip, tipMat, claspMat, clasps, tubular, radial };
  });

  // -------------------------------------------------------------------------
  // Helios core armour shell (2069 →): petals converge, gold rims lock
  // -------------------------------------------------------------------------

  const shell = new THREE.Group();
  shell.name = 'helios-shell';
  world.add(shell);

  const shellMetal = new THREE.MeshStandardNodeMaterial({
    color: '#3b3833', metalness: 1.0, roughness: 0.27, transparent: true, opacity: 1,
  });
  const shellDark = new THREE.MeshStandardNodeMaterial({
    color: '#24262a', metalness: 1.0, roughness: 0.34, transparent: true, opacity: 1,
  });
  const shellGold = new THREE.MeshStandardNodeMaterial({
    color: '#c6965e', metalness: 1.0, roughness: 0.2, transparent: true, opacity: 1,
  });
  const slitMat = new THREE.MeshBasicNodeMaterial({
    color: 0xff7a3a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const gemMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffc58a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });

  const shellPetals = [];
  const shellTrim = new THREE.Group();
  const shellSlits = new THREE.Group();
  shell.add(shellTrim, shellSlits);

  {
    const R = 1.07;
    const step = TAU / 8;
    const addPetal = (theta0, thetaLen, phi0, phiLen, mat, midTheta, midPhi) => {
      const geo = new THREE.SphereGeometry(R, 14, 9, phi0, phiLen, theta0, thetaLen);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      shell.add(mesh);
      const st = Math.sin(midTheta);
      const dir = new THREE.Vector3(-Math.cos(midPhi) * st, Math.cos(midTheta), Math.sin(midPhi) * st);
      shellPetals.push({ mesh, dir });
    };

    for (let i = 0; i < 8; i++) {
      // photonic cap petals (top)
      let phi = i * step + 0.05;
      addPetal(0.055, 0.505, phi, step - 0.10, shellMetal, 0.30, phi + (step - 0.10) / 2);
      // equatorial belt, staggered by half a step
      phi = i * step + 0.05 + step * 0.5;
      addPetal(1.14, 0.85, phi, step - 0.14, shellMetal, 1.565, phi + (step - 0.14) / 2);
      // photonic cap petals (bottom)
      phi = i * step + 0.05;
      addPetal(Math.PI - 0.56, 0.505, phi, step - 0.10, shellMetal, Math.PI - 0.30, phi + (step - 0.10) / 2);
    }

    // ----- gold rims, aperture rings, retaining band, photonic hubs
    const addTrim = (g, mat = shellGold) => {
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      shellTrim.add(m);
      return m;
    };
    const ringAtY = (radius, tube, y, radial = 6, tubular = 160) => {
      const g = new THREE.TorusGeometry(radius, tube, radial, tubular);
      g.rotateX(Math.PI / 2);
      g.translate(0, y, 0);
      return g;
    };
    addTrim(ringAtY(Math.sin(0.56) * R, 0.013, Math.cos(0.56) * R));
    addTrim(ringAtY(Math.sin(0.56) * R, 0.013, -Math.cos(0.56) * R));
    addTrim(ringAtY(Math.sin(1.14) * R, 0.012, Math.cos(1.14) * R));
    addTrim(ringAtY(Math.sin(1.14) * R, 0.012, -Math.cos(1.14) * R));
    addTrim(new THREE.TorusGeometry(R + 0.008, 0.0105, 6, 200));

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.07, 32), shellDark);
    hub.position.y = 1.095;
    shellTrim.add(hub);
    addTrim(ringAtY(0.215, 0.012, 1.135));
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), gemMat);
    gem.position.y = 1.155;
    gem.frustumCulled = false;
    shellTrim.add(gem);
    const hubLow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.06, 32), shellDark);
    hubLow.position.y = -1.095;
    shellTrim.add(hubLow);
    addTrim(ringAtY(0.2, 0.01, -1.13));

    // ----- glowing vents in the belt gaps
    const beltStep = TAU / 8;
    for (let i = 0; i < 8; i++) {
      const gapPhi = i * beltStep + 0.05 + beltStep * 0.5 + beltStep - 0.07;
      const a = Math.PI - gapPhi;
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.46, 0.02), slitMat);
      slit.position.set(Math.cos(a) * 1.055, 0, Math.sin(a) * 1.055);
      slit.rotation.y = Math.PI / 2 - a;
      slit.frustumCulled = false;
      shellSlits.add(slit);
    }
  }

  // -------------------------------------------------------------------------
  // The Grid (2086): orbital relay rings, satellite motes, relay arcs + pulses
  // -------------------------------------------------------------------------

  const grid = new THREE.Group();
  grid.name = 'the-grid';
  world.add(grid);

  const gridRings = [];
  const gridRingDefs = [
    {
      r: 2.14, kind: 'ring', color: '#d8eee6', tilt: [1.22, 0.06, 0.2], spin: 0.05, phase: 0.2, weight: 0.9,
      orb: {
        count: 12, rMin: 2.13, rMax: 2.165, sMin: 0.05, sMax: 0.145, speed: 0.05, speedJitter: 0.008, rngSeed: 21,
        tints: [{ hex: '#ffe4c2', w: 0.42 }, { hex: '#c8f2eb', w: 0.42 }, { hex: '#ffb37e', w: 0.16 }], brightness: 2.5, twinkle: 0.3,
      },
    },
    {
      r: 2.56, kind: 'dash', color: '#9be8df', tilt: [0.72, 0.28, -0.16], spin: -0.035, phase: 1.1, weight: 0.55,
      orb: {
        count: 9, rMin: 2.55, rMax: 2.58, sMin: 0.045, sMax: 0.115, speed: -0.035, speedJitter: 0.007, rngSeed: 22,
        tints: [{ hex: '#c8f2eb', w: 0.55 }, { hex: '#ffe4c2', w: 0.45 }], brightness: 2.1, twinkle: 0.3,
      },
    },
    {
      r: 2.98, kind: 'ring', color: '#f1e2ca', tilt: [1.54, -0.22, 0.12], spin: 0.028, phase: 2.4, weight: 0.8,
      orb: {
        count: 9, rMin: 2.97, rMax: 3.0, sMin: 0.05, sMax: 0.14, speed: 0.028, speedJitter: 0.004, rngSeed: 23,
        tints: [{ hex: '#ffe7c8', w: 0.55 }, { hex: '#c8f2eb', w: 0.2 }, { hex: '#ffb37e', w: 0.25 }], brightness: 2.4, twinkle: 0.28,
      },
    },
    {
      r: 1.98, kind: 'dash', color: '#ffcf9c', tilt: [0.98, 0.18, -0.3], spin: 0.08, phase: 0.7, weight: 0.34,
      orb: {
        count: 6, rMin: 1.97, rMax: 2.0, sMin: 0.04, sMax: 0.095, speed: 0.08, speedJitter: 0.006, rngSeed: 24,
        tints: [{ hex: '#ffd9ae', w: 0.7 }, { hex: '#c8f2eb', w: 0.3 }], brightness: 2.0, twinkle: 0.25,
      },
    },
  ];

  for (const def of gridRingDefs) {
    const tilt = new THREE.Group();
    tilt.rotation.set(def.tilt[0], def.tilt[1], def.tilt[2]);
    grid.add(tilt);
    const spin = new THREE.Group();
    spin.rotation.z = def.phase;
    tilt.add(spin);

    const geo = def.kind === 'ring'
      ? new THREE.TorusGeometry(def.r, 0.0055, 5, 260)
      : dashRingGeo(def.r, 72, 0.38, 0.0034);
    const mat = new THREE.MeshBasicNodeMaterial({
      color: def.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    spin.add(mesh);

    // a sparse tick ring on the two solid rings, like an astrolabe scale
    if (def.kind === 'ring') {
      const ticks = new THREE.Mesh(
        tickRingGeo(def.r + 0.055, 24, { majorEvery: 3, tickLen: 0.035, majorLen: 0.07, width: 0.009, depth: 0.008 }),
        mat
      );
      ticks.frustumCulled = false;
      spin.add(ticks);
    }

    const orb = makeOrbitSprites(uT, def.orb);
    tilt.add(orb.mesh);
    gridRings.push({ def, tilt, spin, mat, mesh, orb, baseColor: new THREE.Color(def.color) });
  }

  // long relay arcs leaving the core and heading out of frame, with travelling pulses
  const relay = new THREE.Group();
  relay.name = 'relay-arcs';
  world.add(relay);
  const relayArcs = [];
  {
    const defs = [
      { a0: 0.12, a1: -0.02, r1: 4.45, z0: 0.2, z1: -0.5, color: '#9be8df', bright: 0.72, bow: 1.07, speed: 0.095, phase: 0.1 },
      { a0: -0.42, a1: -0.62, r1: 4.15, z0: -0.1, z1: -0.2, color: '#ffcf9c', bright: 0.5, bow: 1.1, speed: 0.075, phase: 0.35 },
      { a0: 0.82, a1: 0.66, r1: 4.3, z0: 0.25, z1: -0.3, color: '#9be8df', bright: 0.56, bow: 1.08, speed: 0.085, phase: 0.6 },
      { a0: 1.55, a1: 1.36, r1: 4.5, z0: 0.1, z1: -0.4, color: '#ffcf9c', bright: 0.48, bow: 1.06, speed: 0.07, phase: 0.82 },
      { a0: -1.12, a1: -1.32, r1: 4.25, z0: 0.15, z1: -0.2, color: '#b7f0e8', bright: 0.5, bow: 1.08, speed: 0.08, phase: 0.52 },
    ];
    const r0 = 2.02;
    defs.forEach((d, i) => {
      const p0 = new THREE.Vector3(Math.cos(d.a0) * r0, Math.sin(d.a0) * r0, d.z0);
      const p1 = new THREE.Vector3(Math.cos(d.a1) * d.r1, Math.sin(d.a1) * d.r1, d.z1);
      const am = (d.a0 + d.a1) / 2;
      const rm = ((r0 + d.r1) / 2) * d.bow;
      const ctrl = new THREE.Vector3(Math.cos(am) * rm, Math.sin(am) * rm, (d.z0 + d.z1) / 2 + 0.15);
      const curve = new THREE.QuadraticBezierCurve3(p0, ctrl, p1);
      const geo = new THREE.TubeGeometry(curve, 64, 0.0058, 5, false);
      const mat = new THREE.MeshBasicNodeMaterial({
        color: d.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      relay.add(mesh);
      const bead = makeQuad(i % 2 ? '#ffe6c8' : '#d6fff8', 'glow', 0.26, 0.26, { depthTest: false, renderOrder: 4 });
      relay.add(bead.mesh);
      relayArcs.push({ def: d, curve, mat, mesh, bead, baseColor: new THREE.Color(d.color) });
    });
  }

  // -------------------------------------------------------------------------
  // The Crossing (2112): long plasma wake, warp rings, wake motes
  // -------------------------------------------------------------------------

  const wake = new THREE.Group();
  wake.name = 'crossing-wake';
  world.add(wake);
  wake.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), WAKE_DIR);

  const uWake = TSL.uniform(0.0);
  {
    const defs = [
      { len: 5.9, width: 0.26, y: 0.03, z: 0.0, roll: 0.0, seed: 0.15, gain: 1.0 },
      { len: 5.0, width: 0.16, y: -0.09, z: 0.05, roll: -0.09, seed: 0.42, gain: 0.85 },
      { len: 4.2, width: 0.15, y: 0.14, z: -0.04, roll: 0.14, seed: 0.71, gain: 0.7 },
      { len: 6.4, width: 0.44, y: 0.0, z: 0.0, roll: -0.02, seed: 0.33, gain: 0.34 },
      { len: 3.3, width: 0.19, y: -0.16, z: 0.08, roll: -0.18, seed: 0.9, gain: 0.55 },
    ];
    for (const d of defs) {
      const mat = new THREE.MeshBasicNodeMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const uu = TSL.uv().x;
      const vv = TSL.uv().y;
      const across = TSL.abs(vv.sub(0.5)).mul(2.0);
      const edge = TSL.smoothstep(1.0, 0.06, across);
      const along = TSL.smoothstep(0.0, 0.06, uu).mul(TSL.pow(TSL.float(1.0).sub(uu), 1.35));
      const flow = TSL.sin(uu.mul(44.0).sub(uT.mul(3.4)).add(TSL.float(d.seed * 7.0))).mul(0.5).add(0.5);
      const streak = TSL.pow(flow, 3.0).mul(0.8).add(0.3);
      const hot = TSL.smoothstep(0.42, 0.0, uu);
      const col = TSL.mix(TSL.color('#ff5a2e'), TSL.color('#ffe2bf'), hot.mul(0.92));
      mat.colorNode = TSL.vec4(
        col.mul(along.mul(TSL.pow(edge, 1.35)).mul(streak)).mul(uWake).mul(d.gain),
        TSL.float(1.0)
      );
      const mesh = new THREE.Mesh(ribbonGeo(d.len, d.width, d.seed), mat);
      mesh.position.set(0, d.y, d.z);
      mesh.rotation.x = d.roll;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      wake.add(mesh);
    }
  }
  const wakeMotes = makeWakeSprites(uT, { count: 210, length: 5.7 });
  wake.add(wakeMotes.mesh);

  // stretched "warp" ellipses around the traveller
  const warp = new THREE.Group();
  warp.name = 'warp-rings';
  warp.rotation.z = Math.atan2(WAKE_DIR.y, WAKE_DIR.x);
  world.add(warp);
  const warpRings = [];
  {
    const defs = [
      { r: 1.6, tube: 0.011, sx: 1.95, sy: 0.74, tilt: 0.32, weight: 0.85 },
      { r: 2.22, tube: 0.006, sx: 1.82, sy: 0.8, tilt: -0.42, weight: 0.5 },
    ];
    for (const d of defs) {
      const geo = new THREE.TorusGeometry(d.r, d.tube, 5, 180);
      geo.scale(d.sx, d.sy, 1);
      const mat = new THREE.MeshBasicNodeMaterial({
        color: '#ff9a58', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = d.tilt;
      mesh.frustumCulled = false;
      warp.add(mesh);
      warpRings.push({ mesh, mat, weight: d.weight, tilt: d.tilt });
    }
  }

  // -------------------------------------------------------------------------
  // The Standard (2147): seated containment cradle + outer halo calibration ring
  // -------------------------------------------------------------------------

  const cradle = new THREE.Group();
  cradle.name = 'containment-cradle';
  world.add(cradle);

  const cradleMetal = new THREE.MeshStandardNodeMaterial({
    color: '#34373b', metalness: 1.0, roughness: 0.24, transparent: true, opacity: 1,
  });
  const cradleGold = new THREE.MeshStandardNodeMaterial({
    color: '#c6955c', metalness: 1.0, roughness: 0.2, transparent: true, opacity: 1,
  });
  const cradleTickMat = new THREE.MeshBasicNodeMaterial({
    color: 0xe8dcc8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const cradleHaloMat = new THREE.MeshBasicNodeMaterial({
    color: 0xcfe8e0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const cradleSweepMat = new THREE.MeshBasicNodeMaterial({
    color: 0xffb47a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });

  const cradleTiltA = new THREE.Group();
  const cradleTiltB = new THREE.Group();
  const cradleTiltC = new THREE.Group();
  cradle.add(cradleTiltA, cradleTiltB, cradleTiltC);
  const cradleSpinA = new THREE.Group();
  const cradleSpinB = new THREE.Group();
  const cradleSpinC = new THREE.Group();
  cradleTiltA.add(cradleSpinA);
  cradleTiltB.add(cradleSpinB);
  cradleTiltC.add(cradleSpinC);

  {
    // main machined frame
    const bodyA = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.048, 12, 300), cradleMetal);
    bodyA.frustumCulled = false;
    cradleSpinA.add(bodyA);
    const goldA = new THREE.Mesh(new THREE.TorusGeometry(2.24 + 0.044, 0.0095, 5, 300), cradleGold);
    goldA.frustumCulled = false;
    cradleSpinA.add(goldA);
    const goldIn = new THREE.Mesh(new THREE.TorusGeometry(2.24 - 0.042, 0.006, 5, 300), cradleGold);
    goldIn.frustumCulled = false;
    cradleSpinA.add(goldIn);
    const baseA = new THREE.Mesh(new THREE.TorusGeometry(2.06, 0.011, 6, 260), cradleMetal);
    baseA.frustumCulled = false;
    cradleSpinA.add(baseA);
    const ticksA = new THREE.Mesh(
      tickRingGeo(2.39, 96, { majorEvery: 8, tickLen: 0.058, majorLen: 0.15, width: 0.012, depth: 0.012 }),
      cradleTickMat
    );
    ticksA.frustumCulled = false;
    cradleSpinA.add(ticksA);

    const clampGeos = [0.35, 1.92, 3.49, 5.06].map((a) => {
      const g = new THREE.BoxGeometry(0.2, 0.14, 0.19);
      g.rotateZ(a);
      g.translate(Math.cos(a) * 2.24, Math.sin(a) * 2.24, 0);
      return g;
    });
    const clamps = new THREE.Mesh(mergeGeos(clampGeos), cradleGold);
    clamps.frustumCulled = false;
    cradleSpinA.add(clamps);

    const vaneGeos = [0.35, 1.92, 3.49, 5.06].map((a) => boxAt(0.24, 0.065, 0.12, Math.cos(a) * 2.52, Math.sin(a) * 2.52, 0, 0, 0, a));
    const vanes = new THREE.Mesh(mergeGeos(vaneGeos), cradleMetal);
    vanes.frustumCulled = false;
    cradleSpinA.add(vanes);

    // inclined calibration ring (bone-teal)
    const bodyB = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.009, 5, 300), cradleHaloMat);
    bodyB.frustumCulled = false;
    cradleSpinB.add(bodyB);
    const ticksB = new THREE.Mesh(
      tickRingGeo(2.68, 36, { majorEvery: 3, tickLen: 0.04, majorLen: 0.085, width: 0.009, depth: 0.01 }),
      cradleTickMat
    );
    ticksB.frustumCulled = false;
    cradleSpinB.add(ticksB);
    const lugsB = new THREE.Mesh(
      mergeGeos([0, 2.1, 4.2].map((a) => {
        const g = new THREE.BoxGeometry(0.11, 0.09, 0.1); g.rotateZ(a); g.translate(Math.cos(a) * 2.58, Math.sin(a) * 2.58, 0); return g;
      })),
      cradleGold
    );
    lugsB.frustumCulled = false;
    cradleSpinB.add(lugsB);

    // outer halo ring + sweeping calibration arc
    const bodyC = new THREE.Mesh(new THREE.TorusGeometry(2.96, 0.0045, 5, 300), cradleHaloMat);
    bodyC.frustumCulled = false;
    cradleSpinC.add(bodyC);
    const ticksC = new THREE.Mesh(
      tickRingGeo(3.04, 72, { majorEvery: 6, tickLen: 0.035, majorLen: 0.075, width: 0.008, depth: 0.008 }),
      cradleHaloMat
    );
    ticksC.frustumCulled = false;
    cradleSpinC.add(ticksC);
    const sweepGeo = new THREE.TorusGeometry(2.84, 0.0085, 5, 128, 0.95);
    const sweep = new THREE.Mesh(sweepGeo, cradleSweepMat);
    sweep.frustumCulled = false;
    cradleSpinC.add(sweep);
  }

  // -------------------------------------------------------------------------
  // The Next Dawn (2189): sunrise arcs, harvest swarm, warm outer rings
  // -------------------------------------------------------------------------

  const dawn = new THREE.Group();
  dawn.name = 'next-dawn';
  world.add(dawn);

  const dawnArcMatA = new THREE.MeshBasicNodeMaterial({ color: 0xffd2a2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const dawnArcMatB = new THREE.MeshBasicNodeMaterial({ color: 0xffb066, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const dawnArcMatC = new THREE.MeshBasicNodeMaterial({ color: 0xffcf9c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const dawnRingMat = new THREE.MeshBasicNodeMaterial({ color: 0xffcf9c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const dawnTilt = new THREE.Group();
  const dawnSpin = new THREE.Group();
  dawn.add(dawnTilt);
  dawnTilt.add(dawnSpin);

  {
    const mkArc = (r, tube, arc, mat) => {
      const g = new THREE.TorusGeometry(r, tube, 8, 200, arc);
      g.rotateZ(-Math.PI / 2 - arc / 2);
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      dawnSpin.add(m);
      return m;
    };
    mkArc(2.58, 0.022, 2.0, dawnArcMatA);
    mkArc(2.82, 0.011, 2.5, dawnArcMatB);
    mkArc(2.42, 0.007, 1.5, dawnArcMatC);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.06, 0.005, 5, 280), dawnRingMat);
    ring.frustumCulled = false;
    dawnSpin.add(ring);
  }

  const swarmTiltA = new THREE.Group();
  swarmTiltA.rotation.set(1.17, 0.04, 0.1);
  dawn.add(swarmTiltA);
  const swarmA = makeOrbitSprites(uT, {
    count: 270, rMin: 1.85, rMax: 3.28, radialPow: 0.85,
    sMin: 0.022, sMax: 0.115, sizePow: 2.6,
    speed: 0.16, speedJitter: 0.13, radialWobble: 0.035, zJitter: 0.16,
    rngSeed: 401, brightness: 1.9, twinkle: 0.36,
    tints: [
      { hex: '#ffe1bc', w: 0.42 }, { hex: '#ffb066', w: 0.25 }, { hex: '#ff7a3c', w: 0.18 },
      { hex: '#fff0d8', w: 0.09 }, { hex: '#c8f2eb', w: 0.06 },
    ],
  });
  swarmTiltA.add(swarmA.mesh);

  const swarmHarvesters = makeOrbitSprites(uT, {
    count: 20, rMin: 2.45, rMax: 3.3, radialPow: 0.9,
    sMin: 0.085, sMax: 0.16, sizePow: 1.4,
    speed: 0.14, speedJitter: 0.07, radialWobble: 0.03, zJitter: 0.12,
    rngSeed: 405, brightness: 2.7, twinkle: 0.22,
    tints: [{ hex: '#ffd8a8', w: 0.6 }, { hex: '#fff0d8', w: 0.25 }, { hex: '#ff9a58', w: 0.15 }],
  });
  swarmTiltA.add(swarmHarvesters.mesh);

  const swarmTiltB = new THREE.Group();
  swarmTiltB.rotation.set(0.52, 0.4, 0.3);
  dawn.add(swarmTiltB);
  const swarmB = makeOrbitSprites(uT, {
    count: 130, rMin: 2.2, rMax: 3.18, radialPow: 1.0,
    sMin: 0.02, sMax: 0.07, sizePow: 2.4,
    speed: -0.12, speedJitter: 0.11, radialWobble: 0.03, zJitter: 0.1,
    rngSeed: 402, brightness: 1.6, twinkle: 0.34,
    tints: [{ hex: '#ffd9ae', w: 0.45 }, { hex: '#c8f2eb', w: 0.3 }, { hex: '#ff9a58', w: 0.25 }],
  });
  swarmTiltB.add(swarmB.mesh);

  // -------------------------------------------------------------------------
  // post-processing pipeline
  // -------------------------------------------------------------------------

  const uMobile = TSL.uniform(0.0);
  const uCenter = TSL.uniform(new THREE.Vector2(0.635, 0.47));
  const uAspect = TSL.uniform(1.6);

  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = TSL.pass(scene, camera);
  const sceneColor = scenePass.getTextureNode('output');
  const bloomPass = bloom(sceneColor, 0.68, 0.62, 0.6);
  {
    const suv = TSL.screenUV;
    const ux = TSL.smoothstep(0.26, 0.56, suv.x);
    const desktopMask = TSL.mix(TSL.float(0.76), TSL.float(1.0), ux);
    const mobileMask = TSL.mix(TSL.float(1.0), TSL.float(0.4), TSL.smoothstep(0.33, 0.55, suv.y));
    const mask = TSL.mix(desktopMask, mobileMask, uMobile);
    const vd = TSL.length(TSL.vec2(suv.x.sub(uCenter.x).mul(uAspect), suv.y.sub(uCenter.y)));
    const vig = TSL.float(1.0).sub(TSL.smoothstep(0.62, 1.08, vd).mul(0.42));
    const combined = sceneColor.add(bloomPass).mul(mask).mul(vig);
    pipeline.outputNode = combined;
    pipeline.outputColorTransform = true;
  }

  // -------------------------------------------------------------------------
  // state + animation
  // -------------------------------------------------------------------------

  const state = {
    pTarget: 0, p: 0, q: 0,
    ptrTargetX: 0, ptrTargetY: 0, ptrX: 0, ptrY: 0,
    time: 0,
  };
  // Debug-only overrides used by the visual tuning scripts (null = normal behaviour).
  const tune = { bloomStrength: null, bloomThreshold: null, bloomRadius: null, exposure: null, hide: [] };

  const ptrTmp = { x: 0, y: 0 };
  const S = {};
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _c1 = new THREE.Color();
  const _c2 = new THREE.Color();
  const camTarget = new THREE.Vector3();

  function computeState(p) {
    S.seed = 1 - ss(0.11, 0.27, p);
    S.seedCore = 1 - ss(0.08, 0.22, p);
    S.ignite = pulse(p, 0.055, 0.145, 0.225, 0.315);
    S.shell = ss(0.20, 0.36, p);
    S.gimbal = ss(0.02, 0.14, p);
    S.arc = 0.18 + 0.82 * ss(0.03, 0.335, p);
    S.grid = ss(0.415, 0.505, p);
    S.crossing = pulse(p, 0.555, 0.635, 0.715, 0.805);
    S.cradle = ss(0.735, 0.825, p);
    S.dawn = ss(0.875, 0.97, p);
    S.dust = ss(0.22, 0.6, p);
    S.gridDim = 1 - 0.62 * pulse(p, 0.555, 0.635, 0.70, 0.80) - 0.3 * S.cradle * (1 - 0.55 * S.dawn);
    S.calmDim = 1 - 0.35 * S.cradle * (1 - 0.6 * S.dawn);
  }

  function updateCamera(t, p) {
    const D = BASE_DIST - 0.32 * S.seed + 2.15 * S.crossing + 0.3 * S.dawn + Math.sin(t * 0.13) * 0.05;
    const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * D;
    const halfW = halfH * camera.aspect;

    let sx = layout.sx + (layout.mobile ? 0 : 0.012 * S.crossing + 0.004 * S.dawn);
    let sy = layout.sy + (layout.mobile ? -0.005 * S.crossing : -0.022 * S.crossing + 0.004 * S.dawn);
    const tx = (0.5 - sx) * 2 * halfW;
    const ty = (sy - 0.5) * 2 * halfH;

    const dx = state.ptrX * 0.22 + Math.sin(t * 0.11) * 0.1;
    const dy = -state.ptrY * 0.13 + Math.sin(t * 0.085 + 1.4) * 0.06;
    camera.position.set(tx + dx, ty + dy, D);
    camera.lookAt(tx, ty, 0);
    camera.updateMatrixWorld();
  }

  function updateWorldTransform(t) {
    const rootScale = layout.fit * (0.94 + 0.06 * ss(0.02, 0.34, state.q)) * (1 + 0.04 * S.dawn) * (1 - 0.03 * S.crossing);
    world.scale.setScalar(rootScale);
    world.rotation.y = Math.sin(t * 0.10) * 0.055 + state.ptrX * 0.07 + 0.05 * S.crossing * Math.sin(t * 0.2 + 1.0);
    world.rotation.x = Math.sin(t * 0.08 + 0.8) * 0.03 - state.ptrY * 0.035;
    world.rotation.z = -0.05 * S.crossing;
    backdrop.scale.setScalar(Math.max(0.55, layout.fit));
    skyGroup.position.x = state.ptrX * -0.35;
    skyGroup.position.y = state.ptrY * 0.25;
  }

  function updateHalo(p, q, t) {
    const haloK = 0.6 + 0.25 * ss(0.04, 0.34, q) + 0.1 * S.grid + 0.08 * S.dawn;
    haloBaseMat.color.setRGB(0.86, 0.8, 0.69).multiplyScalar(0.66 * haloK);
    haloOuterMat.color.setRGB(0.8, 0.74, 0.64).multiplyScalar(0.28 * haloK);
    haloTicksMat.color.setRGB(0.86, 0.8, 0.69).multiplyScalar(0.92 * haloK);
    haloProgressMat.color.setRGB(1.0, 0.32, 0.11).multiplyScalar(1.5 + 0.45 * S.dawn + 0.2 * S.ignite);
    draftArcMat.color.setRGB(0.5, 0.86, 0.84).multiplyScalar(0.22 * (0.5 + 0.5 * S.grid));
    draftArc.rotation.z = -0.22 - t * 0.025;
    draftArc.rotation.y = 0.25 + Math.sin(t * 0.09) * 0.08;
    halo.rotation.z = 0.14 + Math.sin(t * 0.06) * 0.018;
    halo.rotation.x = 1.08 + Math.sin(t * 0.05 + 0.7) * 0.018;

    // progress arc
    const segCount = Math.floor(HALO_PROGRESS_SEGS * clamp01(p));
    haloProgressGeo.setDrawRange(0, segCount * 6 * 6);
    haloProgress.visible = segCount > 0;

    // bead + its glow
    const ang = p * TAU;
    const bx = Math.cos(ang) * HALO_RADIUS;
    const by = Math.sin(ang) * HALO_RADIUS;
    bead.position.set(bx, by, 0.02);
    beadMat.color.setRGB(1.0, 0.55, 0.28).multiplyScalar(2.8 + 0.8 * S.dawn);
    halo.updateMatrixWorld(true);
    world.updateMatrixWorld(true);
    _v1.set(bx, by, 0.02);
    halo.localToWorld(_v1);
    beadGlow.mesh.position.copy(_v1);
    beadGlow.mesh.quaternion.copy(camera.quaternion);
    beadGlow.uIntensity.value = 0.44 + 0.9 * S.dawn;
  }

  function updateCore(p, t) {
    // core size grows from a dim ember into a sun
    const plasmaR = 0.36 + 0.22 * ss(0.05, 0.34, p) + 0.06 * S.dawn + 0.03 * S.ignite;
    const breathe = 1 + Math.sin(t * 1.3) * (0.012 + 0.035 * S.ignite + 0.008 * S.dawn);
    plasma.scale.setScalar(plasmaR * breathe);
    plasma.rotation.y = t * 0.04;

    const flicker = 1 + S.ignite * (0.24 * Math.sin(t * 16.3) * Math.sin(t * 5.1) + 0.12 * Math.sin(t * 27.0));
    const intensity = (0.4 + 0.5 * ss(0.07, 0.34, p) + 0.2 * S.dawn + 0.32 * S.ignite + 0.06 * S.cradle) * flicker;
    uPlasma.value = intensity;

    auraA.scale.setScalar(plasmaR * 1.3);
    auraB.scale.setScalar(plasmaR * 1.78);
    uAura.value = (0.22 + 0.38 * ss(0.07, 0.34, p) + 0.2 * S.dawn + 0.22 * S.ignite) * flicker;

    corona.mesh.scale.setScalar(3.7 + 0.9 * ss(0.1, 0.4, p) + 1.3 * S.dawn + 0.4 * S.ignite);
    corona.uIntensity.value = 0.1 + 0.1 * ss(0.08, 0.35, p) + 0.17 * S.dawn + 0.22 * S.ignite;
    coronaTight.mesh.scale.setScalar(plasmaR * (4.1 + 0.9 * S.ignite + 0.5 * S.dawn));
    coronaTight.uIntensity.value = (0.24 + 0.2 * ss(0.06, 0.34, p) + 0.2 * S.dawn + 0.25 * S.ignite) * flicker;

    sunriseRing.mesh.scale.setScalar(6.9 + 1.3 * S.dawn);
    sunriseRing.uIntensity.value = 0.05 * ss(0.2, 0.42, p) + 0.16 * S.dawn;
    rays.mesh.scale.setScalar(7.6 + 1.6 * S.dawn);
    rays.uIntensity.value = 0.06 * ss(0.07, 0.25, p) + 0.08 * S.ignite + 0.14 * S.dawn;
    rays.mesh.rotation.z = t * 0.02;

    streak.mesh.scale.set(6.4 + 1.8 * S.dawn + 0.8 * S.ignite, 0.48 + 0.22 * S.dawn, 1);
    streak.uIntensity.value = 0.07 + 0.28 * S.ignite + 0.1 * S.dawn + 0.04 * S.cradle;

    // billboards face the camera (small world rotation error is imperceptible)
    corona.mesh.quaternion.copy(camera.quaternion);
    coronaTight.mesh.quaternion.copy(camera.quaternion);
    sunriseRing.mesh.quaternion.copy(camera.quaternion);
    rays.mesh.quaternion.copy(camera.quaternion);
    streak.mesh.quaternion.copy(camera.quaternion);
  }

  function updateLattice(p, t) {
    const baseVis = (0.5 + 0.5 * S.seed) * (1 - ss(0.22, 0.37, p));
    const fillVis = ss(0.05, 0.16, p) * (1 - ss(0.24, 0.37, p));
    lattice.visible = baseVis > 0.015 || fillVis > 0.015;
    lattice.rotation.y = t * 0.045;
    lattice.rotation.z = 0.06 + Math.sin(t * 0.12) * 0.03;

    latticeBaseMat.opacity = clamp01(baseVis);
    latticeBaseMat.emissiveIntensity = 0.12 + 0.42 * S.ignite + 0.1 * S.seed;
    latticeFillMat.opacity = clamp01(fillVis);
    latticeFillMat.emissiveIntensity = 0.18 + 0.8 * S.ignite;
    latticeBaseMat.visible = baseVis > 0.015;
    latticeFillMat.visible = fillVis > 0.015;

    const nodeK = clamp01((1 - ss(0.21, 0.36, p)) * (0.55 + 0.85 * S.ignite + 0.25 * S.seed));
    latticeNodeMat.color.copy(latticeNodeColor).multiplyScalar(1.3 * nodeK);
    latticeNodeMat.visible = nodeK > 0.01;
  }

  function updateGimbals(p, t) {
    gimbals.visible = S.gimbal > 0.012;
    if (!gimbals.visible) return;
    const scale = 1.1 - 0.1 * S.arc;
    gimbals.scale.setScalar(scale);
    for (const rig of gimbalsRig) {
      const { def, spinner, bodyMat, rimMat, tipMat, tip, claspMat, clasps, tubular, radial } = rig;
      const frac = clamp01(0.16 + 0.84 * ss(def.close[0], def.close[1], p));
      const segs = Math.max(1, Math.floor(tubular * frac));
      rig.body.geometry.setDrawRange(0, segs * radial * 6);
      rig.rim.geometry.setDrawRange(0, segs * 5 * 6);
      spinner.rotation.z = def.phase + t * def.spin;

      bodyMat.opacity = S.gimbal;
      bodyMat.visible = S.gimbal > 0.012;
      bodyMat.depthWrite = S.gimbal > 0.94;
      rimMat.color.set(def.rimCol).multiplyScalar((0.42 + 0.55 * S.arc) * S.gimbal * (1 + 0.8 * S.ignite));
      rimMat.visible = S.gimbal > 0.012;

      const claspVis = ss(0.86, 0.99, frac);
      clasps.visible = claspVis > 0.01;
      clasps.scale.setScalar(0.0001 + claspVis);
      claspMat.opacity = claspVis * S.gimbal;
      claspMat.depthWrite = claspVis > 0.8;

      // a hot ember marks the not-yet-closed end of each gimbal arc
      const tipAngle = frac * TAU;
      tip.position.set(Math.cos(tipAngle) * def.radius, Math.sin(tipAngle) * def.radius, 0);
      tip.visible = frac < 0.995 && S.gimbal > 0.4;
      tipMat.color.set(def.rimCol).multiplyScalar(2.4 * S.gimbal * (1 - ss(0.9, 0.995, frac)));
    }
  }

  function updateShell(p, t) {
    const settle = ss(0.19, 0.345, p);
    const vis = ss(0.195, 0.30, p);
    shell.visible = vis > 0.01;
    if (!shell.visible) return;
    const explode = 0.62 * (1 - settle);
    const twist = 1.05 * (1 - settle);
    for (const pt of shellPetals) {
      pt.mesh.position.copy(pt.dir).multiplyScalar(explode);
      pt.mesh.rotation.set(pt.dir.z * twist, -pt.dir.x * twist, pt.dir.y * twist * 0.7);
    }
    shell.rotation.y = Math.sin(t * 0.12) * 0.035;
    shell.scale.setScalar(1 + Math.sin(t * 0.8) * 0.006 * settle);
    shellMetal.opacity = vis;
    shellDark.opacity = vis;
    shellGold.opacity = vis;
    shellMetal.depthWrite = vis > 0.9;
    shellDark.depthWrite = vis > 0.9;
    shellGold.depthWrite = vis > 0.9;
    shellTrim.visible = vis > 0.02;
    shellTrim.scale.setScalar(0.72 + 0.28 * settle);
    shellTrim.rotation.y = -twist * 0.35;
    shellSlits.visible = vis > 0.02;
    slitMat.color.set('#ff7a3a').multiplyScalar(vis * (0.55 + 0.45 * settle + 0.35 * S.dawn));
    gemMat.color.set('#ffc58a').multiplyScalar(vis * (1.25 + 0.9 * S.dawn + 0.4 * S.ignite));
  }

  function updateGrid(p, t) {
    const gv = S.grid * S.gridDim;
    grid.visible = gv > 0.012;
    if (grid.visible) {
      const grow = 0.8 + 0.2 * S.grid;
      grid.scale.setScalar(grow);
      for (const r of gridRings) {
        r.spin.rotation.z = r.def.phase + t * r.def.spin;
        r.mat.color.copy(r.baseColor).multiplyScalar(gv * r.def.weight * 1.1);
        r.orb.uVis.value = gv;
        r.orb.uScale.value = 0.82 + 0.18 * S.grid;
      }
    }
    const av = S.grid * (0.34 + 0.66 * S.gridDim) * S.calmDim;
    relay.visible = av > 0.012;
    if (relay.visible) {
      relay.rotation.z = t * 0.011;
      for (const a of relayArcs) {
        a.mat.color.copy(a.baseColor).multiplyScalar(av * a.def.bright);
        a.bead.uIntensity.value = av * 1.3;
        const u = (((t * a.def.speed + a.def.phase) % 1) + 1) % 1;
        a.curve.getPointAt(u, _v1);
        a.bead.mesh.position.copy(_v1);
        a.bead.mesh.quaternion.copy(camera.quaternion);
      }
    }
  }

  function updateCrossing(p, t) {
    const k = S.crossing;
    wake.visible = k > 0.012;
    warp.visible = k > 0.012;
    uWake.value = k * (1.55 + 0.2 * Math.sin(t * 0.9));
    wakeMotes.uVis.value = k;
    if (wake.visible) wake.scale.setScalar(0.94 + 0.06 * k);
    if (warp.visible) {
      warp.rotation.z = Math.atan2(WAKE_DIR.y, WAKE_DIR.x) + Math.sin(t * 0.2) * 0.028;
      for (const w of warpRings) {
        w.mat.color.set('#ff9a58').multiplyScalar(k * w.weight * 0.8);
        w.mesh.rotation.x = w.tilt + Math.sin(t * 0.25 + w.tilt) * 0.06;
        w.mesh.rotation.y = Math.sin(t * 0.18 + w.tilt) * 0.05;
      }
    }
  }

  function updateCradle(p, t) {
    const k = S.cradle;
    cradle.visible = k > 0.01;
    if (!cradle.visible) return;
    const eased = easeOutCubic(k);
    cradle.scale.setScalar(1.14 - 0.14 * eased);
    cradleTiltA.rotation.set(1.16 + 0.2 * (1 - eased), 0.0, -0.12 + 0.08 * (1 - eased));
    cradleTiltB.rotation.set(0.52 + 0.2 * (1 - eased), 0.52, 0.28 + 0.05 * (1 - eased));
    cradleTiltC.rotation.set(1.42 - 0.1 * (1 - eased), -0.12, 0.16);
    cradleSpinA.rotation.z = 0.35 + t * 0.026;
    cradleSpinB.rotation.z = 1.2 - t * 0.04;
    cradleSpinC.rotation.z = -0.6 + t * 0.02;
    cradleMetal.opacity = k;
    cradleGold.opacity = k;
    cradleMetal.depthWrite = k > 0.94;
    cradleGold.depthWrite = k > 0.94;
    _c1.set('#e8dcc8').lerp(_c2.set('#ffd6a8'), S.dawn);
    cradleTickMat.color.copy(_c1).multiplyScalar(k * (0.95 + 0.35 * S.dawn));
    _c1.set('#cfe8e0').lerp(_c2.set('#ffcf9c'), S.dawn);
    cradleHaloMat.color.copy(_c1).multiplyScalar(k * (0.62 + 0.35 * S.dawn));
    cradleSweepMat.color.set('#ffb47a').multiplyScalar(k * (0.85 + 0.9 * S.dawn + 0.25 * Math.sin(t * 0.6)));
  }

  function updateDawn(p, t) {
    const k = S.dawn;
    dawn.visible = k > 0.01;
    if (!dawn.visible) return;
    const pop = 0.82 + 0.18 * easeOutCubic(k);
    dawn.scale.setScalar(pop);
    dawnTilt.rotation.set(1.19, 0.05, 0.1);
    dawnSpin.rotation.z = Math.sin(t * 0.11) * 0.045;
    dawnArcMatA.color.set('#ffd2a2').multiplyScalar(k * 2.0);
    dawnArcMatB.color.set('#ffb066').multiplyScalar(k * 1.4);
    dawnArcMatC.color.set('#ffcf9c').multiplyScalar(k * 1.15);
    dawnRingMat.color.set('#ffcf9c').multiplyScalar(k * 0.65);
    for (const s of [swarmA, swarmHarvesters, swarmB]) {
      s.uVis.value = k;
      s.uScale.value = pop * (s === swarmHarvesters ? 0.85 : 1.0);
    }
    swarmTiltA.rotation.z = 0.1 + Math.sin(t * 0.045) * 0.018;
  }

  function updateAll(dt) {
    const p = state.p;
    const q = leadToAct(p);
    state.q = q;
    computeState(q);
    const t = state.time;

    updateCamera(t, p);
    updateWorldTransform(t);

    updateHalo(p, q, t);
    updateCore(q, t);
    updateLattice(q, t);
    updateGimbals(q, t);
    updateShell(q, t);
    updateGrid(q, t);
    updateCrossing(q, t);
    updateCradle(q, t);
    updateDawn(q, t);

    uT.value = t;

    // atmosphere follows the epoch
    hazeTeal.uIntensity.value = 0.035 + 0.04 * S.grid + 0.02 * S.dawn;
    hazeWarm.uIntensity.value = 0.028 + 0.03 * ss(0.05, 0.4, q) + 0.036 * S.dawn;
    hazeCore.uIntensity.value = 0.02 + 0.03 * ss(0.08, 0.4, q) + 0.045 * S.dawn + 0.04 * S.ignite;

    // bloom scales with the drama, stays restrained around type
    bloomPass.strength.value = tune.bloomStrength ?? (0.38 + 0.08 * S.ignite + 0.1 * S.dawn + 0.04 * S.cradle);
    bloomPass.radius.value = tune.bloomRadius ?? 0.58;
    bloomPass.threshold.value = tune.bloomThreshold ?? (0.72 - 0.05 * S.dawn - 0.03 * S.ignite);

    // a touch of exposure growth at the end
    renderer.toneMappingExposure = tune.exposure ?? (1.0 + 0.03 * S.dawn);

    // debug layer isolation
    if (tune.hide.length) {
      const map = { halo, plasma, lattice, gimbals, shell, grid, relay, wake, warp, cradle, dawn, backdrop, sky: skyGroup };
      for (const name of tune.hide) { const l = map[name]; if (l) l.visible = false; }
    }
  }

  // -------------------------------------------------------------------------
  // render loop
  // -------------------------------------------------------------------------

  function shouldRun() {
    return !disposed && visible && inView && !document.hidden;
  }

  let lastNow = 0;

  function loop(now) {
    rafId = 0;
    if (!shouldRun()) return;
    if (!lastNow) lastNow = now;
    let dt = (now - lastNow) / 1000;
    lastNow = now;
    if (!Number.isFinite(dt)) dt = 0.016;
    dt = Math.min(dt, 0.05);

    state.time += dt * (reduced ? 0.16 : 1);

    const diff = state.pTarget - state.p;
    if (Math.abs(diff) < 0.00005) state.p = state.pTarget;
    else state.p = damp(state.p, state.pTarget, reduced ? 10 : 7.5, dt);

    state.ptrX = damp(state.ptrX, state.ptrTargetX, 3.4, dt);
    state.ptrY = damp(state.ptrY, state.ptrTargetY, 3.4, dt);

    try {
      updateAll(dt);
      pipeline.render();
    } catch (err) {
      console.error('[evolution scene]', err);
      document.body.dataset.ready = 'error';
      canvas.dataset.error = String(err?.message || err);
      return;
    }

    if (!readyFired) {
      readyFired = true;
      document.body.dataset.ready = 'true';
      resolveReady?.();
      try { onReady?.(); } catch (e) { console.error(e); }
    }
    schedule();
  }

  function schedule() {
    if (rafId || !shouldRun()) return;
    rafId = requestAnimationFrame(loop);
  }

  function setProgress(p) {
    const v = Number(p);
    if (!Number.isFinite(v)) return;
    state.pTarget = clamp01(v);
  }
  function snapProgress(p) {
    const v = clamp01(Number(p) || 0);
    state.pTarget = v;
    state.p = v;
    if (!rafId) schedule();
  }
  function setPointer(nx, ny) {
    state.ptrTargetX = clamp01((Number(nx) + 1) / 2) * 2 - 1;
    state.ptrTargetY = clamp01((Number(ny) + 1) / 2) * 2 - 1;
    if (!Number.isFinite(state.ptrTargetX)) state.ptrTargetX = 0;
    if (!Number.isFinite(state.ptrTargetY)) state.ptrTargetY = 0;
  }
  function setVisible(v) {
    const next = !!v;
    if (visible === next) return;
    visible = next;
    if (visible) { lastNow = 0; schedule(); }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    io?.disconnect();
    ro?.disconnect();
    window.removeEventListener('resize', applyLayout);
    document.removeEventListener('visibilitychange', onVisibility);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose?.();
      const m = o.material;
      if (m) {
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose?.());
        else m.dispose?.();
      }
    });
    try { pipeline.dispose?.(); } catch {}
    try { renderer.dispose?.(); } catch {}
    state.ptrTargetX = 0;
  }

  // observers
  const onVisibility = () => { if (!document.hidden) { lastNow = 0; schedule(); } };
  document.addEventListener('visibilitychange', onVisibility);
  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((entries) => {
      for (const e of entries) inView = e.isIntersecting;
      if (inView) { lastNow = 0; schedule(); }
    }, { threshold: 0.01 });
    io.observe(canvas);
  }
  const ro = new ResizeObserver(() => { applyLayout(); });
  ro.observe(canvas.parentElement || canvas);
  window.addEventListener('resize', applyLayout);

  // initial layout + first frame
  applyLayout();
  computeState(0);
  updateAll(0.016);
  pipeline.render();
  // mark ready after first render (also done in loop; first frame here makes boot fast)
  readyFired = true;
  document.body.dataset.ready = 'true';
  resolveReady?.();
  try { onReady?.(); } catch (e) { console.error(e); }
  schedule();

  return {
    backend,
    ready,
    setProgress,
    snapProgress,
    setPointer,
    setVisible,
    dispose,
    get progress() { return state.p; },
    get act() { return state.q; },
    __debug: {
      renderer, scene, camera, state, bloomPass, pipeline, tune,
      layers: { world, skyGroup, halo, plasma, lattice, gimbals, shell, grid, relay, wake, warp, cradle, dawn, backdrop },
    },
  };
}
