# AETHER — QA & verification record

Environment: Windows, Node 24.18, Chromium 158 / NVIDIA Blackwell via `ego-browser` CDP, production preview `http://127.0.0.1:4180/` unless noted. Viewport defaults to 1440×900.

## Build

- `npm install` — clean.
- `npm run build` → `node scripts/build.mjs` → Vite 7.3.8: **27 modules transformed**, 6 lazy scene chunks + shared Three/GPU chunk, CSS 101.95 kB (gzip 24.97 kB), entry 56.58 kB (gzip 17.63 kB), `gpu` chunk 1.13 MB (gzip 311.74 kB).
- `dist/` contains `index.html`, `og.jpg`, `favicon.svg`, `site.webmanifest`, public art assets, self-hosted fonts.
- Public assets verified in `dist/assets/`: `aether-mark.svg`, `helios-schematic.svg`, `certified-seal.svg`, `helios-still.webp`.

## Renderer / console

- `window.__aether.state.backends` → `{ hero: 'webgpu', grid: 'webgpu', evolution: 'webgpu' }`.
- `window.__logs` → `[]`, `window.__aetherErrors` → `[]` after: boot, idle, full scroll, ignite, dialog open/close, tab switching, node focus, resize, mobile flows.
- Earlier WebGPU validation errors (sprite vertex-buffer count > 8; an `InstancedBufferAttribute` mis-flag; shader `NaN`; hero flare seam) were found and eliminated by the owning scene agents:
  - grid: packed instanced data into 4 attributes and removed unused normals → 7 vertex buffers.
  - evolution: passed real `THREE.InstancedBufferAttribute`s for per-instance clouds.
  - hero: fixed backdrop screen-Y flip, restored plasma limb darkening, and gated the broad flare/wave to the `ignite()` burst only (rest state hidden, no seam).
- Hero dark-page FPS measured by hero agent: **80.6 fps at 2160×1350 (DPR 1.5)**; **61.7 fps at 390×844 DPR 1.25**; 131,109 tris / 231 calls. Evolution: ~43k tris seed → ~101k dawn. Grid: ~64–246 raf fps depending shared GPU load.

## Viewports

Measured heading line masks (`scrollWidth > clientWidth`) after reveal:

| Viewport | scrollWidth | clipped lines | Notes |
|---|---|---|---|
| 1920×1080 | 1920 | 0 | hero/premise/grid/standard/tech captured and reviewed |
| 1440×900 | 1440 | 0 | full main QA + screenshot gallery |
| 1366×768 | 1366 | 0 | hero + grid + standard + tech reviewed |
| 390×844 | 390 | 0 | full main QA + screenshot gallery; menu/dialogs tested |
| 320×760 | 320 | 0 | hero + grid + tech + contact reviewed |

Grid page height at 1440×900 = 900 (one quiet viewport). Mobile grid map uses full-bleed stage with five visible labels.

## Interactions

Production run (CDP):

- Nav anchor `#grid` → `scrollY 2193 == gridTop 2193`, nav link active + `aria-current="location"`; rail hidden on grid; dock appears.
- Grid key row `europa` → `.node-row.is-active = europa`, `.grid-label.is-active = europa`; dev harness: hover LUNA, drag from heading, label click → all pass; 0 label overlap at 1440/390; mobile touch drag changes yaw; reduced-motion drift 0.
- Technology tabs: click → `aria-selected` moves, active panel switches, canvas aria-label and Canvas2D mode change; keyboard ArrowRight moves focus/selection; all three modes captured.
- Optical feed: toggle → `.is-paused`, button label "Play optical feed", `isPlaying=false`; toggle back resumes; timecode callback updates `#feed-time`.
- Ignite: click → label `IGNITION SEQUENCE`, class `is-firing`, hero flare; resets to `INITIATE IGNITION` after 2.6 s; resting state verified seam-free.
- Sound: click → `aria-pressed=true`, label "SOUND / ON", AudioContext `running`, enabled; click → off. No autoplay.
- Mobile menu: opens, `aria-expanded=true`, body locked, Lenis stopped; link closes + scrolls; menu CTA → briefing, closes menu; closing dialog/eEsc returns focus to `menu-toggle`.
- Briefing form: empty submit → three field errors + focus first invalid; filled → "Transmitting", then success; reference `ATH-2189-####`; close returns focus to opener. Dossier → "Request an allocation" closes dossier and opens briefing with `allocation` preselected. Esc closes and unlocks scroll. Form values validated: empty name, malformed email, missing subject.
- Dossier: image loads (744×986), panel 770/770 at 1440; 6 callouts, specs; mobile panel scrolls 1110/775.
- Reduced motion (`prefers-reduced-motion: reduce`): `state.reduced=true`, `lenis=false`, `heroReduced=true`, feed opens paused, boot completes, no reveal hidden, counters final, evo at act 6 after scroll; no errors.
- No horizontal overflow at 390 (scrollWidth=390) or 320 (320); marquee intentionally overflow-hidden.

## Accessibility — axe-core 4.14

Injected into the production page; all sections revealed by scrolling; rules: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `best-practice`.

**Result: `[]` — 0 violations** on the full page and on the open briefing dialog (dialog run also 0).

Fixes that got it there:
- `role="tabpanel"` moved from `<article>` to `<div>`.
- Paper-section orange text and accent numerals moved to a deeper vermilion (`#be3812`, ≥4.5:1 on paper); muted microtype on dark and light raised; placeholder, form-note and dossier microtype raised.
- Accessible name mismatches fixed: sound toggle now takes its name from visible SOUND OFF/ON + `aria-pressed`; ignite, hero scroll, orbit CTA, dock and grid labels aligned with visible text. Nav brand label includes the full visible wordmark; duplicate `aria-label` on grid labels removed.
- Structure: one H1, logical H2/H3s, labelled inputs, `aria-describedby` for errors, dialog `aria-labelledby`, icon SVGs aria-hidden.

## Content integrity

- 12 `NETWORK_NODES` IDs all mapped; 5 featured labels; 5 key rows.
- 7 timeline stages; 2189 includes the Helios Core 01 production beat; era "Tending".
- 6 dossier callouts; all 6 names match the schematic (Fusion lattice, Adaptive gimbal, Photonic cap, Containment shell, He-3 inlet, Cold-start cell).
- World-math pass applied from `CONTENT.md`: 40-year/continuous wording, 12 of 1,204 nodes, 3.1M+ built since 2069 (not in service), 8.6 peak output, 98.6% recovery, working-day response, L2 coordinates removed from "latitude", address without year. Remaining poetic physics is intentionally unspecified (see CONTENT.md §16.3).
- All six images load; OG image 1200×630 (`public/og.jpg`); manifest + SVG favicon linked.

## Known limits

- Form is a local design-fiction simulation (no network submission).
- English only; no CMS.
- WebGL2 fallback verified on hero dev page; grid/evolution fallbacks not separately screenshot-tested. Safari/Firefox WebGPU untested.
- Hero still was captured at CSS 1440×900 (displayed at 744×986 in the dossier); adequate at the rendered size, not a 4K plate.
- Canvas-baked microtext in instrument plates is intentionally decorative and very small; semantic info is in DOM copy.
- Reduced-motion inside the `<img>` schematic SVG: Chromium does not propagate the media query into an image document; the schematic's loops are slow/low-amplitude. Page-level motion still honours the preference. (Optional fix: inline the SVG when reduced motion is on.)

## GitHub Pages deployment — 2026-12-14

- **Repo:** <https://github.com/canfengplaeir/aether> (public, default branch `main`, topics: threejs, webgpu, tsl, generative-art, science-fiction, design-fiction, vite, github-pages, web-design)
- **Workflow:** `.github/workflows/deploy.yml` — `actions/checkout@v4` → `setup-node@v4` (Node 22) → `npm ci` → `npm run build` → `configure-pages@v5` → `upload-pages-artifact@v3` → `deploy-pages@v4`.
- **Run:** [49314910418](https://github.com/canfengplaeir/aether/actions/runs/49314910418) — build 20s, deploy 8s, **success**. Pages source = GitHub Actions.
- **Live URL:** <https://canfengplaeir.github.io/aether/>
- **Subpath handling:** workflow sets `GITHUB_ACTIONS=true` + `GITHUB_REPOSITORY=canfengplaeir/aether`; `vite.config.js` computes `base: '/aether/'`. Vite rewrote HTML asset links, CSS, JS chunks, favicon, manifest and OG image to `/aether/...`; the manifest uses relative `./` URLs. Verified in a local `/aether/` mock server before pushing.
- **Live browser check** (Chromium 158): page title, booted/allReady, all three 3D backends **webgpu**, six images loaded, schematic 1000px natural width, dossier still 744px, CSS/manifest/canonical from `/aether/`, zero console logs/errors after hero → grid → standard → dossier. HTTPS active; `https_enforced: true`.
- **Live assets:** `GET /aether/` 200, entry JS/CSS 200, `aether-mark.svg` 200, `og.jpg` 200 (130,594 bytes), `site.webmanifest` 200, `helios-schematic.svg` 200.
- Note: GitHub's actions runner logs a Node 20 deprecation annotation for the current official action versions; the workflow still completes successfully and does not affect the deployed site.
