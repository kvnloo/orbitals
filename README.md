# Orbitals

**`@kvnloo/orbitals`** (repo [`kvnloo/orbitals`](https://github.com/kvnloo/orbitals), formerly `lanes-kit`): a framework-free UI
library for agent orchestration, in two halves that share one set of 8 themes.

1. **AODL Orchestration Elements.** All 15 [AODL](https://github.com/kvnloo/aodl) swarm topologies, plus `C(RAID)` and the
   fail-closed `unknown` tile, drawn as animated elements and laid out as a four-family periodic table. Pure renderers
   (`renderElement`, `renderElementCard`, `renderElementsTable`), a spec bridge (`elementFromAodl`), live mounts
   (`mountElement`, `mountElementCard`) and a standalone `@kvnloo/orbitals/elements` bundle. The encodings are pinned in
   `src/aodl-data.js` and re-synced from `kvnloo/aodl` with `npm run sync:aodl`.
2. **Voice Lanes UI.** Helper-model lanes orbit a live voice orb, a results blackboard (or the context board) shows what
   the lanes know, and a council convenes when lanes disagree. It sits on top of an orb library (thinking-orbs, ice-orb
   or the Jarvis orb) and never restyles it, ships 8 themes and a one-screen phone layout, and drops into a plain-JS voice
   panel such as hermes-talk's Talk panel.

**Live demos**

- **[Orchestration Elements, the periodic table](https://kvnloo.github.io/orbitals/demo/elements.html)**
- **[Voice Lanes, interactive demo](https://kvnloo.github.io/orbitals/demo/)**
- **[Gallery](https://kvnloo.github.io/orbitals/demo/gallery.html)** (every theme on one scenario, plus the states strip)

> **Renamed from `lanes-kit`.** Every old import and CDN URL keeps working: `dist/lanes-kit.js`, `dist/lanes-kit.css` and
> `dist/lanes-kit.base.css` are kept as aliases, and `@kvnloo/orbitals/lanes-kit` / `@kvnloo/orbitals/lanes-kit.css` are in the
> export map. The CSS contract is unchanged (`.lk-*` classes and `data-lk-theme`), so hosts (Hermes Talk, Dash, z0code, TV)
> need no edits. See [Install](#install).

## Orchestration Elements

Each AODL topology is a small animated element with a number, a symbol and a family, laid out like a periodic table:

| Family | Elements |
|---|---|
| **Linear & Bounded** | `solo`, `paired`, `pipeline`, `ring` |
| **Fan-out & Hub** | `parallel`, `star`, `hierarchy`, `council` |
| **Shared State & Governance** | `supervisor`, `blackboard`, `marketplace`, `cluster` |
| **Peer & Emergent** | `mesh`, `swarm`, `hybrid`, `craid` (the named C(RAID) program) |

`unknown` (00) sits outside the table as the fail-closed tile: a graph the catalog cannot place is shown as unknown, never
guessed. Runtime state (`running`, `claimed`, `paused`, `stale`, `blocked`) is layered on any element.

```js
import { renderElement, renderElementsTable, elementFromAodl, mountElement } from '@kvnloo/orbitals/elements'

renderElement('council', 3.2, { theme: 'synth', labels: true })      // pure SVG string, same (id, t) -> same bytes
renderElementsTable({ includeUnknown: true }, 2)                      // the whole periodic table as HTML
const spec = elementFromAodl(aodlDocument)                            // an AODL JSON doc -> an element spec
mountElement(document.getElementById('stage'), { spec, theme: 'talk' })        // live loop, reduced-motion aware
```

`@kvnloo/orbitals/elements` is the elements layer alone (no orb engines); the core bundle exports the same functions with
the same bytes. Demo: [`demo/elements.html`](demo/elements.html).

## Voice Lanes

Orbiting helper-model lanes around a voice orb:

<p align="center"><a href="https://github.com/kvnloo/lanes-kit/releases/download/v0.2.0/jarvis-lanes-12s-1080-design-language.mp4"><img src="docs/media/jarvis-lanes.gif" width="560" alt="Jarvis orb: lanes pinch off the orb like clay, orbit in mote bands, and are absorbed back"></a></p>

| Context board, desktop | Context board, phone |
|---|---|
| <a href="https://github.com/kvnloo/lanes-kit/releases/download/v0.2.0/context-board-desktop-talk-1080p60.mp4"><img src="docs/media/context-board-desktop.gif" alt="Context board v2 on desktop"></a> | <a href="https://github.com/kvnloo/lanes-kit/releases/download/v0.2.0/context-board-phone-talk.mp4"><img src="docs/media/context-board-phone.gif" width="260" alt="Context board v2 on a phone"></a> |

Click any preview for the full-quality MP4. **[All 14 clips in the gallery →](docs/GALLERY.md)**

| Desktop (dash) | Phone (canvas): before → after |
|---|---|
| ![dash theme](docs/media/theme-dash.jpg) | ![phone before and after](docs/media/phone-before-after.jpg) |

Showcase clips are attached to the releases: 9 films plus 2 phone screen captures on
[v0.1.0](https://github.com/kvnloo/lanes-kit/releases/tag/v0.1.0); the Jarvis clay clip and two context-board
clips on [v0.2.0](https://github.com/kvnloo/lanes-kit/releases/tag/v0.2.0).

### Three orb families

Orbitals adds lanes around an orb library and never restyles it. Three families plug in, each a small adapter:

![thinking-orbs, ice-orb and jarvis-orb in the same call](docs/media/orb-families.jpg)

| Orb | By | Licence | Default for | What it is |
|---|---|---|---|---|
| **thinking-orbs** | [Jakub Antalik](https://github.com/Jakubantalik/thinking-orbs) | MIT | `talk`, `dash`, `glass`, `terminal`, `paper`, `synth` | nine discrete dot-sphere animations at native speed |
| **ice-orb** | [kvnloo/ice-orb](https://github.com/kvnloo/ice-orb) | MIT | `canvas` | one ice-white glass sphere that breathes and drifts |
| **jarvis-orb** | [TheStack-ai/jarvis-orb](https://github.com/TheStack-ai/jarvis-orb) | MIT | `jarvis` | a noise-displaced, iridescent blob; lanes are born from it like clay |

- **Pure renderers.** Every `renderX(state, t)` returns an SVG or HTML string. The same `(state, t)`
  always gives the same bytes, so a film renderer can capture any frame exactly.
- **Thin mounts.** `mountX(el, opts)` adds a `requestAnimationFrame` loop capped at 30 fps. It pauses
  while the tab is hidden, honours `prefers-reduced-motion` (one still frame per change), and pauses the
  orbit while the pointer is over it. Data comes in through `update(blackboardJson)`.
- **No build step for hosts.** `dist/` is committed: one ES module plus plain CSS files. The kit loads no
  fonts and makes no network calls.

## Install

From GitHub, pinned to a tag:

```sh
npm i github:kvnloo/orbitals#v0.3.0
```

Or without npm, as a plain module from jsDelivr (pinned to the same tag):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/orbitals.base.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/themes/talk.css">
<div id="lanes" style="height: 100dvh"></div>
<script type="module">
  import { mountLanesPanel } from 'https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/orbitals.js'
  const panel = mountLanesPanel(document.getElementById('lanes'), { theme: 'talk' })
  panel.update(await (await fetch('/blackboard?call=abc')).json())   // a Blackboard.read() JSON
  panel.setCall('listening', { heard: 'Did the test run pass?' })
</script>
```

The Jarvis orb (three.js, inlined) and its theme from the same CDN, with the context board:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/orbitals.base.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/themes/jarvis.css">
<div id="lanes" style="height: 100dvh"></div>
<script type="module">
  import { mountLanesPanel, registerOrbAdapter } from 'https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/orbitals.js'
  import { jarvisOrbAdapter } from 'https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/adapters/jarvis-orb.js'
  registerOrbAdapter('jarvis-orb', jarvisOrbAdapter)   // the WebGL build; without this the vector build draws
  const panel = mountLanesPanel(document.getElementById('lanes'), { theme: 'jarvis', board: 'v2' })
</script>
```

The Orchestration Elements alone:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/orbitals.css">
<div id="table"></div>
<script type="module">
  import { renderElementsTable } from 'https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist/elements.js'
  document.getElementById('table').innerHTML = renderElementsTable({ includeUnknown: true }, 0)
</script>
```

**Coming from `lanes-kit`?** Nothing breaks. The old file names are kept as aliases of the new ones (`lanes-kit.js` is a tiny
`export * from './orbitals.js'` shim; the two CSS files are copies), so a pinned `lanes-kit@v0.2.0` CDN URL keeps working
and a new `orbitals@v0.3.0/dist/lanes-kit.js` URL gives the new code under the old name. In npm, `import ... from '@kvnloo/orbitals/lanes-kit'`
and `import '@kvnloo/orbitals/lanes-kit.css'` resolve to them. Prefer the new names going forward.

### What the package exports

| Import | File | What it is |
|---|---|---|
| `@kvnloo/orbitals` | `dist/orbitals.js` | the core: every renderer and mount (voice lanes and Orchestration Elements), all three orb adapters registered (the Jarvis one as its dependency-free vector build), one ESM file (the thinking-orbs engine and ice-orb are inlined; no three.js) |
| `@kvnloo/orbitals/elements` | `dist/elements.js` | the Orchestration Elements layer alone: catalog, renderers, mounts (no orb engines) |
| `@kvnloo/orbitals/base.css` | `dist/orbitals.base.css` | layout and components, theme-agnostic |
| `@kvnloo/orbitals/themes/<name>.css` | `dist/themes/<name>.css` | one theme, standalone: colour tokens, generated motion tokens (`--lk-motion-ease`, `--lk-motion-split`, spring decay / frequency, trail, pulse), a hue per role ring and per provider, and that theme's own structure |
| `@kvnloo/orbitals/orbitals.css` | `dist/orbitals.css` | base plus all eight themes |
| `@kvnloo/orbitals/lanes-kit` | `dist/lanes-kit.js` | **compat alias**: re-exports `orbitals.js` under the pre-0.3 name |
| `@kvnloo/orbitals/lanes-kit.css` | `dist/lanes-kit.css` | **compat alias**: identical to `orbitals.css` (`dist/lanes-kit.base.css` likewise mirrors `orbitals.base.css`) |
| `@kvnloo/orbitals/adapters/thinking-orbs` | `dist/adapters/thinking-orbs.js` | the thinking-orbs adapter with its engine, standalone |
| `@kvnloo/orbitals/adapters/ice-orb` | `dist/adapters/ice-orb.js` | the ice-orb adapter with the library, standalone |
| `@kvnloo/orbitals/adapters/jarvis-orb` | `dist/adapters/jarvis-orb.js` | the Jarvis orb drawn with three.js / WebGL, standalone (three is inlined; this is the only file that carries it) |
| `@kvnloo/orbitals/src` | `src/index.js` | the unbundled sources, for your own bundler |

The core already registers all three adapters. Use the adapter entry points when you build from `src/`, or
when you register an adapter under a new name.

## Themes

Each theme is a full token set: world and surface, ink, accent, role tints, provider hues, state tones,
orb family, planet / track / trail style, and a motion personality (spring stiffness and overshoot, trail
length, pulse rate, ease). Themes differ in structure as well as colour.

| Theme | Look | Motion |
|---|---|---|
| `talk` | the hermes-talk panel: dark glass, `#2a2a2a` hairlines, blue accent. It reads the host's `--border`, `--muted-foreground`, `--foreground` and `--ht-accent` first | default spring |
| `canvas` | the lanes film: navy and ice, rounded cards, and **ice-orb** as the voice | default, longer trails |
| `dash` | warm night black, champagne gold kept light (`#f0dcae` / `#e6cd96`), a cool cyan partner, serif titles, glass cards with a top sheen | slow and weighty, long trails |
| `glass` | a frosted translucent panel over a blurred wallpaper; bright rim, soft shadow, glass planets | soft, springy overshoot |
| `terminal` | Talk's CLI surface: all monospace, box-drawing tree rail, bracketed pills, braille-grid orb, glyph planets, pixel trails | crisp, no overshoot |
| `paper` | light and editorial: ink on warm paper, serif, hairlines, underlined state words | gentle, no bounce |
| `synth` | neon night: magenta and cyan, glow strokes, light-streak trails, grid floor | bouncy and quick |
| `jarvis` | the [Jarvis design language](docs/jarvis-design-language.md): true black, the Jarvis orb's own cyan / violet / mint / rose, glass cards, sub-orb dots, 14 px minimum labels, a dust-band orbit with mote wakes; paired with the **Jarvis orb** | soft and unhurried: lanes carry momentum and sag when idle |

| | | | |
|---|---|---|---|
| ![talk](docs/media/theme-talk.jpg) `talk` | ![canvas](docs/media/theme-canvas.jpg) `canvas` | ![dash](docs/media/theme-dash.jpg) `dash` | ![glass](docs/media/theme-glass.jpg) `glass` |
| ![terminal](docs/media/theme-terminal.jpg) `terminal` | ![paper](docs/media/theme-paper.jpg) `paper` | ![synth](docs/media/theme-synth.jpg) `synth` | ![jarvis](docs/media/theme-jarvis.jpg) `jarvis` |

**Switching themes.** Load `base.css` plus the theme files you offer, then pick one per mount:
`mountLanesPanel(el, { theme: 'dash' })`. The mount writes `data-lk-theme` on its root, so switching is
`panel.destroy()` and a new mount with the other name. You can also load `orbitals.css` (all themes) and
skip the per-theme files. A partial theme object (`{ accent: '#f60', roles: { fast: '#fc0' } }`) is merged
over `talk`. SVG frames carry literal colours, so they stay correct when a film renderer rasterises them
on their own.

## Phone layout

| talk | canvas | dash | glass | terminal | paper | synth | jarvis |
|---|---|---|---|---|---|---|---|
| ![](docs/media/phone-talk.jpg) | ![](docs/media/phone-canvas.jpg) | ![](docs/media/phone-dash.jpg) | ![](docs/media/phone-glass.jpg) | ![](docs/media/phone-terminal.jpg) | ![](docs/media/phone-paper.jpg) | ![](docs/media/phone-synth.jpg) | ![](docs/media/phone-jarvis.jpg) |

Below 560 px of panel width, `mountLanesPanel` switches to a phone arrangement of the same view. It does
not stack the desktop panel. Pass `layout: 'phone' | 'wide'` to pin a layout. Give the panel a height
(`100dvh`, or the host pane's height) and the important state fits on one screen, from top to bottom:

1. a status strip: what the voice is doing (said once), the council round while one sits, and the epoch chip;
2. the orb and its orbit, sized to the screen (about 64% of the width), with no slate and no SVG text;
3. the conversation: your line, then the voice's words, which are the biggest text on screen;
4. the lanes as one-line chips (role ring, short model name, state glyph; the `jarvis` theme draws the lane's sub-orb instead of the glyph). The chips carry no quotes;
5. **what we know**: the board, newest first and shown once. Each entry is tagged with its lane. A
   correction carries the draft it replaced as one struck line, and a barge-in folds the cancelled epoch
   into one line;
6. a bottom sheet, like a now-playing pane. It peeks at the bottom and slides up over the feed with the
   full board history and every lane's words. Tap a chip to open that lane's detail instead.

Every element has an entrance and an exit: chips scale in on spin-up and out on retire, feed entries
open their slot and then fade in, a replaced draft folds away, and the sheet eases on the theme's ease.
The terminal theme gets a compact TUI version (square chips, a tree feed, a box-drawn sheet).
`panel.sheet(open, laneId?)` drives the sheet from code. In the demo, `?ui=12:history,15:close` scripts it
on the scenario clock, which keeps phone captures frame-exact.

## Context board (board v2)

An opt-in alternative to the full blackboard feed: an ephemeral board of the few conclusions that matter,
**one card per question**. Each card is titled by the question it answers ("Why did CI go red?"), not by a lane;
drafts stay in the lane chips, and agreement adds backer dots, never cards.

| Desktop | Phone | What the voice sees |
|---|---|---|
| ![context board, desktop](docs/media/context-board-desktop.jpg) | ![context board, phone](docs/media/context-board-phone.jpg) | ![the readout the voice reads](docs/media/voice-sees.jpg) |

- **Cards.** At most 4 on the phone and 5 on desktop, ranked. Kinds: NEEDS YOU (pinned across topics until
  answered), CONCLUSION, OPEN (a slot being worked) and CHANGED (a correction to something already said: the new
  value with the old one struck under it).
- **Heard-tracking.** The voice says only what is new and interrupts only for a correction to something it already
  said; the corrected claim re-earns its backers. A topic change shelves the cards to an Earlier row. The board is
  discarded at call end unless kept ("keep that" keeps the current topic).
- **Layout.** Desktop: the orb leads on the left, the lane rail (state only, no quotes) with the board under it
  on the right; phone: orb, chips, board. One EPOCH (on the orbit ring), no unlabelled slate.
- **What the voice sees.** The collapsed panel under the board is the exact compact JSON a `read_blackboard` call
  hands the voice (cards, backers, what is open, what is new since its last read, the one thing to interrupt with),
  crossfading as it changes. `dev: true` opens it. In Talk this starts as deterministic rules in the blackboard
  code, with a small model editor step later.

`mountLanesPanel(el, { board: 'v2' })` with a view that has `context: contextTimeline(events)`;
`readContext(state)` is the compact shape the voice reads. Demo: `demo/?scenario=context-board` (add
`&board=v1` for the same call on the classic feed, `&dev=1` to open the voice panel). Design and data model:
[docs/context-board.md](docs/context-board.md). v1 stays the default.

## Orb adapters: a layer, not a replacement

Orbitals is a **layer**. It adds lanes, the blackboard, the council and their motion around an existing
voice-orb library, and it never restyles that library's own look or motion. An orb plugs in through a
small adapter:

```js
import { registerOrbAdapter, mountLanesPanel } from '@kvnloo/orbitals'
registerOrbAdapter('my-orb', {
  ethos: 'one line: what this orb is, which the layer must not change',
  modeOf: state => 'my-mode',                    // the library's name for what a call state shows
  marks: (state, t, { cx, cy, size, theme, reduce, prev, since }) => '<g>…</g>',   // pure SVG markup
  pad: (size, theme) => size * 0.5,              // room a standalone frame leaves for glows
  mount: (el, opts) => ({ setState, seek, destroy })   // optional: libraries that draw canvas / WebGL
})
mountLanesPanel(el, { theme: 'talk', orb: 'my-orb' })   // or set `orb` on a theme
```

- **Driving one orb from a host app** (a desktop app's thinking indicator, say). `mountVoiceOrb(el, { orb, theme, size, state })`
  returns `{ setState, setLevel, seek, destroy }`: `setState('thinking')` follows the call state, `setLevel(0..1)` passes
  the mic or playback level to orbs that take one (the Jarvis orb livens with it), `destroy()` cleans up. Hermes Desktop's
  `orbs.renderers` plugin area wraps exactly this (`lanesKitOrb(mountVoiceOrb, { orb: 'jarvis-orb' })`), so any orb you
  register here is one line there.
- `marks` must be pure in `(state, t)` so films stay frame-exact. `prev` / `since` say which state it is
  changing from and when, so the adapter can make the transition in the library's own way.
- **thinking-orbs** (the default): the library's nine discrete animations at native speed. The layer never
  tweens between z-sorted frames. A state change swaps whole frames and crossfades the two modes. The
  terminal theme rasterises the same frames onto a braille dot grid, so geometry and timing are untouched.
  Installed from npm (`thinking-orbs@^0.3.2`, its `thinking-orbs/engine` entry). A fork exists at
  `kvnloo/thinking-orbs`, but the published package is used because it is the same engine and needs no build.
- **ice-orb** ([kvnloo/ice-orb](https://github.com/kvnloo/ice-orb), [demo](https://kvnloo.github.io/ice-orb/demo/)):
  one ice-white glass sphere that breathes, drifts nine specks, rings while the caller speaks, flutters
  while the voice talks, and quickens its drift while it thinks. Its inputs are continuous levels, not
  modes, so call states only drive `listen`, `talk` and `think`, eased in and out. The adapter uses the
  library's bare entry (`ice-orb/bare`, no lane orbits, because Orbitals draws its own) and embeds the
  orb's SVG unchanged. The dependency is pinned to a commit: `"ice-orb": "github:kvnloo/ice-orb#9df5a62"`.
  The `canvas` theme uses ice-orb by default.
- **jarvis-orb** ([TheStack-ai/jarvis-orb](https://github.com/TheStack-ai/jarvis-orb), MIT, by thestack-ai):
  a noise-displaced, morphing iridescent blob (cyan, blue, violet and mint bands, a soft fresnel rim, a
  subtle bloom) with faint dust around it, on black. Its ethos is that *the orb shows what the brain is
  doing*: each brain event has its own reaction. The original is a Tauri desktop app with a
  `requestAnimationFrame` loop, so the adapter **ports `orb/src/orb.js`** instead of importing it: the
  vertex shader (single-octave simplex displacement), the fragment shader (gradient, fresnel glow,
  holographic iridescence, alert overlay), the sphere, the ambient motes, the sub-orbs, the event particles
  and the `EffectComposer` + `UnrealBloomPass` chain are copied into `src/adapters/jarvis-orb/` (licence
  notice in `src/adapters/jarvis-orb/LICENSE` and in the adapter's bundle). Only the time model differs:
  the original lerps every uniform 3% per frame toward targets that events overwrite, which cannot be
  replayed, so the same filter is written in closed form over `(call state, prev, since, fx, lanes, t)`.
  The noise is driven by `t` and the bloom is a pure function of the frame, so `seek(t)` is frame-exact in
  any order. `prefers-reduced-motion` shows one settled pose. The `jarvis` theme uses it by default.

  The orb's README event table, mapped onto Orbitals (the reactions are the orb's own; the layer only says
  when they fire):

  | the orb's event | its reaction | Orbitals trigger |
  |---|---|---|
  | memory saved | particles absorb into the orb | a lane's draft or evidence lands on the board (`packet`, `progress`) |
  | contradiction detected | red / orange pulse | a conflict or a correction (`conflict`, `correct`; entering `conflict` / `corrected`) |
  | entity state changed | cyan flash + scale pulse | a draft is verified, a verdict lands (`verify`, `verdict`, `council-verdict`; entering `verified`) |
  | search executed | violet shift | held while the call is `thinking`, `searching`, `dispatching`, `working`, `escalating` or in `council`; an `escalate` fires it once |
  | context compressed | shrink, brighten, expand | the epoch bumps (barge-in, topic change) or the board shelves a council (`bump`, `council-close`; entering `barge-in`) |
  | team dispatched | splits into sub-orbs | lanes spin up (their `since`, grouped within 1.5 s): the orb shrinks and each lane buds out of it as one of its sub-orbs, straight onto its ring |
  | (voice) | gentle breathing: the surface livens with a smoothed level | `speaking`, `answered` (a host can pass its own smoothed `level`) |
  | (error) | the alert overlay held, surface stilled | `error` |

  **Lanes are its sub-orbs.** In a lane orbit this adapter draws the lanes itself (`drawsPlanets`): each
  lane is one of the original's sub-orbs (same sphere, same shader material, bloom and displacement, about
  0.15x the main orb), placed by Orbitals' orbit maths (ring per role, fast lanes lap fastest) and leaving
  a faint wake of the orb's own motes. The role only leans the orb's colours; lane states are the orb's own
  reactions on the sub-orb: thinking = violet shift, verified = cyan flash, corrected / in conflict = red
  overlay, a write = swell, stalled / refused = the original's disconnected grey. Every other adapter keeps
  Orbitals' planets.

  **Size cap.** The orb's reactions keep their motion, but its silhouette passes through a soft knee: its
  on-screen radius never exceeds ~1.1x its resting radius (`SIZE_CAP`; orb.js's own `entity_update` is
  ~1.3x), and in an orbit it is sized to stay inside the innermost ring and its sub-orbs.

  Two looks of one shader: `demo` (default) is the orb in the project's README demo GIF, which matches the
  hero orb on its landing page (colours straight to the screen, horizontal bands, a pale cyan rim, a livelier
  surface); `v3` is `orb.js` exactly as committed (its own "desaturated, less is more" tuning, ACES tone
  mapping). Pick one with `theme.jarvis.look`.

  Two builds, one orb: the core registers `jarvis-orb` as a **dependency-free vector build** (the same
  silhouette from the same simplex noise, gradients for the bands; what node, tests and a no-WebGL browser
  draw). To draw the real three.js scene, import `@kvnloo/orbitals/adapters/jarvis-orb` and register it over that
  name:

  ```js
  import { registerOrbAdapter, mountLanesPanel } from '@kvnloo/orbitals'
  import { jarvisOrbAdapter } from '@kvnloo/orbitals/adapters/jarvis-orb'   // three.js is inlined in this file
  registerOrbAdapter('jarvis-orb', jarvisOrbAdapter)
  mountLanesPanel(el, { theme: 'jarvis' })                           // or { orb: 'jarvis-orb' } on any theme
  ```

  With WebGL, `marks()` embeds one PNG frame of the three.js scene as an `<image>` (so it stays pure SVG like
  every adapter); `setJarvisRenderer('vector' | 'webgl' | 'auto')` forces a build and `jarvisRenderer()`
  says which is live. Inside a lane orbit the adapter also receives the board's `fx` and the `lanes` (an
  additive option of the adapter contract; other orb families ignore it). `three` is an optional peer
  dependency (only needed if you bundle from `src/`); the committed `dist/` file already contains it.
  The demo takes `?orb=jarvis` (which also picks the `jarvis` theme when no `?theme=` is given) on
  `demo/index.html`, `demo/gallery.html` and `demo/stage.html`; `?jarvis=vector` keeps the vector build.

### The Jarvis design language (`theme: 'jarvis'`)

The orb is a wet, lit, slightly messy material that is always breathing; everything around it is made of that material
or moved by it. Written from the original's own numbers (palette, 0.03/frame time constant, dust, shed motes), in
[docs/jarvis-design-language.md](docs/jarvis-design-language.md). Shipped in v0.2.0:

| Desktop | Phone | NEEDS YOU |
|---|---|---|
| ![jarvis theme, desktop](docs/media/jarvis-board-desktop.jpg) | ![jarvis theme, phone](docs/media/jarvis-board-phone.jpg) | ![jarvis theme, NEEDS YOU](docs/media/jarvis-needs-you-phone.jpg) |

- **Material.** Palette and motion tokens (`--jv-*`), glass cards with no `backdrop-filter`, an iridescent hairline
  only where it means something (NEEDS YOU, the newest promoted card), CHANGED in the orb's own contradiction rose
  (amber stays for the epoch). Every label is at least 14 px (mono caps, tracking 0.06em).
- **Lane state in the orb's material.** The chip / rail dot is the lane's sub-orb, driven by the same cues as the
  orbiting one (thinking = violet shift, verified = cyan flash, conflict = rose overlay, stalled = grey); the glyph
  stays in the accessible name. Backers are tiny sub-orbs that launch and land like clay.
- **The orbit.** The rings are density bands of the orb's dust (same radii, brighter where a lane passes), the epoch ring
  is dust that flares amber on a bump, comet tails are mote wakes, and sparse dipole field loops sit around the orb on
  desktop (a phone keeps the mote bands).
- **Momentum and gravity.** A stalled lane coasts before it stops, lanes ease onto their ring like viscous clay, an
  idle lane sags under gravity after 6 s, a write pulls it in, and a conflict pushes the two lanes apart like like
  poles. All closed-form in `t`: the same `(view, t)` gives the same bytes.
- **Text stays crisp.** A bloom gate (`npm run test:bloom`) reads the pixels under every text rect with the text hidden
  and holds them under 0.087 luminance (fg text) / 0.029 (muted text).

Only the jarvis theme and the jarvis orb take part; every other theme renders byte-identical to v0.1.0 for the same
view.

### Call state → thinking-orbs animation (`ORB_MODE`)

| state | idle | listening / speaking | thinking | working | searching | answered | verified | corrected | barge-in |
|---|---|---|---|---|---|---|---|---|---|
| mode | breathing (still) | listening | solving | working | searching | composing | weaving | shaping | connecting |

[STATES.md](STATES.md) lists every animation state (spawn, thinking, streaming, draft landed, verified,
superseded, conflict, council, escalation, barge-in, stale write refused, timeout / retry, rebind, privacy
block, long-run progress, retire, speaking) with its board field, animation and duration.

## Components

| Component | Pure renderer | Mount | Shows |
|---|---|---|---|
| VoiceOrb | `renderVoiceOrb(state, t, o)` | `mountVoiceOrb(el, o)` | the call's state, drawn by the orb library |
| LaneOrbit | `renderLaneOrbit(view, t, o)` | `mountLaneOrbit(el, o)` | the orb with one ring per role. Lanes spring out when they spin up, and fast lanes lap 8x faster than the council. Each write flies a packet to the board, and failed or away lanes are drawn as such |
| LaneRail | `renderLaneRail(view, t, o)` | `mountLaneRail(el, o)` | one row per lane: role, model, LOCAL / FREE / SUB plus effort pips, a state pill, and the lane's newest words at speech speed |
| BlackboardFeed | `renderBlackboardFeed(feed, t, o)` | `mountBlackboardFeed(el, o)` | entries with status and confidence. A correction strikes the draft it replaced, a barge-in draws an epoch divider, and a refused late write shakes in |
| LanesPanel | `renderLanesPanel(view, t, o)` | `mountLanesPanel(el, o)` | all of the above composed. Wide: stage beside the rail, feed below (three columns from 1040 px). Phone: see above (`renderLanesPanel(view, t, { layout: 'phone' })` is the pure form) |

## Data contract

The kit renders the output of hermes-talk's `talk_blackboard.Blackboard.read()` directly, with no adapter:

```jsonc
{
  "epoch": 1,                       // bumps on every barge-in
  "entries": [{                     // current epoch only, superseded versions hidden
    "id": 7, "epoch": 1, "author": "large-1", "kind": "answer",
    "text": "End-to-end: all 40 passed; one needed a retry.",
    "confidence": 0.92, "status": "corrected",   // draft | verified | corrected
    "supersedes": 5, "superseded_by": null,
    "verified_by": "large-1"                     // present once verified
  }],
  "lanes": { "fast-1": "thinking", "large-1": "answered" },   // set_lane: thinking | answered | failed
  "reason": "barge-in",             // optional: why the epoch last bumped
  "dropped": [{ "author": "fast-2", "text": "…", "epoch": 0 }]   // optional: writes refused as StaleEpoch
}
```

- **Optional extensions** are additive; a host that sends them gets them animated: `models: {author: model}`
  (a rebind), `blocked: [{author, reason}]` (privacy filter), `council: {id, topic, seats, round, rounds,
  status}`, entry `kind: 'meta' | 'progress' | 'verdict'` with `to` / `progress`, and entry `disputes: id`.
  Lane states also accept `timeout`, `retrying`, `blocked` and `retired`.
- **Lanes config (optional):** `config: [{ id, role, model, label?, provider?, billing?, effort? }]`. Lanes
  missing from the config are still drawn, with the role guessed from the name (`fast-1` → fast).
- **History.** `read()` shows only the current version of each fact. `feedReduce` folds successive reads
  into a history, so the kit can draw what changed.
- z0live `/v1/lanes/status` JSON is detected and accepted as-is. `createBlackboard()` is a small JS board
  with the same `read()` semantics, for demos, tests and films.

## hermes-talk integration (Experimental · Lanes)

Talk's panel is plain JS and loads committed files, so it vendors nothing and builds nothing. It imports
the pinned module and mounts in `ui/talk-surface.js` behind the Experimental toggle, feeding the panel
the `Blackboard.read()` JSON:

```js
// ui/talk-surface.js
const LANES = 'https://cdn.jsdelivr.net/gh/kvnloo/orbitals@v0.3.0/dist'
let lanes = null

export async function mountLanes(host, { theme = 'talk' } = {}) {
  if (!document.querySelector('link[data-lanes-kit]')) {
    for (const href of [`${LANES}/orbitals.base.css`, `${LANES}/themes/${theme}.css`]) {
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, dataset: { lanesKit: '' } }))
    }
  }
  const { mountLanesPanel } = await import(`${LANES}/orbitals.js`)
  lanes = mountLanesPanel(host, { theme })        // phone layout below 560 px, wide above
  return lanes
}

// on each blackboard poll while a call is up (only when Experimental → Lanes is on):
//   lanes?.update(await api(`/blackboard?call=${callId}`))       // Blackboard.read() JSON, unchanged
// on voice state changes:
//   lanes?.setCall('listening', { heard }) / lanes?.setCall('answered', { said })
// when the toggle goes off or the call ends:
//   lanes?.destroy(); lanes = null
```

Every selector is prefixed `.lk-`, so the kit never restyles the host. The `talk` theme reads Talk's own
`--border`, `--muted-foreground`, `--foreground` and `--ht-accent`. To pin without a CDN, check out the tag
and serve `dist/` next to Talk's other static files.

## Demo, scenarios and gallery

```sh
npm run demo   # http://127.0.0.1:4173/demo/?scenario=ci-triage&theme=talk&t=12.4  (?play autoplays)
               # http://127.0.0.1:4173/demo/elements.html  the Orchestration Elements periodic table
               # http://127.0.0.1:4173/demo/gallery.html   every theme on one scenario + the states strip
               # http://127.0.0.1:4173/demo/stage.html?scenario=…&theme=…&t=…   1920x1080 film stage
```

The live demos are on GitHub Pages: [Voice Lanes](https://kvnloo.github.io/orbitals/demo/),
[Elements](https://kvnloo.github.io/orbitals/demo/elements.html) and [Gallery](https://kvnloo.github.io/orbitals/demo/gallery.html). The
demo switches to the phone layout on a phone.

There are six deterministic, seekable workflows (`demo/scenarios.js`, built with `createScenario`):
`ci-triage`, `parallel-research`, `council-dispute`, `interrupt-storm`, `delegate-long-run` and
`lane-failure`. `window.__lanesKit.seek(t)` draws the frame at `t` exactly, for capture.

## Tests

```sh
npm test                 # node --test: orbit math, orb adapters, blackboard, reducers, scenario determinism,
                         # snapshots, the phone renderers, the Orchestration Elements and the package export map (including the lanes-kit aliases)
npm run test:render      # headless Chromium, wide layout: every scenario x theme at its moments
npm run test:phone       # headless Chromium at 390x844 and 360x780 (isMobile, touch): one screen, key state
                         # above the fold, no chip wraps or truncates, no truncated headers, no text under
                         # 12 px, nothing said twice, every moment's state visible, and the sheet opens
                         # and closes from real taps
npm run test:context     # headless Chromium: the context board (v2) on desktop and phone, its moments and layout
npm run test:jarvis      # headless Chromium with WebGL: the three.js orb is live and lit in every state, frame-exact
                         # on repeat seeks in any order, reduced motion holds one pose, demo + film stage clean
npm run test:look        # the jarvis theme: every label >= 14 px, tracking, sub-orb dots, rose CHANGED, mote field
npm run test:bloom       # the text-safe bloom gate: luminance under every text rect (<= 0.087 fg, <= 0.029 muted)
node scripts/phone-clip.mjs out.mp4 ci-triage canvas 4 19 --ui='14.9:history;17.1:close'   # phone capture
```

`npm run build` rebuilds `dist/` with esbuild (the `lanes-kit` aliases included). `npm run sync:aodl` re-pins the AODL encodings from a local `kvnloo/aodl` checkout. `UPDATE_SNAPSHOTS=1 npm test` re-records the snapshot
hashes after a deliberate visual change. `scripts/readme-media.sh` and `scripts/readme-media-v2.sh` regenerate `docs/media/`.

## Credits

- [thinking-orbs](https://github.com/Jakubantalik/thinking-orbs) by **Jakub Antalik**, MIT (copyright Jakub Antalik). Its engine
  (`MODE_FRAMES`, `resolvePreset`) is used unmodified and inlined into `dist/orbitals.js`.
- [ice-orb](https://github.com/kvnloo/ice-orb), MIT, used unmodified through its `ice-orb/bare` entry and
  inlined into `dist/orbitals.js`.
- [jarvis-orb](https://github.com/TheStack-ai/jarvis-orb) by **thestack-ai** (TheStack-ai), MIT. Its orb
  (`orb/src/orb.js`: shaders, simplex noise, sphere, particles, sub-orbs, bloom chain, event reactions and
  their numbers) is ported to a framework-free scene in `src/adapters/jarvis-orb/`; the `demo` look takes its
  numbers from the project's landing-page orb and README demo. The original licence notice is kept there and
  in the adapter's bundle. [three.js](https://threejs.org) (MIT) is inlined into `dist/adapters/jarvis-orb.js` only.
- The Jarvis design language (palette, type, motion constants, the dust and shed-mote look) is read from the
  same TheStack-ai/jarvis-orb source and landing page; the clay births, mote field, wakes and momentum model are
  original to Orbitals (formerly lanes-kit, MIT).
- The orbit, spring split-out, trails and rail rows are ported from the voice-lanes canvas film and
  Glide's lane orbit.

MIT © Kevin Rajan
