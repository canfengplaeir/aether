# AETHER — Final Copy Deck & Art Direction

**AETHER STELLAR SYSTEMS · 2189 · "A sun you can carry."**
Prepared by `creative-director` for `lead`. Companion to `BRIEF.md` and `src/data.js`.
Copy read against live `index.html` at 22:05. Everything below is paste-ready unless marked *optional* or *option*.

> **How to read this deck**
> - `*italic*` = **Instrument Serif Italic**. One accent phrase per heading; keep the full stop inside the italic.
> - `**bold**` = **plasma-orange accent** — the single loud moment in a view. Prefer colouring the full stop, one numeral, or the active rule over a whole word unless noted.
> - Display line breaks are shown as separate lines / in code blocks. ` / ` between copy fragments is a typographic divider, not a line break.
> - CAPS strings are final caps. Sentence-case strings may be uppercased in CSS.
> - Arrows (`↗ ↓ → ↑`) are icon spans (`aria-hidden`); accessible names omit them.
> - British English throughout (`centre`, `programme`, `colour`). `N°1` uses the degree sign (U+00B0); pair it with a visually hidden "Number one".
> - `{name}` = interpolated value. "DOM" = the string currently in `index.html`.

> **Snapshot.** The live DOM is already stronger than BRIEF in places — the orbit CTA, `SCROLL TO DESCEND`, `47 / 47 — Zero dark nights.`, `No stars were harmed.`, `Parts of a small sun.` and `RENDER PATH /` are keepers. I have built on that DOM; the per-section **Delta** notes say exactly what changes. If a string is not flagged, keep it.

---

## Merge first — the changes with the highest leverage

1. **Kill the overclaims and contradictions.** "Limitless" → "continuous"; "endlessly there" → "forty years at a time"; "perfect phase" → "a single phase"; `12 OF 47 NODES` → `12 OF 1,204 NODES`; dossier "continuous output 8.6 GW" → "**peak output**"; "3.1M+ in service" → "**built since 2069**"; "never goes dark" → "does not go dark for forty years". (Full list + arithmetic in §16.)
2. **Finish the story's numbers.** Add Helios Core 01 to the 2189 timeline beat ("…enters production — the first of the Stellar Series") and rename the era to `Tending`. That single clause turns three confusing "01/04/01" model numbers into a lineage — and lands the present-day product.
3. **Rewrite the Technology tab names and Precision stat.** `Ignition, held still` / `Precision at scale` / `Endurance, proven`; `19 min — from first atom to sealed core` in place of the second `N°1`. This is the last place the copy still sounds borrowed from an ad agency.
4. **Turn the copy's emphasis into the design's rhythm.** `*carry.*`, `*quiet engine*`, `*light*`, `*Earth.*`, `*forgotten.*`, `*gives back.*`, `*over.*` — every serif italic is the turn of a thought. Add the orange full stop sparingly: hero `carry.` and contact `over.` only. Let the schematic, not the headline, own the orange on Standard.
5. **Give the page its missing proof furniture.** Zero-anchor asterisk + survey footnote on Standard; certificate number in the hero footnote; source line under the Ethos commitments; cert/legal/colophon/backend-status microcopy in the footer; the three missing dossier callouts; all six callouts named on the schematic. Tiny type is where a monograph earns its authority.
6. **Recompose the two weakest responsive moments.** Mobile menu should include `07 Open channel` (and, if possible, the sound toggle); on touch, `DRAG TO TRAVERSE` becomes `SWIPE TO TRAVERSE`; footer `New Geneva, 2189` becomes `New Geneva` + `46.2°N / 6.1°E`; `L2 / 47.2°N` is not a place (see QA).

---

# PART A — FINAL COPY

## 1 · Global chrome & navigation

### 1.1 Brand lock-up
- Wordmark: `AETHER` · descriptor: `STELLAR SYSTEMS` (two stacked lines in nav; one line in footer).
- Tagline / boilerplate: `Portable stars for the long crossing.`
- Brand link aria-label: `Aether Stellar Systems — home`. Mark image `alt=""`, descriptor `aria-hidden="true"`.
- Boilerplate for meta / press / OG (optional): `Aether Stellar Systems builds compact, self-sustaining fusion power for the long crossing. Founded 2047 beneath the Laurentian ice; built today at Helios Works, Lagrange Point L2, Helios Cluster.`
- Inline brand mark alt concept: `AETHER — plasma sun mark.`

### 1.2 Sticky nav
| Slot | FINAL copy | Behaviour / note |
|---|---|---|
| Main links (5) | `The Core` · `The Grid` · `Evolution` · `Technology` · `Ethos` | Keep the DOM's five. `Standard` lives on the rail, mobile menu and footer — see §16 structural notes if you'd rather swap `Ethos` for `Standard`. |
| Primary CTA | `Request a briefing` | DOM says `Request briefing`; add "a" to match the dialog, menu and footer. Opens briefing dialog. |
| Link aria-current | — | Set `aria-current="location"` on the active `data-nav` link. |

### 1.3 Sound toggle
| State | Visible label | `aria-label` | `aria-pressed` |
|---|---|---|---|
| Off (default) | `SOUND` / `OFF` | `Turn ambient sound on` | `false` |
| On | `SOUND` / `ON` | `Turn ambient sound off` | `true` |

- Hover title: `Ambient sound — low orbit`.
- The four bars animate only when on; when off, collapse to a single 1px baseline.
- Optional one-time toast after first enabling: `Sound on — low orbit.` / after disabling: `Sound off.` (auto-dismiss 2.4s; live region polite).

### 1.4 Floating channel CTA (dock)
- Visible: `Open a channel` (+ arrow icon, live dot). Keep DOM.
- `aria-label`: `Open a secure channel — request a briefing`.
- Title/tooltip: `A person reads every message. Reply within one working day, L2 time.`
- Hide while a dialog is open, during boot, and once `#contact` is ≥40% in view (the orbit CTA takes over). Reappear on scroll-up only after leaving contact. Tap target ≥ 44px.

### 1.5 Section rail
| # | Anchor | Rail label (hover) | `aria-label` | Eyebrow — start | Eyebrow — end |
|---|---|---|---|---|---|
| 01 | `#premise` | `The Core` | `01 — The Core` | `01 — THE PREMISE` | `HELIOS WORKS / 2189` |
| 02 | `#grid` | `The Grid` | `02 — The Grid` | `02 — THE GRID` | `SECTOR 01 / HELIOS CLUSTER` |
| 03 | `#standard` | `Standard` | `03 — The Standard` | `03 — THE STANDARD` | `INDEPENDENT FIELD SURVEY / 2189` |
| 04 | `#evolution` | `Evolution` | `04 — Evolution` | `04 — THE LONG ARC` | `2047 — 2189` *(add)* |
| 05 | `#technology` | `Technology` | `05 — Technology` | `05 — THE INSTRUMENTS` | `HELIOS WORKS / L2` |
| 06 | `#ethos` | `Ethos` | `06 — Ethos` | `06 — THE LONG VIEW` | `STEWARDSHIP REPORT / 2189` |
| 07 | `#contact` | `Open channel` | `07 — Open channel` | `07 — OPEN CHANNEL` | `RESPONSE WITHIN ONE WORKING DAY` *(was "one orbital day")* |

- Rail `aria-label`: `Section index`; active tick gets `aria-current="true"`.
- Rail top micro (optional): `INDEX`.
- Eyebrow numbers in mono, label in mono caps, end note right-aligned; the hairline between them is the quiet ruler of the whole page.

### 1.6 Global microcopy
- Skip link: `Skip to content`
- Back to top: `Back to top` (visible: `BACK TO TOP` + up arrow)
- Close buttons: `Close menu` / `Close channel` / `Close dossier`
- Escape hint in dialogs: `ESC`
- Loading fallback: `View without 3D` (static poster path — see §2)
- Boot skip: `Skip intro` (appears after 2s; optional if the curtain is under 2.4s)

### 1.7 Mobile menu
| Slot | FINAL copy |
|---|---|
| Trigger | `MENU` → `CLOSE`; `aria-label="Open menu"` → `"Close menu"`; `aria-expanded`; `aria-controls="mobile-menu"` |
| Kicker | `INDEX — 07 CHAPTERS` *(DOM: "OPEN CHANNEL / 2189" — change: the menu is an index, not a channel)* |
| Items | `01 The Core` · `02 The Grid` · `03 Standard` · `04 Evolution` · `05 Technology` · `06 Ethos` · `07 Open channel` *(add 07; unify 01 to "The Core")* |
| Primary CTA | `Request a briefing` ↗ |
| Secondary | `hello@aether.systems` |
| Sound (optional row) | `Sound — off` / `Sound — on` |
| Meta | `L2 / HELIOS WORKS` · `EST. 2047` |
| Closing line | `Portable stars for the long crossing.` |
| Dialog label | `Site menu`; `aria-modal="true"`; focus trap; Esc closes; restore focus to trigger |

---

## 2 · Loader / boot curtain

Current DOM order kept: top meta → centre wordmark → status / percent / bar → bottom meta actual.

| Slot | FINAL copy |
|---|---|
| Top meta (left / right) | `AETHER STELLAR SYSTEMS` / `L2 / HELIOS WORKS` |
| Centre wordmark | `AETHER` |
| Centre subline | `A SUN YOU CAN CARRY` |
| Percent | `000 / 100` → `100 / 100`, 3-digit pad, tabular figures |
| Bottom meta | `HELIOS CORE 01` · `RENDER PATH / WEBGPU` *(or WEBGL 2)* · `2189` |
| Error fallback | `FEED SLOW TO WAKE` → `Enter without 3D` (static poster path) |

**Status sequence** (rotate with progress; each holds ≥400 ms, last holds):
1. `ALIGNING ORBITS`
2. `WAKING THE CORE`
3. `SYNCING RELAY 001`
4. `ALL SYSTEMS IN PHASE`

- Keep the dot + mono caps. Announce only the final `ALL SYSTEMS IN PHASE` to assistive tech (put `aria-live="polite"` on a dedicated final-state span); keep the changing percent/status `aria-hidden` or `role="presentation"` so screen readers don't hear a count. `aria-busy="true"` on `<html>` while booting.
- Slow-network line if >6 s: `Still waking. The core is worth the wait.` *(optional; dry, not cute)*. After 10 s, reveal `Enter without 3D`.

**Entering copy** — only if you add a click gate (recommended for sound and for a real "curtain"):
- Heading: `All systems in phase.`
- Primary: `Enter with sound` ↗ · Secondary: `Enter without sound`
- Micro: `Sound is recommended. You can change it any time from the menu.`
- If you keep the auto-dismissing curtain (current DOM), use `ALL SYSTEMS IN PHASE` as the last status line and `A SUN YOU CAN CARRY` as the entering line. No further gate needed.

```text
AETHER
A SUN YOU CAN CARRY
ALIGNING ORBITS → WAKING THE CORE → SYNCING RELAY 001 → ALL SYSTEMS IN PHASE
```

---

## 3 · Hero

| Element | FINAL copy | Notes |
|---|---|---|
| Kicker | `HELIOS CORE 01` / `STELLAR SERIES` + chip `NOW IN PRODUCTION` | Keep DOM: pulse dot before `HELIOS CORE 01`, hairline slash, outlined chip. |
| Hero edition (top right) | `EST. 2047 — L2 HELIOS WORKS` / `EDITION 01 / 04` | Keep DOM. |
| **H1** | Line 1 `A sun` · Line 2 `you can` · Line 3 **`carry.`** | Sentence case, not uppercase. Line 3 entirely Instrument Serif Italic. Full stop in `--orange`: `carry` in bone, `<span class="hero__period">.</span>` orange. |
| Body | `A self-sustaining fusion core. Forty years of continuous light, sealed in 2.4 kilograms. Engineered for the ships, stations and lives that go beyond the map.` | **Replaces DOM's "carrying forty years of quiet, limitless light."** Three clean sentences; "sealed in 2.4 kilograms" is the image worth keeping. |
| Primary CTA | `Explore Helios Core 01` ↗ | Opens dossier. Keep DOM. |
| Secondary link | `The story of the core` ↓ | Anchors `#evolution`. Keep DOM. |
| Spec chip 1 | `PEAK OUTPUT` / `8.6 GW` | **DOM reads `08.6`** — drop the leading zero; data says 8.6. |
| Spec chip 2 | `CONTINUOUS BURN` / `40 yrs` | Anchor the footnote asterisk here (or at the end of the chip row). |
| Spec chip 3 | `CORE MASS` / `2.4 kg` | Keep DOM. |
| Footnote | `*Independently certified by the Orion Institute for Advanced Energy, 2189. Certificate AE-004-2189.` | Anchored to the spec row; certificate number matches the Standard cert block. |
| Scroll cue | `SCROLL TO DESCEND` | Keep DOM. |
| Corner, bottom-left | `HELIOS WORKS` / `L2 — HELIOS CLUSTER` | **Was `L2 / 47.2°N`** — a Lagrange point has no latitude. Give 47.2°N to the Laurentian origin instead (§7/QA). |
| Corner, bottom-right | `CORE TEMP` / `12.4 MK` | Keep. |
| Vertical edge telemetry (optional) | `HC-01 / STELLAR SERIES` and `2189.11.03 — 04:17 UTC` | Rotated 90°, 9–10px mono, 45–55% opacity. |
| Canvas alt | `Helios Core 01 — a dark titanium gyroscopic cage holding a warm plasma heart, with a thin ion rim, drifting in deep space.` | Replace DOM alt with this (it names the material + light). |
| DOM `aria` fixes | `id="hero-title"` already set. | Keep the canvas `role="img"`. |

**Emphasis note.** The only orange in the type block is the full stop after `carry.` If the primary button is also orange, the hero has two loud points; my vote is a **bone-filled primary button with ink text** on the hero, warming to orange on hover, so the sentence and the core share the light. (Art memo §2.)

**Delta from DOM:** body replaced; `08.6` → `8.6`; footnote gains certificate; BL corner coordinate fixed; alt updated.

---

## 4 · 01 / Premise — `THE PREMISE`

| Element | FINAL copy |
|---|---|
| Eyebrow | `01 — THE PREMISE` · end `HELIOS WORKS / 2189` |
| **H2** | `The *quiet engine*` / `of the interstellar age.` |
| Body | `We were never meant to live in one star's light. Aether builds compact, self-sustaining power systems for the long crossing — not louder, not heavier. *Just there — forty years at a time.*` |
| Stat 1 | `40 yrs` · `01 / BURN` · `Continuous burn` |
| Stat 2 | `8.6 GW` · `02 / YIELD` · `Peak output` |
| Stat 3 | `2.4 kg` · `03 / MASS` · `Core mass` *(DOM: "Total mass")* |
| Aside | `ONE CORE. FORTY YEARS. NO MAINTENANCE WINDOW.` |
| Seal ring | `SINCE 2047 — ENGINEERED FOR THE LONG DARK —` (repeat; ✦ or 4-point star at the join) |
| Seal centre | four-point star (orange) + the tiny diagonal arrow; `aria-hidden="true"` on the SVG; add offscreen text: `Aether seal — since 2047, engineered for the long dark.` |

**Optical feed HUD**

| Slot | FINAL copy |
|---|---|
| Top-left | `● LIVE` + `OPTICAL FEED — TEST RANGE 07` |
| Top-right | `SUBJECT / HELIOS CORE 01` |
| Bottom-left | `2189.11.03` + live `04:17:29 UTC` (tabular; seconds tick) |
| Caption-left | `FIG. 01 — SUSTAINED IGNITION / 12.4 MK` |
| Caption-right | `OPTICAL / 24 FPS` *(DOM: "OPTICAL / 48 kHz" — kHz is an audio unit; fix)* |
| Play button | `aria-label="Pause optical feed"` when playing → `"Resume optical feed"` when paused |
| Live badge | `LIVE` (playing, dot pulses) → `HELD` (paused, dot steady, no pulse) |
| Paused microcopy | Under the feed, while paused: `FEED HELD — 04:17:09 UTC`; when playing, omit (or show `LOOP 00:20`). |
| `aria-pressed` | optional; the changing `aria-label` is enough. |
| Canvas alt | `Optical feed: a slow orange sunrise over the dark limb of a planet, a thin corona and drifting dust.` (keep DOM) |

**Rotating seal** — no change to ring text; it is already exact. **Playback**: `LIVE`/`HELD` + accessible labels are the only new strings.

**Partner marquee**
- Visible micro-label (add, left of the hairline): `IN COMPANY WITH`
- Names, in order, separated by `✦` (aria-hidden): `ORION INSTITUTE FOR ADVANCED ENERGY` ✦ `LUNAR ARC CONSORTIUM` ✦ `DEEP FIELD AUTHORITY` ✦ `SATURN DYNAMICS` ✦ `HELIX FOUNDATION` ✦ `VEGA PORT AUTHORITY`
- `aria-label`: `In company with` (DOM: "Programme partners" — "partners" undermines the Orion Institute's "independent" certification; "in company with" is true and quieter).

**Delta from DOM:** body final sentence; `Total mass` → `Core mass`; `48 kHz` → `24 FPS`; LIVE/HELD + pause microcopy; marquee label; seal offscreen text. Keep everything else (H2, seal ring, aside, figures).

*Director's option — Premise stats.* The brief's trio repeats the hero chips word-for-word. If you want the Premise to teach something new, swap the three stats for `12.4 MK / Plasma temperature`, `1.2 g / He-3 per cartridge`, `0.00 g / Waste vented to space`. They come straight from the dossier facts and add to the story rather than echo it. I left the headline trio in place because cross-section repetition of the three key specs reads as a refrain — your call.

---

## 5 · 02 / Grid — `THE GRID`

| Element | FINAL copy |
|---|---|
| Eyebrow | `02 — THE GRID` · end `SECTOR 01 / HELIOS CLUSTER` |
| **H2** | `Everywhere` / `the *light*` / `reaches.` |
| Body | `Forty-seven star systems. One continuous dawn. From the first relay above Luna to the last beacon at Nyx, the Aether Grid holds 1,204 nodes in a single phase — a median lag of 0.3 milliseconds.` |
| Stat 1 | `STAR SYSTEMS LINKED` — `47` |
| Stat 2 | `RELAY NODES IN PHASE` — `1,204` |
| Stat 3 | `MEDIAN PHASE LAG` — `0.3 ms` |
| Node index heading | `KEY RELAYS` · right column `OUTPUT` **(DOM says `STATUS` — rows show GW, so the header is wrong)**; optional subhead: `05 FEATURED / 1,204 IN PHASE` |
| Map caption | `SECTOR 01 — HELIOS CLUSTER` · `12 OF 1,204 NODES SHOWN / LIVE TOPOLOGY` **(was `12 OF 47`)** |
| Map hint | `DRAG TO TRAVERSE` (pointer) → `SWIPE TO TRAVERSE` (touch / coarse pointer) |
| Status line (add to HUD) | `GRID STATUS — 12 / 12 ONLINE` |
| Node status labels | `ONLINE` (nominal) · `SYNCING` · `OFFLINE` — render as dot + label, 10px mono, 70% opacity; hidden visually on labels if crowded, always in `aria-label` |
| Canvas alt | `Interactive star map of Sector 01, the Helios Cluster: twelve relay nodes linked by arcing light paths. Use the key relay list to focus a node.` |

**Featured node index (order as DOM: 01–05)**

| # | Node | Place | Role | Output | Status |
|---|---|---|---|---|---|
| 01 | SOL | Helios Prime | Core relay | 8.6 GW | ONLINE |
| 02 | LUNA | Lunar Arc | Relay 001 | 3.2 GW | ONLINE |
| 03 | EUROPA | Europa Deep | Under-ice research *(was "Cryo research")* | 4.1 GW | ONLINE |
| 04 | TITAN | Titan Reach | Outer gateway | 3.6 GW | ONLINE |
| 05 | NYX | Nyx Terminus | Outer beacon | 1.1 GW | ONLINE |

**All twelve nodes** (recommended polish in **bold**; apply in `data.js` or leave the originals — nothing breaks either way):

| # | id | Label | Place | Role | Output | Status | Featured |
|---|---|---|---|---|---|---|---|
| 01 | sol | SOL | Helios Prime | Core relay | 8.6 GW | ONLINE | ★ |
| 02 | luna | LUNA | Lunar Arc | Relay 001 | 3.2 GW | ONLINE | ★ |
| 03 | ares | ARES | Ares Ring | Orbital foundry | 2.8 GW | ONLINE | |
| 04 | ceres | CERES | Ceres Works | He-3 refinery | 1.9 GW | ONLINE | |
| 05 | europa | EUROPA | Europa Deep | **Under-ice research** | 4.1 GW | ONLINE | ★ |
| 06 | titan | TITAN | Titan Reach | Outer gateway | 3.6 GW | ONLINE | ★ |
| 07 | vega | VEGA | Vega Gate | Deep relay | 2.4 GW | ONLINE | |
| 08 | altair | ALTAIR | **Altair Span** | Long-range uplink | 1.7 GW | ONLINE | |
| 09 | orion | ORION | Orion Spur | Deep-space beacon | 1.2 GW | ONLINE | |
| 10 | helix | HELIX | Helix Drift | Mobile relay | 0.9 GW | ONLINE | |
| 11 | aurora | AURORA | Aurora Deep | **Deep-field lab** | 2.0 GW | ONLINE | |
| 12 | nyx | NYX | Nyx Terminus | Outer beacon | 1.1 GW | ONLINE | ★ |

- Row `aria-label` format: `Sol — Helios Prime, core relay, 8.6 gigawatts, online. Focus on the map.` (updates to `Selected` on the active row).
- Node label markup copy (for `grid-scene`): index `01`–`12`; `SOL`; meta `HELIOS PRIME`; append `· ONLINE` only in the accessible name.
- Active/selected row micro (optional, near HUD): `FOCUS — SOL / HELIOS PRIME`.
- `DRAG TO TRAVERSE` stays; add `SELECT A NODE` as second hint on desktop if space allows: `DRAG TO TRAVERSE · SELECT A NODE`.
- **Delta from DOM:** body; caption `12 OF 1,204`; index header `OUTPUT`; H2 emphasis unchanged; new status line; data polish for 3 nodes; alt + hint swap.

---

## 6 · 03 / Standard — `THE STANDARD`

| Element | FINAL copy |
|---|---|
| Eyebrow | `03 — THE STANDARD` · end `INDEPENDENT FIELD SURVEY / 2189` |
| **H2** | `N°1` + `beyond` / `*Earth.*` *(keep the DOM's split: sans "beyond", Instrument Serif Italic "Earth."; if the line ever sits on one measure, italicise the whole phrase `*beyond Earth.*`)*. Wrap `N°1` with `<span class="sr-only">Number one </span>`. |
| Body | `Independent operators in forty-seven star systems choose Aether more than every other power system combined.*` |
| Source note | `*Independent Field Survey, 2189. n = 4,112 operators across the Grid. Outer-ring missions: crewed or uncrewed, beyond 30 AU.` |
| Stamp | `FIELD-VERIFIED / ORION INSTITUTE — 2189` |
| Proof 1 | `01 / ADOPTION` · `OUTER RING` — `86%` — `of outer-ring missions run on Aether` |
| Proof 2 | `02 / PRODUCTION` · `SINCE 2069` — `3.1M+` — `Helios units built since 2069` **(was `02 / SERVICE · FLEET-WIDE` / "in service across the Grid"; see §16, QA-04)** |
| Proof 3 | `03 / TRUST` · `ONE STANDARD` — `47 / 47` — `star systems. One standard. Zero dark nights.` |
| Certificate block | `ORION INSTITUTE FOR ADVANCED ENERGY` / `Tier I certified for crewed deep-space flight.` / `CERT. AE-004-2189 / VALID 40 YRS` *(keep; matches hero footnote)* |
| Schematic head | `● HELIOS CORE 01 — FIELD SCHEMATIC` / `REV. 04 / PLATE 001` |
| Schematic foot | `SCALE 1:2 / Ø 184 MM` · `DRAWN FOR THE LONG DARK` · `ARCHIVE 03—04` |
| Schematic micro (optional, corners) | `DWG. HC01-04` · `SHEET 01 / 01` · `ISSUED 2189.08.19` · `HELIOS WORKS / L2` |
| Schematic hint | `HOVER TO IDENTIFY` (pointer) · `TAP TO IDENTIFY` (touch) — optional |
| Schematic alt | `Field schematic of Helios Core 01, revised 04: a central fusion lattice, a three-ring adaptive gimbal, a photonic cap, a containment shell, a sealed He-3 inlet and a cold-start cell, with leader lines and revision notes.` |

**Six callouts — names (must match the SVG) + micro-notes for hover / callout tooltips.**

| # | Callout | Micro-note (≤ 10 words) |
|---|---|---|
| 01 | Fusion lattice | `Nine tuned shells. A 12.4 MK centre, held still.` |
| 02 | Adaptive gimbal | `Three rings. Local gravity, sampled 240 times a second.` |
| 03 | Photonic cap | `Sapphire crown. Stray radiation, turned to light.` |
| 04 | Containment shell | `Titanium-ceramic, cold-forged. Rated for nine-g and forty years.` |
| 05 | He-3 inlet | `One sealed cartridge. No refuelling. No window.` |
| 06 | Cold-start cell | `Solid-state pilot cell. Awake in under 90 seconds.` |

- The longer dossier blurbs are in §11; the schematic uses the short notes (or none — the callouts can be name-only on the drawing and reveal the note on hover/focus).
- Use `25` rather than `25`–style numerals here; `240×` written out as "240 times a second" reads calmer.
- **Emphasis:** make `N°1` ink, not orange; let the hairline schematic (orange linework at ~55–70%), the asterisk and the active callout dot own the orange on this view. If the schematic stays monochrome, then `N°1` may be the one orange numeral. Pick one.
- **Delta from DOM:** add asterisk + source note; proof 2 re-labelled and re-counted; schematic callout notes; alt rewrite; `N°1` sr-only. Everything else in DOM stays.

---

## 7 · 04 / Evolution — `THE LONG ARC`

| Element | FINAL copy |
|---|---|
| Eyebrow | `04 — THE LONG ARC` · end `2047 — 2189` *(add)* |
| **H2** | `A lineage of *light.*` *(DOM currently italicises "lineage"; BRIEF specifies "light". I recommend the landing word — it matches every other heading's italic final phrase. If you keep "lineage", do not italicise "light" too.)* |
| Intro *(optional — only if the sticky section has room before the first stage)* | `One hundred and forty-two years. Seven chapters. One question, carried forward: how small can a star be made — and how long can it stay lit?` |
| Counter | `CHAPTER 01 / 07` *(keep DOM)*; `01 — 07` at the arc |
| Hint | `SCROLL TO ADVANCE` *(keep DOM)* |
| Chapter tick aria-labels | `Chapter 01 — 2047, Foundation` … `Chapter 07 — 2189, Tending` |
| End micro (optional) | `PRESENT DAY — 2189` |

**The seven stages.** Title emphasis is shown in italics; body emphasis is the serif accent inside the paragraph.

| # | Year | Era | Title | Body |
|---|---|---|---|---|
| 01 | 2047 | Foundation | `A question *beneath the ice.*` | `Aether is founded beneath the Laurentian ice with a single ambition: make a star *small enough to carry.*` |
| 02 | 2058 | Ignition | `Eleven *seconds.*` | `The first sustained fusion lattice holds for eleven seconds. In the silence that follows, nobody speaks. *It is enough.*` |
| 03 | 2069 | First light | `Helios 01 *wakes.*` | `The first portable core comes online at the Lunar Arc — and does not go dark for *forty years.*` **(was: "…and never once goes dark." — see QA-05; 2069→2189 is 120 years, the rating is 40)** |
| 04 | 2086 | Expansion | `The grid *awakens.*` | `Relay 001 opens above Luna. Forty-six more follow. The far side of the Moon *has not seen a dark night since.*` |
| 05 | 2112 | The crossing | `Beyond the *map.*` | `A crewed crossing carries a Helios Core past the heliopause: forty years of light, folded into *two point four kilograms.*` |
| 06 | 2147 | The standard | `The quiet *standard.*` | `Helios Core 04 enters service. Forty years of continuous burn. Certified for every crewed deep-space programme.` |
| 07 | 2189 | **Tending** *(was "The next dawn" — it duplicated the title)* | `The next *dawn.*` | `The first helium-3 harvesting swarm comes online in the outer ring. Helios Core 01 enters production — the first of the Stellar Series. The Grid is no longer something we build. It is something we *tend.*` |

**What changed and why**
- **03 / 2069:** "never once goes dark" is a 120-year claim on a 40-year core. "does not go dark for forty years" keeps the same chest-tight beat and makes the product spec the punchline.
- **07 / 2189:** adds the flagship to the present day ("Helios Core 01 enters production — the first of the Stellar Series") and resolves the numbering (Helios 01 prototype → Helios Core 04 standard → Stellar Series 01). Era becomes `Tending` so it no longer repeats the title.
- **01–06** are otherwise the lead's lines — they were already the best writing in BRIEF. Only emphasis added.
- **Alt (canvas):** `A scroll-driven history of Helios Core: seven stages, from a faint seed lattice in 2047 to a fully luminous core in an orbital cradle in 2189.`

**Optional intro placement:** as a single lede paragraph under the eyebrow (left column, ~42ch) in a 60–70vh opening frame before the sticky stage engages — or fold the first sentence into chapter 01. If space is tight, drop it: the H2 and "CHAPTER 01 / 07" are enough.

---

## 8 · 05 / Technology — `THE INSTRUMENTS`

| Element | FINAL copy |
|---|---|
| Eyebrow | `05 — THE INSTRUMENTS` · end `HELIOS WORKS / L2` |
| **H2** | `Engineered` / `to be` / `*forgotten.*` |
| Intro | `We build our engines to disappear — into the hull, into the routine, into the long dark — and to stay there, unchanged, for forty years.` |
| Intro micro | `FIELD NOTES / 05—06` *(keep, or `FIELD NOTES / VOL. 05`; drop if the section already feels busy)* |
| Tab 01 long / short | `Ignition, held still` / `Ignition` |
| Tab 02 long / short | `Precision at scale` / `Precision` |
| Tab 03 long / short | `Endurance, proven` / `Endurance` |
| Dossier link | `Open the full Helios dossier` ↗ |

**Three tabs — full content** (tab label → stat → stat label → title → body → diagnostics):

| | 01 Ignition | 02 Precision | 03 Endurance |
|---|---|---|---|
| **Tab** | `Ignition, held still` | `Precision at scale` | `Endurance, proven` |
| **Stat** | `512+` | `19 min` | `415` |
| **Stat label** | `Containment geometries tested` | `From first atom to sealed core` | `Extreme-condition trials` |
| **Title** | `Holding a star still.` | `Built by silence.` | `Tested past the edge.` |
| **Body** | Five hundred and twelve ways to hold a star still. Eleven made it into every Helios lattice. The rest taught us exactly *where the edge was.* | Helios Works prints a complete core every nineteen minutes. *No hands on the line.* No drift from the first atom to the last. | From nine-g launch loads to forty years of continuous burn *in a single sitting.* Every core meets the edge before it leaves the pad. |
| **Diagnostics** | `FIELD SYMMETRY` **99.98%** · `LATTICE TEMP` **12.4 MK** · `FLUX DRIFT` **±0.002%** | `LINE TOLERANCE` **0.4 µm** · `UNITS / DAY` **75.8** · `HUMAN TOUCHPOINTS` **0** | `THERMAL CYCLES` **40,000** · `PEAK LOAD` **9.0 g** · `BURN VERIFIED` **350,400 h** |

**Instrument card (per tab)**

| Tab | Instrument name | State line | Figure caption |
|---|---|---|---|
| 01 | `FIELD LATTICE` | `SIMULATED LIVE` | `FIG. 02 — HELIOS INSTRUMENT SUITE` |
| 02 | `FOUNDRY ARRAY` | `LINE RUNNING` | `FIG. 03 — HELIOS INSTRUMENT SUITE` |
| 03 | `BURN RECORD` | `RECORDING` | `FIG. 04 — HELIOS INSTRUMENT SUITE` |

- HUD: `● INSTRUMENT / 01` + name (TL); state + `AE / L2` (BR); caption left / `REALTIME MODEL` right (keep DOM structure).
- Canvas alt per tab: `Instrument 01: concentric magnetic field lines around a hot core, breathing in and out.` / `Instrument 02: a precision grid of micro-components with a scanning ring tracing a perfect circle.` / `Instrument 03: a long-burn waveform holding steady beside a forty-year ring counter.`
- On tab change: announce the new stat + title in a polite live region (`aria-live="polite"` on the panel heading group); tab buttons keep `aria-selected`, roving `tabindex`, arrow-key support.

**Spec strip** (4 cells; replaces the current `REBUILDABILITY 100%` cell — see QA-06)

| Label | Value |
|---|---|
| `OPERATING ENVELOPE` *(was "RANGE")* | `−270 °C → +1,800 °C` |
| `CERTIFICATION` | `Tier I / Crewed` |
| `SERVICE LIFE` | `40 years / continuous` |
| `RECOVERY` *(was `REBUILDABILITY — 100% / closed loop`)* | `98.6% / closed loop` |

- If a 5th cell is useful: `COLD START` — `Under 90 seconds`; if a 6th: `WARRANTY` — `40 years / no service window`.
- **Delta from DOM:** intro; three tab names; tab 2 stat + label (`N°1 / LIGHTS-OUT FUSION FOUNDRY` → `19 min / FROM FIRST ATOM TO SEALED CORE`); instrument names/states; spec strip labels; alt per tab.

---

## 9 · 06 / Ethos — `THE LONG VIEW`

| Element | FINAL copy |
|---|---|
| Eyebrow | `06 — THE LONG VIEW` · end `STEWARDSHIP REPORT / 2189` |
| **H2** | `A future that` / `*gives back.*` |
| Body | `A star does not burn its world to keep its light. Neither do we. Every Helios Core is built within a closed loop, recovered at the end of its life, and reborn. *Again. And again. And again.*` |
| Copy note | `CLOSED LOOP / ZERO DRIFT` |
| Pull quote | `The long view is the only view *we take.*` |
| Attribution (add) | `— AETHER FIELD CHARTER · ARTICLE I` · micro `IN FORCE SINCE 2047` |
| Commitment 01 | `98.6%` · `CLOSED-LOOP RECOVERY` — `Nearly every gram of every retired core returns to the lattice. Nothing is taken from the next generation to power this one.` · `MATERIAL RETURN / 2189 AUDIT` |
| Commitment 02 | `1.4×` · `MORE RETURNED THAN TAKEN` — `Aether's entire chain returns 1.4 times the energy it draws. The account has been positive since 2101.` · `NET ENERGY BALANCE / +40%` |
| Commitment 03 *(optional — only if the grid is built for three)* | `97%` · `CREWED FROM WITHIN` — `Every station, relay and field office is staffed first from the system it serves. The Grid is built by the people who live on it.` · `LOCAL CREW CHARTER / 2189` |
| Source note (add) | `*Material return and chain energy balance: 2189 Stewardship Report. Audited by the Orion Institute for Advanced Energy.` |
| Foot strip | `NET POSITIVE SINCE 2101` ✦ `98.6% BACK IN THE LOOP` ✦ `EVERY CORE RETURNS HOME` **(middle was "ZERO MATERIAL SENT TO DRIFT" — conflicts with 98.6%; see QA-07)** |
| Sky alt (fallback) | `A slow orbital sunrise: a thin orange corona rising over a dark planetary horizon, with drifting dust and distant stars.` |

- Quote attribution is new; it turns a floating line into a charter clause — worth the line of small type. If it crowds the quote, place it under the quote, right-aligned, 60% opacity.
- **Delta from DOM:** body punctuation + emphasis; quote attribution; source note; foot strip middle; optional 3rd commitment; alt fallback. Keep H2, cards, refs, quote.

---

## 10 · 07 / Contact + footer — `OPEN CHANNEL`

| Element | FINAL copy |
|---|---|
| Eyebrow | `07 — OPEN CHANNEL` · end `RESPONSE WITHIN ONE WORKING DAY` **(was "one orbital day")** |
| **H2** | `The long night` / `is *over.*` — `over.` in Instrument Serif Italic, plasma orange (the full stop included). |
| Orbit CTA ring text | `OPEN A SECURE CHANNEL — WE'LL BRING THE LIGHT — ` (repeat seamlessly; keep DOM) |
| Orbit CTA aria-label | `Open a secure channel — request a briefing` |
| Sub | `Tell us where you're headed. We'll bring the light.` |
| Sub micro (add, 11px mono, 60%) | `A person reads every message. Reply within one working day, L2 time.` |
| Email link | `hello@aether.systems` |
| Tagline | `Portable stars for the long crossing.` |

**Footer**

| Column | Items |
|---|---|
| Explore | `The Core` · `The Grid` · `Standard` · `Evolution` · `Technology` · `Ethos` |
| Connect | `Request a briefing` · `Core allocation` · `Press & research` · `Careers aboard Aether` · `hello@aether.systems` · `+41 22 0189 2047` · *(optional)* `The Long View — newsletter` |
| Field offices | **Helios Works** — `Lagrange Point L2` / `Helios Cluster` · micro `PRIMARY FOUNDRY & HEAD OFFICE`<br>**Aether Field Office** — `14 Meridian Way` / `New Geneva` · micro `46.2°N / 6.1°E` **(drop ", 2189" from the address — it reads as a year/postcode; see QA-08)** |
| Office hours (optional micro) | `MON–FRI · 09:00–18:00 CET · A PERSON ANSWERS.` |
| Bottom row | `© 2189 Aether Stellar Systems. All rights reserved.` · `A work of design fiction. Aether is a fictional company, imagined for 2189. No stars were harmed.` · `04:17:32 / L2 LOCAL TIME` **(was "L2 MISSION TIME")** · `BACK TO TOP ↑` |
| Legal row (add) | `Privacy` · `Terms of carriage` · `Accessibility` · `Colophon` |
| Telemetry row | `RENDER PATH / WEBGPU` · `BACKEND / ONLINE` · `L2 LOCAL TIME — 04:17:32` |

- `A work of design fiction…` — keep the DOM's wit ("No stars were harmed."), but add the explicit sentence "Aether is a fictional company, imagined for 2189." A reader should never have to infer that from the fine print.
- Keep the giant cropped `AETHER` footer wordmark (`aria-hidden`).
- "Response within one working day" everywhere: replace "one orbital day" in the contact eyebrow, briefing meta and briefing success copy (QA-09). Do not use "orbital day" — a low orbit is 90 minutes.

**Render / backend status vocabulary** (all uppercase mono; keep the dot):

| State | Render | Backend | When |
|---|---|---|---|
| Initialising | `RENDER PATH / INITIALIZING` | `BACKEND / CHECKING` | boot / first paint |
| WebGPU | `RENDER PATH / WEBGPU` | `BACKEND / ONLINE` | healthy |
| WebGL 2 fallback | `RENDER PATH / WEBGL 2` | `BACKEND / ONLINE` | fallback renderer |
| Static / error | `RENDER PATH / STATIC PLATE` | `BACKEND / OFFLINE` | canvas fails; poster shown |
| Demo / no backend | `RENDER PATH / WEBGPU` | `BACKEND / LOCAL ONLY` | static deployment |

- `aria-live="off"` for the render path; if backend status changes to offline, announce once politely. Set `title` on each chip with a plain-English expansion: e.g. `Rendered with WebGPU.`, `Backend reachable.`, `Helios Works local time (UTC+0).`
- The footer clock should be `font-variant-numeric: tabular-nums` so it doesn't jitter the row.

**Newsletter block (optional — only if there's a clean slot above the bottom bar).** Name it after the pull quote so the page loops:

| Slot | FINAL copy |
|---|---|
| Heading | `The Long View` |
| Blurb | `A quarterly dispatch from the outer ring — new relays, field notes, and what the next forty years are being built for.` |
| Label / placeholder | `Email address` / `you@somewhere.space` |
| Button | `Subscribe` |
| Loading | `Subscribing…` |
| Success | `You're on the list. Look for the next dispatch with the new quarter.` |
| Error | `That address didn't take. Check it and try again.` |
| Privacy | `Four dispatches a year. No noise. One-click unsubscribe.` |

**Colophon copy (optional, for the Colophon link / dialog)**

`AETHER is a work of design fiction, set in 2189. Built with Three.js, TSL, GSAP and Lenis; rendered WebGPU-first with a WebGL 2 fallback. Set in Archivo, Instrument Serif, Manrope and JetBrains Mono. No stock imagery — every frame is drawn in code. No stars were harmed.`

**Privacy copy for the legal link (optional, short)**

`This is a design-fiction site. Nothing you type into the briefing or newsletter forms is stored, sold or sent anywhere; the form is an interface, not a channel. If a real backend is connected, this notice must be replaced: "We use your details only to answer your note and keep them no longer than the conversation. Never shared, never sold."`

**Footer sign-off micro (optional):** `END OF TRANSMISSION — 07 / 07`.

- **Delta from DOM:** eyebrow end; sub micro; field office address + coords; bottom disclaimer; legal row; telemetry/render+backend; newsletter optional; `L2 LOCAL TIME`. Keep the orbit CTA, H2, columns, wordmark.

---

## 11 · Dialog — Request a briefing (`#briefing-dialog`)

**Left panel (aside)**

| Slot | FINAL copy |
|---|---|
| Eyebrow | `CH — OPEN CHANNEL` |
| **Title** | `Tell us where *you're headed.*` |
| Intro | `Every Aether project begins with a destination. Share yours and our liaison desk will open a secure line.` |
| Meta 1 | `RESPONSE WINDOW` — `Within one working day, L2 time` **(was "one orbital day")** |
| Meta 2 | `LIAISON DESK` — `hello@aether.systems` |
| Meta 3 | `ENCRYPTION` — `AE-256 / end-to-end` |
| Decoration micro | `L2 / HELIOS WORKS` |
| Close button | `aria-label="Close briefing request"`; visible `ESC` hint next to it |
| Dialog label | `Request a briefing` (`aria-labelledby="briefing-title"`) |

**Form** — fields in DOM order. `*` marks required; add the missing error/help spans as noted.

| # | Label | Placeholder | Help / micro | Error (if invalid) | Notes |
|---|---|---|---|---|---|
| 1 | `Name *` | `Your full name` | — | `Add your name so we know who to write back to.` | `autocomplete="name"`, required, `aria-invalid` on error |
| 2 | `Affiliation` | `Company, institute or vessel` | `Optional — helps us route your note.` | — | Optional, no asterisk |
| 3 | `Email *` | `you@somewhere.space` | — | blank: `We need an email address to send the reply.` · malformed: `Check the email address — it looks incomplete.` | `type="email"`, `inputmode="email"`, `autocomplete="email"` |
| 4 | `Transmission subject *` | placeholder option: `Select a subject` | — | `Choose a subject so we can route your note.` | Make required. DOM currently defaults to "allocation" and has no placeholder. |
| 5 | `Message *` | `Where are you going, and what will you need to get there?` | `A sentence or two is plenty. 0 / 600` (counter, tabular) | blank: `Tell us a little about where you're headed — even one sentence helps.` · over: `Trim it to 600 characters and we'll take it from there.` | Make required; `maxlength="600"`; optional if you prefer a low-friction form — then drop the asterisk and the error, and keep the help line |

**Transmission subject options** (exact; first is a placeholder, not a value)

```text
Select a subject
Helios Core 01 — allocation
Aether Grid — partnership
Press & research
Careers aboard Aether
Something else entirely
```

- Prefill map: `Request a briefing` → placeholder / no selection; `Core allocation`, dossier `Request an allocation` → `Helios Core 01 — allocation`; `Press & research` → `Press & research`; `Careers aboard Aether` → `Careers aboard Aether`; `Aether Grid partnership` topics → `Aether Grid — partnership`.
- Required-field note, above the form or under the fields title: `All fields are required unless marked optional.` (11px mono, 55%).
- Validation timing: on blur; once a field has an error, revalidate on input; on submit, focus the first invalid field and show a summary line at the top: `Check these fields before transmitting.` (`role="alert"`).
- Subject `aria-describedby` links to its error span; add `<span class="field__error" id="bf-topic-error" role="alert"></span>` and `aria-describedby="bf-message-error bf-message-help"` for Message.

**Actions & states**

| State | Copy |
|---|---|
| Submit (idle) | `Transmit request` ↗ |
| Submit (loading) | `Transmitting…` — button disabled, `aria-busy="true"`, spinner/dot animates; keep the button width fixed |
| Submit error banner (`role="alert"`) | `The channel did not open. Try again, or write to hello@aether.systems.` |
| Privacy micro (replace "BY TRANSMITTING…") | `We use these details only to answer your note. Never shared, never sold. This is a work of design fiction — nothing is stored or transmitted.` |
| Privacy micro — *if a real backend is connected* | `We use these details only to answer your note, and keep them no longer than the conversation. Never shared, never sold.` + link `How we handle your details` |
| Sub-note (optional) | `No briefing deck needed. A paragraph is plenty.` |

**Success state** (replaces the form; focus moves to the heading)

| Slot | FINAL copy |
|---|---|
| Eyebrow | `RX — TRANSMISSION RECEIVED` |
| Heading | `Signal *received.*` |
| Body | `Thank you, {first name}. Your channel is open. A member of the Aether liaison desk will reply within one working day, L2 time.` *(fallback when no name: "Thank you. Your channel is open. …")* |
| Reference | `REFERENCE ATH-2189-0417 / ENCRYPTED / AE-256` |
| Button | `Close channel` ✕ |
| Optional second link | `Send another request` |

- Esc, backdrop click and the X all close. On close, restore focus to the element that opened the dialog. Lock scroll (`html.has-dialog`) — already in CSS.
- If the dialog is opened from the dossier's `Request an allocation`, closing the briefing should return to the dossier (or close both) — do not strand the user on the page with both closed unexpectedly.

---

## 12 · Dialog — Helios Core 01 dossier (`#dossier-dialog`)

**Left plate**

| Slot | FINAL copy |
|---|---|
| Visual top micro | `ARCHIVE PLATE / 001` · `2189` |
| Visual bottom micro | `HELIOS CORE 01` · `STELLAR SERIES / REV. 04` |
| Image alt | `Helios Core 01 — a luminous plasma heart held in an intricate dark titanium gyroscopic cage.` (keep DOM; add "in a cutaway three-quarter view" if the still is a cutaway) |
| Optional status chips | `NOW IN PRODUCTION` · `TIER I CREWED` · `CERT. AE-004-2189` |

**Right panel**

| Slot | FINAL copy |
|---|---|
| Eyebrow | `HC — STELLAR SERIES / REV. 04` |
| **Title** | `Helios *Core* 01` *(keep DOM; alternative: `Helios Core *01.*` — one italic word only)* |
| Lede | `The first star small enough to carry. Forty years of continuous burn, sealed in a vessel you could hold in two hands.` |
| Section — spec | `SPECIFICATION` (small eyebrow; optional) |
| Section — anatomy | `06 — PARTS OF A SMALL SUN` *(keep)* |
| Section — allocation | `ALLOCATION` *(keep)* |
| Close button | `aria-label="Close the Helios Core 01 dossier"` + `ESC` hint |
| Dialog label | `Helios Core 01 — technical dossier` |

**Specification** — six cells, matching hero/premise language exactly (`Peak output`, `Continuous burn`).

| # | Label | Value |
|---|---|---|
| 1 | `PEAK OUTPUT` | `8.6 GW` **(DOM: "CONTINUOUS OUTPUT" — contradiction; see QA-03)** |
| 2 | `CONTINUOUS BURN` | `40 yrs` **(DOM: "UNINTERRUPTED BURN")** |
| 3 | `CORE MASS` | `2.4 kg` |
| 4 | `PLASMA TEMP` | `12.4 MK` |
| 5 | `FUEL` | `He-3 · 1.2 g` (label `He-3 fuel` also works) |
| 6 | `CERTIFICATION` | `Tier I · crewed` |
| *optional 7* | `COLD START` | `Under 90 s` |
| *optional 8* | `RECOVERY` | `98.6% · closed loop` |

- Footer line under specs: `Independently certified by the Orion Institute for Advanced Energy, 2189. Certificate AE-004-2189.`

**Six callouts — all six, in DOM order (01 → 06); DOM currently lists only three (Fusion lattice, Adaptive gimbal, Containment shell, numbered 01–03).** Keep the heading `06 — PARTS OF A SMALL SUN`.

| # | Name | Blurb |
|---|---|---|
| 01 | Fusion lattice | `Nine magnetically tuned shells hold a 12.4 MK plasma steady at the centre.` |
| 02 | Adaptive gimbal | `Three counter-rotating rings sample local gravity 240 times a second.` |
| 03 | Photonic cap | `A sapphire crown turns stray radiation into a clean, steady beam.` |
| 04 | Containment shell | `Cold-forged titanium-ceramic, rated for nine-g launch and forty years of drift.` |
| 05 | He-3 inlet | `One sealed cartridge. No refuelling. No maintenance window. No noise.` |
| 06 | Cold-start cell | `A solid-state pilot cell wakes the core in under 90 seconds.` |

- Names must match the schematic callouts and `DOSSIER_CALLOUTS` in `data.js` (change `Helium-3 inlet` → `He-3 inlet`; change "ninety" → `90` in 06).
- Optional section link under the list: `See the field schematic — Plate 001 ↓` (closes dossier, scrolls to `#standard`).

**Allocation note**

| Slot | FINAL copy |
|---|---|
| Label | `ALLOCATION — 2190 WINDOW` *(optional date; if you prefer to keep it undated, just `ALLOCATION`)* |
| Copy | `Produced in limited series and allocated by mission profile. Current lead time: 14 months. Requests are reviewed in order of departure.` |

**Actions**

| Slot | FINAL copy |
|---|---|
| Primary CTA | `Request an allocation` ↗ → opens briefing with subject `Helios Core 01 — allocation` |
| Secondary | `Back to the story` (closes dossier) |
| Footnote micro | `SHEET 01 / 01 · DWG. HC01-04 · ISSUED 2189.08.19 · HELIOS WORKS — L2` |

- **Delta from DOM:** lede wording (continuous burn), two spec labels, three added callouts, "He-3 inlet" naming, "90 seconds", optional certificate line + micro; allocation gains "in order of departure".
- Hero's `Explore Helios Core 01` and Technology's `Open the full Helios dossier` both open this dialog. The dossier's `Request an allocation` opens the briefing dialog with the allocation subject; handle the dialog-in-dialog stack cleanly (close dossier before opening briefing, or layer with `showModal`).

---

## 13 · SEO, social, favicon & alt text

### 13.1 Head strings (counted)

```html
<title>AETHER — A sun you can carry. | Helios Core 01</title>   <!-- 46 / 60 chars -->
<meta name="description" content="Forty years of light, sealed in 2.4 kilograms. Meet Helios Core 01 and the 1,204-node Aether Grid — a work of design fiction, imagined for 2189." />   <!-- 144 / 155 chars -->
```

**Counted:** `<title>` = 46 / 60 · meta description = 144 / 155.

| Tag | FINAL value | Length |
|---|---|---|
| `og:title` | `AETHER — A sun you can carry.` | 29 |
| `og:description` | `A self-sustaining fusion core. Forty years of continuous light. Two point four kilograms. A work of design fiction, rendered for 2189.` | 134 (keep DOM) |
| `twitter:title` | `AETHER — A sun you can carry.` | 29 |
| `twitter:description` | `Forty years of light in 2.4 kilograms. Helios Core 01 — now in production. A work of design fiction, imagined for 2189.` | 119 |
| `og:image:alt` | `AETHER — Helios Core 01, a warm plasma heart inside a dark titanium gyroscopic cage, floating in near-black space. Headline: "A sun you can carry."` | — |
| `og:site_name` | `AETHER Stellar Systems` | — |
| `html lang` | `en-GB` | — |
| `og:locale` | `en_GB` | — |
| `theme-color` | `#050607` | — |
| `canonical` | set to the live deployment URL (omit if none) | — |
| `og:image` | `/og.jpg` — use an **absolute** URL in the final tag | 1200 × 630 |

- **Why the headline changed:** DOM title is 29 chars (`AETHER — A sun you can carry.`). Adding `| Helios Core 01` keeps it inside 60 and gives the product name for search/social. The DOM meta description still says "limitless" — replace it with the 144-char line above.
- `OG text` for cards / social posts: `A sun you can carry.` / `Forty years of light, sealed in 2.4 kilograms. Helios Core 01 — Stellar Series. Now in production.`
- OG image art direction: 1200 × 630, same hero crop — core at 62% x, 50% y; H1 lower-left at 3 lines (`A sun / you can / carry.`), 84–96px display, orange full stop; wordmark + `HELIOS CORE 01 — STELLAR SERIES` at 11px mono top-left; 56px safe margin. **No UI, no fine print under 14px, no nav** — it will be viewed at 400px wide. If the 3-line H1 is too small at thumbnail, the fallback is `A sun you can carry.` on two lines with the core filling the right half.

### 13.2 Favicon & brand mark ideas

1. **Recommended — "the sun, kept":** a single plasma-orange disc, slightly off-centre, crossed by one bone hairline orbit at −28° on an ink rounded square. At 16px, drop the orbit and grow the disc by 1px; at 32px both read. No letterform. (This echoes the orange full stop on the page.)
2. **Alt A — "four-point flare":** the four-point star already in the seal and CSS icon sprite, orange on ink, with a tiny off-centre dot. Strongest at 16px; least "energy company".
3. **Alt B — "A / orbit":** two strokes only — a bone arc and an orange dot where the orbit closes; works as the monogram next to `AETHER` in the footer wordmark.

- Provide `favicon.svg` (32×32 viewBox, currentColor-friendly), 16 × 16 PNG fallback, `apple-touch-icon` 180×180 (ink background, 96px mark, 24px padding), and manifest: `name: AETHER Stellar Systems`, `short_name: AETHER`, `background_color: #050607`, `theme_color: #050607`.
- Mark description / alt: `AETHER — plasma sun mark.` (wordmark's image stays `alt=""`, the link carries the name).

### 13.3 Alt text & accessible names (canvases, ornaments, icons)

| Element | Suggested accessible text |
|---|---|
| Hero canvas | `Helios Core 01 — a dark titanium gyroscopic cage holding a warm plasma heart, with a thin ion rim, drifting in deep space.` |
| Optical feed canvas | `Optical feed: a slow orange sunrise over the dark limb of a planet, a thin corona and drifting dust.` |
| Grid canvas | `Interactive star map of Sector 01, the Helios Cluster: twelve relay nodes linked by arcing light paths. Use the key relay list to focus a node.` |
| Evolution canvas | `A scroll-driven history of Helios Core: seven stages, from a faint seed lattice in 2047 to a fully luminous core in an orbital cradle in 2189.` |
| Tech canvas | Per tab: field lattice / foundry array / burn record (full lines in §8). |
| Ethos sky canvas | Decorative — `aria-hidden="true"` (keep DOM); fallback alt in §9. |
| Rotating seal | SVG `aria-hidden`; add offscreen text `Aether seal — since 2047, engineered for the long dark.` |
| Partner marquee | `aria-label="In company with"`; the duplicated set `aria-hidden="true"`; separator stars `aria-hidden="true"`. |
| Orbit CTA | `aria-label="Open a secure channel — request a briefing"`; ring text `aria-hidden="true"`. |
| Icons | Every inline `<svg>` and `<use>` gets `aria-hidden="true" focusable="false"`; the button/link text carries the name. |
| Decorative numerals / arrows | `aria-hidden="true"` (hero scroll cue already has its own aria-label). |
| Dialogs | `<dialog aria-labelledby="…">`; close buttons have explicit `aria-label`; focus trap + Esc + restore focus. |
| Tabs | `role="tablist"` / `tab` / `tabpanel`; Left/Right/Home/End; panel gets `tabindex="0"` if it has no focusable content; announce stat/title change politely. |
| Live regions | Loader final state only; form errors `role="alert"`; success heading receives focus; backend status announce once on change, not on every poll. |

---

## 14 · State & microcopy matrix (everything that isn't static)

| System | State | Copy |
|---|---|---|
| Boot | loading | `ALIGNING ORBITS` → `WAKING THE CORE` → `SYNCING RELAY 001` → `ALL SYSTEMS IN PHASE`; `000 / 100` → `100 / 100` |
| Boot | slow (>6 s) | `Still waking. The core is worth the wait.` (optional) |
| Boot | ready (gate, if added) | `All systems in phase.` · `Enter with sound` · `Enter without sound` · `Sound is recommended. You can change it any time from the menu.` |
| Boot | failure | `Enter without 3D` |
| Sound | off / on | `SOUND / OFF` ↔ `SOUND / ON`; aria-label `Turn ambient sound on` ↔ `Turn ambient sound off` |
| Optical feed | playing | badge `● LIVE`; button aria `Pause optical feed`; caption `OPTICAL / 24 FPS` |
| Optical feed | paused | badge `HELD`; button aria `Resume optical feed`; micro `FEED HELD — 04:17:09 UTC` (freeze the visible clock) |
| Grid | idle | `DRAG TO TRAVERSE` · `12 OF 1,204 NODES SHOWN / LIVE TOPOLOGY` · `GRID STATUS — 12 / 12 ONLINE` |
| Grid | hover node | label gains `· ONLINE`; row highlights; cursor crosshair |
| Grid | selected node | `FOCUS — SOL / HELIOS PRIME` (optional HUD); row aria `Selected` |
| Grid | touch | `SWIPE TO TRAVERSE` · `TAP A NODE TO FOCUS` |
| Grid | canvas unavailable | show node list + `STAR MAP OFFLINE — 12 OF 1,204 NODES` (small, mono) |
| Rendered pages | reduced motion | no copy change; animations stilled; tick labels unchanged. Optional footer chip `MOTION / REDUCED`. |
| Tabs | switching | animate 300 ms; no copy change; live region announces `Ignition — 512 plus containment geometries tested` |
| Briefing form | pristine | submit `Transmit request` |
| Briefing form | invalid | per-field errors (§11); summary `Check these fields before transmitting.` |
| Briefing form | submitting | `Transmitting…`; button disabled; `aria-busy="true"` |
| Briefing form | submit error | `The channel did not open. Try again, or write to hello@aether.systems.` |
| Briefing form | success | `Signal received.` + body + `REFERENCE ATH-2189-0417` + `Close channel` |
| Briefing form | missing topic (if made optional) | no error; defaults to `Something else entirely` — do not silently send "allocation" |
| Newsletter | loading / success / error | `Subscribing…` / `You're on the list. Look for the next dispatch with the new quarter.` / `That address didn't take. Check it and try again.` |
| Backend | checking / online / offline | `BACKEND / CHECKING` → `BACKEND / ONLINE` / `BACKEND / OFFLINE` (optional `BACKEND / LOCAL ONLY`) |
| Renderer | webgpu / webgl2 / static | `RENDER PATH / WEBGPU` / `RENDER PATH / WEBGL 2` / `RENDER PATH / STATIC PLATE` |
| Footer clock | live | `04:17:32 / L2 LOCAL TIME`; static fallback `04:17:00 / L2 LOCAL TIME` |
| Dialog | open / closed | title + close aria labels above; `ESC` hint; restore trigger focus |
| 404 / offline | not applicable (single page) | no copy needed |

---

# PART B — ART DIRECTION MEMO

## 15 · Twelve moves, ranked by impact

Twelve moves, ranked by impact. Each is written against the live DOM/CSS vocabulary (hero rail, seal, orbit CTA, schematic plate, instrument HUD, `RENDER PATH` chips). If it is already in the build, the note says "protect" — don't unwind it. Test targets: 1440×900, 1920×1080, 390×844, and a 320px overflow check.

### 1 · Give the whole page one visible grid — an "archive margin"
**Why:** premium editorial sites feel inevitable because every eyebrow, headline, body and figure shares a left edge and a rhythm. Right now each section has its own geometry; a persistent margin makes the asymmetry read as authored.
**Do:**
- 12 columns, gutter 24px, page padding `clamp(22px, 4.4vw, 72px)` (already in CSS). Add a hairline vertical rule at the left margin from Premise → Contact, with the section code (`01`, `02`…) and 3–5 tiny tick marks pinned in the margin at 9px mono / 40% opacity.
- Three column presets only: **A** statement cols 1–7 + visual 8–12 (Premise, Standard); **B** copy cols 1–4/5 + stage bleeding 5–12 (Grid, Evolution); **C** quote breaking cols 4–11 or centred (Ethos, once).
- One shared vertical rhythm: eyebrow → 18px → H2 → 22–28px → body; all section paddings `clamp(100px, 10.5vw, 164px)` (already). On mobile the margin collapses to a single 26px line: `01 ——— THE PREMISE`, end-note dropped under 480px.
**Verify:** screenshot at 1440 with a 12-col overlay; every text block's left edge should land on a column, and the only off-grid elements should be deliberate bleeds (N°1, giant year, footer wordmark).

### 2 · Hero: one sentence, one sun, one arc — remove every competitor
**Why:** the hero is the whole pitch. Extra HUD labels, a second orange CTA and a centred object are what separate "nice Three.js" from "agency hero".
**Do:**
- H1 `clamp(68px, 8.9vw, 160px)`, `line-height: .84`, `letter-spacing: -.045em`; keep the three manual lines. `carry.` in serif, `font-size: 1.09em`, full stop `--orange` only. Hold the H1 20px above the spec rail; do not let the body copy float mid-column.
- Add **one** 1px orbit arc (radius ~60–68vw) that passes *behind* the H1's first two lines and disappears into the core's corona at 63% / 47%. Let it bleed off the right edge. This is the cheapest move that makes type and 3D read as one photograph.
- Sink everything that isn't the pitch to 9.5–10.5px mono at 42–55%: edition micro, corner labels, scroll cue. Keep `CORE TEMP / 12.4 MK`.
- Orange budget: full stop + the core. If the primary button is orange, the full stop loses — make the hero primary **bone fill / ink text**, warming to orange on hover. (Keep the orange primary for dialogs and nav, where it is the only action.)
- 3D: warm key from upper-left (≈35°), a cool ion rim lower-right; fog/darken the left 55% of the canvas behind the type — the foreground letters must never sit on a bright rim. Stars sparse near the H1. The object should read as photographed metal, not an emissive logo.
**Verify:** blur the screenshot to 20% — you should see the H1 mass, one warm circle right of centre, and almost nothing else.

### 3 · One giant element per viewport, and let it be enormous
**Why:** the reference's power is scale contrast, not more content. The page has six chances to make a single thing oversized; right now the sizes are merely large.
**Do:**
- Standard: `N°1` at **30–36vw**, slightly cropped off the left column or overlapping the intro's last line; let `beyond / Earth.` sit in the numeral's negative space. Don't keep them as a tidy two-column title + intro.
- Evolution: year `clamp(120px, 24vw, 300px)`, tabular figures, hanging from the top-left; the H2 becomes small furniture during the sticky stage.
- Technology: the stat at 96–136px (line-height .78), tab labels 24–30px, body 17px. Contact H2 already reaches 152px — keep, and give it air.
- Display settings: Archivo `wdth 112–116`, `wght 620–680`; avoid 800+ (it turns to sports poster). Italic serif at `1.06–1.12em`, tracking `-.012em`; trim the serif's leading with a small negative top margin so its cap-height aligns to the Archivo cap-height.
- Cap every H2 at 2–3 lines with manual breaks per breakpoint (1024 / 768 / 390). No single-word orphans (`age.`, `reaches.` should land as planned lines, not accident).
**Verify:** at 1440×900 each section should have exactly one element that is >4× the body size. If two things are competing to be the biggest, shrink one.

### 4 · Spend orange like a budget — it is an event, never a surface
**Why:** orange is the brand's single loud colour; the more area it covers, the less every occurrence means. The easiest way to look expensive is to withhold it.
**Do:** adopt a per-view contract:
- **Hero:** full stop + core. CTA bone-filled (see §2).
- **Premise:** seal star, feed glow/play dot, one tick on the stats. No orange body text; no orange H2 word (keep the italic in ink; the serif is the accent).
- **Grid:** orange only for SOL and the trunk arc/pulse; relays in teal at 55–80%; labels stay bone. H2 `light` may stay `--orange-hot` — it's the one headline exception.
- **Standard:** ink `N°1`; schematic linework orange at ~55–70% opacity; active callout dot + asterisk orange. Cert stamp orange outline, not fill.
- **Evolution:** giant year in orange is your one big orange type area — keep it weight ~580–620, not 750; then only the active tick, arc playhead and the core's plasma carry orange. 
- **Ethos:** `1.4×` orange, sunrise glow, and `we take.` (already orange-hot). Nothing else.
- **Contact:** `over.` + orbit CTA disc. That disc is the page's final sun — let it be the last saturated thing before the monochrome footer.
- Never: orange body copy, orange card fills, gradient text, orange focus on everything, multiple orange CTAs in one view. Teal is light and linework only — never type.
**Verify:** squint each viewport; count orange areas. More than three per screen (excluding the 3D glow) = cut one.

### 5 · Standard: compose a poster tableau; make the schematic look drafted, not downloaded
**Why:** this view carries the "N°1" claim and the product proof. It must feel like an engineer's plate from a monograph, not an illustrated section.
**Do:**
- Composition: `N°1` left, overflowing its column edge; schematic plate right, 460–520px, sitting on a 5° tick ring; proof ledger in a narrow right column separated by one hairline. Overlap the **Orion cert seal** onto the plate corner by 20–28px, rotated −7°, `mix-blend-mode: multiply`, ink + one orange ring — the only analogue artifact on the page. 
- Plate should have: outer tick ring (every 5°, longer every 30°), 6 leader lines with `01–06` dots, a small scale bar, `REV. 04 / PLATE 001` block, `DRAWN FOR THE LONG DARK`. Make the 3D still (if used) a *part* of the plate, not a separate card.
- Proof ledger: drop card backgrounds; three `grid-template-columns: 1fr auto` rows with a top hairline, number left at clamp(60–92px), label right in 15px, optional micro tag (`01 / ADOPTION`) above the number in 10px mono. An asterisk on the 86% number tying to the survey note at the foot of the ledger. This one change stops the section looking like three KPI cards.
- Micro labels at 9.5–10.5px mono, tracking .16em, 50–55% ink — they should be *found*, not read first. `N°1` alone may carry `aria-label="Number one beyond Earth"` and no visible sr-only if you prefer.
**Verify:** crop the Standard into a square — it should still read as a poster (N°1, plate, seal, one huge number).

### 6 · Grid: build the console around one readable trunk line, then let the rest whisper
**Why:** 12 glowing nodes and 12 equal labels is a screensaver; a map needs hierarchy and a route.
**Do:**
- **One trunk:** SOL → LUNA → EUROPA → TITAN → NYX as a 1.5px arc with three pulses travelling it (3.2s loop, staggered 900ms); the other seven arcs at 8–12% opacity, no pulses, no labels until hover. SOL orange hub with a soft 32px halo; relays teal 70–85%; node cores 3–4px with a 16px halo. This is the single highest-leverage 3D change.
- **Labels without boxes:** `01 SOL` 11px mono, `.10em`; place in Instrument Serif italic 15px underneath; a 1px leader (18–24px) ending in a 4px dot on the node. Alternate label offsets above/below; put a soft radial ink vignette (70%→0) under the label zone only. On hover: leader grows 8px, index row number turns orange, node halo expands 1.35×.
- **Index as ledger:** 5 rows, 56px tall, 1px hairlines, `01` mono left, `SOL` 22px + place 13px muted, output tabular right, `↗` only on hover. Active row gets a 1px orange left rule and a bone tick.
- **HUD:** top-left `SECTOR 01 — HELIOS CLUSTER`; bottom `DRAG TO TRAVERSE` + `12 OF 1,204 NODES SHOWN / LIVE TOPOLOGY` + `GRID STATUS — 12 / 12 ONLINE`. One slow radar sweep (0.06 alpha, 18s) and a 5° tick ring around the stage edge sell "instrument" for almost no cost.
- **Mobile:** map top 56svh; only 5 featured labels (number + name, no place); index becomes a horizontal snap rail of 5 cards under the stats; hint `SWIPE TO TRAVERSE`.
**Verify:** at 1440, the eye should travel SOL → LUNA → … → NYX on the arc before it reads any label.

### 7 · Evolution: plates turning, not a carousel — hold, cut, reveal
**Why:** scroll-scrubbed copy that fades continuously gets illegible at speed and feels like a slider. The year and the 3D should change like exhibition plates.
**Do:**
- Map progress with **hold zones**: for ~65% of each stage's scroll length, copy is fully opaque and the core is at rest; do all crossfade in the remaining 35% — out 160ms, 100ms gap, in 420ms with 50ms per-line stagger. Change copy only on stage change, never on raw scroll.
- Year: `clamp(120px, 24vw, 300px)`, tabular, `font-variant-numeric: tabular-nums`; crossfade with a 12px vertical mask (new rises, old exits upward) so numbers feel like counter wheels. Era above title in 10px mono; title 40–64px; body 17–19px / max 38ch. Reserve a fixed min-height for the copy block (desktop ~250px) so the bottom arc never jumps.
- Timeline: 1px bone at 18% with the traversed span in orange, 5px glowing bead, 7 ticks; only 2047 / 2112 / 2189 get labels on mobile (active year gets its own readout). Keep `CHAPTER 01 / 07` in the top-right; add `2047 — 2189` in the eyebrow.
- 3D: cap the object's visual centre at 64% x; add a faint 1px vertical "containment column" at x≈42% that doubles as the copy boundary — nothing in the copy crosses it. Keep the core modest at 2047 (the text owns the frame), largest and warmest at 2189, so progress = light. Tie the final rim colour toward `--amber`/`--orange` so the cut to Ethos' sunrise is continuous.
- On mobile the object moves to the top 46svh; copy sits below with the year at 24vw; hide the tick labels; keep `SCROLL TO ADVANCE`.
**Verify:** wheel-scroll fast through the section and screenshot mid-transition — no half-faded paragraph should ever be the only thing on screen.

### 8 · Ethos: buy the sunrise with restraint; the quote is a monument
**Why:** a full-bleed sunrise can easily turn into a screensaver and eat the text. The page's emotional peak needs the most discipline, not the most glow.
**Do:**
- Scrub the sun: horizon glow occupies the lower 28–32% at section start, rising ~4–6% as progress goes 0→1; top 60% of the viewport capped at ≤8% luminance with an ink scrim; add a 1px `--amber` 25% horizon line where the atmosphere meets the planet. The glow should only touch the bottom of the text block at the moment the quote is centred.
- Pull quote: push to `clamp(40px, 5.2vw, 80px)`, `line-height: 1.02`. Current CSS centres it at 54px — that's the one licensed centred moment on the page, so make it break deliberately: `The long view / is the only view / *we take.*` with the attribution (`— AETHER FIELD CHARTER · ARTICLE I`) right-aligned in 10px mono, 55%. If it still feels polite, move the block to cols 4–12, left-aligned, and drop the big “ mark to 40px.
- Commitment plates: **no blur glass**. `background: rgba(234,232,225,.045)`, `border: 1px solid rgba(234,232,225,.16)`, radius 2px (or 16px if you want the pill echo), padding 32–36px; number 56–72px ink/bone; label 11px mono; icon 20px top-left. Hover: border warms to 28% orange, 240ms. The footer strip stays 10px mono at 55–60%.
- Continuity: carry the sunrise's amber into the contact orbit CTA — the last two views should read as one dawn, then the footer falls to black.
**Verify:** take a 1440 screenshot with the quote centred and check the text contrast against the brightest pixel behind it (≥ 7:1 for the quote, ≥ 4.5:1 for body).

### 9 · Technology: the instrument should look like it belongs in a lab; the strip is a ledger
**Why:** this is the most "product feature" section and therefore the easiest to make generic with cards and chips. It needs the opposite treatment.
**Do:**
- Tabs as a contents page: keep the 3 equal columns, add a 1px top rule per tab; active = orange rule + 100% ink + a small `●`; inactive = 42–50% ink; hover = 60% ink and a 40% rule. Long label 24–30px desktop, short label under 760px. No pill background, no orange fill.
- Panel: stat 96–136px `line-height: .78`; stat label 10.5px mono, max 34ch; title 36–48px; body 17px / 46ch; diagnostics as a 3-column ruled table (label 10px / 50%, value 13px mono, tabular), not chips. Reserve a min-height (≈330px desktop, 300px mobile) so the tabs don't jump; crossfade stat/title/body 300ms, canvas 600ms, no horizontal sliding.
- Lab card: consistent 16:10, 24px radius, 1px inner hairline; put a faint 6%-ink 48px baseline grid on the bone behind the card so the plate sits on "paper". Keep the corner HUD exactly where it is; the `SIMULATED LIVE` honesty is a nice touch — keep it. Add darkening at the card's bottom edge so the `AE / L2` label never sits on bright canvas.
- Spec strip: 4 columns divided by 1px left rules (first flush), `dt` 10px mono 50%, `dd` 16–18px; the dossier link sits right-aligned on its own baseline. On mobile, 2×2 with horizontal + vertical hairlines. Put the strip on the same top-rule grid as the tabs.
- **Verify:** cover the copy and look at the instrument card alone — could it be mistaken for a still from a research console? If not, add ticks, a scale bar, a channel label — not more glow.

### 10 · Contact + footer: end like a colophon, not a sitemap
**Why:** the last 1200px decide whether the page feels like a brand world or a landing page with a footer.
**Do:**
- Put the H2's cap-height on the same line as the orbital CTA's centre (the current two-column hero is close); CTA disc 160–180px, ring text 8.5–9px, tracking .2em, 34s rotation; on hover the ring accelerates to 14s, the core fills bone and the arrow flips to ink. On mobile: headline 3 lines, CTA 128–136px below, then sub.
- Footer: one hairline 28px above; brand column spans 4/12, link columns 2.5 each, offices 3; add the legal row (Privacy · Terms of carriage · Accessibility · Colophon) with 44px hit targets. Keep the giant cropped `AETHER` at 4–6% bone and clipped by the viewport edge, not padded.
- Bottom row: use 11px mono at **55–60% bone** (not 35%) for legal; `L2 LOCAL TIME` with `font-variant-numeric: tabular-nums`; `BACK TO TOP` gets an orange underline draw on hover. Add the render-path + backend chips next to the clock; put a small dot that changes colour with backend state (bone=checking, teal=online, orange=offline).
- Add `The Long View` newsletter as a single ruled row above the bottom bar (not a card): heading 32–40px + blurb + inline input + underline button. If it crowds, skip it — the footer is already complete without it.
- **Verify:** screenshot the bottom 900px at 1440 — it should look like the colophon of a monograph (grid, hairlines, tiny accurate type), not a link farm.

### 11 · Motion & sound: one physics, three tempos, zero bounce
**Why:** inconsistency is what makes a well-designed site feel assembled from parts. A single easing + duration set is the cheapest way to look senior.
**Do:**
- One curve: `cubic-bezier(.16, 1, .3, 1)`. Durations: 180ms hover, 300–420ms UI, 700–900ms reveals, 900ms curtain. No springs, no bounce, no elastic. Reveal lines with an overflow mask (translateY 105% → 0), 60–80ms stagger, max 4 lines; labels fade + 12px rise. Once only; never re-hide on scroll-up.
- Scroll: Lenis lerp ~0.09 desktop only; anchor scrolls 900ms; no snap, no horizontal hijack. Hide the native cursor only on `(pointer: fine)`; ring 28–36px, 180ms lag; label changes `VIEW` over the schematic/feed/map; **hide over inputs, textareas, selects** (the custom cursor must never replace the I-beam).
- Grain: 2–3% fixed layer; if it softens mono labels, mask it from text or drop opacity to 1.5%. Stop the grain shift under reduced motion.
- Sound: three quiet layers — low pad, field hum, a single relay ping on section enter (not every 20s). Master −18 to −16 dBFS / 30–35% gain, 1.2s fade-in; duck to 20% under dialogs; suspend on `visibilitychange`. Never autoplay — enabling only happens from a click (sound toggle or the optional Enter gate). Toggle bars 4 → 0px flat.
- Focus-visible: 2px orange outline, 2px offset, on both themes (verify against paper and ink). `::selection` orange is already good. Reduced motion: kill parallax, rotation, auto-drift, grain shift; counters jump to final values; keep 0ms/150ms opacity transitions.
- **Verify:** record 10s of tab-switch + section reveal — all transitions should look like they belong to the same object.

### 12 · Mobile is a recomposition, not a squeeze — and failure should look designed
**Why:** 390×844 is where most of this page will be seen. Desktop-derived stacks read as a shrunken site; bespoke breakpoints read as a brand.
**Do:**
- **Hero:** object 50% x / 32% y, ~44–48svh; H1 60–72px, 3 lines; body 16px, 34–38ch; primary CTA full-width, secondary centred; spec chips in a 3-col hairline row (labels 9px, values 22px); one corner telemetry only; scroll cue centred; footnote 10px. Fit the chips inside 100svh at 667px height as well as 844.
- **Page rhythm:** section padding 76–96px; H2 `clamp(40px, 12vw, 56px)`; body 15.5–16.5px; eyebrows drop the end note under 480px (or move it below the label); touch targets ≥ 44px; `overflow-x: clip` on `html, body`; test 320px.
- **Grid:** map 56svh, labels reduced to 5; stats 3-up at 9px labels; index horizontal snap, 5 cards, edge peek of the 5th; `SWIPE TO TRAVERSE`.
- **Evolution:** object 46svh top, copy bottom; year 24vw; only active tick labelled. **Technology:** tabs horizontal snap (short labels), stat 72–84px, canvas 4:3, spec strip 2×2; panel height reserved. **Ethos:** sunrise bottom 32%, quote 32–38px, commitment cards stacked 16px apart. **Contact:** H2 `The long / night is / over.`, CTA 128px. **Footer:** brand → newsletter → Explore/Connect in 2 cols → offices → legal; footer wordmark 28vw or off.
- **Fallbacks:** WebGL 2 uses the same layout with the poster (`helios-still.webp`) instead of the hero scene and the static schematic; label `RENDER PATH / WEBGL 2`. Total failure → `STATIC PLATE` and the poster; never an empty dark rectangle. Reduced-motion: one composed still per scene, all copy + controls usable. Provide 2 WebP sizes for `helios-still` so mobile doesn't download the 1440 crop.
- **Verify:** screenshot 390×844 for every section, then re-check at 667px height and 320px width. No clipped headlines, no horizontal scroll, no orphaned single words.

### If there is only time for five
**Move 2 (hero composition) → move 4 (orange budget) → move 5 (Standard tableau) → move 6 (Grid trunk line) → move 7 (Evolution hold/cut choreography).** Those five change how the site is remembered; the rest is polish that makes the memory survive a second visit.

---

# PART C — COPY QA

## 16 · Flags, fixes and world consistency

Read against `BRIEF.md`, `src/data.js` and the live `index.html` at 22:05. "Applied" means the fix is already written into Part A; "nit" means take it or leave it.

### 16.1 Must fix — contradictions, overclaims, broken world-math

| ID | Where | Now | Problem | Fix (in this deck) |
|---|---|---|---|---|
| QA-01 | Hero body; meta description; Premise body | "quiet, **limitless** light"; "**limitlessly**"; "**Just endlessly there.**" | A 40-year sealed core is neither limitless nor endless; it also breaks the quiet-exact voice. | "Forty years of continuous light, sealed in 2.4 kilograms." / "Just there — forty years at a time." Meta replaced (§13). |
| QA-02 | Grid HUD | `12 OF 47 NODES SHOWN` | 47 = star systems; nodes = 1,204. | `12 OF 1,204 NODES SHOWN / LIVE TOPOLOGY`. |
| QA-03 | Dossier spec 1 (+ lede) | `CONTINUOUS OUTPUT — 8.6 GW` | Hero, Premise and BRIEF call 8.6 GW **peak output**; the dossier calls the same number continuous. | `PEAK OUTPUT — 8.6 GW`; lede "continuous output" → "continuous burn". |
| QA-04 | Standard proof 2 | `3.1M+ — Helios units in service across the Grid` | Line rate 19 min = 75.8/day (diagnostic ✓). A 40-year life supports 75.8 × 365 × 40 ≈ **1.11M** in service at steady state. 3.1M would need ~112 years of full-rate production; Helios production is only ~120 years old, averaging 70.8/day — **built since 2069** is consistent. | `3.1M+ — Helios units built since 2069`; tag `02 / PRODUCTION · SINCE 2069`. If you prefer "in service", use `1.1M+` (less impressive, exact). |
| QA-05 | Evolution 2069 | "…and **never once goes dark**." | 2069→2189 is 120 years; the core is rated for 40. | "…and does not go dark for **forty years**." |
| QA-06 | Technology spec strip | `REBUILDABILITY — 100% / closed loop` | Contradicts Ethos' 98.6% recovery. | `RECOVERY — 98.6% / closed loop`. |
| QA-07 | Ethos foot strip | `ZERO MATERIAL SENT TO DRIFT` | 98.6% recovery means 1.4% is not returned. | `98.6% BACK IN THE LOOP` (or `ZERO GRAMS VENTED TO DRIFT`). |
| QA-08 | Footer address | `New Geneva, 2189` | Reads as a year / postcode; 2189 is not an address. | `New Geneva` + micro `46.2°N / 6.1°E`. |
| QA-09 | Hero corner | `HELIOS WORKS / L2 / 47.2°N` | A Lagrange point has no latitude. | `HELIOS WORKS / L2 — HELIOS CLUSTER`; use `47.2°N` for the Laurentian origin if you want the coordinate (`LAURENTIAN ICE / 47.2°N`, 2047 stage). |
| QA-10 | Contact eyebrow, briefing meta, briefing success, dock tooltip | "one **orbital day**" / "within one orbital day" | Undefined and physically short (LEO ≈ 90 min). Also inconsistent with "working day". | "one working day, L2 time" everywhere. |
| QA-11 | Dossier callouts | DOM lists only **3** callouts (Fusion lattice, Adaptive gimbal, Containment shell, numbered 01–03) | Brief requires six; the missing three (Photonic cap, He-3 inlet, Cold-start cell) are the most product-specific. | Add all six in order; renumber containment to 04; see §12. |
| QA-12 | Grid index header | `STATUS` above rows showing `8.6 GW` | Header doesn't match the data; "status labels" never appear. | Header `OUTPUT`; add `GRID STATUS — 12 / 12 ONLINE` to HUD + accessible names; optional row dot. |
| QA-13 | Evolution 2189 | era "The next dawn" + title "The next dawn."; no Helios Core 01 | Era repeats the title; the page sells a flagship that the timeline never launches; 01/04/01 numbering reads as an error. | Era `Tending`; add "Helios Core 01 enters production — the first of the Stellar Series." |
| QA-14 | Everywhere | `N°1`, `No. 1`, `No.1`; read aloud as "N degree 1" | Inconsistent glyph and screen-reader pronunciation. | Use `N°1` (degree sign) everywhere; add sr-only "Number one" or aria-label. |
| QA-15 | Optical feed caption | `OPTICAL / 48 kHz` | kHz is an audio sample rate, not an optical feed. | `OPTICAL / 24 FPS`. |
| QA-16 | Hero spec 1 | `08.6` | Leading zero disagrees with `8.6` in Premise, data and dossier; reads as a serial number. | `8.6 GW`. |

### 16.2 Should fix — voice, consistency, missing proof furniture

| ID | Where | Issue | Fix |
|---|---|---|---|
| QA-17 | Technology tabs | "Relentless ignition" / "Uncompromising endurance" are the only two ad-agency adjectives left; they read as borrowed from the NANFU reference. | `Ignition, held still` / `Precision at scale` / `Endurance, proven` (keeps the 3-beat parallel; lengths 19/18/17 balance the tabs). |
| QA-18 | Technology intro | H2 "Engineered to be forgotten." and intro "The best engine is the one you never think about." say the same thing twice; "background of your life" is generic. | "We build our engines to disappear — into the hull, into the routine, into the long dark — and to stay there, unchanged, for forty years." |
| QA-19 | Technology tab 2 stat | `N°1 / Lights-out fusion foundry` — a ranking, not a figure; repeats Standard's N°1. | `19 min / From first atom to sealed core` (derived from the body; gives three real magnitudes 512+ / 19 min / 415). |
| QA-20 | Hero footnote | Asterisk has no anchor; certificate unspecified. | Anchor `*` to the spec rail; "…2189. Certificate AE-004-2189." — matches the Standard cert block (`CERT. AE-004-2189 / VALID 40 YRS`). |
| QA-21 | Premise stat 3 | `Total mass` vs hero `CORE MASS` vs dossier `CORE MASS`. | `Core mass`. |
| QA-22 | Dossier specs / timeline | `UNINTERRUPTED BURN` vs `CONTINUOUS BURN`; `Continuous output` vs `Peak output`. | Standardise on `Peak output`, `Continuous burn`; keep "forty years of continuous burn" in prose. |
| QA-23 | Dossier callout 05 / schematic | `Helium-3 inlet` (data) vs `He-3 inlet` (brief) vs `FUEL: He-3`. | `He-3 inlet` everywhere; fuel cell `He-3 · 1.2 g`. |
| QA-24 | Dossier callout 06 | "under ninety seconds" vs diagnostics-style digits. | `under 90 seconds` (body prose numbers remain spelled out elsewhere). |
| QA-25 | Premise marquee / a11y | `aria-label="Programme partners"`; Orion Institute is in the list **and** is the "independent" certifier. | Visible micro `IN COMPANY WITH`; aria-label `In company with`; keeps "independently certified" defensible. |
| QA-26 | Footer fiction line | "A work of design fiction. No stars were harmed." has wit but never actually says the company is fictional. | "A work of design fiction. **Aether is a fictional company, imagined for 2189.** No stars were harmed." |
| QA-27 | Footer clock `L2 MISSION TIME` | "Mission time" implies elapsed T+; the readout is a wall clock. | `L2 LOCAL TIME`. |
| QA-28 | Footer | No legal links, no colophon, no backend status; only render path. | Add `Privacy · Terms of carriage · Accessibility · Colophon`; add `BACKEND / ONLINE` chip; colophon copy §10. |
| QA-29 | Briefing form note | "BY TRANSMITTING, YOU AGREE TO OUR SECURE HANDLING PROTOCOL." is legal boilerplate pointing at nothing; "ENCRYPTION AE-256" sits alongside a form that (in a design-fiction site) sends nothing. | Replace with real privacy microcopy (§11); if a real backend is wired, use variant B. |
| QA-30 | Briefing form | Subject defaults to "Helios Core 01 — allocation", so every generic briefing request silently routes as an allocation; Message is optional but a briefing form without a note is odd. | Add `Select a subject` placeholder + require it; make Message required (or mark optional clearly); errors in §11. |
| QA-31 | Hero / contact CTA labels | `Request briefing` (nav) vs `Request a briefing` elsewhere; "Open a channel" (dock) vs "Open a secure channel" (orbit CTA). | Nav → `Request a briefing`; keep the dock short and the orbit formal — that's a deliberate long/short pair, not an inconsistency. |
| QA-32 | Grid nodes | `ALTAIR / Altair Relay` is tautological; `Cryo research`, `Research station` are the two blandest roles. | `Altair Span`; `Under-ice research`; `Deep-field lab` (optional; nothing breaks if kept). |
| QA-33 | Technology note | `FIELD NOTES / 05—06` reads like a section reference that doesn't exist. | `FIELD NOTES / VOL. 05` or drop. |
| QA-34 | Timeline | Helios 01 (2069) vs Helios Core 04 (2147) vs Helios Core 01 (2189); "HELIOS PRIME / HELIOS CLUSTER / HELIOS WORKS / HELIOS CORE / HELIOS 01" — five Helios nouns. | Fixed in 2189 by "first of the Stellar Series"; add optional clarifying micro at 2047/2069 ("the prototype") if space. In Grid, a one-line node detail `Helios Prime — the first grid meridian` would explain the name. |
| QA-35 | `html lang`, apostrophes, units | `lang="en"` with British spelling; straight apostrophes; `−270°C` missing a space; `05—06` mixed dash use. | `lang="en-GB"`, `og:locale=en_GB`; curly apostrophes (`’`); `−270 °C → +1,800 °C`; keep en-dashes for ranges (`05—06`, `02—04`) and em dashes for interruptions. |
| QA-36 | SEO | Title is 29 chars and lacks the product; meta description is 146 chars and contains "limitless". | Title 46 and description 144 in §13. |
| QA-37 | `TECH_TABS[2].diagnostics` — `BURN VERIFIED 350,400 h` | Equals 40 × 365 × 24 exactly (365-day year). Fine — just don't mix in 365.25 elsewhere. | Keep. |

### 16.3 World-math notes (don't add these; they invite scrutiny)

- **Energy budget.** 8.6 GW × 40 yr ≈ **1.08×10¹⁹ J**. Rest energy of 2.4 kg ≈ 2.16×10¹⁷ J; 1.2 g of He-3 in D–He-3 ≈ 7×10¹¹ J. The crafted fusion core therefore cannot be defended by conservation math even at perfect conversion. This is fine for a poetic "small sun" — **do not print a joule/kWh figure or a "power for X households" comparison**; the moment you do, the numbers collapse. Keep the specs as a poetic system: 8.6 GW, 40 years, 2.4 kg, 1.2 g, 12.4 MK.
- **0.3 ms across 1,204 nodes.** Relativity says you can't phase-lock 47 star systems at 0.3 ms with ordinary signalling. Treat "phase" as the fiction's quantum reference clock; don't explain it and don't pair it with a distance. The rewritten Grid body ("a single phase — a median lag of 0.3 milliseconds") is careful not to claim "perfect". If challenged, the line "median phase lag" is local to relay arcs.
- **Numbers that do check out** (keep them): 19 min/core → 75.8/day (1,440.2 min ≈ 24 h ✓); 40 yrs → 350,400 h (365-day year ✓); 1.4× = +40% ✓; 3.1M built over 120 yrs = 70.8/day < 75.8 capacity ✓; 47 featured = 5 featured + 7 other nodes ✓; 2047→2189 = 142 yrs (the optional intro uses it) ✓.
- **"1.2 g of He-3 for 40 years"** — poetic, not stoichiometric. Don't add an "equivalent to X litres of diesel" comparison.
- **"Ceres Works / He-3 refinery"** vs "first He-3 harvesting swarm" (2189): not a contradiction (a refinery can process imported or stockpiled He-3). If you'd rather remove the question, change the role to `Fuel works`.
- **"The far side of the Moon has not seen a dark night since."** Poetically true, astronomically cheeky (the far side has a two-week night). Keep — it's one of the best lines on the page.
- **"512+" geometries, "eleven made it"** — 512+ tested, 11 adopted; no need to account for all 501. The echo between "eleven seconds" (2058) and "eleven geometries" is a happy resonance — don't change either.
- **"Helios 01" (2069) vs "Helios Core 01" (2189).** Adding "the first of the Stellar Series" at 2189 makes the reset legible. If you can also spare one word in 2069, "Helios 01 — the prototype — wakes." is the belt-and-braces version; I didn't force it because the title is too good as is.
- **`+41 22 0189 2047`** is non-standard Swiss grouping but deliberately encodes 2189 and 2047. **Keep it**; don't "fix" the spacing. `tel:+412201892047` matches.

### 16.4 Suggested `src/data.js` edits (lead applies — I did not touch source)

| Field | Current | Suggested |
|---|---|---|
| `TECH_TABS[0].tab` / `.short` | `Relentless ignition` / `Ignition` | `Ignition, held still` / `Ignition` |
| `TECH_TABS[1].stat` | `N°1` | `19 min` |
| `TECH_TABS[1].statLabel` | `Lights-out fusion foundry` | `From first atom to sealed core` |
| `TECH_TABS[2].tab` / `.short` | `Uncompromising endurance` / `Endurance` | `Endurance, proven` / `Endurance` |
| `DOSSIER_SPECS[0].label` | `Continuous output` | `Peak output` |
| `DOSSIER_SPECS[1].label` | `Uninterrupted burn` | `Continuous burn` |
| `DOSSIER_SPECS[4]` | `Fuel` · `He-3` · `1.2 g` | `He-3 fuel` · `1.2` · `g` (or keep display as `He-3 · 1.2 g`) |
| `DOSSIER_CALLOUTS[4].name` | `Helium-3 inlet` | `He-3 inlet` |
| `DOSSIER_CALLOUTS[5].copy` | `…under ninety seconds.` | `…under 90 seconds.` |
| `TIMELINE_STAGES[2].body` | `…and never once goes dark.` | `…and does not go dark for forty years.` |
| `TIMELINE_STAGES[6].era` | `The next dawn` | `Tending` |
| `TIMELINE_STAGES[6].body` | `The first helium-3 harvesting swarm comes online in the outer ring. The Grid is no longer something we build. It is something we tend.` | `The first helium-3 harvesting swarm comes online in the outer ring. Helios Core 01 enters production — the first of the Stellar Series. The Grid is no longer something we build. It is something we tend.` |
| `NETWORK_NODES[altair].place` | `Altair Relay` | `Altair Span` *(optional)* |
| `NETWORK_NODES[europa].role` | `Cryo research` | `Under-ice research` *(optional)* |
| `NETWORK_NODES[aurora].role` | `Research station` | `Deep-field lab` *(optional)* |
| `BRIEFING_TOPICS[1]` | `Aether Grid partnership` | `Aether Grid — partnership` |
| `DOSSIER_CALLOUTS` order | already 01→06 as intended | DOM must show all six in this order |

### 16.5 Words we retired (and why)

`limitless`, `endless`, `endlessly` — contradicts the 40-year spec. `unleash`, `revolutionary`, `game-changing`, `seamless`, `cutting-edge`, `world-class`, `state-of-the-art`, `next-generation`, `redefining`, `powering the future`, `the future of energy`, `solutions`, `ecosystem`, `journey`, `unlock`, `empower`, `disrupt`, `innovative`, `premium` — borrowed ad-land; the page earns its authority with numbers and restraint. `perfect phase` — overclaim (see 0.3 ms). `orbital day` — undefined. `drift emissions` — vague; if used, `waste vented to space`. `Relentless` / `Uncompromising` — the last two borrowed adjectives; gone from the tabs. `pioneering` — NANFU's word, not ours (Aether's verbs are builds, holds, prints, returns).

*Cliché watch, verdicts:* **"A future that gives back."** is the softest line on the page — but the body earns it, so keep it and keep the italic. If you ever want a harder alternative: `A future that leaves more than it takes.` **"The long view is the only view we take."** is an aphorism; it works because it is attributed to the Field Charter. **"The long night is over."** earns its sweep because the whole page has been about the dark. **"A sun you can carry."** remains the best line in the deck — protect it; don't add a subtitle.

### 16.6 Structural suggestions (small, optional)

1. **Mobile menu:** add `07 Open channel`; unify `01 The Core`; add a sound row; set the kicker to `INDEX — 07 CHAPTERS`.
2. **Nav set:** current 5 = The Core · The Grid · Evolution · Technology · Ethos. `Standard` is only on the rail/menu/footer. If you want the strongest 5, swap `Ethos` for `Standard` (proof is the conversion beat); not a blocker — rail + menu cover all seven.
3. **Dialog stacking:** dossier → `Request an allocation` should close the dossier before opening the briefing (or layer modals cleanly); returning should not land the user with both closed and focus in limbo.
4. **Footnote placement:** put the Standard source note at the bottom of the proof ledger; put the Ethos source note under the commitment cards; keep both at 10px mono, 50–55% ink.
5. **Callout parity:** make the Standard schematic callouts, the dossier list and `DOSSIER_CALLOUTS` share the same six names and order (Fusion lattice → Adaptive gimbal → Photonic cap → Containment shell → He-3 inlet → Cold-start cell).
6. **Anchor legend:** add the `*` in the Standard body and the hero spec rail so the footnotes are not orphaned; wrap the asterisk in `<sup aria-hidden="true">*</sup>` and give the note an `id`, with `aria-describedby` on the claim.
7. **Sound entry:** if you want sound without a gate, sound remains opt-in via the nav toggle; browsers require a gesture anyway. The optional `Enter with sound` gate is the best moment to set expectations.
8. **Footer additions:** legal row, backend status, L2 local clock, optional newsletter and colophon. If legal links feel heavy, keep `Colophon` + `Privacy` and fold `Terms of carriage` into the privacy dialog.
9. **`aria-live` hygiene:** loader final status only; form errors; success heading focus; backend status on change only; never the ticking clock or percent.
10. **`prefers-reduced-motion`:** counters to final values, no grain shift, no seal rotation, no breathing core; the page must read fully with all motion stopped. Optional footer chip `MOTION / REDUCED`.

### 16.7 Hand-off checklist

- [ ] Paste §1–§13 copy into `index.html` / `data.js` (changes in §16.4).
- [ ] Add `*` anchors + source notes, cert number, disclaimer, legal row, backend status.
- [ ] Add the three missing dossier callouts (`Photonic cap`, `He-3 inlet`, `Cold-start cell`) and their numbering.
- [ ] Add `07 Open channel` to the mobile menu; swap `DRAG` → `SWIPE` on coarse pointers; set `lang="en-GB"`.
- [ ] Add `Select a subject` placeholder, topic + message validation, privacy microcopy; remove the silent "allocation" default.
- [ ] Fix the ten grep-able leftovers: `limitless`, `12 OF 47`, `orbital day`, `REBUILDABILITY`, `48 kHz`, `L2 / 47.2°N`, `New Geneva, 2189`, `CONTINUOUS OUTPUT`, `UNINTERRUPTED BURN`, `Helium-3`.
- [ ] Apply art-memo moves 2, 4, 5, 6, 7 first; then moves 8–12 as time allows.
- [ ] Verify at 1440×900, 1920×1080, 390×844, 320px; check reduced motion; run the a11y pass in §13.3.

---

*End of deck. Every line here is yours to take, cut or sharpen — the voice is already in the right place. Make the numbers true, let the type be huge, and keep the light quiet.*



