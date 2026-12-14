/**
 * AETHER — shared WebGPU bootstrap.
 * One small, dependency-light module used by every 3D instrument on the site.
 */
import * as THREE from 'three/webgpu';

export function hasWebGPU() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

/**
 * Create a Three.js WebGPURenderer on an existing canvas.
 * WebGPURenderer automatically falls back to its WebGL2 backend when WebGPU
 * is unavailable, so the experience stays available everywhere.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {object} [opts]
 * @param {number} [opts.maxPixelRatio=1.75]
 * @param {boolean} [opts.alpha=false]
 * @param {boolean} [opts.antialias=true]
 * @param {number} [opts.exposure=1]
 * @param {boolean} [opts.forceWebGL=false]
 */
export async function createGPU(canvas, opts = {}) {
  const {
    maxPixelRatio = 1.75,
    alpha = false,
    antialias = true,
    exposure = 1,
    forceWebGL = false,
  } = opts;

  const renderer = new THREE.WebGPURenderer({
    canvas,
    alpha,
    antialias,
    forceWebGL,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));

  await renderer.init();

  const backend = renderer.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
  return { renderer, backend, THREE };
}

/**
 * Small helper: keep a WebGPU canvas perfectly sized to its parent, and
 * return a function that unsubscribes the observer.
 */
export function fitCanvas(canvas, renderer, camera, opts = {}) {
  const { maxPixelRatio = 1.75, onChange } = opts;

  const resize = () => {
    const host = canvas.parentElement || canvas;
    const rect = host.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(width, height, false);
    if (camera) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    onChange?.(width, height);
  };

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement || canvas);
  return () => ro.disconnect();
}

/** Clamp helper. */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Smoothstep helper. */
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Linear interpolation. */
export const lerp = (a, b, t) => a + (b - a) * t;
