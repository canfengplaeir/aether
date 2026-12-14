/**
 * Production build wrapper.
 * On Windows the system temp directory can be protected on some machines;
 * esbuild needs a writable temp dir to bundle. Point TMP/TEMP at a local
 * scratch folder for the duration of the build, then hand over to Vite.
 */
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'vite';

const tmp = resolve('.tmp');
mkdirSync(tmp, { recursive: true });
process.env.TMP = tmp;
process.env.TEMP = tmp;

try {
  await build();
} finally {
  try { rmSync(tmp, { recursive: true, force: true }); } catch { /* best-effort */ }
}
