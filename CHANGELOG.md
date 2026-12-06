# Changelog

## 0.3.0

**lanes-kit is now Orbitals** (`@kvnloo/orbitals`, repo `kvnloo/orbitals`), and gains the AODL Orchestration Elements layer.
The voice-lanes renderers are byte-identical to 0.2.0 (`test/snapshots.json` is unchanged), the `.lk-*` classes and
`data-lk-theme` are unchanged, and every old import and CDN URL still works.

### Added
- **AODL Orchestration Elements**: all 15 AODL swarm topologies plus `C(RAID)` and the fail-closed `unknown` tile, as animated
  elements in a four-family periodic table (Linear & Bounded, Fan-out & Hub, Shared State & Governance, Peer & Emergent).
  `renderElement`, `renderElementCard`, `renderElementsTable`, `elementFromAodl`, `mountElement`, `mountElementCard`, runtime
  states, 8 themes. The encodings are pinned in `src/aodl-data.js` and re-synced from `kvnloo/aodl` with `npm run sync:aodl`.
- `@kvnloo/orbitals/elements`: the elements layer as a standalone bundle (`dist/elements.js`).
- `demo/elements.html`: the Orchestration Elements periodic-table demo
  (<https://kvnloo.github.io/orbitals/demo/elements.html>).

### Changed
- **Renamed** `lanes-kit` -> `@kvnloo/orbitals`; repo, homepage, bugs and demo URLs now point at `kvnloo/orbitals`.
  Primary files: `dist/orbitals.js`, `dist/orbitals.css`, `dist/orbitals.base.css` (export map: `.`, `./orbitals.css`, `./base.css`).
- Bundle banners read `orbitals 0.3.0`; the demo pages, scripts and tests import `dist/orbitals.js`.

### Compatibility
- `dist/lanes-kit.js` (an `export * from './orbitals.js'` shim), `dist/lanes-kit.css` and `dist/lanes-kit.base.css`
  (copies of the orbitals files) are still built and exported as `@kvnloo/orbitals/lanes-kit` and `@kvnloo/orbitals/lanes-kit.css`,
  so Dash, z0code, Hermes Talk, TV and pinned CDN links keep working unchanged.

## Unreleased

### Added
- `mountVoiceOrb(...).setLevel(0..1)`: a host passes its mic / playback level to any orb that takes one. Clamped; NaN is
  silence. Lets a host app drive a single orb (see "Driving one orb from a host app" in the README).

## 0.2.0

The Jarvis orb joins as the third orb family, with its own design language, and the context board (board v2) arrives.

### Added
- **jarvis-orb**, the third orb family ([TheStack-ai/jarvis-orb](https://github.com/TheStack-ai/jarvis-orb), MIT): its
  orb ported as a framework-free three.js scene (`lanes-kit/adapters/jarvis-orb`; the core registers a dependency-free
  vector build), frame-exact in `(state, t)`. Lanes are the orb's own sub-orbs, **born from its surface like clay** (a
  lobe grows out of the displacement field, necks, pinches off and is pulled onto its ring) and taken back the same
  way played in reverse.
- **The Jarvis design language** (`theme: 'jarvis'`, [docs/jarvis-design-language.md](docs/jarvis-design-language.md)):
  - tokens and type: `--jv-*` palette and motion tokens, every label at least 14 px (mono caps, tracking 0.06em);
  - lane chips and rail rows show the lane's sub-orb (driven by the same cues as the orbiting one), the state glyph
    stays in the accessible name; backers are tiny sub-orbs launched and landed as clay;
  - glass cards (no `backdrop-filter`), CHANGED in the orb's contradiction rose, NEEDS YOU as a breathing surface with an
    iridescent hairline;
  - the orbit: density bands of the orb's dust replace the dotted rings (same radii), the epoch ring is dust, mote wakes
    replace comet tails, desktop-only dipole loops;
  - a closed-form momentum / gravity model: stall coast, viscous ease onto the ring, idle sag after 6 s, an absorb pull,
    and a conflict that pushes the two lanes apart like like poles;
  - a text-safe bloom gate (`npm run test:bloom`) and a look check (`npm run test:look`).
- **Context board (board v2)**: one card per question (NEEDS YOU / CONCLUSION / OPEN / CHANGED), heard-tracking, topic
  shelves, and the "What the voice sees" readout (`mountLanesPanel(el, { board: 'v2' })`, `readContext`). Design in
  [docs/context-board.md](docs/context-board.md).
- `scripts/jarvis-look-check.mjs`, `scripts/context-check.mjs`, `scripts/readme-media-v2.sh`; `npm run test:all` now runs
  the context, jarvis and look checks too.

### Changed
- Desktop board v2: the board sits under the lane rail so the two columns balance, EPOCH shows once (on the orbit
  ring), the orb is drawn 1.2x larger inside its rings, and the unlabelled BOARD slate is gone (a landing packet glows the
  ring's bottom arc).
- Every other theme and orb family is unchanged: the non-jarvis demo screenshots (7 themes x desktop / phone x board
  v1 / v2, plus the thinking-orbs and ice-orb families) are byte-identical to the previous build.

## 0.1.0

First public release: eight themes, three renderers per component, a one-screen phone layout, six deterministic
scenarios, committed `dist/` (one ES module plus plain CSS), the thinking-orbs and ice-orb adapters.
