# AETHER — A sun you can carry.

> A science-fiction reimagining of [nanfu.global](https://www.nanfu.global/) as a 2189 deep-space energy house — built with **Three.js WebGPU / TSL**, live procedural instruments and a slow, editorial scroll.

**AETHER Stellar Systems** makes the *Helios Core 01*: a self-sustaining fusion core that carries forty years of continuous light in 2.4 kilograms. The page takes the narrative grammar of NANFU's site — cinematic product hero, monumental typography, global trust, proof, a scroll-driven history, engineering pillars, sustainability, editorial footer — and translates every beat into speculative industrial design.

> A work of design fiction. Aether is a fictional company, imagined for 2189. Not affiliated with NANFU Group. No NANFU copy, logos or media were used; everything here is original and built from code.

**Live site:** [https://canfengplaeir.github.io/aether/](https://canfengplaeir.github.io/aether/)
**Source:** [github.com/canfengplaeir/aether](https://github.com/canfengplaeir/aether)
**Local preview:** [http://127.0.0.1:4180/](http://127.0.0.1:4180/) — production build, running now.
**Dev server:** start with `npm run dev`, then open [http://127.0.0.1:5180/](http://127.0.0.1:5180/).

![AETHER hero — Helios Core 01 floating in deep space, headline "A sun you can carry."](screenshots/01-hero-1440.png)

---

## The experience

One continuous, seven-act descent. Nothing is a template: every scene, diagram, sound and graphic is generated in the browser.

| # | Act | What happens |
|---|-----|--------------|
| — | **Hero** | A living **WebGPU Helios Core 01** — TSL plasma heart with limb darkening, segmented titanium belt, etched plaque, machined gyros, orbit arcs, instanced dust, custom PMREM studio. Pointer parallax, scroll lift, and an **Initiate Ignition** sequence (flare, shockwave, sub-bass swell) that returns to a calm, readable rest state. |
| 01 | **The Premise** | Bone-paper editorial spread. A live **optical feed** of an eclipse at Helios Test Range 07 (Canvas2D, real play/pause + advancing timecode), rotating archive seal, count-up specs and an institutional marquee. |
| 02 | **The Grid** | An interactive **3D stellar relay map** — 12 nodes, 5 featured labels, orbiting guide rings, arcing light and travelling pulses. Drag to traverse, hover/click/choose nodes from the index; the label and camera respond. |
| 03 | **The Standard** | A giant `N°1 beyond Earth.` poster, a self-contained **Helios Core 01 field schematic** (six callouts, archive title block, embedded type), proof ledger (86% / 3.1M+ / 47), Orion Institute seal and survey source note. |
| 04 | **Evolution** | 660vh sticky scroll. Seven eras (2047 → 2189) drive a **WebGPU fusion-core evolution** — seed lattice → eleven seconds → Helios 01 → the Grid → the crossing → the quiet standard → the next dawn. Copy, huge year, rail and progress track crossfade in sync. |
| 05 | **Technology** | Three engineering pillars switch a **live instrument** (Canvas2D): containment field lattice, radial precision foundry array, 40-year burn oscilloscope. Tabs follow ARIA keyboard conventions; spec ledger and full dossier link close the act. |
| 06 | **Ethos** | A full-bleed **orbital sunrise** (Canvas2D, scroll parallax), a centred testament and two bone commitment cards — 98.6% closed-loop recovery and 1.4× energy return — with an assurance source note. |
| 07 | **Contact** | `The long night is over.` with a rotating orbit CTA, calm footer, oversized AETHER wordmark, live L2 time, renderer status and fictional-company disclaimer. |
| — | **Overlays** | A two-panel **Request a briefing** form (validation, loading, reference number, success state, privacy microcopy, focus trap) and a dark **Helios Core 01 dossier** (hero still, specs, six callouts, allocation note). Both are native `<dialog>` elements. |

Also included: boot curtain, floating glass nav, full-screen mobile menu, progress rail, scroll-reveal/counter systems, custom cursor, sound toggle, light/dark section themes, `prefers-reduced-motion` mode and a small local-only audio engine.

### Design language

- **Palette:** void ink `#050607`, bone paper `#eae8e1`, plasma orange `#ff5a2e` (deeper vermilion `#be3812` for text on paper to meet contrast), ion teal, warm amber.
- **Type:** **Archivo Variable** (extended display grotesk), **Instrument Serif Italic** (the turn of a thought), **Manrope** (body), **JetBrains Mono** (telemetry). All self-hosted via Fontsource — no runtime font network calls.
- **Details:** frame grain, crosshairs, 1px rules, rotating seals, archive stamps, 6.5–9px technical microtype, measured orange budget, content that leaks off the grid just enough. The page moves from the deep-space hero into an editorial “technical archive” on paper, then back into the dark for evolution and dawn.

### Screenshot gallery — `screenshots/`

- **Desktop 1440×900:** `01-hero-1440.png` · `02-premise-1440.png` · `03-grid-1440.png` · `04-standard-1440.png` · `04b-standard-proof-1440.png` · `05-evolution-{seed,first-light,grid,dawn}-1440.png` · `06-technology-1440.png` · `06b–d-technology-{ignition,precision,endurance}-1440.png` · `07-ethos-1440.png` · `08-contact-1440.png` · `09-contact-footer-1440.png` · `10-dossier-1440.png` · `11-briefing-1440.png`
- **Mobile 390×844:** `12`–`22-mobile-*.png` (hero, premise, grid, standard, evolution ×3, technology + lab, ethos, contact, footer, menu, dossier, briefing).
- `og.jpg` — 1200×630 social share image.

More process material lives outside the project in `../.work/reviews/` (design iterations from every discipline).

---

## Run it

Requires Node 20+ (built on Node 24).

```bash
cd aether
npm install
npm run dev       # http://127.0.0.1:5180
npm run build     # production → dist/  (Windows-safe wrapper)
npm run preview   # http://127.0.0.1:4180
```

`npm run build` runs `scripts/build.mjs`, which points TMP/TEMP at a local scratch folder while Vite bundles. This avoids `esbuild` temp-file failures on Windows machines where the system temp ACL is restricted. On macOS/Linux the wrapper is equally harmless.

The production build is already in `dist/`; the preview server currently running on port 4180 serves it.

### Deploy

The repo is a standard Vite project at its root. Pushing to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which runs `npm ci`, `npm run build`, uploads `dist/` as the Pages artifact and deploys it with the official GitHub Pages actions.

- **Pages URL:** [https://canfengplaeir.github.io/aether/](https://canfengplaeir.github.io/aether/)
- **Build base:** `vite.config.js` detects `GITHUB_ACTIONS` + `GITHUB_REPOSITORY` and automatically builds with `base: '/aether/'` so all assets, the manifest, `og.jpg` and the canvas art resolve under the project subpath. Local builds stay at `/`. Override with `VITE_BASE` for a custom domain or renamed repo.
- **Pages setup:** repository Pages source is set to **GitHub Actions**. If you fork/rename, enable Pages → Source: GitHub Actions and update the absolute `og:image` / canonical URLs in `index.html`.
- **OG image:** [https://canfengplaeir.github.io/aether/og.jpg](https://canfengplaeir.github.io/aether/og.jpg) (1200×630).
- The workflow only needs the default `GITHUB_TOKEN`; no secrets or external services are required.
- **First deployment:** workflow run [49314910418](https://github.com/canfengplaeir/aether/actions/runs/49314910418) succeeded; the live URL was loaded in Chromium with all three WebGPU backends active, all assets resolving under `/aether/`, and zero console errors. Details in [QA.md](QA.md#github-pages-deployment--2026-12-14).

### Controls

- **Nav / rail / footer links** — smooth scroll with Lenis.
- **The Grid** — drag anywhere over the map to orbit; hover or click a glowing star, label or key-relay row to focus it.
- **Evolution** — scroll through; click a year tick or use the progress rail to jump to an act.
- **Technology** — click tabs or use ← → Home End; the instrument switches with the copy.
- **Initiate ignition** — replay the hero’s 2.2s flare sequence (the resting hero stays clean and seam-free).
- **Optical feed** — play/pause the live sunrise; timecode holds when paused.
- **Sound** — opt-in ambient engine (A-minor drone, filtered cosmic air, sparse chimes, UI tones) + ignition sub-bass; never autoplays.
- **Explore Helios Core 01** → dossier. **Request a briefing / Open a channel** → contact dialog. Esc / backdrop / × closes; focus returns to the trigger.
- **`prefers-reduced-motion`** — stops Lenis, reveals content immediately, pauses the feed, renders still scene states and final counter values; the site remains fully readable.
- **Keyboard** — skip link, visible focus, real buttons/links, arrow-key tabs, menu focus trap, native dialog focus containment.

---

## Stack & architecture

```
index.html                  semantic markup, two dialogs, complete copy
src/
  main.js                   boot, scene orchestration, scroll choreography, dialogs, menu, sound, cursor
  audio.js                  WebAudio generative ambient + interface tones
  data.js                   network nodes, timeline stages, tech pillars, dossier copy
  style.css + styles/       tokens, hero, sections, overlays, contrast pass, responsive
  lib/gpu.js                WebGPURenderer bootstrap, backend detection, helpers
  scenes/
    hero.js                 WebGPU / TSL Helios Core, PMREM studio, backdrop, ignite sequence
    grid.js                 WebGPU star-relay map: points, arcs, glow sprites, picking, labels, drag
    evolution.js            WebGPU seven-act core evolution scroller
    signal.js               Canvas2D optical feed (eclipse, corona, dust, grain)
    tech.js                 Canvas2D three-mode instrument lab
    ethos.js                Canvas2D orbital sunrise
public/
  assets/                   Aperture Star mark, field schematic, certification seal, dossier still
  favicon.svg, og.jpg, site.webmanifest
dev/                        isolated scene harnesses (hero, grid, evolution, motion, schematic, spike)
screenshots/                curated final evidence
BRIEF.md, CONTENT.md        art direction / engineering contract and full copy deck
```

### Rendering notes

- **Three.js 0.187** `WebGPURenderer` is used for all 3D. It renders on WebGPU where available and automatically falls back to the project’s WebGL2 backend. `WebGPURenderer` + `RenderPipeline` + TSL `bloom()` are used for post-processing. No raw WebGL renderer is created.
- **Scenes are lazy-loaded** via `import.meta.glob` (Vite code-splits each scene; Three.js lives in a shared `gpu` chunk). The shell boots even if a scene fails, with a graceful 2D/fallback dark stage.
- **Only one heavy scene renders at a time**: visibility is driven by section scroll; offscreen scenes pause their loops. The hero caps DPR at 1.5 (1.25 on mobile) and uses ~131k triangles, 231 draw calls; measured **80.6 fps at 1440×900 DPR 1.5** and **61.7 fps on 390×844 DPR 1.25** on the QA machine (NVIDIA Blackwell).
- **Zero external runtime assets.** Fonts are bundled; visuals are procedural; the schematic and seal are self-contained vectors; no CDN/network requests at runtime.
- **Accessibility:** axe-core 4.14 audit — **0 violations** for WCAG 2.0/2.1 A/AA + best-practice on the page and the briefing dialog. Reduced motion and keyboard paths tested. Contrast pass uses a deeper paper-safe vermilion and stronger microtype.
- **Resilience:** a `window.__aetherErrors` ledger plus `window.__aether` introspection for QA; `window.__aether.ready` resolves when all scenes are ready. `?webgl=1` on the hero dev page exercises the WebGL2 fallback.

### QA snapshot

| Check | Result |
|---|---|
| Production build | ✅ `npm run build` → `dist/` (27 modules, 6 scene chunks) |
| Renderer | ✅ `webgpu` for hero, grid, evolution (no validation errors; zero console warnings/errors) |
| Backends | WebGPU verified on Chrome 158 / NVIDIA Blackwell; hero WebGL2 fallback verified; grid/evolution fallbacks rely on the same Three backend (not separately screenshot-tested) |
| viewports | ✅ 1920×1080, 1440×900, 1366×768, 390×844, 320×760 — no horizontal overflow; heading mask clip check = 0 |
| Interactions | ✅ nav anchors, active states, grid hover/focus/drag, tabs + keyboard, signal pause, ignite, sound toggle, mobile menu, dialog stack, form validation/success, Esc/focus return |
| Content | ✅ all images load; 6 dossier callouts; all 12 relay data IDs; form topic routing; world-math consistency pass |
| Accessibility | ✅ axe 0 violations (page + dialog); one h1; labels, buttons and dialog names validated; reduced-motion run clean |
| Motion | ✅ `prefers-reduced-motion`: no Lenis, immediate reveals/final counters, static hero, paused feed, instant instrument switches |
| Sound | ✅ opt-in WebAudio, 2 states paired with `aria-pressed`; no autoplay; lowering on hidden tab |
| Tests run on | Chrome 158 (ego-browser / CDP), Windows; production preview build |

Full evidence: `../.work/reviews/final/`, `../.work/reviews/final2/`, plus agent reports in `../.work/reviews/{hero,grid,evolution,motion,schematic}/REPORT.md` / `NOTES.md`.

### Known limits

- Single language (English, en-GB, in-world 2189). No CMS; copy lives in markup + `src/data.js`.
- The briefing form is a **design-fiction experience**: it validates, shows loading and a reference number, and does not transmit to a server. `hello@aether.systems` is fictional.
- Scenes are tuned for Chromium WebGPU. Safari/Firefox WebGPU behaviour is untested; WebGL2 fallback should render but was only verified on the hero scene.
- No third-party analytics, cookies or tracking. Nothing leaves the page.
- AETHER is not a real company and the physics is poetic, not stoichiometric (see `CONTENT.md` §16.3 for the intentionally avoided arithmetic).

---

## Team & credits

A single-session, multi-agent build:

- **lead** — concept, brand, art direction, HTML/CSS design system, page choreography, navigation, dialogs, audio, QA & final integration
- **hero-scene** — Helios Core 01 WebGPU hero, TSL plasma, PMREM studio, ignition sequence
- **grid-scene** — interactive star-relay map (WebGPU points, arcs, labels, picking, drag)
- **evolution-scene** — seven-act WebGPU core evolution
- **motion-lab** — Canvas2D optical feed, instrument lab, orbital sunrise
- **schematic-artist** — Aperture Star mark, archival Helios Core field schematic, Orion Institute seal, favicon
- **creative-director** — final copy deck, world-math audit, art-direction memo
- **QA** — automated CDP runs, axe-core, reduced-motion and viewport audits by the lead

Built with [Three.js](https://threejs.org/), [Vite](https://vite.dev/), [Lenis](https://lenis.darkroom.engineering/), [Fontsource](https://fontsource.org/) and [axe-core](https://www.deque.com/axe/). Fonts are licensed under their respective OFL licenses.

*“A small sun, held still.”*
