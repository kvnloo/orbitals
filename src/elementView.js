// Orchestration Elements, drawn. renderElement(spec, t) is one pure SVG frame of an element's coordination
// choreography on a seamless ELEMENT_LOOP; renderElementCard wraps it in a periodic-table tile with words;
// renderElementsTable lays the four families out. Same inputs, same bytes: seek anywhere, in any order.
//
// Motion means state. Every moving mark is a coordination event the element's HOTL contract names (a
// hand-off packet on a declared edge, a fan-out burst, a quorum lock, an observation sweep, an auction
// phase); runtime state (AODL observed S_t) only changes the cadence: running is lively, claimed is 2.2x
// slower around a hollow hub, paused and stale are still, blocked is still inside a slow containment pulse,
// reduce draws one clean still frame. Hue is the provider, orbits are declared effort: neither is a kind.
import { AODL_VISUAL, ELEMENT_FAMILIES, ELEMENTS, elementMeta, normalizeElement } from './elements.js'
import { TAU, clamp01, eo, esc, hash, io, mix, n, n2, springK } from './math.js'
import { theme } from './themes.js'

/** The element stage's coordinate system (AODL's 72 x 44 grid scaled 2.2x, centred). */
export const ELEMENT_VIEW = Object.freeze({ w: 160, h: 108 })
/** Seconds in one choreography loop (running). t and t + ELEMENT_LOOP draw the same bytes. */
export const ELEMENT_LOOP = 9.6
/** How much slower a claimed element moves (AODL `claimed`: hollow, not yet flowing). */
export const CLAIMED_SLOW = 2.2

const W = ELEMENT_VIEW.w
const H = ELEMENT_VIEW.h
const L = ELEMENT_LOOP
const CX = 80
const CY = 54
const STILL = new Set(['paused', 'stale', 'blocked', 'unknown'])
const mod = (x, m) => ((x % m) + m) % m

// ------------------------------------------------------------------------------------------ theme skin

const lum = hex => {
  const p = parseInt(hex.slice(1), 16)
  return (0.2126 * ((p >> 16) & 255) + 0.7152 * ((p >> 8) & 255) + 0.0722 * (p & 255)) / 255
}
const isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
const hx = (c, fb) => (isHex(c) ? c : fb)

/** Stroke feel per theme: edge colour / weight, glow, type. Custom theme objects get the generic skin. */
function skin(th) {
  const bg = hx(th.bg, '#101010')
  const fg = hx(th.fg, '#f5f5f5')
  const light = lum(bg) > 0.5
  const base = {
    light, bg, fg,
    muted: hx(th.muted, mix(fg, bg, 0.45)),
    edge: mix(fg, bg, light ? 0.5 : 0.62), edgeW: 0.7, edgeOp: 0.85, glow: false,
    font: 'system-ui,-apple-system,Segoe UI,sans-serif', label: 4.6
  }
  switch (th.name) {
    case 'canvas': return { ...base, edge: mix(hx(th.info, fg), bg, 0.5), edgeW: 0.8 }
    case 'dash': return { ...base, edge: mix(hx(th.accent, fg), bg, 0.52), edgeW: 0.6 }
    case 'glass': return { ...base, edge: '#ffffff', edgeW: 0.9, edgeOp: 0.42 }
    case 'terminal': return { ...base, edge: mix(hx(th.accent, fg), bg, 0.55), edgeW: 0.8, edgeOp: 0.9, font: 'ui-monospace,SFMono-Regular,Menlo,monospace', label: 4.3 }
    case 'paper': return { ...base, edge: mix(fg, bg, 0.55), edgeW: 0.55, edgeOp: 0.9, font: 'Georgia,Iowan Old Style,serif', label: 4.8 }
    case 'synth': return { ...base, edge: mix(hx(th.lock, fg), bg, 0.45), edgeW: 0.8, glow: true }
    case 'jarvis': return { ...base, edge: mix(hx(th.accent, fg), bg, 0.6), edgeW: 0.55 }
    default: return base
  }
}

/** A provider's hue in this theme: the theme's own when it has one, else AODL's (inked darker on paper). */
function providerHue(th, sk, provider, i) {
  if (provider === 'multi') {
    const pal = [th.providers?.anthropic, th.providers?.openai, th.info, th.lock, th.roles?.fast, th.roles?.small, th.providers?.google].filter(isHex)
    return pal.length ? pal[i % pal.length] : sk.fg
  }
  if (provider === 'unknown') return sk.muted
  if (isHex(th.providers?.[provider])) return th.providers[provider]
  const h = AODL_VISUAL.providers[provider]?.hue ?? AODL_VISUAL.providers.unknown.hue
  return sk.light ? mix(h, sk.fg, 0.38) : h
}

const STATE_TONE = { running: 'ok', claimed: 'warn', paused: 'muted', stale: 'muted', blocked: 'bad', unknown: 'muted' }

function tones(th, sk, meta) {
  const acc = sk.light ? mix(meta.accent, sk.fg, 0.35) : mix(meta.accent, hx(th.accent, meta.accent), 0.3)
  return {
    acc,
    ok: hx(th.ok, '#22c55e'), warn: hx(th.warn, '#f59e0b'), bad: hx(th.bad, '#ef4444'),
    info: hx(th.info, '#38bdf8'), lock: hx(th.lock, '#c084fc'), muted: sk.muted, fg: sk.fg, bg: sk.bg, accent: hx(th.accent, acc)
  }
}

// --------------------------------------------------------------------------------------------- geometry

const BENDS = { craid: { 10: 'floor' } }

function pt(F, a) {
  if (typeof a === 'number') { const p = F.pos[a]; return { x: p[0], y: p[1], r: p[2] } }
  return { x: a.x, y: a.y, r: a.r ?? 0 }
}

/** A path between two nodes (rim to rim), straight or bent; `floor` is C(RAID)'s observation arc. */
function route(F, a, b, bend = 0) {
  const A = pt(F, a)
  const B = pt(F, b)
  let dx = B.x - A.x
  let dy = B.y - A.y
  const len = Math.hypot(dx, dy) || 1
  dx /= len
  dy /= len
  if (bend === 'floor') {
    const p0 = { x: A.x, y: A.y + A.r + 1 }
    const p1 = { x: B.x, y: B.y + B.r + 1.2 }
    const c = { x: (A.x + B.x) / 2, y: 126 }
    return quad(p0, c, p1)
  }
  const p0 = { x: A.x + dx * (A.r + 1.3), y: A.y + dy * (A.r + 1.3) }
  const p1 = { x: B.x - dx * (B.r + 1.3), y: B.y - dy * (B.r + 1.3) }
  if (!bend) return quad(p0, { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }, p1, true)
  const c = { x: (p0.x + p1.x) / 2 - dy * bend * len, y: (p0.y + p1.y) / 2 + dx * bend * len }
  return quad(p0, c, p1)
}

function quad(p0, c, p1, straight = false) {
  const at = u => ({ x: (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * c.x + u * u * p1.x, y: (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * c.y + u * u * p1.y })
  const d = straight ? `M${n(p0.x)} ${n(p0.y)}L${n(p1.x)} ${n(p1.y)}` : `M${n(p0.x)} ${n(p0.y)}Q${n(c.x)} ${n(c.y)} ${n(p1.x)} ${n(p1.y)}`
  let tx = p1.x - c.x
  let ty = p1.y - c.y
  if (Math.hypot(tx, ty) < 1e-6) { tx = p1.x - p0.x; ty = p1.y - p0.y }
  const tl = Math.hypot(tx, ty) || 1
  return { at, d, end: p1, tan: { x: tx / tl, y: ty / tl } }
}

const arrow = (r, c, w, op) => {
  const { end: e, tan: d } = r
  const b = { x: e.x - d.x * 3.4, y: e.y - d.y * 3.4 }
  return `<path d="M${n(b.x - d.y * 1.9)} ${n(b.y + d.x * 1.9)}L${n(e.x)} ${n(e.y)}L${n(b.x + d.y * 1.9)} ${n(b.y - d.x * 1.9)}" fill="none" stroke="${c}" stroke-width="${n2(w)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${n2(op)}"/>`
}

// ------------------------------------------------------------------------------------------- choreography
// Each element's loop is a list of events on [0, L): packets on edges, rings on nodes, work arcs, spins.
// An event that runs past L wraps, so the loop is seamless by construction.

const P = (a, b, s, d, tone = 'acc', x = {}) => ({ type: 'packet', a, b, s, d, tone, arrive: true, ...x })
const R = (node, s, tone = 'acc', x = {}) => ({ type: 'ring', node, s, d: x.d ?? 0.9, tone, ...x })
const Wk = (node, s, d, tone = 'acc') => ({ type: 'work', node, s, d, tone })

const SCRIPTS = {
  unknown: () => [],
  solo: () => [
    P({ x: 20, y: 54 }, 0, 0.2, 1.1, 'acc'),
    { type: 'spin', node: 0, s: 1.4, d: 5.9, revs: 2, tone: 'acc' },
    R(0, 7.25, 'ok', { d: 1 }),
    P(0, { x: 140, y: 54 }, 7.6, 1.2, 'ok', { arrive: false })
  ],
  paired: () => [
    P(0, 1, 0.2, 1.2, 'acc', { bend: 0.16 }),
    P(1, 0, 2.6, 1.2, 'warn', { bend: 0.16 }),
    P(0, 1, 5.0, 1.2, 'acc', { bend: 0.16 }),
    R(1, 6.4, 'ok', { d: 1.1 }),
    P(1, 0, 7.4, 1.2, 'ok', { bend: 0.16 })
  ],
  pipeline: () => [
    P(0, 1, 0, 1, 'acc'), P(1, 2, 1.2, 1, 'acc'), P(2, 3, 2.4, 1, 'acc'),
    R(3, 3.45, 'warn'), P(3, 2, 3.6, 1, 'warn', { bend: -0.55 }), P(2, 3, 4.8, 1, 'acc'), P(3, 4, 6.0, 1, 'ok'),
    P(0, 1, 4.8, 1, 'info'), P(1, 2, 6.0, 1, 'info'), P(2, 3, 7.2, 1, 'info'), P(3, 4, 8.4, 1, 'ok')
  ],
  ring: () => {
    const step = L / 7
    const out = []
    for (let i = 0; i < 7; i++) {
      out.push(P(i, (i + 1) % 7, i * step, 1.05, 'acc'))
      out.push(P(i, (i + 1) % 7, 4.8 + i * step, 1.05, 'info'))
    }
    return out
  },
  parallel: () => {
    const out = []
    for (const [s, tone] of [[0.3, 'acc'], [5.1, 'info']]) {
      for (let i = 1; i <= 3; i++) {
        out.push(P(0, i, s + (i - 1) * 0.06, 1.2, tone))
        const d = 1.5 + 0.9 * hash(i * 7 + s)
        out.push(Wk(i, s + 1.4, d, tone))
        out.push(R(i, s + 1.4 + d, 'ok', { d: 0.8 }))
      }
    }
    return out
  },
  star: () => {
    const out = []
    for (let i = 1; i <= 6; i++) {
      const s = 0.2 + (i - 1) * 0.75
      out.push(P(0, i, s, 0.9, 'acc'))
      out.push(P(i, 0, s + 2.9 + 0.35 * hash(i), 0.9, 'info', { bend: 0.12 }))
    }
    return out
  },
  hierarchy: () => {
    const out = [P(0, 1, 0.2, 1, 'acc'), P(0, 2, 0.2, 1, 'acc')]
    for (const [a, b] of [[1, 3], [1, 4], [2, 5], [2, 6]]) {
      out.push(P(a, b, 1.5, 1, 'acc'))
      const d = 1.3 + 0.5 * hash(b * 3)
      out.push(Wk(b, 2.6, d, 'acc'))
      out.push(P(b, a, 4.8, 0.9, 'ok', { bend: 0.14 }))
    }
    out.push(P(1, 0, 6.0, 1, 'ok', { bend: 0.14 }), P(2, 0, 6.0, 1, 'ok', { bend: 0.14 }), R(0, 7.1, 'ok', { d: 1.2, big: true }))
    return out
  },
  council: () => [
    ...[1, 2, 3, 4].map(i => P(0, i, 0.2, 1, 'acc')),
    P(1, 2, 1.6, 0.9, 'lock'), P(2, 3, 2.1, 0.9, 'lock'), P(3, 4, 2.6, 0.9, 'lock'), P(4, 1, 3.1, 0.9, 'lock'),
    P(1, 0, 3.9, 0.9, 'ok'), P(3, 0, 4.2, 0.9, 'ok'), P(2, 0, 4.5, 0.9, 'ok'),
    P(4, 0, 5.7, 0.9, 'muted', { arrive: false }),
    R(0, 5.4, 'ok', { d: 1.4, big: true }),
    { type: 'lock', s: 5.4, end: 9.0 }
  ],
  supervisor: (F) => {
    const out = []
    const ring = [[1, 2], [2, 3], [3, 4], [4, 5], [5, 1]]
    const step = L / 5
    ring.forEach(([a, b], i) => out.push(P(a, b, i * step, 1.25, 'acc')))
    const te = sweepHit(F, 4)
    out.push({ type: 'alarm', node: 4, s: te - 1.2, d: 2.1 })
    out.push(P(0, 4, te + 0.15, 0.55, 'bad', { beam: true }))
    out.push(R(4, te + 0.75, 'ok', { d: 1 }))
    out.push({ type: 'sweep', hit: te })
    return out
  },
  blackboard: () => {
    const out = []
    for (const [w, readers, s] of [[0, [1, 5], 0.2], [2, [3, 1], 3.4], [4, [5, 3], 6.6]]) {
      out.push(P(w, 6, s, 1, 'acc'))
      out.push(R(6, s + 1, 'acc', { d: 0.8, slate: true }))
      for (const r of readers) out.push(P(6, r, s + 1.3, 1, 'info', { read: true }))
    }
    out.push({ type: 'slate', writes: [1.2, 4.4, 7.6], wipe: 9.15 })
    return out
  },
  marketplace: () => [
    { type: 'wave', node: 6, s: 0, d: 1.4 },
    ...[0, 1, 2, 4].map((b, i) => P(b, 6, 1.5 + i * 0.3, 1, 'acc')),
    P(6, 2, 3.5, 0.6, 'warn', { beam: true }),
    R(2, 4.1, 'warn', { d: 0.8 }),
    Wk(2, 4.3, 2.0, 'warn'),
    P(2, 6, 6.6, 0.9, 'ok'),
    { type: 'settle', node: 6, s: 7.7, d: 1.4 },
    { type: 'phases', at: [0, 1.5, 3.5, 4.3, 6.6, 7.7] }
  ],
  cluster: () => {
    const out = []
    const groups = [[[0, 1, 2], 0.8, 0], [[3, 4, 5], 0.8, 0.4], [[6, 7, 8], 1.2, 0.2]]
    for (const [g, step, off] of groups) {
      const hops = Math.round(L / step)
      for (let k = 0; k < hops; k++) out.push(P(g[k % 3], g[(k + 1) % 3], off + k * step, step * 0.85, 'hue', { arrive: false, small: true }))
    }
    out.push(P(2, 6, 2.8, 1.1, 'acc', { bridge: true }), R(6, 3.9, 'ok', { d: 0.9 }))
    out.push(P(4, 6, 6.4, 1.1, 'acc', { bridge: true }), R(6, 7.5, 'ok', { d: 0.9, big: true }))
    return out
  },
  mesh: () => {
    const out = []
    const paths = [[[0, 2, 4], 0.2, 'acc'], [[1, 3, 5], 2.6, 'info'], [[5, 0, 3], 5.0, 'lock'], [[4, 1, 2], 7.2, 'ok']]
    for (const [p, s, tone] of paths) for (let i = 0; i < p.length - 1; i++) out.push(P(p[i], p[i + 1], s + i * 1.05, 0.95, tone, { small: i < p.length - 2 }))
    return out
  },
  swarm: (F) => {
    const out = []
    const N = F.meta.graph.nodes.length
    for (let i = 0; i < N; i++) {
      const s = i * (L / N)
      out.push(R(i, s, 'acc', { d: 1.1, soft: true }))
      for (const e of F.meta.graph.edges) {
        const j = e[0] === i ? e[1] : e[1] === i ? e[0] : -1
        if (j < 0) continue
        out.push(P(i, j, s + 0.1, 0.8, 'acc', { half: true, arrive: false, small: true }))
        out.push(R(j, s + 0.85, 'acc', { d: 0.7, soft: true, faint: true }))
      }
    }
    return out
  },
  hybrid: () => [
    P(0, 1, 0.2, 0.75, 'lock', { small: true }), P(1, 2, 1.0, 0.75, 'lock', { small: true }), P(2, 0, 1.8, 0.75, 'lock', { small: true }),
    P(2, 3, 2.8, 0.95, 'acc'),
    P(3, 4, 3.9, 0.95, 'info'), P(3, 6, 3.9, 0.95, 'info'),
    P(4, 5, 5.1, 0.9, 'acc'), P(5, 6, 6.1, 0.9, 'acc'), P(6, 4, 7.1, 0.9, 'acc')
  ],
  craid: () => [
    P(0, 1, 0.1, 0.9, 'acc'),
    P(1, 2, 1.1, 0.9, 'acc'), P(1, 3, 1.1, 0.9, 'acc'),
    P(2, 4, 2.2, 0.9, 'acc'), P(3, 4, 2.2, 0.9, 'acc'), R(4, 3.1, 'ok', { d: 0.8 }),
    P(4, 5, 3.3, 0.8, 'lock'),
    P(5, 6, 4.2, 0.8, 'acc'),
    P(6, 7, 5.1, 0.7, 'info', { slate: true }), P(6, 8, 5.1, 0.9, 'acc'),
    P(8, 9, 6.1, 0.8, 'warn'), R(9, 6.9, 'ok', { d: 1, big: true }),
    P(9, 1, 7.3, 2.0, 'info', { edge: 10, observe: true }),
    { type: 'phases', at: [0, 2.2, 4.2, 6.0, 7.3] }
  ]
}

/** When the supervisor's observation sweep (one turn per loop, from 12 o'clock) passes node i. */
function sweepHit(F, i) {
  const [x, y] = F.meta.graph.nodes[i]
  const hub = F.meta.graph.nodes[0]
  const a = mod(Math.atan2(y - hub[1], x - hub[0]) + Math.PI / 2, TAU)
  return (a / TAU) * L
}

const scriptCache = new Map()
function script(F) {
  if (!scriptCache.has(F.meta.id)) scriptCache.set(F.meta.id, Object.freeze((SCRIPTS[F.meta.id] ?? SCRIPTS.unknown)(F).map(e => Object.freeze({ ...e, s: e.s == null ? e.s : mod(e.s, L) }))))
  return scriptCache.get(F.meta.id)
}

/** 0..1 through an event at loop time T (checks T and T + L so events crossing the loop end wrap). */
function phase(ev, T, d = ev.d) {
  for (const base of [T, T + L]) {
    const k = (base - ev.s) / d
    if (k >= 0 && k <= 1) return k
  }
  return null
}

// --------------------------------------------------------------------------------------------- drawing

const ROLE_GLYPH = { memory: 'slate', auction: 'diamond', humanGate: 'hex', verifier: 'tri' }

function glyphShape(kind, x, y, r, attrs) {
  if (kind === 'diamond') return `<path d="M${n(x)} ${n(y - r * 1.2)}L${n(x + r * 1.2)} ${n(y)}L${n(x)} ${n(y + r * 1.2)}L${n(x - r * 1.2)} ${n(y)}Z" ${attrs}/>`
  if (kind === 'square') return `<rect x="${n(x - r * 0.88)}" y="${n(y - r * 0.88)}" width="${n(r * 1.76)}" height="${n(r * 1.76)}" ${attrs}/>`
  if (kind === 'slate') return `<rect x="${n(x - r * 1.25)}" y="${n(y - r * 0.9)}" width="${n(r * 2.5)}" height="${n(r * 1.8)}" rx="${n(r * 0.22)}" ${attrs}/>`
  if (kind === 'tri') return `<path d="M${n(x)} ${n(y - r * 1.2)}L${n(x + r * 1.1)} ${n(y + r * 0.8)}L${n(x - r * 1.1)} ${n(y + r * 0.8)}Z" ${attrs}/>`
  if (kind === 'hex') return `<path d="${[0, 1, 2, 3, 4, 5].map(i => `${i ? 'L' : 'M'}${n(x + r * 1.08 * Math.cos((Math.PI / 3) * i + Math.PI / 6))} ${n(y + r * 1.08 * Math.sin((Math.PI / 3) * i + Math.PI / 6))}`).join('')}Z" ${attrs}/>`
  return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${attrs}/>`
}

/** A node body in the theme's planet style (sphere, gem, glass, glyph, ink, neon); special kinds keep their shape. */
function nodeBody(F, i, x, y, r, c) {
  const { th, sk } = F
  const kind = F.meta.graph.kinds?.[i] ?? 'executor'
  const special = ROLE_GLYPH[kind] && kind !== 'verifier' ? ROLE_GLYPH[kind] : null
  const hollow = F.state === 'claimed' && i === F.hubIdx
  if (hollow) {
    return glyphShape(special ?? (th.planet === 'glyph' ? 'square' : 'circle'), x, y, r, `fill="${sk.bg}" stroke="${c}" stroke-width="1.3"`) +
      glyphShape(special ?? 'circle', x, y, r * 0.5, `fill="none" stroke="${c}" stroke-width="0.7" stroke-dasharray="1.4 1.6" stroke-opacity="0.8"`)
  }
  if (special) {
    const fillOp = kind === 'memory' ? 0.22 : 0.85
    const ring = th.planet === 'neon' ? glyphShape(special, x, y, r * 1.35, `fill="${c}" fill-opacity="0.16"`) : ''
    return ring + glyphShape(special, x, y, r, `fill="${c}" fill-opacity="${fillOp}" stroke="${kind === 'memory' ? c : sk.bg}" stroke-width="${kind === 'memory' ? 0.9 : 0.8}"`)
  }
  switch (th.planet) {
    case 'glyph':
      return glyphShape(i === F.hubIdx ? 'hex' : kind === 'verifier' ? 'tri' : 'square', x, y, r * 0.9, `fill="${c}"`)
    case 'ink':
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 1.2)}" fill="${hx(th.panel, sk.bg)}" stroke="${c}" stroke-width="0.7"/>` +
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.74)}" fill="${c}"/>`
    case 'gem':
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 1.8)}" fill="none" stroke="${c}" stroke-width="0.6" stroke-opacity="0.55"/>` +
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" stroke="${sk.bg}" stroke-width="0.8"/>` +
        `<circle cx="${n(x - r * 0.32)}" cy="${n(y - r * 0.32)}" r="${n(r * 0.3)}" fill="#fffaf0" fill-opacity="0.6"/>`
    case 'glass':
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" fill-opacity="0.72" stroke="#ffffff" stroke-width="0.9" stroke-opacity="0.85"/>` +
        `<path d="M${n(x - r * 0.62)} ${n(y - r * 0.12)}A${n(r * 0.66)} ${n(r * 0.66)} 0 0 1 ${n(x + r * 0.2)} ${n(y - r * 0.64)}" fill="none" stroke="#ffffff" stroke-width="0.9" stroke-linecap="round" stroke-opacity="0.9"/>`
    case 'neon':
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 1.9)}" fill="${c}" fill-opacity="0.12"/>` +
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 1.35)}" fill="${c}" fill-opacity="0.22"/>` +
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.92)}" fill="#ffffff" stroke="${c}" stroke-width="1.5"/>`
    default:
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" stroke="${sk.bg}" stroke-width="0.8"/>` +
        `<circle cx="${n(x - r * 0.3)}" cy="${n(y - r * 0.3)}" r="${n(r * 0.33)}" fill="#ffffff" fill-opacity="0.42"/>`
  }
}

/** The packet head in the theme's style. */
function head(F, x, y, c, op, small) {
  const { th, sk } = F
  const r = small ? 1.5 : 2.1
  if (op <= 0.004) return ''
  if (th.planet === 'glyph') return `<rect x="${n(x - r)}" y="${n(y - r)}" width="${n(2 * r)}" height="${n(2 * r)}" fill="${c}" opacity="${n2(op)}"/>`
  if (th.planet === 'neon') return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 2.2)}" fill="${c}" fill-opacity="${n2(0.22 * op)}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.9)}" fill="#ffffff" stroke="${c}" stroke-width="1" opacity="${n2(op)}"/>`
  if (th.planet === 'gem') return `<path d="M${n(x)} ${n(y - r * 1.3)}L${n(x + r * 1.1)} ${n(y)}L${n(x)} ${n(y + r * 1.3)}L${n(x - r * 1.1)} ${n(y)}Z" fill="${c}" stroke="${sk.bg}" stroke-width="0.5" opacity="${n2(op)}"/>`
  if (th.planet === 'glass') return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" fill-opacity="0.9" stroke="#ffffff" stroke-width="0.7" opacity="${n2(op)}"/>`
  return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" stroke="${sk.bg}" stroke-width="0.6" opacity="${n2(op)}"/>`
}

const easeFor = th => (th.name === 'terminal' ? x => clamp01(x) : th.name === 'paper' ? x => eo(x) * 0.35 + io(x) * 0.65 : io)

/** A packet at u along a route, with a comet trail in the theme's style (dots, pixels, ink arc, neon streak). */
function packet(F, r, u, dur, c, small, op = 1) {
  const { th } = F
  const ease = easeFor(th)
  const m = th.motion ?? {}
  const N = Math.max(2, Math.round((m.trail ?? 6) * (0.55 + 0.55 * F.energy)))
  const step = (m.trailDt ?? 0.06) / Math.max(0.2, dur)
  const pts = []
  for (let i = 0; i <= N; i++) {
    const k = u - i * step
    if (k < 0) break
    pts.push(r.at(ease(k)))
  }
  const out = []
  const style = th.trailStyle ?? 'dots'
  if (style === 'arc' || style === 'streak') {
    for (let i = pts.length - 2; i >= 0; i--) {
      const a = pts[i + 1]
      const b = pts[i]
      const k = 1 - i / (N + 1)
      if (style === 'streak') out.push(`<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="${c}" stroke-width="${n2(3.2 * k)}" stroke-linecap="round" stroke-opacity="${n2(0.16 * k * op)}"/>`)
      out.push(`<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="${c}" stroke-width="${n2((style === 'streak' ? 1.2 : 1.6) * k + 0.3)}" stroke-linecap="round" stroke-opacity="${n2(0.75 * k * op)}"/>`)
    }
  } else {
    for (let i = pts.length - 1; i >= 1; i--) {
      const p = pts[i]
      const k = 1 - i / (N + 1)
      const rr = (small ? 1.2 : 1.7) * (0.35 + 0.6 * k)
      const a = 0.5 * k * op
      if (style === 'pixels') out.push(`<rect x="${n(p.x - rr)}" y="${n(p.y - rr)}" width="${n(rr * 2)}" height="${n(rr * 2)}" fill="${c}" fill-opacity="${n2(a)}"/>`)
      else out.push(`<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(rr)}" fill="${c}" fill-opacity="${n2(a)}"/>`)
    }
  }
  const h = pts[0] ?? r.at(ease(u))
  out.push(head(F, h.x, h.y, c, op, small))
  return out.join('')
}

/** An arrival ripple: a ring that springs out with the theme's motion personality. */
function ripple(F, x, y, r, k, c, x2 = {}) {
  const m = F.th.motion ?? {}
  const grow = springK(k, m.decay ?? 6.5, Math.min(m.freq ?? 9, 10))
  const R2 = r + (x2.big ? 9 : x2.faint ? 3.5 : 6) * (0.6 + 0.5 * F.energy) * grow
  const op = (x2.faint ? 0.35 : x2.soft ? 0.55 : 0.85) * (1 - eo(k))
  const w = F.th.planet === 'neon' ? 1.4 : F.th.name === 'paper' ? 0.6 : 0.9
  const shape = x2.slate ? 'slate' : 'circle'
  return glyphShape(shape, x, y, R2, `fill="none" stroke="${c}" stroke-width="${n2(w * (1 - 0.5 * k))}" stroke-opacity="${n2(op)}"`)
}

function label(F, x, y, text, c, size = F.sk.label, anchor = 'middle', weight = 500) {
  return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" font-family="${F.sk.font}" font-weight="${weight}" text-anchor="${anchor}" fill="${c}" stroke="${F.sk.bg}" stroke-width="1.4" stroke-opacity="0.85" paint-order="stroke">${esc(text)}</text>`
}

const toneOf = (F, tone, nodeIdx) => (tone === 'hue' ? F.cols[nodeIdx] ?? F.T0.acc : F.T0[tone] ?? F.T0.acc)

// ------------------------------------------------------------------------------------------- renderElement

/**
 * One frame of an Orchestration Element as SVG. `specOrId` is a topology id (`'council'`, `'craid'`) or a
 * spec `{ id, state, provider, effort, nodes, activeNodes, activeEdges, label, orb }`.
 * Options: `theme`, `size` (px width; null for fluid), `reduce` (one still frame), `labels` (role words
 * under nodes, phase words), `showOrbits` (declared-effort orbitals on the hub / active nodes),
 * `showStatusBadge` (the runtime state in words), `orbAdapter` (an orb adapter for a hub that opts into
 * `orb`, drawn only at stage scale >= 320 px).
 * @returns {string}
 */
export function renderElement(specOrId, t = 0, o = {}) {
  const spec = normalizeElement(specOrId)
  const th = theme(o.theme)
  const sk = skin(th)
  const meta = spec.meta
  const g = meta.graph
  const T0 = tones(th, sk, meta)
  const reduce = Boolean(o.reduce)
  const still = reduce || STILL.has(spec.state) || meta.id === 'unknown'
  const speed = spec.state === 'claimed' ? 1 / CLAIMED_SLOW : 1
  const tt = Number.isFinite(t) ? t : 0
  // Quantise the loop clock to 1µs so t, t + L and t + kL land on the same frame despite float drift.
  const T = still ? null : mod(Math.round(mod(tt * speed, L) * 1e6) / 1e6, L)
  const eff = AODL_VISUAL.efforts[spec.effort] ?? AODL_VISUAL.efforts.standard
  const F = {
    th, sk, meta, spec, T0, T, still, reduce, state: spec.state,
    energy: eff.energy,
    hubIdx: meta.hub ?? (meta.id === 'unknown' ? -1 : 0),
    hasHub: meta.hub != null,
    pos: g.nodes.map(p => [...p]),
    cols: []
  }
  // Swarm drifts (local, bounded) while it runs; everything else holds its declared layout.
  if (meta.id === 'swarm' && T != null) F.pos = F.pos.map(([x, y, r], i) => [x + 1.3 * Math.sin(TAU * (T / L) * (1 + (i % 2)) + i * 1.7), y + 1.1 * Math.cos(TAU * (T / L) * (2 - (i % 2)) + i * 2.3), r])
  F.cols = spec.nodes.map((nd, i) => {
    const c = providerHue(th, sk, nd.provider ?? spec.provider, i)
    return spec.state === 'stale' ? mix(c, sk.muted, 0.55) : c
  })
  const evs = script(F)
  const size = o.size === undefined ? W : o.size
  const fluid = size == null || size === 'fluid'
  const px = fluid ? 0 : Math.max(16, Number(size) || W)
  const stage = !fluid && px >= 320
  const labels = Boolean(o.labels)

  const back = []
  const edges = []
  const fx = []
  const bodies = []
  const top = []

  // -- envelopes (silhouette furniture that the contract names)
  envelopes(F, evs, back, top, labels)

  // -- declared edges
  const lit = new Map()
  if (T != null) {
    for (const ev of evs) {
      if (ev.type !== 'packet') continue
      const k = phase(ev, T)
      if (k == null) continue
      const ei = ev.edge ?? edgeIndex(g, ev.a, ev.b)
      if (ei >= 0) lit.set(ei, Math.max(lit.get(ei) ?? 0, Math.sin(Math.PI * k) * (ev.bridge ? 1 : 0.6)))
    }
  }
  const dashedAll = spec.state === 'stale' || meta.notInferred || meta.id === 'unknown'
  g.edges.forEach(([a, b], ei) => {
    const rel = g.relations?.[ei]
    const r = route(F, a, b, BENDS[meta.id]?.[ei] ?? 0)
    const active = spec.activeEdges.includes(ei)
    const observe = rel === 'observation'
    const dash = observe ? '3 2.4' : dashedAll ? '2 2.2' : meta.id === 'supervisor' && ei < 5 ? '1.2 2' : ''
    const c = observe ? T0.info : active ? T0.acc : sk.edge
    const w = sk.edgeW * (active ? 1.6 : observe ? 1.1 : 1)
    const op = sk.edgeOp * (meta.graph.soft ? 0.6 : 1) * (active ? 1.1 : 1)
    if (sk.glow) edges.push(`<path d="${r.d}" fill="none" stroke="${c}" stroke-width="${n2(w * 4)}" stroke-opacity="0.1" stroke-linecap="round"/>`)
    edges.push(`<path d="${r.d}" fill="none" stroke="${c}" stroke-width="${n2(w)}" stroke-opacity="${n2(Math.min(1, op))}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`)
    if (g.directed) edges.push(arrow(r, c, w, Math.min(1, op)))
    const l = lit.get(ei)
    if (l > 0.01) edges.push(`<path d="${r.d}" fill="none" stroke="${T0.acc}" stroke-width="${n2(w + 0.9)}" stroke-opacity="${n2(0.45 * l)}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`)
  })

  // -- choreography (only while time flows)
  if (T != null) choreography(F, evs, fx, bodies)

  // -- nodes
  const halos = []
  F.pos.forEach(([x, y, r], i) => {
    const c = F.cols[i]
    if (spec.activeNodes.includes(i)) halos.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 3.2)}" fill="none" stroke="${T0.acc}" stroke-width="0.9" stroke-opacity="0.85"/>`)
    if (F.hasHub && i === F.hubIdx && T != null && spec.state === 'running') {
      const k = Math.max(1, Math.round((th.motion?.pulse ?? 6) / 2))
      const b = 0.5 + 0.5 * Math.sin(TAU * k * (T / L))
      halos.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 1.5 + 1.6 * b * F.energy)}" fill="${c}" fill-opacity="${n2(0.08 + 0.1 * b * F.energy)}"/>`)
    }
    bodies.push(`<g class="lk-el-node" data-node="${i}">${nodeBody(F, i, x, y, r, c)}</g>`)
  })
  const orbs = []
  if (o.showOrbits && meta.id !== 'unknown') orbits(F, eff, orbs)
  // a hub that opts into an orb hosts it, only at stage scale
  if (stage && spec.orb && meta.hub != null && o.orbAdapter && typeof o.orbAdapter.marks === 'function') {
    const [x, y, r] = F.pos[meta.hub]
    try { bodies.push(o.orbAdapter.marks(spec.state === 'running' ? 'thinking' : 'idle', still ? 0 : tt, { cx: x, cy: y, size: r * 2.1, theme: th, reduce: still })) } catch {}
  }
  if (labels) {
    F.pos.forEach(([x, y, r], i) => {
      const text = spec.nodes[i]?.label
      if (!text) return
      const below = meta.id === 'craid' && (i === 2 || i === 5) ? -1 : 1
      const ly = below > 0 ? y + r + sk.label + 1.4 : y - r - 2.4
      top.push(label(F, x, Math.min(H - 2, ly), text, sk.muted))
    })
  }

  // -- runtime state furniture
  const marks = stateMarks(F, tt, labels && !o.showStatusBadge)
  if (o.showStatusBadge) top.push(badge(F))

  const dim = spec.state === 'stale' ? 0.55 : spec.state === 'blocked' ? 0.72 : spec.state === 'paused' ? 0.9 : 1
  const w = fluid ? '' : ` width="${px}" height="${Math.round((px * H) / W)}"`
  const title = `${spec.label} (${meta.symbol} ${meta.number}): ${stateLabel(spec.state)}`
  return `<svg class="lk-el-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"${w} role="img" aria-label="${esc(title)}" data-element="${meta.id}" data-state="${spec.state}" data-family="${meta.family}" data-status="${meta.tier}" data-provider="${spec.provider}" data-effort="${spec.effort}"${reduce ? ' data-reduced="true"' : ''}>` +
    `<title>${esc(title)}</title>` +
    `<g class="lk-el-back">${back.join('')}</g>` +
    `<g class="lk-el-graph" opacity="${n2(dim)}"><g class="lk-el-edges">${edges.join('')}</g><g class="lk-el-orbits">${orbs.join('')}</g><g class="lk-el-fx">${fx.join('')}</g>${halos.join('')}<g class="lk-el-nodes">${bodies.join('')}</g></g>` +
    `<g class="lk-el-top">${top.join('')}</g>${marks}</svg>`
}

function edgeIndex(g, a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') return -1
  return g.edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a))
}

const stateLabel = s => AODL_VISUAL.runtimeStates[s]?.label ?? 'Unspecified'

function choreography(F, evs, fx, bodies) {
  const { T, T0, meta } = F
  for (const ev of evs) {
    if (ev.type === 'packet') {
      const k = phase(ev, T)
      const c = toneOf(F, ev.tone, typeof ev.a === 'number' ? ev.a : 0)
      if (k != null) {
        const bend = ev.edge != null ? BENDS[meta.id]?.[ev.edge] ?? 0 : ev.bend ?? 0
        const r = route(F, ev.a, ev.b, bend)
        if (ev.beam) {
          const e = r.at(eo(k))
          const s = r.at(0)
          fx.push(`<line x1="${n(s.x)}" y1="${n(s.y)}" x2="${n(e.x)}" y2="${n(e.y)}" stroke="${c}" stroke-width="${n2(2.6 * (1 - 0.4 * k))}" stroke-linecap="round" stroke-opacity="${n2(0.18)}"/>` +
            `<line x1="${n(s.x)}" y1="${n(s.y)}" x2="${n(e.x)}" y2="${n(e.y)}" stroke="${c}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="${n2(0.95 - 0.3 * k)}"/>`)
          fx.push(head(F, e.x, e.y, c, 1, false))
        } else if (ev.half) {
          const u = k * 0.55
          const p = r.at(u)
          fx.push(`<circle cx="${n(p.x)}" cy="${n(p.y)}" r="1.1" fill="${c}" fill-opacity="${n2(0.75 * (1 - k))}"/>`)
        } else {
          if (ev.read) fx.push(`<path d="${r.d}" fill="none" stroke="${c}" stroke-width="0.7" stroke-dasharray="1.2 1.8" stroke-opacity="${n2(0.6 * Math.sin(Math.PI * k))}"/>`)
          fx.push(packet(F, r, k, ev.d, c, ev.small, ev.tone === 'muted' ? 0.6 : 1))
        }
      }
      if (ev.arrive !== false && typeof ev.b === 'number') {
        const rk = phase({ s: mod(ev.s + ev.d, L) }, T, 0.5 + (F.th.motion?.ease ?? 0.44))
        if (rk != null) {
          const [x, y, r] = F.pos[ev.b]
          const kind = meta.graph.kinds?.[ev.b]
          fx.push(ripple(F, x, y, r, rk, c, { slate: kind === 'memory' || ev.slate, soft: ev.small }))
        }
      }
      continue
    }
    if (ev.type === 'ring') {
      const k = phase(ev, T)
      if (k == null) continue
      const [x, y, r] = F.pos[ev.node]
      fx.push(ripple(F, x, y, r, k, toneOf(F, ev.tone, ev.node), ev))
      continue
    }
    if (ev.type === 'work') {
      const k = phase(ev, T)
      if (k == null) continue
      const [x, y, r] = F.pos[ev.node]
      const rr = r + 2.6
      const len = TAU * rr
      fx.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(rr)}" fill="none" stroke="${toneOf(F, ev.tone, ev.node)}" stroke-width="1" stroke-linecap="round" stroke-dasharray="${n2(len * k)} ${n2(len)}" transform="rotate(-90 ${n(x)} ${n(y)})" stroke-opacity="0.9"/>`)
      continue
    }
    if (ev.type === 'spin') {
      const k = phase(ev, T)
      if (k == null) continue
      const [x, y, r] = F.pos[ev.node]
      const rr = r + 4.2
      const c = toneOf(F, ev.tone, ev.node)
      const env = Math.min(1, k * 6, (1 - k) * 6)
      const at = u => ({ x: x + rr * Math.cos(-Math.PI / 2 + TAU * ev.revs * u), y: y + rr * Math.sin(-Math.PI / 2 + TAU * ev.revs * u) })
      fx.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(rr)}" fill="none" stroke="${c}" stroke-width="0.5" stroke-opacity="${n2(0.3 * env)}" stroke-dasharray="1 2.2"/>`)
      fx.push(packet(F, { at }, k, ev.d / ev.revs, c, true, env))
      continue
    }
    if (ev.type === 'alarm') {
      const k = phase(ev, T)
      if (k == null) continue
      const [x, y, r] = F.pos[ev.node]
      const blink = 0.5 + 0.5 * Math.cos(TAU * 3 * k)
      fx.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r + 2.4)}" fill="${T0.warn}" fill-opacity="${n2(0.12 + 0.18 * blink)}" stroke="${T0.warn}" stroke-width="0.9" stroke-opacity="${n2(0.5 + 0.4 * blink)}"/>`)
      continue
    }
  }
}

/** Effort orbits (AODL `effort`: orbit count + energy): tilted rings with one electron each around the hub. */
function orbits(F, eff, out) {
  const { spec, meta, T, sk } = F
  const targets = spec.activeNodes.length ? spec.activeNodes : [meta.hub ?? 0]
  const c = sk.light ? mix(eff.accent, sk.fg, 0.4) : eff.accent
  for (const i of targets) {
    const [x, y, r] = F.pos[i]
    for (let j = 0; j < eff.orbits; j++) {
      const rx = r + 3.4 + j * 2.4
      const ry = rx * 0.42
      const rot = 18 + j * 47
      out.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" transform="rotate(${rot} ${n(x)} ${n(y)})" fill="none" stroke="${c}" stroke-width="0.5" stroke-opacity="${n2(0.28 + 0.2 * eff.energy)}"/>`)
      const a = T == null ? 0.6 + j * 1.9 : (j % 2 ? -1 : 1) * TAU * (j + 1) * (T / L) + j * 1.9
      const ex = rx * Math.cos(a)
      const ey = ry * Math.sin(a)
      const rr = (rot * Math.PI) / 180
      out.push(`<circle cx="${n(x + ex * Math.cos(rr) - ey * Math.sin(rr))}" cy="${n(y + ex * Math.sin(rr) + ey * Math.cos(rr))}" r="${n(0.8 + 0.7 * eff.energy)}" fill="${c}"/>`)
    }
  }
}

/** Envelopes and centre furniture: council ring, supervisor sweep, slate, auction, cluster zones, C(RAID) phases, unknown. */
function envelopes(F, evs, back, top, labels) {
  const { meta, T, T0, sk, spec } = F
  const g = meta.graph
  const id = meta.id
  if (id === 'unknown') {
    const r = 24
    const hex = [0, 1, 2, 3, 4, 5].map(i => `${i ? 'L' : 'M'}${n(CX + r * Math.cos((Math.PI / 3) * i + Math.PI / 6))} ${n(CY + r * Math.sin((Math.PI / 3) * i + Math.PI / 6))}`).join('') + 'Z'
    back.push(`<path d="${hex}" fill="${T0.muted}" fill-opacity="0.05" stroke="${T0.muted}" stroke-width="0.9" stroke-dasharray="2.4 2.4"/>`)
    top.push(label(F, CX, CY + 5, '?', T0.muted, 15, 'middle', 600))
    if (labels) top.push(label(F, CX, CY + r + 10, 'topology not declared', T0.muted))
    return
  }
  if (id === 'council') {
    const [hx0, hy0] = g.nodes[0]
    const rr = Math.hypot(g.nodes[1][0] - hx0, g.nodes[1][1] - hy0)
    const lock = evs.find(e => e.type === 'lock')
    let k = 0
    if (T != null && lock) {
      const inLock = T >= lock.s && T < lock.end
      k = inLock ? Math.min(1, (T - lock.s) / 0.5, (lock.end - T) / 0.6 + 0) : 0
      if (inLock) {
        const pk = clamp01((T - lock.s) / 1.2)
        back.push(`<circle cx="${n(hx0)}" cy="${n(hy0)}" r="${n(rr + 3 + 7 * eo(pk))}" fill="none" stroke="${T0.ok}" stroke-width="${n2(1.6 * (1 - pk))}" stroke-opacity="${n2(0.8 * (1 - pk))}"/>`)
      }
    }
    back.push(`<circle cx="${n(hx0)}" cy="${n(hy0)}" r="${n(rr)}" fill="none" stroke="${k > 0 ? T0.ok : T0.acc}" stroke-width="${n2(0.8 + 0.6 * k)}" stroke-opacity="${n2(0.32 + 0.5 * k)}"${k > 0.5 ? '' : ' stroke-dasharray="2.2 2.6"'}/>`)
    if (labels) top.push(label(F, hx0 + rr + 2, hy0 - rr + 4, k > 0 ? 'quorum locked' : 'fan-in: quorum', k > 0 ? T0.ok : T0.muted, F.sk.label, 'start'))
    return
  }
  if (id === 'supervisor') {
    const [hx0, hy0] = g.nodes[0]
    const rr = Math.max(...g.nodes.slice(1).map(([x, y]) => Math.hypot(x - hx0, y - hy0))) + 6
    back.push(`<circle cx="${n(hx0)}" cy="${n(hy0)}" r="${n(rr)}" fill="none" stroke="${T0.info}" stroke-width="0.6" stroke-opacity="0.35" stroke-dasharray="1.2 2.4"/>`)
    if (T != null) {
      const a = -Math.PI / 2 + TAU * (T / L)
      for (let i = 6; i >= 0; i--) {
        const ai = a - i * 0.07
        back.push(`<line x1="${n(hx0)}" y1="${n(hy0)}" x2="${n(hx0 + rr * Math.cos(ai))}" y2="${n(hy0 + rr * Math.sin(ai))}" stroke="${T0.info}" stroke-width="${i ? 1.6 : 0.8}" stroke-opacity="${n2(i ? 0.06 * (1 - i / 7) : 0.6)}" stroke-linecap="round"/>`)
      }
    }
    if (labels) top.push(label(F, hx0, hy0 + rr + 6 > H - 2 ? H - 2 : hy0 + rr + 6, 'observe · intervene on exception', T0.muted))
    return
  }
  if (id === 'blackboard') {
    const slate = evs.find(e => e.type === 'slate')
    const [x, y, r] = g.nodes[6]
    const lines = T == null ? 2 : slate.writes.filter(w => T >= w).length
    const fade = T == null ? 1 : T >= slate.wipe ? 1 - clamp01((T - slate.wipe) / 0.4) : 1
    for (let i = 0; i < 3; i++) {
      const on = i < lines
      const ly = y - r * 0.5 + i * r * 0.5
      const lw = r * (1.4 + 0.6 * hash(i + 3))
      top.push(`<line x1="${n(x - r * 0.95)}" y1="${n(ly)}" x2="${n(x - r * 0.95 + lw)}" y2="${n(ly)}" stroke="${on ? T0.fg : T0.muted}" stroke-width="0.8" stroke-linecap="round" stroke-opacity="${n2(on ? 0.85 * fade : 0.25)}"/>`)
    }
    return
  }
  if (id === 'marketplace') {
    const [x, y, r] = g.nodes[6]
    const ex = Math.max(...g.nodes.slice(0, 6).map(([a]) => Math.abs(a - x))) + 9
    const ey = Math.max(...g.nodes.slice(0, 6).map(([, b]) => Math.abs(b - y))) + 8
    back.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(ex)}" ry="${n(ey)}" fill="none" stroke="${T0.acc}" stroke-width="0.6" stroke-opacity="0.3" stroke-dasharray="3 3"/>`)
    if (T != null) {
      for (const ev of evs) {
        if (ev.type === 'wave') {
          const k = phase(ev, T)
          if (k != null) back.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r + (ex - r) * eo(k))}" ry="${n(r + (ey - r) * eo(k))}" fill="none" stroke="${T0.acc}" stroke-width="${n2(1.4 * (1 - k) + 0.3)}" stroke-opacity="${n2(0.75 * (1 - k))}"/>`)
        }
        if (ev.type === 'settle') {
          const k = phase(ev, T)
          if (k != null) top.push(glyphShape('diamond', x, y, r + 2 + 5 * eo(k), `fill="none" stroke="${T0.muted}" stroke-width="0.9" stroke-dasharray="1.6 1.8" stroke-opacity="${n2(0.9 * (1 - k))}"`))
        }
      }
    }
    if (labels) {
      const ph = evs.find(e => e.type === 'phases')
      const names = meta.hotl.auction?.phases ?? []
      let i = 0
      if (T != null) for (let j = 0; j < ph.at.length; j++) if (T >= ph.at[j]) i = j
      const word = T == null ? 'auction' : names[i] ?? ''
      top.push(label(F, 5, 8.6, T == null ? 'auction phases' : `phase: ${word}${word === 'settle' ? ' (payment unsupported)' : ''}`, word === 'settle' ? T0.muted : T0.acc, F.sk.label, 'start', 600))
    }
    return
  }
  if (id === 'cluster') {
    for (const [gi, grp] of [[0, [0, 1, 2]], [1, [3, 4, 5]], [2, [6, 7, 8]]]) {
      const pts = grp.map(i => g.nodes[i])
      const cx = pts.reduce((s, p) => s + p[0], 0) / 3
      const cy = pts.reduce((s, p) => s + p[1], 0) / 3
      const pad = Math.max(...pts.map(p => p[2])) + 4.2
      const c = F.cols[grp[0]]
      const tri = `M${pts.map(p => `${n(p[0])} ${n(p[1])}`).join('L')}Z`
      back.push(`<path d="${tri}" fill="${c}" fill-opacity="0.1" stroke="${c}" stroke-opacity="0.1" stroke-width="${n2(pad * 2)}" stroke-linejoin="round"/>`)
      if (labels) top.push(gi === 2 ? label(F, cx + 31, cy + 1.5, 'group C', sk.muted) : label(F, cx, Math.min(...pts.map(p => p[1])) - pad - 1.2, `group ${'ABC'[gi]}`, sk.muted))
    }
    return
  }
  if (id === 'craid') {
    const ph = evs.find(e => e.type === 'phases')
    let cur = -1
    if (T != null) for (let j = 0; j < ph.at.length; j++) if (T >= ph.at[j]) cur = j
    g.phases.forEach((p, j) => {
      const [x] = g.nodes[p.node]
      const on = cur === j
      top.push(label(F, x, 11, p.key, on ? T0.acc : T0.muted, on ? 7.4 : 6.4, 'middle', 700))
      if (labels) top.push(label(F, x, 17.5, p.label, on ? T0.acc : T0.muted, 4))
    })
    const on = cur === 4
    if (labels) top.push(label(F, 90, 101, 'C · observation (never dependency)', on ? T0.info : T0.muted, 4.2))
    else top.push(label(F, 90, 99, 'C', on ? T0.info : T0.muted, 5.6, 'middle', 700))
    return
  }
  if (id === 'swarm' || id === 'hybrid') {
    // not inferred: the decoder stays dashed; draw the declared bound the IR would need
    back.push(`<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="9" fill="none" stroke="${T0.warn}" stroke-width="0.7" stroke-opacity="0.45" stroke-dasharray="3 3"/>`)
    if (labels) top.push(label(F, W - 9, H - 8, id === 'swarm' ? 'not inferred · needs bounded spawn' : 'not inferred · needs explicit kinds', T0.warn, 4.2, 'end'))
    return
  }
  if (id === 'solo' && labels) {
    top.push(label(F, 20, 64, 'task', T0.muted), label(F, 140, 64, 'result', T0.muted))
  }
  if (id === 'solo') {
    back.push(`<circle cx="20" cy="54" r="1.6" fill="none" stroke="${T0.muted}" stroke-width="0.6" stroke-opacity="0.6"/><circle cx="140" cy="54" r="1.6" fill="none" stroke="${T0.muted}" stroke-width="0.6" stroke-opacity="0.6"/>`)
    back.push(`<path d="M24 54H${n(80 - g.nodes[0][2] - 2)}M${n(80 + g.nodes[0][2] + 2)} 54H136" stroke="${sk.edge}" stroke-width="${n2(sk.edgeW)}" stroke-opacity="0.45" stroke-dasharray="1.4 2.4"/>`)
  }
  if (id === 'pipeline' && labels) top.push(label(F, CX, 92, 'retry loops back on a failed check', T0.muted))
  if (id === 'hierarchy' && labels) top.push(label(F, CX, 104, 'delegate down · roll up', T0.muted))
}

/** Runtime-state marks (AODL runtimeStates markers): hollow / pause / expired / contain. */
function stateMarks(F, t, words) {
  const { state, T0, sk } = F
  const x = W - 10
  const y = 9
  if (state === 'paused') return `<g class="lk-el-mark" data-mark="pause"><rect x="${n(x - 2.6)}" y="${n(y - 3)}" width="1.7" height="6" rx="0.5" fill="${T0.muted}"/><rect x="${n(x + 0.9)}" y="${n(y - 3)}" width="1.7" height="6" rx="0.5" fill="${T0.muted}"/></g>`
  if (state === 'stale') return `<g class="lk-el-mark" data-mark="expired"><circle cx="${x}" cy="${y}" r="3.4" fill="none" stroke="${T0.muted}" stroke-width="0.8" stroke-dasharray="1.2 1.2"/><path d="M${x} ${n(y - 1.8)}V${y}H${n(x + 1.6)}" fill="none" stroke="${T0.muted}" stroke-width="0.7"/></g>`
  if (state === 'claimed') return `<g class="lk-el-mark" data-mark="hollow"><circle cx="${x}" cy="${y}" r="3" fill="none" stroke="${T0.warn}" stroke-width="1"/></g>`
  if (state === 'blocked') {
    const p = F.reduce ? 0.5 : 0.5 - 0.5 * Math.cos((TAU * t) / (L / 2))
    return `<g class="lk-el-mark" data-mark="contain"><rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="10" fill="${T0.bad}" fill-opacity="${n2(0.03 + 0.04 * p)}" stroke="${T0.bad}" stroke-width="${n2(0.8 + 0.8 * p)}" stroke-opacity="${n2(0.35 + 0.45 * p)}"/>` +
      `<path d="M${n(x)} ${n(y - 3.4)}L${n(x + 3.4)} ${n(y + 2.6)}H${n(x - 3.4)}Z" fill="${T0.bad}"/><path d="M${n(x)} ${n(y - 1)}V${n(y + 0.9)}" stroke="${sk.bg}" stroke-width="0.8"/>` +
      (words ? label(F, x - 6, y + 2, 'blocked', T0.bad, 4.6, 'end', 600) : '') + '</g>'
  }
  if (state === 'unknown') return `<g class="lk-el-mark" data-mark="unknown"><circle cx="${x}" cy="${y}" r="3" fill="none" stroke="${T0.muted}" stroke-width="0.7" stroke-dasharray="1 1.2"/></g>`
  return ''
}

function badge(F) {
  const { state, T0 } = F
  const c = T0[STATE_TONE[state] ?? 'muted']
  return `<g class="lk-el-badge"><circle cx="8" cy="${H - 7.4}" r="1.8" fill="${c}"/>${label(F, 12, H - 5.6, stateLabel(state).toLowerCase(), c, 4.8, 'start', 600)}</g>`
}

// -------------------------------------------------------------------------------------------- the card

const TIER_WORD = { expressible: 'expressible', 'named-hybrid': 'named hybrid', 'not-inferred': 'not inferred', unspecified: 'unspecified' }
const NEEDS = {
  'policies.dynamic.allowed': 'dynamic spawn', 'finite maxChildren': 'bounded spawn', 'finite maxDepth': 'bounded spawn',
  'reserved budget': 'reserved budget', 'explicit policies.kinds listing every active pattern': 'explicit kinds'
}

function tierTone(th, sk, tier) {
  if (tier === 'expressible') return hx(th.ok, sk.fg)
  if (tier === 'named-hybrid') return hx(th.lock, sk.fg)
  if (tier === 'not-inferred') return hx(th.warn, sk.fg)
  return sk.muted
}

/** The words under an element: HOTL kinds, fan-in, and the fail-closed notes (needs / payment). */
export function elementPills(meta) {
  const out = []
  if (meta.notInferred) {
    for (const need of [...new Set(meta.hotl.requires.map(r => NEEDS[r] ?? r))]) out.push({ kind: 'needs', text: `needs ${need}` })
    return out
  }
  if (meta.id === 'unknown') return [{ kind: 'needs', text: 'no class invented' }]
  for (const k of meta.hotl.kinds) out.push({ kind: 'kind', text: k })
  if (meta.hotl.fanIn) out.push({ kind: 'fanin', text: `fan-in ${meta.hotl.fanIn}` })
  if (meta.payment === 'unsupported') out.push({ kind: 'needs', text: 'payment unsupported' })
  return out
}

/**
 * A periodic-table tile: number, symbol and HOTL status on top, the live stage in the middle, the name,
 * one line, HOTL pills and the runtime state below. Pure HTML; `opts` as renderElement plus `root`
 * (default true: the tile carries .lk-root and the theme), `selected`, `interactive` (focusable button).
 */
export function renderElementCard(specOrId, t = 0, o = {}) {
  const spec = normalizeElement(specOrId)
  const meta = spec.meta
  const th = theme(o.theme)
  const sk = skin(th)
  const T0 = tones(th, sk, meta)
  const tier = meta.tier
  const stTone = T0[STATE_TONE[spec.state] ?? 'muted']
  const root = o.root !== false
  const cls = `${root ? 'lk-root ' : ''}lk-el-card`
  const attrs = [
    `class="${cls}"`,
    root ? `data-lk-theme="${esc(th.name)}"` : '',
    `data-element="${meta.id}"`, `data-family="${meta.family}"`, `data-status="${tier}"`, `data-state="${spec.state}"`,
    o.selected ? 'data-selected="true"' : '',
    o.interactive ? `role="button" tabindex="0" aria-pressed="${o.selected ? 'true' : 'false'}"` : '',
    `style="--lk-el-accent:${T0.acc};--lk-el-status:${tierTone(th, sk, tier)};--lk-el-state:${stTone}"`
  ].filter(Boolean).join(' ')
  const svg = renderElement(spec, t, { ...o, size: o.stageSize ?? null, showStatusBadge: false, labels: Boolean(o.labels) })
  const pills = elementPills(meta).map(p => `<span class="lk-el-pill" data-kind="${p.kind}">${esc(p.text)}</span>`).join('')
  return `<article ${attrs}>` +
    `<header class="lk-el-head"><span class="lk-el-z">${meta.number}</span><span class="lk-el-sym">${esc(meta.symbol)}</span>` +
    `<span class="lk-el-status" data-status="${tier}"><i></i>${TIER_WORD[tier] ?? tier}</span></header>` +
    `<div class="lk-el-stage">${svg}</div>` +
    `<footer class="lk-el-foot"><h3 class="lk-el-name">${esc(spec.label)}</h3><p class="lk-el-desc">${esc(meta.description)}</p>` +
    `<div class="lk-el-pills">${pills}</div>` +
    `<span class="lk-el-state" data-state="${spec.state}"><i></i>${esc(stateLabel(spec.state))}</span></footer></article>`
}

// ------------------------------------------------------------------------------------------- the table

/**
 * The Periodic Table of Orchestration Elements: the four families (and, with `includeUnknown`, the 00
 * fail-closed tile). `listOrOpts` is a list of ids / specs to show, or the options. Options: as the card
 * plus `state`, `provider`, `effort` (applied to every tile unless the spec sets its own), `selected` (id).
 */
export function renderElementsTable(listOrOpts, t = 0, opts = {}) {
  const list = Array.isArray(listOrOpts) ? listOrOpts : null
  const o = list ? opts : { ...(listOrOpts ?? {}), ...opts }
  const th = theme(o.theme)
  const defaults = {}
  for (const k of ['state', 'provider', 'effort']) if (o[k] != null) defaults[k] = o[k]
  const specs = (list ?? ELEMENT_FAMILIES.flatMap(f => f.ids)).map(x => ({ ...defaults, ...(typeof x === 'string' ? { id: x } : x) }))
  if (!list && o.includeUnknown) specs.push({ ...defaults, id: 'unknown' })
  const byFam = new Map()
  for (const s of specs) {
    const fam = elementMeta(s.id).family
    if (!byFam.has(fam)) byFam.set(fam, [])
    byFam.get(fam).push(s)
  }
  const fams = [...ELEMENT_FAMILIES, { id: 'unknown', label: 'Fail closed', blurb: 'Undeclared topology: the decoder stays dashed.' }]
  const cardOpts = { ...o, theme: th, root: false }
  const blocks = fams.filter(f => byFam.has(f.id)).map(f =>
    `<section class="lk-el-family" data-family="${f.id}"><header class="lk-el-fam-head"><h2>${esc(f.label)}</h2><p>${esc(f.blurb)}</p></header>` +
    `<div class="lk-el-grid">${byFam.get(f.id).map(s => renderElementCard(s, t, { ...cardOpts, selected: o.selected != null && elementMeta(s.id).id === o.selected })).join('')}</div></section>`)
  return `<div class="lk-root lk-el-table" data-lk-theme="${esc(th.name)}">${blocks.join('')}</div>`
}

export { ELEMENTS }
