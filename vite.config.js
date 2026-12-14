import { defineConfig } from 'vite';

// GitHub Pages project sites live at /<repo>/. GitHub Actions provides
// GITHUB_REPOSITORY and GITHUB_ACTIONS; local dev/preview stays at the root.
// Override with VITE_BASE if the repo is renamed or served from a custom domain.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] || 'aether';
const base =
  process.env.VITE_BASE ||
  (process.env.GITHUB_ACTIONS === 'true' ? `/${repo}/` : '/');

// Windows-safe config for a busy shared workspace: polling avoids occasional
// EBUSY crashes from the native file watcher when editors write atomically.
export default defineConfig({
  base,
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    // Several agents edit the tree at once; live reload during QA made
    // screenshots nondeterministic. Pages fetch fresh modules on reload.
    hmr: false,
    watch: {
      usePolling: true,
      interval: 180,
      ignored: ['**/node_modules/**', '**/.git/**', '**/*.tmpdir/**', '**/.*.tmpdir/**'],
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4180,
    strictPort: true,
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2200,
  },
});
