# AETHER — Creative & Engineering Brief

> **A sun you can carry.**
> A science-fiction reimagining of the nanfu.global experience: a premium deep-space energy company, rendered with Three.js WebGPU / TSL.

This file is the single source of truth for art direction, copy and module contracts. Read it before writing code.

---

## 1. The idea

Reference: https://www.nanfu.global/ (NANFU Group — long-lasting batteries; dark cinematic product hero, huge editorial type, global map, "No.1" proof, seven-decade timeline with a scroll-scrubbed product, three capability pillars, sustainability, big footer).

We keep the **grammar** of that site — monumental typography, product-as-hero, patient scroll choreography, technical proof, history, craft, long-view optimism — and translate it into a **fictional 2189 deep-space power company**.

- Brand: **AETHER** — descriptor `AETHER STELLAR SYSTEMS`.
- Founded 2047. Present day in-world: 2189.
- Flagship: **HELIOS CORE 01** — a self-sustaining, portable fusion core. 40 years of continuous output. 8.6 GW peak. 2.4 kg.
- Hero line: **A sun / you can / carry.**
- Voice: confident, quiet, exact. Short declaratives. Technical precision with a pulse of poetry. Never "unleash", "revolutionary", "game-changing", emoji or exclamation marks.
- Palette: deep space near-black, bone-white "technical archive" sections, **plasma orange** (successor to NANFU's red), a restrained ion-teal secondary, hairline rules, film grain.
- Type: Archivo Variable (expanded display), Instrument Serif Italic (poetic accent words), Manrope (body), JetBrains Mono (telemetry / labels).
- Feels like: a Swiss aerospace monograph crossed with an Apple keynote from 2189. Every pixel intentional. No neon cyberpunk, no purple gradients, no cartoon spaceships, no glassmorphism soup.

### Palette tokens
```
--ink:        #050607   /* deep space */
--ink-2:      #090b0d
--ink-3:      #101316
--paper:      #eae8e1   /* bone / archive white */
--paper-2:    #f3f1eb
--orange:     #ff5a2e   /* plasma orange — the single loud colour */
--orange-hot: #ff8a4c
--amber:      #ffc58a
--teal:       #9be8df
--muted-dark: #8d918f
--rule-dark:  rgba(255,255,255,.13)
--rule-light: rgba(7,10,12,.15)
```
Avoid gradients except atmospheric light (core glow, sunrise, subtle radial vignettes). Orange is for one focal action / number per view, not decoration everywhere.

### Typography
- Display: `'Archivo Variable'` — uppercase, weight 600–700, stretch 108–120%, tracking around -0.035em to -0.05em, line-height .86–.94.
- Poetic accents: `'Instrument Serif'` italic, sentence case, ~1.05–1.15em relative to adjacent display text, lower-case including the period.
- Body: `'Manrope Variable'`, 400–500, measure 42–58ch, line-height 1.55–1.65.
- Labels: `'JetBrains Mono Variable'`, 10–12px, uppercase, tracking .12–.2em.
- Already installed in `node_modules` and imported in `src/style.css` by the lead.

---

## 2. Page architecture (final DOM is owned by lead)

```
#boot                 boot / loading curtain
header.nav            floating pill nav (logo, 5 links, sound toggle, Request briefing)
aside.section-rail    fixed 01 → 07 progress index (desktop)
#hero                 100svh. full-bleed WebGPU canvas + hero typography
#premise              bone section. "The quiet engine of the interstellar age." + live optical feed + partner marquee
#grid                 ink section. "Everywhere the light reaches." + 3D star-relay map + stats
#standard             bone section. "No.1 beyond Earth." + technical schematic + proof numbers
#evolution            ink, long scroll (sticky 100vh). "A lineage of light." 7-stage timeline + 3D core evolution
#technology           bone section. "Engineered to be forgotten." 3 tabs + live instrument canvas + specs
#ethos                ink, cinematic orbital sunrise. "A future that gives back."
#contact              final CTA "The long night is over." + footer
dialog#briefing-dialog  Request a briefing form
dialog#dossier-dialog   Helios Core 01 dossier
```

Everything is a single page. Nav links smooth-scroll. `Request briefing` and `Open a channel` open the briefing dialog. `Explore Helios Core 01` (hero primary) opens the dossier dialog. All three dialogs are owned by the lead.

### Section copy (canonical, may be gently polished by creative director)

**Hero**
- label: `HELIOS CORE 01 — STELLAR SERIES / NOW IN PRODUCTION`
- H1: `A sun / you can / carry.` (third line in Instrument Serif italic, orange full stop)
- body: "A self-sustaining fusion core carrying forty years of quiet, limitless light. Engineered for the ships, stations and lives that go beyond the map."
- primary: `Explore Helios Core 01 ↗`; secondary: `The story of the core ↓`
- spec chips: `08.6 GW / PEAK OUTPUT`, `40 YRS / CONTINUOUS BURN`, `2.4 KG / CORE MASS`
- footnote: `*Independently certified by the Orion Institute for Advanced Energy, 2189.`

**01 / Premise**
- H2: `The quiet engine of the interstellar age.` ("quiet engine" in serif italic)
- body: "We were never meant to live in one star's light. Aether builds compact, self-sustaining power systems for the long crossing — not louder, not heavier. Just endlessly there."
- stats: `40 yrs / Continuous burn`, `0.00 g / Drift emissions` maybe; better: `40 yrs / Continuous burn`, `8.6 GW / Peak output`, `2.4 kg / Total mass`
- optical feed caption: `OPTICAL FEED — HELIOS TEST RANGE 07`; `LIVE`; `2189.11.03 / 04:17 UTC`
- marquee: `ORION INSTITUTE FOR ADVANCED ENERGY ✦ LUNAR ARC CONSORTIUM ✦ DEEP FIELD AUTHORITY ✦ SATURN DYNAMICS ✦ HELIX FOUNDATION ✦ VEGA PORT AUTHORITY`

**02 / Grid**
- H2: `Everywhere the light reaches.` ("light" in serif italic)
- body: "Forty-seven star systems. One continuous dawn. From the first relay above Luna to the outer beacons at Nyx, the Aether Grid holds 1,204 nodes in perfect phase."
- stats: `47 / Star systems linked`, `1,204 / Relay nodes in phase`, `0.3 ms / Median phase lag`
- scene caption: `SECTOR 01 — HELIOS CLUSTER / 12 OF 47 NODES SHOWN`; hint `DRAG TO TRAVERSE`
- featured nodes: SOL / Helios Prime; LUNA / Lunar Arc; EUROPA / Europa Deep; TITAN / Titan Reach; NYX / Nyx Terminus. (all data in `src/data.js`)

**03 / Standard**
- H2: `N°1 beyond Earth.` (or `No. 1 beyond Earth.`) — use serif italic `beyond Earth.`
- body: "Independent operators in 47 star systems choose Aether more than every other power system combined."
- proof: `86% / of outer-ring missions run on Aether`, `3.1M+ / Helios units in service`, `47 / star systems, one standard`
- schematic title: `HELIOS CORE 01 — FIELD SCHEMATIC / REV. 04`; callouts: Fusion lattice / Adaptive gimbal / Photonic cap / Containment shell / He-3 inlet / Cold-start cell.

**04 / Evolution** — eyebrow `04 — THE LONG ARC`; H2 `A lineage of light.`
Stages in `src/data.js` `TIMELINE_STAGES` (7 stages: 2047 → 2189). One stage is active at a time; giant year, era, title, body. Scroll progress drives both copy and 3D evolution.

**05 / Technology**
- H2: `Engineered to be forgotten.` ("forgotten" serif italic)
- intro: "The best engine is the one you never think about. Everything we make is built to disappear into the background of your life — and stay there for forty years."
- Tabs in `src/data.js` `TECH_TABS`:
  - `Relentless ignition` — `512+` — `Containment geometries tested` — "Five hundred and twelve ways to hold a star still. Eleven made it into every Helios lattice. The rest taught us exactly where the edge was."
  - `Precision at scale` — `N°1` — `Lights-out fusion foundry` — "Helios Works prints a complete core every nineteen minutes. No hands on the line. No drift from the first atom to the last."
  - `Uncompromising endurance` — `415` — `Extreme-condition trials` — "From nine-g launch loads to forty years of continuous burn in a single sitting. Every core meets the edge before it leaves the pad."

**06 / Ethos**
- H2: `A future that gives back.` ("gives back" serif italic)
- body: "A star does not burn its world to keep its light. Neither do we. Every Helios Core is built inside a closed loop, recovered at end of life, and reborn — again, and again, and again."
- two commitments:
  - `98.6%` — `Closed-loop recovery` — "Nearly every gram of every retired core returns to the lattice. Nothing is taken from the next generation to power this one."
  - `1.4×` — `More returned than taken` — "Aether's entire chain returns 1.4 times the energy it draws. The account has been positive since 2101."
- pull quote: `The long view is the only view we take.`

**07 / Contact + footer**
- H2: `The long night is over.` ("over." serif italic orange)
- body: "Tell us where you're headed. We'll bring the light."
- CTA: `Open a secure channel ↗`
- footer: logo + one-liner "Portable stars for the long crossing." / columns: Explore, Connect, Field offices. Addresses: `Helios Works — Lagrange Point L2, Helios Cluster`; `Aether Field Office — 14 Meridian Way, New Geneva`. Contact: `hello@aether.systems`, `+41 22 0189 2047`.
- bottom: `© 2189 Aether Stellar Systems. All rights reserved.` / `A work of design fiction. Rendered with Three.js + WebGPU.` / live backend status + L2 local clock.
- small disclaimer: `Aether is a fictional company, imagined for the year 2189.`

---

## 3. Visual direction by section

- **Hero**: cinematic, almost all black; a large, museum-quality Helios Core floating centre-right. Deep metal, warm plasma light, a cool ion rim, fine orbital dust. Headline lower-left, huge. Nav is a floating translucent black capsule with hairline border. Fine HUD details: corner plus marks, vertical telemetry, scroll cue, giant faint orbit arc.
- **Premise**: bone/paper background, black type, orange accents. Editorial split: left large statement + stats; right a dark rounded "optical feed" card with live space/sun visual, HUD caption, play/pause. Below: hairline marquee of fictional institutions. A slowly rotating circular text seal ("SINCE 2047 — ENGINEERED FOR THE LONG DARK —").
- **Grid**: deep-space full-bleed interactive star map. Dotted star dust, orbital guide rings, 12 nodes, 5 featured labels, arcing relay paths with moving light pulses. Huge heading top-left; key stats and node index left/bottom; labels overlay. Orange = SOL, ion teal = relays. Feels like a living astro-navigation console, not a video-game HUD.
- **Standard**: bone. Giant `N°1` + technical schematic on a circular plotting plate (fine orange linework, callouts); proof stats right; subtle blueprint grid. Could use a rendered hero still in an "archive plate" but never cheesy stock.
- **Evolution**: ink. Sticky full-height stage. 3D core transforms across seven eras; giant orange year (Archivo) top or left, title + body left; thin arc timeline at bottom; stage dots; scroll progress; text crossfades. On mobile object above text.
- **Technology**: bone. Three horizontal tabs at top (big, serif/sans mix), active underlined in orange. Left: large stat + description; right: dark rounded instrument card with animated vector/scientific visualization (3 modes) + tiny HUD labels. Spec strip below please. No cards with generic icons.
- **Ethos**: ink. Cinematic planetary sunrise glow at the bottom, stars, thin orbit arcs, embers; text on top. Two pill-ish commitment cards (bone-tinted glass on dark) echoing NANFU's rounded sustainability chips. Big pull quote.
- **Contact/footer**: black. Giant final headline and a circular orange CTA, then a calm, well-organised footer with columns and micro-details. Subtle orbit lines + grain.

Global details: film grain, very subtle scanline/noise, 1px rules, corner coordinates (`L2 / 47.2°N` style), generous whitespace, consistent 8px spacing logic, no rounded card overload (big radii only for canvas plates, pills and dialogs).

---

## 4. Technical contract

- Vite 7 vanilla JS. Three.js **0.187.0** (`three/webgpu`, `three/tsl`), GSAP, Lenis, self-hosted fonts already installed.
- **WebGPU first**: every 3D scene must use `createGPU()` from `src/lib/gpu.js` (`WebGPURenderer`) so it renders with WebGPU when available and falls back to WebGL2 automatically. Do not add raw WebGLRenderers. Report `backend` so the UI can display `WEBGPU` / `WEBGL 2`.
- Dev server: **http://127.0.0.1:5180** (already running). `dev/*.html` pages are for isolated scene development.
- **Do not edit files outside your assigned scope.** Shared files already exist:
  - `src/lib/gpu.js` (createGPU, fitCanvas, clamp, smoothstep, lerp) — read-only for scene agents.
  - `src/data.js` — read-only; edit copy only via the lead / creative director.
  - `index.html`, `src/style.css`, `src/main.js` — owned by lead. Scene agents do NOT edit these; create dev pages and your own module files only.
- `.work/` at workspace root (`D:/Users/王/Documents/deepseek-harness/default-workspace/.work/`) is for screenshots and scratch; name subfolders per agent.
- **Use ego-browser for visual verification** (load `ego-browser` skill first). Do not install another browser stack. Browser supports WebGPU (NVIDIA). Write a small `.mjs` script and run:
  `ego-browser nodejs -e "await import('file:///D:/.../your-script.mjs')"`
  Start with `taskSpace("aether <your-area>")`; use `page.cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })` before `goto` for a 1440×900 viewport. `page.screenshot({ path: "D:/...png" })`, then inspect the PNG with `read_image`. Finish your task space with `task.finish({ keep: [] })` when done. Dev pages should set `document.body.dataset.ready = 'true'` when the first frame is rendered (and `'error'` on failure) and expose `window.__scene` for debugging.
  - If a page takes long to load, `page.goto` can time out; the document may still be usable — handle it and continue on the same page.
  - Take screenshots at both 1440×900 and 390×844. Watch for console errors (`page.evaluate` can read a debug array if you install error capture).
- **Performance**: cap DPR (1.5 desktop, 1.25 mobile), pause rendering when canvas offscreen (`IntersectionObserver`) and on `document.hidden`; no more than ~450k triangles per scene; avoid per-frame allocations; use `THREE.Timer`/`performance.now`; support `prefers-reduced-motion` by slowing/stilling motion. Aim for a steady 60 fps at 1440×900, no longer than ~2.5 s to first frame on the dev pages.
- **Robustness**: never let a scene throw uncaught; catch init errors, set `data-ready="error"` and expose a reason. Clean up listeners, observers, animation loop on dispose.
- **No external runtime assets/CDNs**; everything procedural or local. Do not download images unless asked. Fonts are local.
- **Aesthetic bar**: if a screenshot looks like a generic Three.js demo, iterate. Composition, lighting, material response and typography (in the lead's page) must feel art-directed. Use environment reflections; avoid flat matte primitives. Read reference screenshots in `.work/ref/`.
- Team communication: send the lead a concise report with file paths, API, test screenshots, backend verified, issues/limits. If you finish early, self-critique screenshots and improve one more pass.

---

## 5. Scene contracts

### A. `src/scenes/hero.js` — owner: hero-scene

```js
export async function createHeroScene(canvas, options = {}) 
// options: { reducedMotion?: boolean, onBackend?: (backend) => void, onReady?: () => void }
// returns: { backend, ready?: Promise, setScroll(p), setPointer(nx, ny), ignite(), setVisible(v), dispose() }
```
- Canvas covers the 100svh hero; parent is `#hero-stage` (lead positions it full-bleed... actually lead's CSS will make the canvas absolutely cover the hero; your dev page should do the same).
- Composition: object centre at about **63% x / 47% y** on desktop (leave left ~55% for type and keep it from colliding with the H1). On mobile (< 760px): object around 50% x / 34% y and no larger than ~52vh. Your scene should adapt via aspect ratio: shift the group/camera x offset with a smooth function of aspect (e.g. object world-space centre ~ +1.0 desktop, 0 mobile; shrink on narrow).
- Interactions: gentle pointer parallax (`setPointer`, eased), slow orbital drift, plasma breathing. `setScroll(0..1)` eases the object slightly upward/away and dims it as the user leaves the hero (lead calls each frame or on scroll). `ignite()` = a 2.2 s cinematic flare (core brightens, lens streak, rings displace, dust wave) that returns to idle; can also be triggered by a hero secondary button. `setVisible(false)` pauses rAF.
- Art target: distinctive **Helios Core 01** — a precious engineered artifact: plasma heart, segmented dark-titanium gyro cage, warm gold/copper inlays, fine emissive slits, knurled/fastener detail, maybe a thin etched label "HELIOS / CORE 01". Add orbital dust, a huge thin orbit arc, subtle lens flare/corona. Background: deep-space black with a soft orange-to-transparent glow, faint stars, maybe a dark planet limb; tasteful. Use custom PMREM env (dark studio with strips) so metal reads, warm key + cool teal rim.
- Avoid: washed-out bloom, giant flat orb with rings (too generic), saturated pink, messy star field, excessive geometry noise. The object must photograph beautifully at 1440×900 and hold up in a close crop.
- Dev page: `dev/hero.html`. Include minimal type overlay guides maybe (optional) and debug HUD with backend. Save best screenshots to `.work/reviews/hero/`.

### B. `src/scenes/grid.js` — owner: grid-scene

```js
export async function createGridScene(canvas, options = {})
// options: { labelsEl?: HTMLElement, reducedMotion?: boolean, onBackend?: (b) => void, onReady?: () => void, onHover?: (node|null) => void, onSelect?: (node) => void }
// returns: { backend, ready?: Promise, setProgress(p), setVisible(v), focusNode(id), setPointer(nx, ny), dispose() }
```
- Interactive 3D **stellar relay map** — "Sector 01, Helios Cluster" — not a globe. Data from `NETWORK_NODES` in `src/data.js` (ids must match exactly: `sol, luna, ares, ceres, europa, titan, vega, altair, orion, helix, aurora, nyx`). You decide 3D layout/coordinates; make a balanced, legible composition in a roughly 16:9 stage that sits to the right/behind text. `featured` nodes get DOM labels in `labelsEl` + stronger glow.
- Elements: thousands of fine star points in depth (TSL points or instanced sprites), soft nebula/vignette, 2–3 huge thin guide ellipses, glowing relay arcs (tube or line geometry) with travelling pulses, node cores with additive glow sprites, halo rings, a slow scanning sweep / radar tick. Palette: orange hub (SOL), pale teal / bone relays, tiny warm sparkle. Use bloom via RenderPipeline, restrained. No heavy environment needed; additive emissive geometry and TSL point materials.
- Interaction: pointer drag to orbit (yaw + slight pitch, with inertia, limits), auto-drift when idle; pointer hover picks nodes (raycaster or projected nearest) and highlights; labels should be DOM absolutely positioned in `labelsEl` (owned by lead's `.grid-stage`), projected from 3D and hidden when behind/offscreen. Label style is lead CSS (`.grid-label`), create markup: `<button class="grid-label" data-node="id" type="button"><span class="grid-label__idx">01</span><span class="grid-label__name">SOL</span><span class="grid-label__meta">HELIOS PRIME</span></button>`; clicking label calls `onSelect(node)` / focuses; pointer-events auto on labels; other labels pointer-events auto optional. Ensure labels don't overlap badly at 1440 and collapse/hide some on mobile.
- `focusNode(id)` called from lead's index list: highlight + gently rotate toward node; `setProgress(p)` can add a subtle parallax/dolly. `setVisible`.
- Dev page: `dev/grid.html` with dark full-screen stage and `labelsEl`; choose a 1440×900 layout. Save screenshots `.work/reviews/grid/`.

### C. `src/scenes/evolution.js` — owner: evolution-scene

```js
export async function createEvolutionScene(canvas, options = {})
// options: { reducedMotion?: boolean, onBackend?: (b) => void, onReady?: () => void }
// returns: { backend, ready?: Promise, setProgress(p), setVisible(v), setPointer(nx, ny), dispose() }
```
- Full-viewport sticky canvas for the 7-stage history (p ∈ [0,1]). DOM copy is overlaid by lead: big year/title/body on the **left**, object centre-right **~64% x**, leaving the left ~42% readable. On narrow (< 760px) reserve top ~46vh for object and bottom for copy: move object up.
- Narrative arc across progress: **2047 seed lattice** (faint, skeletal, barely holding) → **2058 first ignition** (a bright spark, a surge, unstable ring) → **2069 Helios 01** (first coherent core, gold rings assemble) → **2086 grid** (orbital rings + satellites / link arcs expand around it) → **2112 crossing** (core travels, trail/long light wake, camera pulls wide) → **2147 standard** (refined, calm, fully seated in containment cradle, 40-year steady glow) → **2189 next dawn** (fully luminous core with an outer halo / swarm of particles, warm sunrise bloom). Make the morphing legible and continuous; multiple layers can fade/scale/rotate with smoothsteps based on progress. Add a persistent star field / orbit arcs and scroll progress halo.
- Visual style must harmonize with the hero (same metal + plasma + ion palette) but should feel like a different chapter: more diagrammatic, larger rings, particles and arcs; maybe a vertical "containment column" or orbital cradle. Ensure glow doesn't wash out text. Use exact numbers/stages from `TIMELINE_STAGES` only conceptually; stage centers: lead will map p to stage index; you can use `smoothstep` windows around stage centers (i/(n-1) for i=0..6). Fade object brightness at very beginning/end slightly? Keep continuous.
- Interaction: pointer parallax; subtle scroll-driven camera; idle rotation when reduced motion off. `setProgress` receives smoothed p from lead. Auto playback when visible; pause otherwise.
- Dev page: `dev/evolution.html` with a tall scroll container + sticky canvas and simple stage markers; expose `window.__scene`. Save screenshots at stages 0,1,2,3,4,5,6 at 1440×900 and one mobile 390×844. `.work/reviews/evolution/`.

### D. 2D motion instruments — owner: motion-lab
Three independent, dependency-free 2D canvas modules (no external libs beyond browser APIs; DPR-aware; pause when hidden/offscreen; reduced-motion respectful):

1. `src/scenes/signal.js`
```js
export function createSignalFeed(canvas, opts = {}) // opts: { reducedMotion, onTimecode? }
// returns { toggle(), setPlaying(bool), isPlaying, setVisible(v), dispose() }
```
   A cinematic "optical feed" for the Premise card (landscape ~16:10 / responsive). Think: a distant eclipse / sunrise over a dark planetary limb, thin glowing corona arc, drifting dust, sparse stars, faint scanline + sensor bloom, a small orbital tracker ring. Rich, high-contrast, orange/amber on ink, tasteful HUD tick marks along edges (canvas-drawn, subtle). Loops seamlessly; visible change over 10–20 s. Root overlays DOM captions/timecode/controls. Must look good at 720×450 and on mobile.

2. `src/scenes/tech.js`
```js
export function createTechLab(canvas, opts = {}) // opts: { reducedMotion }
// returns { setMode(index), setVisible(v), dispose() }
```
   Three "instrument" visuals for the Technology section, switched by tab with a smooth 0.5–0.8 s crossfade / transition:
   - mode 0 — **ignition**: concentric magnetic field-line geometry around a small hot core; lines breathe/flow; tiny measurement ticks; "field lattice" vibe.
   - mode 1 — **precision**: exact grid / array of 8×? micro-components or radial assembly ticks; a scanning bar tracing a perfect circle; "lights-out foundry" as precision choreography, not a factory illustration.
   - mode 2 — **endurance**: oscilloscope-ish long-burn waveform / stress isolines with a 40-year ring counter; intense stable line, hot trace, fine annotations.
   Palette: ink card, ions of bone/orange/teal; 2D vector + glow (careful with shadowBlur perf). Feels like a scientific instrument from the Aether lab. Root overlays the large stat and tab copy beside it; canvas visual is on the right/top of a dark rounded plate.

3. `src/scenes/ethos.js`
```js
export function createEthosSky(canvas, opts = {}) // opts: { reducedMotion }
// returns { setProgress(p), setVisible(v), dispose() }
```
   Full-bleed cinematic background for `#ethos`: a slow sunrise over a dark planetary horizon at the bottom, enormous soft orange sun/glow, thin orbital arcs, stars, floating embers/dust, subtle atmospheric bands. Text sits upper/centre-left — keep the top 60% dark enough for legibility; glow concentrated lower third. Add parallax with `setProgress(p)` (0..1 as section enters/leaves) and maybe subtle pointer drift (optional). Must not overpower type. 1440×900 and 390×844.

- Dev page: `dev/motion.html` showing all three in appropriately sized frames with simple controls; expose `window.__motion = { signal, tech, ethos }`; document `data-ready`. Save screenshots `.work/reviews/motion/`.

### E. Creative director — `aether/CONTENT.md`
- Read this brief + reference screenshots in `.work/ref/` (+ you may re-check nanfu.global).
- Pressure-test the concept and copy. Produce a final polished copy deck (all user-facing words, including loader lines, audio toggle labels, modal copy, form labels/placeholders/errors/success, dossier details, mobile menu labels, footer micro-links, meta title/description, image alt text). Keep the lead's structure and facts; improve rhythm and specificity. Flag anything that sounds generic or overclaiming.
- Write short art-direction notes: 5 specific, high-leverage improvements to make the final site feel more like a top-tier agency site (typography, layout, motion, detail). Include references/benchmarks mentally, not links to copy.
- Do **not** edit other source files. Deliver `CONTENT.md`; message the lead with the highest-priority changes. Aim to finish within ~20 minutes.

### F. QA — spawned later
Independent visual/functional QA with ego-browser at 1440×900, 1920×1080, 390×844, plus keyboard/a11y checks, console/network errors, reduced-motion, dialogs, nav, scene interactions, performance. Report prioritized issues with screenshots.

---

## 6. Current workspace

- `aether/` — project root. `src/lib/gpu.js`, `src/data.js` exist. `dev/spike.html` proves WebGPU + bloom + PMREM works in this environment.
- Dev server background job: http://127.0.0.1:5180
- Reference screenshots: `../.work/ref/ref-hero.png`, `ref-scroll-*.png`.
- Lead owns: `index.html`, `src/style.css`, `src/main.js`, `src/audio.js`, `src/lib/*` (except gpu.js shared), `public/`, docs, final integration.

Let's make something that would make a design director stop scrolling.
