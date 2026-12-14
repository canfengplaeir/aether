/**
 * AETHER — 02 / THE GRID
 * Sector 01 — Helios Cluster: an interactive stellar relay map.
 *
 * A living astro-navigation instrument: a warm star at the centre of a 3D relay
 * cluster, hairline guide orbits, curved light-arcs with travelling pulses, and
 * a slow scanning sweep. Rendered with three.js WebGPU + TSL; bloom via
 * RenderPipeline. DOM labels are projected from world space each frame.
 *
 * Public API (see BRIEF §5B):
 *   const scene = await createGridScene(canvas, options)
 *   options: { labelsEl, reducedMotion, onBackend, onReady, onHover, onSelect }
 *   returns: { backend, ready, setProgress, setVisible, focusNode, setPointer, dispose }
 *
 * Notes for integrators:
 *  - setProgress(p): p ∈ [0,1]; 0.5 is the composed resting frame. A subtle
 *    dolly + parallax is applied around it.
 *  - Labels are positioned via inline `transform: translate3d(x,y,0)` (top-left
 *    anchor, computed in JS) + `left:0; top:0`. Style typography/colour/border
 *    on `.grid-label`, but do not set transform/left/top/margin on it.
 *  - State classes on labels: is-hovered, is-active, is-suppressed; data-side
 *    exposes the chosen anchor ("top" | "right" | "bottom" | "left" |
 *    "top-left" | "top-right" | "bottom-left" | "bottom-right").
 */

import * as THREE from 'three/webgpu';
import {
  pass, uniform, color, mix, vec3, vec4, vec2, float, uv, sin, cos, fract,
  smoothstep, screenUV, instancedBufferAttribute, attribute, atan, pow, max, abs,
  normalView, positionViewDirection, positionLocal, mx_noise_float,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { createGPU } from '../lib/gpu.js';
import { NETWORK_NODES, FEATURED_NODES } from '../data.js';

/* ────────────────────────────────────────────────────────────────────────────
   Helpers & data
   ──────────────────────────────────────────────────────────────────────────── */

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const wrapPi = (a) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Linear-space RGB triple from a hex string (three's color management does the conversion). */
const rgb = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

/**
 * World-space layout of the cluster. x → right, y → up, z → toward camera.
 * Negative z = far side. SOL sits at the origin of the orbital frame.
 */
const NODE_LAYOUT = {
  sol: [0.0, 0.06, 0.0],
  luna: [-0.98, 0.92, 0.52],
  ares: [0.52, 0.92, -0.62],
  ceres: [1.28, -0.4, 0.58],
  europa: [2.62, 0.52, -0.38],
  titan: [-2.42, -0.62, -0.3],
  vega: [-0.15, 1.52, -0.9],
  altair: [1.95, 1.62, 0.15],
  orion: [3.02, -0.92, 0.56],
  helix: [-1.48, 1.32, 0.8],
  aurora: [-2.95, 0.78, 0.84],
  nyx: [0.72, -1.54, 0.82],
};

/**
 * Relay links. tier 1 = featured spokes from SOL (brighter, thicker, warmer
 * near the hub); tier 2 = the outer relay ring + inner lattice (finer, cooler).
 * lift/out shape the 3D bezier arch; count/speed/phase describe light packets.
 */
const LINKS = [
  // — primary spokes: SOL → featured relays
  { a: 'sol', b: 'luna', tier: 1, lift: 0.3, out: 0.1, count: 1, speed: 0.14, phase: 0.2 },
  { a: 'sol', b: 'europa', tier: 1, lift: 1.0, out: 0.35, count: 2, speed: 0.075, phase: 0.05 },
  { a: 'sol', b: 'titan', tier: 1, lift: 0.5, out: 0.18, count: 2, speed: 0.085, phase: 0.48 },
  { a: 'sol', b: 'nyx', tier: 1, lift: 0.45, out: 0.95, count: 1, speed: 0.1, phase: 0.62 },

  // — outer relay ring: aurora → helix → vega → altair → europa → orion → nyx → titan → aurora
  { a: 'aurora', b: 'helix', tier: 2, lift: 0.32, out: 0.2, count: 1, speed: 0.16, phase: 0.1 },
  { a: 'helix', b: 'vega', tier: 2, lift: 0.26, out: 0.24, count: 1, speed: 0.15, phase: 0.45 },
  { a: 'vega', b: 'altair', tier: 2, lift: 0.36, out: 0.28, count: 1, speed: 0.15, phase: 0.72 },
  { a: 'altair', b: 'europa', tier: 2, lift: 0.46, out: 0.4, count: 1, speed: 0.14, phase: 0.2 },
  { a: 'europa', b: 'orion', tier: 2, lift: 0.55, out: 0.32, count: 1, speed: 0.13, phase: 0.55 },
  { a: 'orion', b: 'nyx', tier: 2, lift: 0.45, out: 0.35, count: 1, speed: 0.14, phase: 0.85 },
  { a: 'nyx', b: 'titan', tier: 2, lift: -0.25, out: 0.22, count: 1, speed: 0.105, phase: 0.3 },
  { a: 'titan', b: 'aurora', tier: 2, lift: 0.32, out: 0.16, count: 1, speed: 0.16, phase: 0.66 },

  // — inner lattice
  { a: 'sol', b: 'ares', tier: 2, lift: 0.38, out: 0.16, count: 1, speed: 0.16, phase: 0.1 },
  { a: 'sol', b: 'ceres', tier: 2, lift: 0.28, out: 0.2, count: 1, speed: 0.17, phase: 0.52 },
  { a: 'luna', b: 'ares', tier: 2, lift: 0.34, out: 0.1, count: 1, speed: 0.18, phase: 0.8 },
  { a: 'ares', b: 'ceres', tier: 2, lift: 0.42, out: 0.36, count: 1, speed: 0.16, phase: 0.36 },
];

/** Label anchor candidates (desktop, then narrow stage). First valid option wins. */
const LABEL_CONFIG = {
  sol: { priority: 0, sides: ['top', 'right', 'top-right', 'left', 'bottom'], narrow: ['top', 'bottom', 'right', 'left'] },
  luna: { priority: 3, sides: ['left', 'top-left', 'bottom-left', 'bottom', 'top'], narrow: ['left', 'top-left', 'bottom', 'top'] },
  europa: { priority: 2, sides: ['bottom', 'bottom-left', 'left', 'top-left', 'top'], narrow: ['bottom', 'bottom-left', 'left', 'top-left'] },
  titan: { priority: 4, sides: ['bottom', 'bottom-left', 'left', 'top-left', 'top'], narrow: ['bottom', 'bottom-left', 'top-left', 'left'] },
  nyx: { priority: 1, sides: ['right', 'top-right', 'bottom-right', 'bottom', 'left'], narrow: ['right', 'top-right', 'bottom', 'bottom-right', 'left'] },
};

const ORBIT = new THREE.Vector3(0, 0, 0);
const CLUSTER_W = 6.2; // world width the composition is fitted around

/**
 * Minimal billboard quad for our instanced sprite batches: position + uv only.
 * (The plane's unused normal attribute would otherwise eat a vertex-buffer slot
 * against WebGPU's limit of 8 vertex buffers per pipeline.)
 */
function makeSpriteQuadGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.deleteAttribute('normal');
  return geo;
}

/** Radial soft-sprite batch: all additive glows (SOL, relay halos, haze) in one draw call. */
function buildGlowBatch(specs) {
  const n = specs.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n);
  // packed: [sharp, gain, -, -] — keeps instanced attributes to 4 (buffer budget)
  const pack = new Float32Array(n * 4);

  for (let i = 0; i < n; i++) {
    const s = specs[i];
    pos[i * 3] = s.pos[0];
    pos[i * 3 + 1] = s.pos[1];
    pos[i * 3 + 2] = s.pos[2];
    const c = rgb(s.color || '#ffffff');
    col[i * 3] = c[0];
    col[i * 3 + 1] = c[1];
    col[i * 3 + 2] = c[2];
    size[i] = s.size ?? 1;
    pack[i * 4] = s.sharp ?? 2.6;
    pack[i * 4 + 1] = s.gain ?? 1;
  }

  const posAttr = new THREE.InstancedBufferAttribute(pos, 3);
  const colAttr = new THREE.InstancedBufferAttribute(col, 3);
  const sizeAttr = new THREE.InstancedBufferAttribute(size, 1);
  const packAttr = new THREE.InstancedBufferAttribute(pack, 4);
  posAttr.setUsage(THREE.StaticDrawUsage);
  colAttr.setUsage(THREE.StaticDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  packAttr.setUsage(THREE.DynamicDrawUsage);

  const mat = new THREE.SpriteNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  mat.name = 'grid-glow';

  mat.positionNode = instancedBufferAttribute(posAttr);
  mat.scaleNode = instancedBufferAttribute(sizeAttr);

  const d = uv().sub(0.5).length().mul(2.0);
  const fall = max(float(0.0), float(1.0).sub(d));
  const pk = instancedBufferAttribute(packAttr);
  const alpha = pow(fall, pk.x);
  mat.colorNode = vec4(instancedBufferAttribute(colAttr).mul(pk.y), alpha);

  const mesh = new THREE.InstancedMesh(makeSpriteQuadGeometry(), mat, n);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.name = 'grid-glows';

  return {
    mesh, mat, count: n,
    pos, col, size, pack,
    posAttr, colAttr, sizeAttr, packAttr,
    setGain(i, v) { pack[i * 4 + 1] = v; },
  };
}

/** Thousands of fine stars: field shell, a tilted galactic band, plane dust, soft bokeh. */
function buildStarBatch(uTime) {
  const rand = mulberry32(2189);
  const gauss = () => {
    // Box–Muller (clamped)
    let u = 0;
    let v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return clamp(Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v), -2.6, 2.6);
  };

  const pos = [];
  const col = [];
  const size = [];
  const kind = []; // packed per-star: sharp, twinkle phase, speed, amp
  const colWarm = rgb('#ffd8b0');
  const colBone = rgb('#e9eef0');
  const colTeal = rgb('#bff1ec');
  const colAmber = rgb('#ffc79a');

  const push = (x, y, z, c, gain, s, sh, speed, amp) => {
    pos.push(x, y, z);
    col.push(c[0] * gain, c[1] * gain, c[2] * gain);
    size.push(s);
    kind.push(sh, rand() * TAU, speed, amp);
  };

  const pick = () => {
    const r = rand();
    if (r < 0.56) return colBone;
    if (r < 0.72) return colWarm;
    if (r < 0.86) return colTeal;
    return colAmber;
  };

  // 1) Deep field — a wide volume in front of the default camera so the sky
  //    actually reads, with generous margins for orbit parallax.
  const FIELD = 1700;
  for (let i = 0; i < FIELD; i++) {
    const d = 24 + Math.pow(rand(), 0.85) * 40; // 24..64 units from the camera
    const x = (rand() * 2 - 1) * d * 0.489 * 1.34;
    const y = 0.3 + (rand() * 2 - 1) * d * 0.3057 * 1.34;
    const z = 11.5 - d;
    const bright = rand() < 0.075;
    push(x, y, z, pick(),
      bright ? 1.1 + rand() * 1.25 : 0.3 + rand() * 0.72,
      bright ? 0.075 + rand() * 0.075 : 0.034 + rand() * 0.056,
      bright ? 2.6 : 2.4,
      0.3 + rand() * 1.3, 0.16 + rand() * 0.36);
  }

  // 1b) A sparse deep shell for parallax when the map is orbited.
  const SKY = 500;
  for (let i = 0; i < SKY; i++) {
    const t = rand() * TAU;
    const u = rand() * 2 - 1;
    const s = Math.sqrt(1 - u * u);
    const r = 20 + rand() * 36;
    push(Math.cos(t) * s * r, u * r * 0.72 + 0.3, Math.sin(t) * s * r, pick(),
      0.24 + rand() * 0.62, 0.036 + rand() * 0.055, 2.5, 0.25 + rand() * 1.0, 0.14 + rand() * 0.3);
  }

  // 2) Tilted galactic band — a soft diagonal veil of tiny dust across the stage.
  const BAND = 420;
  for (let i = 0; i < BAND; i++) {
    const t = rand() * 2 - 1;
    const d = 26 + rand() * 34;
    const spread = gauss() * 2.1;
    const bx = t * 17 + 1.5;
    const by = -t * 5.2 + 3.2;
    const ang = -0.42;
    const x = (bx + spread * Math.cos(ang)) * (d / 34);
    const y = (by + spread * Math.sin(ang)) * (d / 34);
    const z = 11.5 - d;
    push(x, y, z, pick(), 0.14 + rand() * 0.42, 0.024 + rand() * 0.044, 2.6,
      0.2 + rand() * 0.8, 0.1 + rand() * 0.3);
  }

  // 3) Fine plane dust around the cluster — gives the map its faint elliptical haze.
  const DUST = 700;
  for (let i = 0; i < DUST; i++) {
    const a = rand() * TAU;
    const rr = 0.7 + Math.pow(rand(), 0.62) * 8.0;
    const x = Math.cos(a) * rr;
    const z = Math.sin(a) * rr * 0.78;
    const y = gauss() * 0.42 - z * 0.06;
    push(x, y, z, rand() < 0.7 ? colTeal : colBone, 0.2 + rand() * 0.48,
      0.022 + rand() * 0.04, 2.7, 0.25 + rand() * 0.9, 0.15 + rand() * 0.34);
  }

  // 4) Soft near-camera bokeh — a handful of out-of-focus motes for depth.
  const BOKEH = 32;
  for (let i = 0; i < BOKEH; i++) {
    const x = (rand() * 2 - 1) * 7.5;
    const y = (rand() * 2 - 1) * 3.4 + 0.4;
    const z = 2.6 + rand() * 4.8;
    push(x, y, z, rand() < 0.24 ? colWarm : colBone, 0.12 + rand() * 0.24,
      0.026 + rand() * 0.044, 1.5, 0.15 + rand() * 0.4, 0.05);
  }

  const count = pos.length / 3;
  const posAttr = new THREE.InstancedBufferAttribute(new Float32Array(pos), 3);
  const colAttr = new THREE.InstancedBufferAttribute(new Float32Array(col), 3);
  const sizeAttr = new THREE.InstancedBufferAttribute(new Float32Array(size), 1);
  const kindAttr = new THREE.InstancedBufferAttribute(new Float32Array(kind), 4);

  const mat = new THREE.SpriteNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  mat.name = 'grid-stars';

  mat.positionNode = instancedBufferAttribute(posAttr);
  mat.scaleNode = instancedBufferAttribute(sizeAttr);

  const d = uv().sub(0.5).length().mul(2.0);
  const fall = max(float(0.0), float(1.0).sub(d));
  const kN = instancedBufferAttribute(kindAttr);
  const alpha = pow(fall, kN.x);
  const twinkle = float(1.0)
    .sub(kN.w.mul(0.5))
    .add(sin(uTime.mul(kN.z).add(kN.y)).mul(kN.w.mul(0.5)));
  mat.colorNode = vec4(instancedBufferAttribute(colAttr), alpha.mul(twinkle));

  const mesh = new THREE.InstancedMesh(makeSpriteQuadGeometry(), mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.name = 'grid-stars';
  return { mesh, count };
}

/** A handful of bright anchor stars with delicate 4-point sparkle crossings. */
function buildSparkleBatch(uTime) {
  const rand = mulberry32(77123);
  const N = 11;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const tw = new Float32Array(N * 3);
  const tints = ['#f4f1e8', '#ffe3c0', '#c9f8f2', '#f4f1e8', '#ffd6a6'].map(rgb);
  for (let i = 0; i < N; i++) {
    const d = 21 + rand() * 24;
    const x = (rand() * 2 - 1) * d * 0.489 * 1.05;
    const y = 0.5 + (rand() * 2 - 1) * d * 0.3057 * 1.05;
    const z = 11.5 - d;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    const c = tints[Math.floor(rand() * tints.length)];
    const gain = 0.85 + rand() * 0.6;
    col[i * 3] = c[0] * gain;
    col[i * 3 + 1] = c[1] * gain;
    col[i * 3 + 2] = c[2] * gain;
    size[i] = 0.42 + rand() * 0.46;
    tw[i * 3] = rand() * TAU;
    tw[i * 3 + 1] = 0.45 + rand() * 1.1;
    tw[i * 3 + 2] = 0.35 + rand() * 0.4;
  }
  const posAttr = new THREE.InstancedBufferAttribute(pos, 3);
  const colAttr = new THREE.InstancedBufferAttribute(col, 3);
  const sizeAttr = new THREE.InstancedBufferAttribute(size, 1);
  const twAttr = new THREE.InstancedBufferAttribute(tw, 3);

  const mat = new THREE.SpriteNodeMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  mat.name = 'grid-sparkles';
  mat.positionNode = instancedBufferAttribute(posAttr);
  mat.scaleNode = instancedBufferAttribute(sizeAttr);

  const p = uv().sub(0.5).mul(2.0);
  const r = p.length();
  const core = pow(max(float(0.0), float(1.0).sub(r)), 3.4);
  const ax = abs(p.x);
  const ay = abs(p.y);
  const horizontal = pow(max(float(0.0), float(1.0).sub(ax)), 2.6).mul(pow(max(float(0.0), float(1.0).sub(ay.mul(26.0))), 2.0));
  const vertical = pow(max(float(0.0), float(1.0).sub(ay)), 2.6).mul(pow(max(float(0.0), float(1.0).sub(ax.mul(26.0))), 2.0));
  const cross = horizontal.add(vertical).mul(0.28);
  const twN = instancedBufferAttribute(twAttr);
  const twinkle = float(1.0).sub(twN.z.mul(0.5)).add(sin(uTime.mul(twN.y).add(twN.x)).mul(twN.z.mul(0.5)));
  mat.colorNode = vec4(instancedBufferAttribute(colAttr), core.add(cross).mul(twinkle).mul(0.8));

  const mesh = new THREE.InstancedMesh(makeSpriteQuadGeometry(), mat, N);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.name = 'grid-sparkles';
  return { mesh, count: N };
}

/** Tick marks that sit just outside a guide orbit (custom quads, per-vertex alpha). */
function buildGuideTicks(radius, count, majorEvery, minorLen, majorLen, width) {
  const p = [];
  const al = [];
  const quad = (r0, r1, ang, w, alpha) => {
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    const tx = -cz;
    const tz = cx;
    const hw = w * 0.5;
    const pts = [
      [cx * r0 - tx * hw, cz * r0 - tz * hw],
      [cx * r0 + tx * hw, cz * r0 + tz * hw],
      [cx * r1 + tx * hw, cz * r1 + tz * hw],
      [cx * r0 - tx * hw, cz * r0 - tz * hw],
      [cx * r1 + tx * hw, cz * r1 + tz * hw],
      [cx * r1 - tx * hw, cz * r1 - tz * hw],
    ];
    for (const [x, z] of pts) {
      p.push(x, 0, z);
      al.push(alpha);
    }
  };
  for (let k = 0; k < count; k++) {
    const ang = (k / count) * TAU;
    const major = k % majorEvery === 0;
    quad(radius + 0.055, radius + 0.055 + (major ? majorLen : minorLen), ang,
      major ? width * 1.5 : width, major ? 0.62 : 0.26);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(al, 1));
  return geo;
}

/** Radar wedge: ring sector with angular + radial falloff, in the ecliptic plane. */
function buildSweepGeometry(r0, r1, span, radialSeg = 18, angularSeg = 30) {
  const p = [];
  const aA = [];
  const aR = [];
  const idx = [];
  for (let i = 0; i <= radialSeg; i++) {
    const rt = i / radialSeg;
    const r = lerp(r0, r1, rt);
    for (let j = 0; j <= angularSeg; j++) {
      const at = j / angularSeg;
      const ang = -at * span;
      p.push(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      aA.push(at);
      aR.push(rt);
    }
  }
  for (let i = 0; i < radialSeg; i++) {
    for (let j = 0; j < angularSeg; j++) {
      const a = i * (angularSeg + 1) + j;
      const b = a + 1;
      const c = a + angularSeg + 1;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(aA, 1));
  geo.setAttribute('aR', new THREE.Float32BufferAttribute(aR, 1));
  geo.setIndex(idx);
  return geo;
}

/**
 * Guide ring material: hairline orbit with a slow comet highlight and optional
 * dashed segments. `boost` lets focus/hover brighten it.
 */
function makeGuideMaterial({ tint, base, comet, cometSpeed, phase, dashCount = 0, dashFill = 0.5 }, uTime) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const u = uv().x;
  let bright = float(base);
  if (dashCount > 0) {
    const half = dashFill * 0.5;
    const dd = abs(fract(u.mul(dashCount).add(phase * 0.31)).sub(0.5));
    const on = float(1.0).sub(smoothstep(half - 0.012, half + 0.012, dd));
    const s = fract(u.sub(uTime.mul(cometSpeed)).add(phase));
    const c = pow(float(1.0).sub(s), 18.0).mul(comet);
    bright = bright.add(c).mul(on);
  } else {
    const s = fract(u.sub(uTime.mul(cometSpeed)).add(phase));
    const c = pow(float(1.0).sub(s), 18.0).mul(comet);
    bright = bright.add(c);
  }
  mat.colorNode = vec4(color(tint).mul(bright), 1.0);
  return mat;
}

/** Relay arc material: hairline curve with one or more comet packets gliding along it. */
function makeArcMaterial(link, uTime) {
  const tier = link.tier;
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const u = uv().x;
  const wrap = fract(u.mul(link.count).sub(uTime.mul(link.speed)).add(link.phase));
  const tail = pow(float(1.0).sub(wrap), link.count > 1 ? 14.0 : 9.5);
  const head = float(1.0).sub(smoothstep(0.0, 0.045, wrap));
  const fadeIn = smoothstep(0.0, link.fade, u);
  const fadeOut = float(1.0).sub(smoothstep(float(1.0).sub(link.fade), 1.0, u));
  const fade = fadeIn.mul(fadeOut);

  const baseB = tier === 1 ? 0.27 : 0.13;
  const pulseB = tier === 1 ? 2.8 : 1.8;
  const bright = float(baseB)
    .add(tail.mul(pulseB))
    .add(head.mul(pulseB * 0.55))
    .mul(fade);

  const warm = color('#ffbd84');
  const teal = color('#a8e0d8');
  const pulseCol = color('#fff1d8');
  const coolPulse = color('#e2fffa');
  const baseCol = tier === 1 ? mix(warm, teal, smoothstep(0.0, 0.42, u)) : color('#8fcac4');
  const hot = tail.mul(0.86).add(head.mul(0.55)).clamp(0.0, 1.0);
  const col = mix(baseCol, tier === 1 ? pulseCol : coolPulse, hot);
  mat.colorNode = vec4(col.mul(bright), 1.0);
  return mat;
}

/** Node halo ring material (tilted orbital rings + SOL's gyroscope rings). */
function makeNodeRingMaterial({ tint, boost, base, comet, cometSpeed, phase, dashCount = 0, dashFill = 0.55, gain = 1 }, uTime) {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const u = uv().x;
  let bright = float(base);
  if (dashCount > 0) {
    const half = dashFill * 0.5;
    const dd = abs(fract(u.mul(dashCount).add(phase * 0.43)).sub(0.5));
    const on = float(1.0).sub(smoothstep(half - 0.016, half + 0.016, dd));
    const s = fract(u.sub(uTime.mul(cometSpeed)).add(phase));
    const c = pow(float(1.0).sub(s), 14.0).mul(comet);
    bright = bright.add(c).mul(on);
  } else {
    const s = fract(u.sub(uTime.mul(cometSpeed)).add(phase));
    const c = pow(float(1.0).sub(s), 14.0).mul(comet);
    bright = bright.add(c);
  }
  const b = bright.add(boost.mul(0.55));
  mat.colorNode = vec4(color(tint).mul(b.mul(gain)), 1.0);
  return mat;
}

/* ────────────────────────────────────────────────────────────────────────────
   Scene factory
   ──────────────────────────────────────────────────────────────────────────── */

export async function createGridScene(canvas, options = {}) {
  if (!canvas) throw new Error('createGridScene: a canvas element is required');

  let labelsEl = options.labelsEl || null;
  const motionPref = options.reducedMotion === true || (
    options.reducedMotion !== false &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const drift = motionPref ? 0 : 1;
  const timeScale = motionPref ? 0.16 : 1;

  const onBackend = typeof options.onBackend === 'function' ? options.onBackend : null;
  const onReady = typeof options.onReady === 'function' ? options.onReady : null;
  const onHover = typeof options.onHover === 'function' ? options.onHover : null;
  const onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;
  const onError = typeof options.onError === 'function' ? options.onError : null;

  /* ── GPU + renderer ─────────────────────────────────────────────────────── */
  const { renderer, backend } = await createGPU(canvas, {
    maxPixelRatio: window.innerWidth < 760 ? 1.25 : 1.5,
    alpha: false,
    antialias: true,
    exposure: 1.04,
  });
  onBackend?.(backend);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050607');

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 140);

  // custom time uniform: gives us full control over pause + reduced motion
  // (TSL's built-in `time` is advanced by the renderer's animation loop, which
  // we do not use — our loop is manual so setVisible can fully pause rendering).
  let simTime = 0;
  const uTime = uniform(0);

  /* ── RenderPipeline: scene → restrained bloom → vignette + dither ──────── */
  const renderPipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  const scenePassColor = scenePass.getTextureNode('output');
  const bloomPass = bloom(scenePassColor, 0.62, 0.56, 0.72);
  const edge = screenUV.sub(0.5);
  const vd = vec2(edge.x.mul(1.12), edge.y.mul(1.0)).length();
  const vig = float(1.0).sub(smoothstep(0.33, 0.82, vd).mul(0.46));
  const grain = fract(
    sin(screenUV.x.mul(127.1).add(screenUV.y.mul(311.7))).mul(43758.5453)
  ).sub(0.5).mul(0.003);
  renderPipeline.outputNode = scenePassColor.add(bloomPass).mul(vig).add(grain);
  renderPipeline.outputColorTransform = true;

  /* ── Data model ─────────────────────────────────────────────────────────── */
  const nodes = [];
  const nodesById = new Map();
  NETWORK_NODES.forEach((data, i) => {
    const layout = NODE_LAYOUT[data.id];
    let p;
    if (layout) {
      p = new THREE.Vector3(layout[0], layout[1], layout[2]);
    } else {
      // graceful fallback for data changes: deterministic ring
      const a = (i / NETWORK_NODES.length) * TAU;
      p = new THREE.Vector3(Math.cos(a) * 2.4, Math.sin(a * 2) * 0.7, Math.sin(a) * 1.4);
    }
    const featuredIndex = FEATURED_NODES.findIndex((f) => f.id === data.id);
    const phase = (i * 17 + 5) % 31 / 31 * TAU;
    const node = {
      data, id: data.id, pos: p, featured: !!data.featured, featuredIndex,
      index: i, phase,
      sx: 0, sy: 0, inFront: true, onScreen: false,
      boost: 0,
      glowHalo: -1, glowCore: -1,
      ringMats: [], rings: [],
      label: null,
    };
    nodes.push(node);
    nodesById.set(node.id, node);
  });
  /* ── Glows: SOL (warm layers) + haze + every node halo/core ─────────────── */
  const glowSpecs = [];
  const addGlow = (s) => { glowSpecs.push(s); return glowSpecs.length - 1; };

  // ambient / atmospheric layers
  addGlow({ pos: [0, 0.05, 0], color: '#ff7b3e', size: 15, sharp: 2.5, gain: 0.022 });
  addGlow({ pos: [1.4, 0.6, -5.0], color: '#2f6e7a', size: 23, sharp: 2.6, gain: 0.032 });
  addGlow({ pos: [-2.0, -2.4, -6.0], color: '#1d3d4a', size: 26, sharp: 2.4, gain: 0.028 });

  // SOL layers (kept in named refs so we can breathe them)
  const solGlow = {
    outer: addGlow({ pos: [0, 0.06, 0], color: '#ff8246', size: 4.0, sharp: 2.7, gain: 0.095 }),
    mid: addGlow({ pos: [0, 0.06, 0], color: '#ffb978', size: 1.9, sharp: 2.7, gain: 0.27 }),
    inner: addGlow({ pos: [0, 0.06, 0], color: '#fff2dc', size: 0.62, sharp: 3.0, gain: 1.15 }),
    core: addGlow({ pos: [0, 0.06, 0], color: '#fffaf0', size: 0.3, sharp: 2.6, gain: 2.6 }),
  };

  for (const node of nodes) {
    if (node.id === 'sol') {
      node.boost = 0.85; // SOL is already the featured hub; keep a steady bias
      continue;
    }
    const isFeat = node.featured;
    const haloSize = isFeat ? 1.2 : 0.72;
    const haloGain = isFeat ? 0.27 : 0.14;
    const coreSize = isFeat ? 0.27 : 0.19;
    const coreGain = isFeat ? 2.5 : 1.7;
    const haloCol = isFeat ? '#7fd9cf' : '#66c4bc';
    const coreCol = isFeat ? '#f0fffb' : '#d8f6f1';
    node.glow = { haloSize, haloGain, coreSize, coreGain };
    node.glowHalo = addGlow({ pos: [node.pos.x, node.pos.y, node.pos.z], color: haloCol, size: haloSize, sharp: 2.6, gain: haloGain });
    node.glowCore = addGlow({ pos: [node.pos.x, node.pos.y, node.pos.z], color: coreCol, size: coreSize, sharp: 3.0, gain: coreGain });
  }

  const glowBatch = buildGlowBatch(glowSpecs);
  scene.add(glowBatch.mesh);

  const solBase = {
    outerSize: glowSpecs[solGlow.outer].size, outerGain: glowSpecs[solGlow.outer].gain,
    midSize: glowSpecs[solGlow.mid].size, midGain: glowSpecs[solGlow.mid].gain,
    innerSize: glowSpecs[solGlow.inner].size, innerGain: glowSpecs[solGlow.inner].gain,
    coreSize: glowSpecs[solGlow.core].size, coreGain: glowSpecs[solGlow.core].gain,
  };

  /* ── Stars ──────────────────────────────────────────────────────────────── */
  // The star volume is authored for a camera at z≈11.5. A parent group is scaled
  // with the camera distance in fitCamera so the sky keeps its density and
  // apparent size across desktop / narrow aspect ratios.
  const starGroup = new THREE.Group();
  const stars = buildStarBatch(uTime);
  const sparkles = buildSparkleBatch(uTime);
  starGroup.add(stars.mesh, sparkles.mesh);
  scene.add(starGroup);

  /* ── Guide orbits ───────────────────────────────────────────────────────── */
  const guideA = new THREE.Group();
  guideA.rotation.set(0.14, 0.0, -0.08);
  const guideB = new THREE.Group();
  guideB.rotation.set(0.58, 0.24, 0.3);
  const guideC = new THREE.Group();
  guideC.rotation.set(-0.42, 0.16, 0.3);
  scene.add(guideA, guideB, guideC);

  function addGuide(group, { radius, tube, tint, base, comet, cometSpeed, phase, dashCount, dashFill }) {
    const geo = new THREE.TorusGeometry(radius, tube, 5, 256);
    geo.rotateX(Math.PI / 2);
    const mat = makeGuideMaterial({ tint, base, comet, cometSpeed, phase, dashCount, dashFill }, uTime);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  }

  addGuide(guideA, { radius: 4.2, tube: 0.0047, tint: '#d6e5df', base: 0.16, comet: 0.5, cometSpeed: 0.032, phase: 0.2 });
  addGuide(guideB, { radius: 5.35, tube: 0.0038, tint: '#8fd3cc', base: 0.09, comet: 0.25, cometSpeed: 0.026, phase: 0.55, dashCount: 38, dashFill: 0.46 });
  addGuide(guideC, { radius: 3.05, tube: 0.0041, tint: '#e4d6be', base: 0.09, comet: 0.28, cometSpeed: 0.038, phase: 0.12, dashCount: 2, dashFill: 0.64 });

  // tick crown on the primary guide (reads as an astrolabe graduation)
  {
    const tickGeo = buildGuideTicks(4.2, 84, 7, 0.085, 0.18, 0.011);
    const tickMat = new THREE.MeshBasicNodeMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    tickMat.colorNode = vec4(color('#e9e2d3').mul(1.2), attribute('aAlpha', 'float'));
    const ticks = new THREE.Mesh(tickGeo, tickMat);
    ticks.renderOrder = 2;
    guideA.add(ticks);
  }

  /* ── Relay arcs ─────────────────────────────────────────────────────────── */
  const arcGroup = new THREE.Group();
  scene.add(arcGroup);
  const _from = new THREE.Vector3();
  const _to = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _p1 = new THREE.Vector3();
  const _p2 = new THREE.Vector3();
  const _out = new THREE.Vector3();

  for (const link of LINKS) {
    const from = nodesById.get(link.a);
    const to = nodesById.get(link.b);
    if (!from || !to) continue;
    _from.copy(from.pos);
    _to.copy(to.pos);
    _dir.copy(_to).sub(_from);
    const len = _dir.length();
    _out.set((_from.x + _to.x) * 0.5, 0, (_from.z + _to.z) * 0.5);
    if (_out.lengthSq() > 1e-5) _out.normalize(); else _out.set(0, 0, 0);

    _p1.copy(_from).addScaledVector(_dir, 0.26);
    _p1.x += _out.x * link.out;
    _p1.z += _out.z * link.out;
    _p1.y += link.lift;
    _p2.copy(_from).addScaledVector(_dir, 0.74);
    _p2.x += _out.x * link.out;
    _p2.z += _out.z * link.out;
    _p2.y += link.lift;

    const curve = new THREE.CubicBezierCurve3(_from.clone(), _p1.clone(), _p2.clone(), _to.clone());
    const tubeR = link.tier === 1 ? 0.0095 : 0.0052;
    const segs = link.tier === 1 ? 110 : 76;
    const geo = new THREE.TubeGeometry(curve, segs, tubeR, 5, false);
    const mat = makeArcMaterial({ ...link, fade: Math.min(0.16, 0.07 + 0.75 / Math.max(0.6, len)) }, uTime);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    arcGroup.add(mesh);
  }

  /* ── Node halo rings ────────────────────────────────────────────────────── */
  function addNodeRing(node, { radius, tube, tint, tiltX, tiltZ, spin, spinOffset, base, comet, cometSpeed, phase, dashCount, dashFill, gain = 1 }) {
    const geo = new THREE.TorusGeometry(radius, tube, 5, 96);
    const boost = uniform(0);
    const mat = makeNodeRingMaterial({ tint, boost, base, comet, cometSpeed, phase, dashCount, dashFill, gain }, uTime);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(node.pos);
    mesh.rotation.set(tiltX, spinOffset, tiltZ);
    mesh.renderOrder = 3;
    scene.add(mesh);
    node.rings.push({ mesh, tiltX, tiltZ, spin, spinOffset, boost });
    node.ringMats.push(boost);
    return mesh;
  }

  let ringI = 0;
  for (const node of nodes) {
    if (node.id === 'sol') {
      // SOL's own gyroscope: a warm inner corona ring + a dashed outer ring.
      addNodeRing(node, { radius: 0.52, tube: 0.0044, tint: '#ffb984', tiltX: 1.18, tiltZ: 0.25, spin: 0.13, spinOffset: 0.4, base: 0.36, comet: 0.55, cometSpeed: 0.09, phase: 0.15, gain: 1 });
      addNodeRing(node, { radius: 0.84, tube: 0.0033, tint: '#ffc99a', tiltX: 0.52, tiltZ: -0.5, spin: -0.09, spinOffset: 0.9, base: 0.26, comet: 0.4, cometSpeed: 0.07, phase: 0.6, dashCount: 3, dashFill: 0.62, gain: 1 });
      continue;
    }
    if (node.featured) {
      const seed = ringI++;
      addNodeRing(node, {
        radius: 0.155 + (seed % 3) * 0.018, tube: 0.005, tint: '#b6f1e9',
        tiltX: 1.08 + (seed % 2) * 0.32, tiltZ: 0.22 + (seed % 3) * 0.2,
        spin: 0.2, spinOffset: seed * 1.3, base: 0.42, comet: 0.55, cometSpeed: 0.12, phase: seed * 0.21, gain: 1.15,
      });
      addNodeRing(node, {
        radius: 0.245 + (seed % 2) * 0.025, tube: 0.003, tint: '#d9f5ef',
        tiltX: 0.5 + (seed % 3) * 0.22, tiltZ: -0.42 + (seed % 2) * 0.3,
        spin: -0.13, spinOffset: seed * 0.7 + 0.4, base: 0.28, comet: 0.35, cometSpeed: 0.08, phase: 0.4 + seed * 0.17,
        dashCount: 3, dashFill: 0.58, gain: 1,
      });
    } else {
      const seed = ringI++;
      addNodeRing(node, {
        radius: 0.075 + (seed % 4) * 0.016, tube: 0.0032, tint: '#8fd9d2',
        tiltX: 0.9 + (seed % 3) * 0.3, tiltZ: 0.25 + (seed % 2) * 0.35,
        spin: 0.16 + (seed % 3) * 0.02, spinOffset: seed * 1.7, base: 0.34, comet: 0.28, cometSpeed: 0.07,
        phase: seed * 0.23, gain: 0.95,
      });
    }
  }

  /* ── Scanning sweep + radar ping + focus reticle ────────────────────────── */
  const sweep = new THREE.Mesh(
    buildSweepGeometry(0.85, 5.75, 0.66),
    (() => {
      const m = new THREE.MeshBasicNodeMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const aA = attribute('aA', 'float');
      const aR = attribute('aR', 'float');
      // soft bell-shaped fan (no hard leading edge) — reads as a slow scan, not a beam
      const ang = pow(sin(aA.mul(Math.PI)), 2.2);
      const radial = smoothstep(0.0, 0.16, aR).mul(float(1.0).sub(smoothstep(0.6, 1.0, aR)));
      const alpha = ang.mul(0.058).mul(radial);
      const c = mix(color('#f2c9a2'), color('#a9e2da'), smoothstep(0.0, 0.5, aR));
      m.colorNode = vec4(c, alpha);
      return m;
    })()
  );
  sweep.renderOrder = 2;
  sweep.frustumCulled = false;
  scene.add(sweep);

  // expanding radar ping (child of guideA so it shares the ecliptic tilt)
  const uPingAlpha = uniform(0);
  const pingGeo = new THREE.TorusGeometry(1, 0.0012, 4, 180);
  pingGeo.rotateX(Math.PI / 2);
  const pingMat = new THREE.MeshBasicNodeMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  pingMat.colorNode = vec4(color('#c2ebe3'), uPingAlpha);
  const ping = new THREE.Mesh(pingGeo, pingMat);
  ping.renderOrder = 2;
  ping.frustumCulled = false;
  guideA.add(ping);

  // camera-facing focus reticle (ring + tick crown), follows hovered / active node
  const uRetPos = uniform(new THREE.Vector3(0, 0, 0));
  const uRetSize = uniform(0.001);
  const uRetSpin = uniform(0);
  const uRetOpacity = uniform(0);
  const retMat = new THREE.SpriteNodeMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  retMat.name = 'grid-reticle';
  {
    const p = uv().sub(0.5).mul(2.0);
    const rad = p.length();
    const ring = float(1.0).sub(smoothstep(0.0, 0.045, abs(rad.sub(0.66))));
    const ring2 = float(1.0).sub(smoothstep(0.0, 0.03, abs(rad.sub(0.78)))).mul(0.45);
    const ang = atan(p.y, p.x).div(TAU).add(0.5);
    const tickMask = smoothstep(0.42, 0.5, abs(fract(ang.mul(36)).sub(0.5)));
    const band = smoothstep(0.83, 0.86, rad).mul(float(1.0).sub(smoothstep(0.95, 0.985, rad)));
    const alpha = ring.add(ring2).add(tickMask.mul(band).mul(0.56)).mul(uRetOpacity);
    retMat.positionNode = uRetPos;
    retMat.scaleNode = uRetSize;
    retMat.rotationNode = uRetSpin;
    retMat.colorNode = vec4(color('#ffc092').mul(1.45), alpha);
  }
  const reticle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), retMat);
  reticle.frustumCulled = false;
  reticle.renderOrder = 6;
  scene.add(reticle);

  /* ── SOL plasma core sphere (adds organic heat inside the glow stack) ───── */
  let sunCore = null;
  {
    const geo = new THREE.SphereGeometry(0.14, 40, 28);
    const mat = new THREE.MeshBasicNodeMaterial();
    const ndv = normalView.dot(positionViewDirection).clamp(0.0, 1.0);
    const noise = mx_noise_float(
      positionLocal.mul(21.0).add(vec3(uTime.mul(0.5), uTime.mul(0.22), uTime.mul(-0.16)))
    );
    const limb = pow(ndv, 1.35);
    const c = mix(color('#ff6f2a'), color('#fff6e6'), limb);
    const heat = float(0.86).add(noise.mul(0.15)).add(sin(uTime.mul(1.3)).mul(0.035));
    mat.colorNode = c.mul(heat).mul(2.6);
    sunCore = new THREE.Mesh(geo, mat);
    sunCore.position.set(0, 0.06, 0);
    sunCore.renderOrder = 2;
    scene.add(sunCore);
  }

  /* ── Motion state ───────────────────────────────────────────────────────── */
  const state = {
    visibleWanted: true,
    inViewport: true,
    running: false,
    disposed: false,
    readyFired: false,
    width: 1,
    height: 1,
    aspect: 1,
    narrow: false,
    centerX: 0.5,
    centerY: 0.5,
    baseYaw: 0.28,
    basePitch: 0.32,
    baseDist: 11.5,
    fov: 34,
  };

  let userYaw = 0;
  let userPitch = 0;
  let yawVel = 0;
  let pitchVel = 0;
  let focusYaw = 0;
  let focusPitch = 0;
  let focusYawTarget = 0;
  let focusPitchTarget = 0;
  let pointerYaw = 0;
  let pointerPitch = 0;
  let pointerYawTarget = 0;
  let pointerPitchTarget = 0;
  let externalPointer = false;
  let prog = 0.5;
  let progCur = 0.5;

  let hoverId = null;      // effective hover (canvas or label)
  let canvasHoverId = null;
  let labelHoverId = null;
  let activeId = null;

  const _v = new THREE.Vector3();
  const _retPos = new THREE.Vector3();

  /* ── DOM labels ─────────────────────────────────────────────────────────── */
  const labelItems = [];
  const labelObservers = [];
  let labelsPrevStyle = null;

  function measureLabel(item) {
    const w = item.el.offsetWidth;
    const h = item.el.offsetHeight;
    if (w > 0 && h > 0) {
      item.w = w;
      item.h = h;
    }
  }

  function syncHover() {
    const next = canvasHoverId || labelHoverId || null;
    if (next === hoverId) return;
    hoverId = next;
    applyLabelClasses();
    onHover?.(hoverId ? nodesById.get(hoverId)?.data ?? null : null);
  }

  function applyLabelClasses() {
    for (const item of labelItems) {
      const id = item.node.id;
      item.el.classList.toggle('is-hovered', hoverId === id);
      const active = activeId === id;
      item.el.classList.toggle('is-active', active);
      item.el.setAttribute('aria-pressed', active ? 'true' : 'false');
      item.el.style.zIndex = (active || hoverId === id) ? '3' : '1';
    }
  }

  function setLabelSuppressed(item, suppressed) {
    if (item.suppressed === suppressed) return;
    item.suppressed = suppressed;
    item.el.classList.toggle('is-suppressed', suppressed);
    item.el.style.opacity = suppressed ? '0' : '1';
    item.el.style.pointerEvents = suppressed ? 'none' : 'auto';
    item.el.tabIndex = suppressed ? -1 : 0;
    if (suppressed) item.el.setAttribute('aria-hidden', 'true');
    else item.el.removeAttribute('aria-hidden');
    if (suppressed && document.activeElement === item.el) item.el.blur();
  }

  if (labelsEl) {
    labelsPrevStyle = {
      pointerEvents: labelsEl.style.pointerEvents,
      position: labelsEl.style.position,
      inset: labelsEl.style.inset,
    };
    labelsEl.style.pointerEvents = 'none';
    if (getComputedStyle(labelsEl).position === 'static') {
      labelsEl.style.position = 'absolute';
      labelsEl.style.inset = '0';
    }

    FEATURED_NODES.forEach((data, i) => {
      const node = nodesById.get(data.id);
      if (!node) return;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'grid-label';
      el.dataset.node = data.id;
      el.setAttribute('aria-label', `${data.label} — ${data.place}. ${data.role}, ${data.output}, ${data.status}.`);
      el.setAttribute('aria-pressed', 'false');
      el.style.position = 'absolute';
      el.style.left = '0';
      el.style.top = '0';
      el.style.pointerEvents = 'auto';
      el.style.willChange = 'transform';
      el.style.transform = 'translate3d(-999px,-999px,0)';

      const idx = document.createElement('span');
      idx.className = 'grid-label__idx';
      idx.textContent = String(i + 1).padStart(2, '0');
      const name = document.createElement('span');
      name.className = 'grid-label__name';
      name.textContent = data.label;
      const meta = document.createElement('span');
      meta.className = 'grid-label__meta';
      meta.textContent = data.place.toUpperCase();
      el.append(idx, name, meta);
      labelsEl.appendChild(el);

      const cfg = LABEL_CONFIG[data.id] || { priority: 5, sides: ['top', 'bottom', 'left', 'right'], narrow: ['top', 'bottom', 'left', 'right'] };
      const item = {
        node, el, idx: i, w: 0, h: 0, side: null,
        suppressed: true, okFrames: 0, gap: 15,
        priority: cfg.priority, sides: cfg.sides, narrow: cfg.narrow,
      };
      node.label = item;
      labelItems.push(item);

      el.addEventListener('pointerenter', () => {
        labelHoverId = data.id;
        syncHover();
      });
      el.addEventListener('pointerleave', () => {
        if (labelHoverId === data.id) labelHoverId = null;
        syncHover();
      });
      el.addEventListener('focus', () => {
        labelHoverId = data.id;
        syncHover();
      });
      el.addEventListener('blur', () => {
        if (labelHoverId === data.id) labelHoverId = null;
        syncHover();
      });
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        focusNode(data.id);
        onSelect?.(data);
      });
    });

    labelsEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        clearActive();
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      }
    });

    // keep cached sizes fresh when fonts load / viewport changes
    const ro = new ResizeObserver(() => {
      for (const item of labelItems) measureLabel(item);
    });
    for (const item of labelItems) {
      measureLabel(item);
      ro.observe(item.el);
    }
    labelObservers.push(ro);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (state.disposed) return;
        for (const item of labelItems) measureLabel(item);
      }).catch(() => {});
    }
  }

  function clearActive() {
    activeId = null;
    focusYawTarget = 0;
    focusPitchTarget = 0;
    applyLabelClasses();
  }

  /* ── Camera fitting ─────────────────────────────────────────────────────── */
  function fitCamera(w, h) {
    const aspect = w / Math.max(1, h);
    state.width = w;
    state.height = h;
    state.aspect = aspect;
    state.narrow = w < 760;
    const frac = lerp(0.86, 0.54, sstep(0.5, 1.6, aspect));
    const visW = CLUSTER_W / frac;
    const fov = 34;
    const tan = Math.tan((fov * Math.PI) / 360);
    const dist = visW / (2 * tan * aspect);
    const centerX = 0.5 + 0.2 * sstep(1.25, 1.6, aspect);
    const centerY = lerp(0.4, 0.48, sstep(0.55, 1.15, aspect));
    state.fov = fov;
    state.baseDist = dist;
    state.centerX = centerX;
    state.centerY = centerY;
    state.baseYaw = lerp(0.1, 0.28, sstep(0.55, 1.3, aspect));
    state.basePitch = lerp(0.25, 0.32, sstep(0.55, 1.3, aspect));
    camera.fov = fov;
    camera.aspect = aspect;
    camera.near = 0.1;
    camera.far = 400;
    if (starGroup) starGroup.scale.setScalar(dist / 11.5);
    camera.setViewOffset(w, h, -(centerX - 0.5) * w, (0.5 - centerY) * h, w, h);
    camera.updateProjectionMatrix();
  }

  function updateCamera(dt) {
    if (!drag.active) {
      userYaw += yawVel * dt;
      userPitch += pitchVel * dt;
      yawVel *= Math.exp(-dt * 3.0);
      pitchVel *= Math.exp(-dt * 3.6);
      if (Math.abs(yawVel) < 1e-4) yawVel = 0;
      if (Math.abs(pitchVel) < 1e-4) pitchVel = 0;
    }
    userYaw = clamp(userYaw, -1.0, 1.0);
    userPitch = clamp(userPitch, -0.24, 0.42);

    focusYaw = damp(focusYaw, focusYawTarget, 2.1, dt);
    focusPitch = damp(focusPitch, focusPitchTarget, 2.1, dt);
    pointerYaw = damp(pointerYaw, pointerYawTarget, 3.0, dt);
    pointerPitch = damp(pointerPitch, pointerPitchTarget, 3.0, dt);
    progCur = damp(progCur, prog, 2.6, dt);

    const t = simTime;
    const autoYaw = drift * (0.075 * Math.sin(t * 0.046) + 0.024 * Math.sin(t * 0.019 + 1.4));
    const autoPitch = drift * 0.016 * Math.sin(t * 0.039 + 0.7);
    const P = progCur - 0.5;

    const yaw = state.baseYaw + userYaw + autoYaw + focusYaw + pointerYaw + P * 0.1;
    const pitch = clamp(state.basePitch + userPitch + autoPitch + focusPitch + pointerPitch + P * 0.03, 0.05, 0.78);
    const dist = state.baseDist * (1 + P * 0.13);

    camera.position.set(
      ORBIT.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      ORBIT.y + Math.sin(pitch) * dist,
      ORBIT.z + Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(ORBIT.x + P * 0.1, ORBIT.y + P * 0.08, ORBIT.z);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  }

  /* ── Focus ──────────────────────────────────────────────────────────────── */
  function focusNode(id) {
    if (state.disposed) return;
    if (id === null || id === undefined || id === '') { clearActive(); return; }
    const key = String(id).toLowerCase();
    const node = nodesById.get(key);
    if (!node) { clearActive(); return; }

    activeId = node.id;
    const curYaw = state.baseYaw + userYaw;
    const curPitch = state.basePitch + userPitch;
    let targetYawAbs = curYaw;
    if (node.id !== 'sol') {
      const az = Math.atan2(node.pos.x - ORBIT.x, node.pos.z - ORBIT.z);
      const delta = clamp(wrapPi(az - curYaw) * 0.82, -1.55, 1.55);
      targetYawAbs = curYaw + delta;
    }
    focusYawTarget = targetYawAbs - curYaw;
    let elev = 0;
    if (node.id !== 'sol') {
      elev = Math.atan2(node.pos.y - ORBIT.y, Math.hypot(node.pos.x - ORBIT.x, node.pos.z - ORBIT.z));
    }
    focusPitchTarget = clamp((clamp(elev, -0.7, 0.7) * 0.5 - curPitch) * 0.5, -0.14, 0.14);
    applyLabelClasses();
    // refresh pointer hover suppression: highlight remains
    return node.data;
  }

  /* ── Pointer & drag ─────────────────────────────────────────────────────── */
  // Listen at the section level so the map can still be orbited / hovered where
  // the editorial overlay (heading, stats, shade) sits transparently over the
  // canvas. Interactive children (labels, node rows, links, buttons) keep their
  // own native behaviour.
  const drag = { active: false, id: -1, x: 0, y: 0, lastX: 0, lastY: 0, lastT: 0, moved: false, startX: 0, startY: 0, startT: 0 };
  const pointer = { x: 0, y: 0, inside: false, overUI: false };
  const pointerRoot = (canvas.closest && canvas.closest('section')) || canvas.parentElement || canvas;
  const UI_SELECTOR = 'button, a, input, select, textarea, label, [role="button"], .node-row, .grid-label';

  function isUIEvent(ev) {
    const t = ev.target;
    if (!t || typeof t.closest !== 'function') return false;
    if (labelsEl && labelsEl.contains(t)) return true;
    return !!t.closest(UI_SELECTOR);
  }

  function screenPick(px, py) {
    let best = null;
    let bestScore = 1;
    for (const node of nodes) {
      if (!node.onScreen) continue;
      const dx = px - node.sx;
      const dy = py - node.sy;
      const radius = node.featured ? 30 : 21;
      const score = Math.hypot(dx, dy) / radius;
      if (score < bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;
  }

  function updateCanvasHover(px, py) {
    const node = screenPick(px, py);
    const next = node ? node.id : null;
    if (next !== canvasHoverId) {
      canvasHoverId = next;
      syncHover();
    }
    return node;
  }

  function updateCursor() {
    if (state.disposed) return;
    let c = '';
    if (pointer.inside) {
      if (drag.active && drag.moved) c = 'grabbing';
      else if (!pointer.overUI) c = hoverId ? 'pointer' : 'grab';
    }
    pointerRoot.style.cursor = c;
  }

  const ac = new AbortController();
  const sig = ac.signal;

  canvas.style.touchAction = 'none';
  canvas.style.cursor = '';

  pointerRoot.addEventListener('pointerdown', (ev) => {
    if (drag.active) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (isUIEvent(ev)) return;
    // touch drags only start on the canvas itself — dragging on overlaid copy
    // must keep scrolling the page on mobile
    if (ev.pointerType === 'touch' && ev.target !== canvas) return;

    const rect = canvas.getBoundingClientRect();
    drag.active = true;
    drag.id = ev.pointerId;
    drag.moved = false;
    drag.startX = drag.lastX = ev.clientX;
    drag.startY = drag.lastY = ev.clientY;
    drag.startT = drag.lastT = performance.now();
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    yawVel = 0;
    pitchVel = 0;
    if (ev.pointerType !== 'touch') {
      pointer.x = ev.clientX - rect.left;
      pointer.y = ev.clientY - rect.top;
      pointer.inside = true;
      pointer.overUI = false;
    }
    // taking the controls cancels the auto-rotation toward a focused node,
    // but keeps the highlight
    focusYawTarget = 0;
    focusPitchTarget = 0;
    try { pointerRoot.setPointerCapture(ev.pointerId); } catch { /* noop */ }
    if (ev.cancelable) ev.preventDefault();
    updateCursor();
  }, { signal: sig });

  pointerRoot.addEventListener('pointermove', (ev) => {
    const isTouch = ev.pointerType === 'touch';

    if (drag.active && ev.pointerId === drag.id) {
      const now = performance.now();
      const dt = Math.max(0.006, Math.min(0.05, (now - drag.lastT) / 1000));
      const dx = ev.clientX - drag.lastX;
      const dy = ev.clientY - drag.lastY;
      if (!drag.moved) {
        const total = Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY);
        if (total > 4) drag.moved = true;
      }
      if (drag.moved) {
        const kx = 0.0048;
        const ky = 0.0032;
        const dYaw = dx * kx;
        const dPitch = dy * ky;
        userYaw = clamp(userYaw + dYaw, -1.0, 1.0);
        userPitch = clamp(userPitch + dPitch, -0.24, 0.42);
        yawVel = lerp(yawVel, dYaw / dt, 0.4);
        pitchVel = lerp(pitchVel, dPitch / dt, 0.4);
      }
      drag.lastX = ev.clientX;
      drag.lastY = ev.clientY;
      drag.lastT = now;
      drag.x = ev.clientX;
      drag.y = ev.clientY;
      if (drag.moved) {
        pointer.overUI = false;
        if (hoverId) {
          canvasHoverId = null;
          syncHover();
        }
      }
      updateCursor();
      return;
    }

    if (isTouch) return;

    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    pointer.x = x;
    pointer.y = y;
    pointer.inside = true;
    const overUI = isUIEvent(ev);
    pointer.overUI = overUI;
    if (overUI) {
      if (canvasHoverId) { canvasHoverId = null; syncHover(); }
    } else {
      updateCanvasHover(x, y);
      // pointer parallax (only when the integration does not drive parallax
      // itself via setPointer)
      if (!externalPointer && !motionPref) {
        const nx = (x / Math.max(1, state.width)) * 2 - 1;
        const ny = (y / Math.max(1, state.height)) * 2 - 1;
        pointerYawTarget = clamp(nx, -1, 1) * 0.032;
        pointerPitchTarget = clamp(ny, -1, 1) * 0.018;
      }
    }
    updateCursor();
  }, { signal: sig });

  function endDrag(ev) {
    if (!drag.active || ev.pointerId !== drag.id) return;
    drag.active = false;
    try { pointerRoot.releasePointerCapture(ev.pointerId); } catch { /* noop */ }
    if (ev.pointerType === 'touch') {
      pointer.inside = false;
      pointer.overUI = false;
      if (canvasHoverId) { canvasHoverId = null; syncHover(); }
    }
    if (ev.type === 'pointerup' && !drag.moved) {
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const node = screenPick(x, y);
      if (node) {
        focusNode(node.id);
        onSelect?.(node.data);
      }
    }
    drag.id = -1;
    pointer.overUI = false;
    updateCursor();
  }
  pointerRoot.addEventListener('pointerup', endDrag, { signal: sig });
  pointerRoot.addEventListener('pointercancel', endDrag, { signal: sig });

  pointerRoot.addEventListener('pointerleave', () => {
    if (drag.active) return;
    pointer.inside = false;
    pointer.overUI = false;
    if (canvasHoverId) {
      canvasHoverId = null;
      syncHover();
    }
    if (!externalPointer) {
      pointerYawTarget = 0;
      pointerPitchTarget = 0;
    }
    updateCursor();
  }, { signal: sig });

  /* ── Projection + label placement ───────────────────────────────────────── */
  function projectAll() {
    let anyHoverUpdate = false;
    for (const node of nodes) {
      _v.copy(node.pos).project(camera);
      const x = (_v.x * 0.5 + 0.5) * state.width;
      const y = (-_v.y * 0.5 + 0.5) * state.height;
      node.inFront = _v.z > -1 && _v.z < 1;
      node.sx = x;
      node.sy = y;
      node.onScreen = node.inFront && x > -70 && x < state.width + 70 && y > -70 && y < state.height + 70;
    }
  }

  function rectForSide(side, px, py, w, h, gap) {
    switch (side) {
      case 'top': return { x: px - w * 0.5, y: py - gap - h };
      case 'bottom': return { x: px - w * 0.5, y: py + gap };
      case 'left': return { x: px - gap - w, y: py - h * 0.5 };
      case 'right': return { x: px + gap, y: py - h * 0.5 };
      case 'top-left': return { x: px - gap - w, y: py - gap - h };
      case 'top-right': return { x: px + gap, y: py - gap - h };
      case 'bottom-left': return { x: px - gap - w, y: py + gap };
      case 'bottom-right': return { x: px + gap, y: py + gap };
      default: return { x: px - w * 0.5, y: py - gap - h };
    }
  }

  function rectOverlap(a, b, pad) {
    return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
  }

  function candidateFits(item, rect) {
    const W = state.width;
    const H = state.height;
    const narrow = state.narrow;
    const shifted = state.centerX > 0.58;
    const leftLimit = shifted ? W * 0.42 + 4 : 8;
    const rightLimit = W - 9;
    const topLimit = narrow ? 8 : 82;
    const bottomLimit = narrow ? H - 8 : H - 132;

    if (rect.x < leftLimit || rect.x + item.w > rightLimit) return false;
    if (rect.y < topLimit || rect.y + item.h > bottomLimit) return false;

    // other labels
    for (const other of labelItems) {
      if (other === item || other.suppressed || !other.rect) continue;
      if (rectOverlap(rect, other.rect, 5)) return false;
    }

    // node cores / small halos (do not cover another node)
    for (const n of nodes) {
      if (n === item.node || !n.onScreen) continue;
      const rad = n.featured ? (narrow ? 11 : 13) : (narrow ? 7 : 9);
      const cx = clamp(n.sx, rect.x, rect.x + item.w);
      const cy = clamp(n.sy, rect.y, rect.y + item.h);
      const dx = n.sx - cx;
      const dy = n.sy - cy;
      if (dx * dx + dy * dy < rad * rad) return false;
    }
    return true;
  }

  function updateLabels() {
    if (!labelItems.length) return;
    for (const item of labelItems) item.rect = null;
    const order = [...labelItems].sort((a, b) => {
      const ah = (a.node.id === hoverId || a.node.id === activeId) ? 0 : 1;
      const bh = (b.node.id === hoverId || b.node.id === activeId) ? 0 : 1;
      if (ah !== bh) return ah - bh;
      return a.priority - b.priority;
    });

    const narrow = state.narrow;
    const gap = narrow ? 11 : 15;
    const placed = [];
    for (const item of order) {
      const node = item.node;
      if (item.w === 0 || item.h === 0) measureLabel(item);
      if (!node.onScreen || item.w === 0 || item.h === 0) {
        setLabelSuppressed(item, true);
        item.side = null;
        item.okFrames = 0;
        continue;
      }
      const pref = (narrow ? item.narrow : item.sides).filter(Boolean);
      const tryOrder = item.side ? [item.side, ...pref.filter((s) => s !== item.side)] : pref;
      let chosen = null;
      for (const side of tryOrder) {
        const rect = rectForSide(side, node.sx, node.sy, item.w, item.h, gap);
        if (candidateFits(item, rect)) { chosen = { side, rect }; break; }
      }
      // note: candidateFits checks against other.suppressed; suppressed labels have no rect
      if (chosen) {
        item.okFrames++;
        if (item.suppressed && item.okFrames < 2) {
          item.rect = null;
          continue;
        }
        item.side = chosen.side;
        item.rect = chosen.rect;
        item.el.dataset.side = chosen.side;
        item.el.style.transform = `translate3d(${chosen.rect.x.toFixed(2)}px, ${chosen.rect.y.toFixed(2)}px, 0)`;
        setLabelSuppressed(item, false);
        placed.push(item);
      } else {
        setLabelSuppressed(item, true);
        item.side = null;
        item.okFrames = 0;
      }
    }
  }

  /* ── Per-frame visuals ──────────────────────────────────────────────────── */
  const _labelTmp = new THREE.Vector3();

  function updateVisuals(t, dt) {
    // SOL breathing
    const s1 = 0.5 + 0.5 * Math.sin(t * 0.52);
    const s2 = 0.5 + 0.5 * Math.sin(t * 1.17 + 1.1);
    glowBatch.setGain(solGlow.outer, solBase.outerGain * (1 + 0.08 * s1));
    glowBatch.setGain(solGlow.mid, solBase.midGain * (1 + 0.1 * s1));
    glowBatch.setGain(solGlow.inner, solBase.innerGain * (1 + 0.12 * s2));
    glowBatch.setGain(solGlow.core, solBase.coreGain * (1 + 0.16 * s2));
    glowBatch.size[solGlow.mid] = solBase.midSize * (1 + 0.04 * s1);
    glowBatch.size[solGlow.inner] = solBase.innerSize * (1 + 0.06 * s2);

    // relay glows + ring boost
    for (const node of nodes) {
      if (node.id === 'sol') {
        const boost = node.boost + (activeId === 'sol' ? 0.35 : 0) + (hoverId === 'sol' ? 0.5 : 0);
        for (const m of node.ringMats) m.value = boost;
        continue;
      }
      const hovered = hoverId === node.id;
      const active = activeId === node.id;
      const target = hovered ? 1 : (active ? 0.85 : 0);
      node.boost = damp(node.boost, target, hovered ? 9 : 6, dt);
      const b = node.boost;
      const breath = 0.5 + 0.5 * Math.sin(t * 0.72 + node.phase);
      const hi = hovered || active;
      const gb = node.glow;
      glowBatch.size[node.glowHalo] = gb.haloSize * (1 + 0.06 * breath + 0.24 * b);
      glowBatch.setGain(node.glowHalo, gb.haloGain * (1 + 0.14 * breath + (hi ? 1.25 * b : 0)));
      glowBatch.size[node.glowCore] = gb.coreSize * (1 + 0.1 * b);
      glowBatch.setGain(node.glowCore, gb.coreGain * (1 + 0.12 * breath + 0.75 * b));
      for (const m of node.ringMats) m.value = b;
    }
    glowBatch.sizeAttr.needsUpdate = true;
    glowBatch.packAttr.needsUpdate = true;

    // halo rings tumble slowly around their tilted axes
    for (const node of nodes) {
      for (const r of node.rings) {
        r.mesh.rotation.x = r.tiltX + Math.sin(t * 0.11 + node.phase) * 0.06;
        r.mesh.rotation.z = r.tiltZ + Math.cos(t * 0.09 + node.phase * 0.7) * 0.06;
        r.mesh.rotation.y = r.spinOffset + t * r.spin;
      }
    }

    // scanning sweep + ping
    sweep.rotation.y = -t * 0.075;
    const pingCycle = 8.6;
    const pingPh = ((t / pingCycle) % 1 + 1) % 1;
    const pingR = lerp(0.72, 5.7, Math.pow(pingPh, 0.82));
    ping.scale.setScalar(pingR);
    uPingAlpha.value = 0.34 * Math.pow(1 - pingPh, 2.0) * Math.min(1, pingPh * 10);

    // reticle follows hovered node first, else the active node
    const targetNode = hoverId ? nodesById.get(hoverId) : (activeId ? nodesById.get(activeId) : null);
    const retTarget = targetNode ? 1 : 0;
    const retSizeTarget = targetNode ? (targetNode.id === 'sol' ? 1.34 : (targetNode.featured ? 0.92 : 0.66)) : 0.8;
    if (targetNode) {
      _retPos.copy(targetNode.pos);
      _retPos.y += 0.02;
    }
    const k = 1 - Math.exp(-10 * dt);
    _labelTmp.copy(uRetPos.value);
    _labelTmp.lerp(_retPos, k);
    uRetPos.value.copy(_labelTmp);
    uRetSize.value = damp(uRetSize.value, retSizeTarget, 8, dt);
    uRetOpacity.value = damp(uRetOpacity.value, retTarget * 0.86, 9, dt);
    uRetSpin.value = t * 0.12;
    reticle.visible = uRetOpacity.value > 0.004;
  }

  /* ── Resize + loop ──────────────────────────────────────────────────────── */
  let resizeObserver = null;
  function resize() {
    const host = canvas.parentElement || canvas;
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width || window.innerWidth || 1));
    const h = Math.max(1, Math.round(r.height || window.innerHeight || 1));
    fitCamera(w, h);
    const cap = state.narrow ? 1.25 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(w, h, false);
    for (const item of labelItems) measureLabel(item);
    if (state.running) schedule();
  }

  let rafId = 0;
  let lastNow = 0;
  let firstFrame = true;
  let readyResolve;
  const ready = new Promise((res) => { readyResolve = res; });
  let frames = 0;
  let fps = 0;
  let fpsAccum = 0;
  let fpsFrames = 0;

  function tick(now) {
    rafId = 0;
    if (state.disposed) return;
    let dt = (now - lastNow) / 1000;
    lastNow = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);

    simTime += dt * timeScale;
    uTime.value = simTime;

    updateCamera(dt);
    projectAll();

    // hover picking from the last known pointer position (keeps hover honest
    // while the camera drifts under a still pointer)
    if (pointer.inside && !drag.active && !pointer.overUI) {
      updateCanvasHover(pointer.x, pointer.y);
      updateCursor();
      // keep pointer parallax targets alive
      if (!externalPointer && !motionPref) {
        const nx = (pointer.x / Math.max(1, state.width)) * 2 - 1;
        const ny = (pointer.y / Math.max(1, state.height)) * 2 - 1;
        pointerYawTarget = clamp(nx, -1, 1) * 0.032;
        pointerPitchTarget = clamp(ny, -1, 1) * 0.018;
      }
    }

    updateVisuals(simTime, dt);
    updateLabels();

    try {
      renderPipeline.render();
    } catch (err) {
      state.disposed = true;
      state.running = false;
      onError?.(err);
      return;
    }

    frames++;
    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.5) { fps = fpsFrames / fpsAccum; fpsAccum = 0; fpsFrames = 0; }

    if (firstFrame) {
      firstFrame = false;
      if (!state.readyFired) {
        state.readyFired = true;
        onReady?.();
        readyResolve?.();
      }
    }

    if (state.running) rafId = requestAnimationFrame(tick);
  }

  function schedule() {
    if (state.disposed || rafId) return;
    lastNow = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function updateRunning() {
    const should = state.visibleWanted && state.inViewport && !document.hidden && !state.disposed;
    if (should === state.running) return;
    state.running = should;
    if (should) schedule();
    else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  /* ── Initial sizing & observers ─────────────────────────────────────────── */
  resize();

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!state.disposed) resize();
    });
    resizeObserver.observe(canvas.parentElement || canvas);
  }
  window.addEventListener('resize', () => { if (!state.disposed) resize(); }, { signal: sig });

  let intersectionObserver = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      state.inViewport = entry ? entry.isIntersecting : true;
      updateRunning();
    }, { threshold: 0.02 });
    intersectionObserver.observe(canvas);
  }

  document.addEventListener('visibilitychange', () => {
    if (state.disposed) return;
    if (document.hidden) {
      state.running = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    } else {
      updateRunning();
    }
  }, { signal: sig });

  /* ── First frame ────────────────────────────────────────────────────────── */
  state.running = true;
  lastNow = performance.now();
  tick(lastNow);
  // tick() re-schedules itself only when state.running is set; ensure the
  // loop is actually spinning even if IntersectionObserver has not fired yet.
  if (state.running && !rafId) schedule();

  /* ── Public API ─────────────────────────────────────────────────────────── */
  const api = {
    backend,
    ready,
    setProgress(value) {
      const v = Number(value);
      prog = clamp(Number.isFinite(v) ? v : 0.5, 0, 1);
    },
    setVisible(v) {
      state.visibleWanted = !!v;
      updateRunning();
    },
    focusNode(id) {
      return focusNode(id);
    },
    setPointer(nx, ny) {
      if (nx === null || nx === undefined || !Number.isFinite(Number(nx)) || ny === null || ny === undefined || !Number.isFinite(Number(ny))) {
        externalPointer = false;
        pointerYawTarget = 0;
        pointerPitchTarget = 0;
        return;
      }
      externalPointer = true;
      pointerYawTarget = clamp(Number(nx), -1, 1) * 0.034;
      pointerPitchTarget = clamp(Number(ny), -1, 1) * 0.02;
    },
    dispose() {
      if (state.disposed) return;
      state.disposed = true;
      state.running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      ac.abort();
      try { resizeObserver?.disconnect(); } catch { /* noop */ }
      try { intersectionObserver?.disconnect(); } catch { /* noop */ }
      for (const ro of labelObservers) { try { ro.disconnect(); } catch { /* noop */ } }
      labelObservers.length = 0;
      for (const item of labelItems) {
        try { item.el.remove(); } catch { /* noop */ }
      }
      labelItems.length = 0;
      if (labelsEl && labelsPrevStyle) {
        labelsEl.style.pointerEvents = labelsPrevStyle.pointerEvents;
        labelsEl.style.position = labelsPrevStyle.position;
        labelsEl.style.inset = labelsPrevStyle.inset;
      }
      try { renderPipeline.dispose(); } catch { /* noop */ }
      try {
        scene.traverse((o) => {
          if (o.geometry) o.geometry.dispose?.();
          const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
          for (const m of mats) m.dispose?.();
        });
      } catch { /* noop */ }
      try { pointerRoot.style.cursor = ''; canvas.style.cursor = ''; canvas.style.touchAction = ''; } catch { /* noop */ }
      try {
        const p = renderer.dispose?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch { /* noop */ }
    },
    // debug helpers (non-contract; harmless extras used by dev/grid.html)
    get debug() {
      return {
        backend,
        fps: () => fps,
        frames: () => frames,
        setLayer: (name, v) => {
          const on = !!v;
          if (name === 'glows') glowBatch.mesh.visible = on;
          else if (name === 'stars') starGroup.visible = on;
          else if (name === 'arcs') arcGroup.visible = on;
          else if (name === 'guides') { guideA.visible = guideB.visible = guideC.visible = on; }
          else if (name === 'rings') for (const n of nodes) for (const r of n.rings) r.mesh.visible = on;
          else if (name === 'sweep') { sweep.visible = on; ping.visible = on; }
          else if (name === 'sun' && sunCore) sunCore.visible = on;
        },
        state: () => ({
          hoverId, activeId, progress: prog, progCur,
          yaw: state.baseYaw + userYaw + focusYaw,
          pitch: state.basePitch + userPitch + focusPitch,
          camera: camera.position.toArray().map((v) => +v.toFixed(2)),
          width: state.width, height: state.height,
          labels: labelItems.map((l) => ({
            id: l.node.id, side: l.side, suppressed: l.suppressed,
            x: l.rect?.x ?? null, y: l.rect?.y ?? null, w: l.w, h: l.h,
          })),
          nodes: nodes.map((n) => ({ id: n.id, x: +n.sx.toFixed(1), y: +n.sy.toFixed(1), on: n.onScreen })),
          glowCount: glowBatch.count,
          glowSizes: Array.from(glowBatch.size).map((v) => +v.toFixed(2)),
          glowGains: Array.from({ length: glowBatch.count }, (_, i) => +glowBatch.pack[i * 4 + 1].toFixed(2)),
          glowKeys: nodes.map((n) => ({ id: n.id, halo: n.glowHalo, core: n.glowCore })),
        }),
      };
    },
  };

  return api;
}
