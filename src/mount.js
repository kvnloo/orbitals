// Thin DOM mounting. Each mount runs one rAF loop (capped at `fps`), pauses while the tab is hidden,
// respects prefers-reduced-motion (one still frame per change, no loop), and pauses the orbit while the
// pointer is over it. Data comes in through update(blackboardJson); the store keeps the reads it was
// given, stamped on the mount's own clock, and builds the same view a scripted scenario does
// (script.buildView): spin-up, state-change, rebind and retire times, the feed history and the events.
import { fxFromReads } from './fx.js'
import { orbAdapter, renderVoiceOrb } from './orb.js'
import { renderLaneOrbit } from './orbit.js'
import { panelParts } from './panel.js'
import { PHONE_MAX, PHONE_SKELETON, phoneParts } from './phone.js'
import { n2 } from './math.js'
import { renderLaneRail } from './rail.js'
import { renderBlackboardFeed } from './feedView.js'
import { buildView } from './script.js'
import { renderElement, renderElementCard } from './elementView.js'
import { theme } from './themes.js'

const KEEP = 400 // reads kept for history

/**
 * A store that folds successive reads into a renderable view, stamping event times on `clock()`.
 * Pure apart from the clock you pass, so tests and films can drive it with a fake clock.
 */
export function createLanesStore({ config = [], clock = () => 0 } = {}) {
  let cfg = config
  let call = { state: 'idle', at: 0, prev: null }
  let explicit = false
  let reads = []
  let fx = []
  let view = { call, lanes: [], epoch: 0, feed: { epoch: 0, items: [], bumps: [] }, fx: [] }

  function derive() {
    const now = clock()
    // Lanes a host did not configure spin up when first seen: stamp `since` from the first read.
    const v = buildView(reads, cfg, now, { call, fx })
    const autoState = v.lanes.some(l => l.state === 'thinking') ? 'thinking' : 'idle'
    if (!explicit && call.state !== autoState) call = { ...call, prev: call.state, at: now, state: autoState }
    v.call = call
    return v
  }

  return {
    /** Feed one Blackboard.read() JSON (or z0live lane status). `config` optionally replaces the lane list. */
    update(json, nextConfig) {
      if (nextConfig) cfg = nextConfig
      if (json) {
        const at = clock()
        const prev = reads.length ? reads[reads.length - 1].read : null
        fx.push(...fxFromReads(prev, json, at))
        reads.push({ at, read: json })
        if (reads.length > KEEP) reads = reads.slice(-KEEP)
        if (fx.length > KEEP) fx = fx.slice(-KEEP)
      }
      view = derive()
      return view
    },
    /** Set the voice's state (idle / listening / thinking / answered / verified / corrected / barge-in / council ...). */
    setCall(state, extra = {}) {
      explicit = state != null
      const now = clock()
      const next = state ?? 'idle'
      call = { ...call, ...extra, ...(next !== call.state ? { prev: call.state, at: now } : {}), state: next }
      if (extra.said !== undefined) call.saidAt = extra.saidAt ?? now
      if (extra.heard !== undefined) call.heardAt = extra.heardAt ?? now
      view = derive()
      return view
    },
    get view() { return view }
  }
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The loop behind every mount: draws `draw(t, orbitT, reduce)` each frame, or once when still.
 * @returns {{start():void, stop():void, frame():void, seek(t:number):void, clock():number, destroy():void, hover(el:Element):void}}
 */
export function createLoop(draw, { fps = 30, reduce = 'auto', now = () => performance.now() / 1000 } = {}) {
  const t0 = now()
  let raf = 0
  let lastDraw = -1
  let seekT = null
  let pauseAt = null
  let pausedFor = 0
  const isReduced = () => (reduce === 'auto' ? reducedMotion() : Boolean(reduce))
  const clock = () => (seekT ?? now() - t0)
  const orbitClock = () => (pauseAt != null ? pauseAt : clock() - pausedFor)
  const frame = () => draw(clock(), orbitClock(), isReduced())
  const tick = () => {
    raf = 0
    if (typeof document !== 'undefined' && document.hidden) return
    const t = clock()
    if (t - lastDraw >= 1 / fps - 0.002) {
      lastDraw = t
      frame()
    }
    if (!isReduced() && seekT == null) raf = requestAnimationFrame(tick)
  }
  const start = () => { if (!raf) raf = requestAnimationFrame(tick) }
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0 }
  const onVis = () => { if (!document.hidden) start() }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis)
  const cleanups = []
  return {
    start, stop, frame, clock,
    /** Freeze at t (frame-exact capture); seek(null) resumes the live clock. */
    seek(t) {
      seekT = t
      pauseAt = null
      pausedFor = 0
      if (t == null) start()
      else { stop(); frame() }
    },
    /** Pause the planets while the pointer is over `el` (the voice orb keeps moving). */
    hover(el) {
      const enter = () => { if (pauseAt == null) pauseAt = orbitClock() }
      const leave = () => { if (pauseAt != null) { pausedFor = clock() - pauseAt; pauseAt = null } }
      el.addEventListener('pointerenter', enter)
      el.addEventListener('pointerleave', leave)
      cleanups.push(() => { el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave) })
    },
    paused: () => pauseAt != null,
    kick() { isReduced() || seekT != null ? frame() : start() },
    destroy() {
      stop()
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis)
      cleanups.forEach(f => f())
    }
  }
}

const setHtml = (el, html, cache, k) => {
  if (cache[k] === html) return
  cache[k] = html
  el.innerHTML = html
}

/**
 * Board v2: point every in-flight backer dot at its lane's chip (phone) or rail swatch (desktop). The
 * renderer is a pure string and cannot know where the chip is, so it marks flying dots with data-from and
 * a fallback offset; this measures the real offset (chip centre minus the dot's resting centre) each draw.
 */
function placeFlights(el) {
  // Rects are in screen px; a host that scales the panel (the 1080p stage) needs them in the panel's own px.
  const sc = el.getBoundingClientRect().width / el.offsetWidth || 1
  for (const dot of el.querySelectorAll('.lk-cb-fly[data-from]')) {
    const id = CSS.escape(dot.dataset.from)
    const src = el.querySelector(`.lk-chips-host [data-lk-chip="${id}"] .lk-swatch, .lk-rail-host .lk-row[data-lane="${id}"] .lk-swatch`)
    if (!src) continue
    dot.style.transform = 'none'
    const d = dot.getBoundingClientRect()
    dot.style.transform = ''
    const s = src.getBoundingClientRect()
    dot.style.setProperty('--lk-fx', `${n2((s.left + s.width / 2 - (d.left + d.width / 2)) / sc)}px`)
    dot.style.setProperty('--lk-fy', `${n2((s.top + s.height / 2 - (d.top + d.height / 2)) / sc)}px`)
  }
}

const WIDE_SKELETON = '<div class="lk-grid"><div class="lk-stage"><div class="lk-orbit-host"></div><div class="lk-call-host"></div></div><div class="lk-rail-host"></div><div class="lk-feed-host"></div></div>'

/**
 * Mount a LanesPanel into `el`.
 * `layout`: 'auto' (default) picks the phone layout when the panel is narrower than PHONE_MAX (560 px)
 * and the wide one otherwise, re-checking on resize; 'phone' or 'wide' pins it.
 * @param {HTMLElement} el
 * `board`: 'v1' (default, the full blackboard feed) or 'v2' (the context board; the view needs .context,
 * a contextTimeline()). `dev`: on wide v2, start with the 'What the voice sees' panel open (default false:
 * closed; a click on its header toggles it).
 * @param {{theme?:string|object, config?:object[], size?:number, reduce?:'auto'|boolean, fps?:number, max?:number, orb?:string, layout?:'auto'|'phone'|'wide', phoneSize?:number, board?:'v1'|'v2', dev?:boolean}} [opts]
 * @returns {{update(json:object, config?:object[]):void, setCall(state:string, extra?:object):void, seek(t:number|null):void, render(view:object, t:number):void, sheet(open:boolean, focus?:string|null):void, readonly layout:string, readonly view:object, destroy():void}}
 */
export function mountLanesPanel(el, opts = {}) {
  const th = theme(opts.theme)
  el.classList.add('lk-root', 'lk-panel')
  el.dataset.lkTheme = th.name
  // Board v2 (the context board) is opt-in: board: 'v2'. v1 (the full blackboard feed) stays the default.
  const board = opts.board === 'v2' ? 'v2' : 'v1'
  el.dataset.lkBoard = board
  let devOpen = opts.dev === true
  const want = opts.layout ?? 'auto'
  const pick = () => (want === 'auto' ? ((el.clientWidth || el.getBoundingClientRect?.().width || 1e4) < PHONE_MAX ? 'phone' : 'wide') : want)
  let layout = null
  let cache = {}
  const host = k => el.querySelector(`.lk-${k}-host`)
  // Phone sheet state. Taps animate it on a real-time clock; a scripted view can carry its own `ui`
  // (on the scenario clock) so clips stay frame-exact.
  const ui = { sheet: false, at: null, focus: null }
  const uiNow = () => performance.now() / 1000
  let uiRaf = 0
  let fixed = null // a view supplied by render() (demo / film), else the store's
  let loop
  // Leave enough of the phone pane for the caption, newest finding and lane dock.
  let dims = { w: 390, h: 844 }
  const measure = () => { dims = { w: el.clientWidth || dims.w, h: el.clientHeight || dims.h } }
  const orbFit = () => Math.round(Math.max(164, Math.min(232, dims.w * 0.56, dims.h * 0.25)))
  function build() {
    measure()
    layout = pick()
    el.dataset.lkLayout = layout
    el.innerHTML = layout === 'phone' ? PHONE_SKELETON : WIDE_SKELETON
    cache = {}
    loop.hover(host('orbit'))
  }
  const store = createLanesStore({ config: opts.config, clock: () => loop.clock() })
  loop = createLoop((t, orbitT, reduce) => {
    const view = fixed ?? store.view
    const o = { theme: th, size: opts.size, reduce, orbitT, paused: loop.paused(), max: opts.max, orb: opts.orb, board, dev: devOpen }
    if (layout === 'phone') {
      const scripted = view?.ui
      const p = phoneParts(view, t, { ...o, phoneSize: opts.phoneSize ?? orbFit(), ui: scripted ?? ui, uiT: scripted ? t : uiNow() })
      setHtml(host('top'), p.top, cache, 'top')
      host('orbit').innerHTML = p.orbit
      setHtml(host('caption'), p.caption, cache, 'caption')
      setHtml(host('chips'), p.chips, cache, 'chips')
      const know = host('know')
      if (cache.know !== p.know) {
        // Keep the scroll container mounted while animated writes replace its rows.
        const list = know.querySelector('.lk-know-list')
        if (list && p.know.startsWith('<section class="lk-know"')) {
          const next = document.createElement('template')
          next.innerHTML = p.know
          know.querySelector('.lk-count').textContent = next.content.querySelector('.lk-count').textContent
          list.replaceChildren(...next.content.querySelector('.lk-know-list').childNodes)
          cache.know = p.know
        } else setHtml(know, p.know, cache, 'know')
      }
      const peek = el.querySelector('.lk-sheet-peek')
      setHtml(peek, p.peek, cache, 'peek')
      peek.setAttribute('aria-expanded', String(p.sheet > 0.5))
      setHtml(el.querySelector('.lk-sheet-body'), p.body, cache, 'body')
      el.style.setProperty('--lk-sheet', n2(p.sheet))
      el.querySelector('.lk-sheet').toggleAttribute('data-open', p.sheet > 0.5)
      if (board === 'v2') placeFlights(el)
      return
    }
    const parts = panelParts(view, t, o)
    host('orbit').innerHTML = parts.orbit
    setHtml(host('call'), parts.call, cache, 'call')
    setHtml(host('rail'), parts.rail, cache, 'rail')
    setHtml(host('feed'), parts.feed, cache, 'feed')
    if (board === 'v2') placeFlights(el)
  }, { fps: opts.fps, reduce: opts.reduce })
  build()
  /** Redraw every frame while the sheet animates (the main loop may be paused on a seek). */
  const animateUi = () => {
    if (uiRaf) cancelAnimationFrame(uiRaf)
    const until = uiNow() + (th.motion?.ease ?? 0.44) + 0.08
    const step = () => { loop.frame(); uiRaf = uiNow() < until ? requestAnimationFrame(step) : 0 }
    uiRaf = requestAnimationFrame(step)
  }
  function sheet(open, focus = null) {
    if (open !== ui.sheet) { ui.sheet = open; ui.at = uiNow() }
    // Closing keeps the focused lane so the content does not swap mid-slide.
    if (open) ui.focus = focus ?? null
    animateUi()
  }
  const onClick = e => {
    if (e.target.closest?.('[data-lk-dev]')) { devOpen = !devOpen; loop.frame(); return }
    if (layout !== 'phone') return
    const chip = e.target.closest?.('[data-lk-chip]')
    if (chip) { const id = chip.dataset.lkChip; ui.sheet && ui.focus === id ? sheet(false) : sheet(true, id); return }
    if (e.target.closest?.('[data-lk-sheet]')) { sheet(!ui.sheet); return }
    if (e.target.closest?.('[data-lk-scrim]')) sheet(false)
  }
  el.addEventListener('click', onClick)
  let ro = null
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => { if (pick() !== layout) build(); else measure(); loop.frame() })
    ro.observe(el)
  }
  loop.start()
  return {
    update(json, config) { fixed = null; store.update(json, config); loop.kick() },
    setCall(state, extra) { fixed = null; store.setCall(state, extra); loop.kick() },
    /** Draw an explicit view at t (scripted timelines, films). */
    render(view, t) { fixed = view; loop.seek(t) },
    seek: t => loop.seek(t),
    /** Phone layout: open or close the bottom sheet, optionally on one lane's detail. */
    sheet,
    get layout() { return layout },
    get view() { return fixed ?? store.view },
    destroy() { loop.destroy(); ro?.disconnect(); el.removeEventListener('click', onClick); if (uiRaf) cancelAnimationFrame(uiRaf); el.innerHTML = '' }
  }
}

/** Mount just the VoiceOrb. */
export function mountVoiceOrb(el, opts = {}) {
  const th = theme(opts.theme)
  const adapter = orbAdapter(opts.orb, th)
  el.classList.add('lk-root')
  el.dataset.lkTheme = th.name
  // A library that draws itself (canvas / WebGL) mounts natively; the layer only forwards state.
  if (typeof adapter.mount === 'function') return adapter.mount(el, { ...opts, theme: th })
  let state = opts.state ?? 'idle'
  let level = opts.level
  let prev = null
  let since = null
  let loop
  loop = createLoop((t, _o, reduce) => { el.innerHTML = renderVoiceOrb(state, t, { theme: th, size: opts.size, reduce, orb: opts.orb, prev, since, level }) }, opts)
  loop.start()
  return {
    setState(s) { if (s !== state) { prev = state; since = loop.clock(); state = s } loop.kick() },
    /** A host's smoothed 0..1 voice level (mic or playback); orbs that take one (jarvis-orb) liven with it. */
    setLevel(v) { level = Math.max(0, Math.min(1, Number(v) || 0)); loop.kick() },
    seek: t => loop.seek(t),
    destroy() { loop.destroy(); el.innerHTML = '' }
  }
}

/** Mount just the LaneOrbit; update() takes Blackboard.read() JSON. */
export function mountLaneOrbit(el, opts = {}) {
  let loop
  const store = createLanesStore({ config: opts.config, clock: () => loop.clock() })
  el.classList.add('lk-root')
  el.dataset.lkTheme = theme(opts.theme).name
  loop = createLoop((t, orbitT, reduce) => {
    el.innerHTML = renderLaneOrbit(store.view, t, { theme: opts.theme, size: opts.size, reduce, orbitT, paused: loop.paused() })
  }, opts)
  loop.hover(el)
  loop.start()
  return { update(json, config) { store.update(json, config); loop.kick() }, setCall(s, x) { store.setCall(s, x); loop.kick() }, seek: t => loop.seek(t), destroy() { loop.destroy(); el.innerHTML = '' } }
}

/** Mount just the LaneRail. */
export function mountLaneRail(el, opts = {}) {
  let loop
  const store = createLanesStore({ config: opts.config, clock: () => loop.clock() })
  const cache = {}
  el.classList.add('lk-root')
  el.dataset.lkTheme = theme(opts.theme).name
  loop = createLoop((t, _o, reduce) => setHtml(el, renderLaneRail(store.view, t, { theme: opts.theme, reduce }), cache, 'r'), { ...opts, fps: opts.fps ?? 20 })
  loop.start()
  return { update(json, config) { store.update(json, config); loop.kick() }, seek: t => loop.seek(t), destroy() { loop.destroy(); el.innerHTML = '' } }
}

/** Mount just the BlackboardFeed. */
export function mountBlackboardFeed(el, opts = {}) {
  let loop
  const store = createLanesStore({ config: opts.config, clock: () => loop.clock() })
  const cache = {}
  el.classList.add('lk-root')
  el.dataset.lkTheme = theme(opts.theme).name
  loop = createLoop((t, _o, reduce) => setHtml(el, renderBlackboardFeed(store.view.feed, t, { theme: opts.theme, reduce, lanes: store.view.lanes, max: opts.max }), cache, 'f'), { ...opts, fps: opts.fps ?? 20 })
  loop.start()
  return { update(json, config) { store.update(json, config); loop.kick() }, seek: t => loop.seek(t), destroy() { loop.destroy(); el.innerHTML = '' } }
}

/**
 * The loop behind mountElement / mountElementCard: one pure render per frame (skipped when the markup is
 * unchanged, so still states cost nothing), hover pauses the choreography, reduced motion draws one frame.
 */
function mountElementWith(render, el, opts) {
  let th = theme(opts.theme)
  let spec = opts.spec ?? opts.element ?? opts.id ?? 'unknown'
  let state = opts.state ?? null
  const cache = {}
  const asObj = s => (typeof s === 'string' ? { id: s } : s && typeof s === 'object' ? s : { id: 'unknown' })
  const current = () => (state ? { ...asObj(spec), state } : spec)
  el.classList.add('lk-root')
  el.dataset.lkTheme = th.name
  let loop
  loop = createLoop((t, orbitT, reduce) => {
    setHtml(el, render(current(), orbitT, { ...opts, theme: th, reduce, root: false, size: opts.size ?? null }), cache, 'el')
  }, opts)
  if (opts.hover !== false && typeof el.addEventListener === 'function') loop.hover(el)
  loop.start()
  return {
    /** Replace the element spec (an id or `{ id, state, provider, effort, nodes, ... }`). */
    update(next) { if (next != null) { spec = next; if (typeof next === 'object' && next.state) state = next.state } loop.kick() },
    /** Set the observed runtime state: running / claimed / paused / stale / blocked. */
    setState(s) { state = s ?? null; loop.kick() },
    setTheme(name) { th = theme(name); el.dataset.lkTheme = th.name; loop.kick() },
    seek: t => loop.seek(t),
    get spec() { return current() },
    destroy() { loop.destroy(); el.innerHTML = '' }
  }
}

/** Mount a live Orchestration Element stage (renderElement) into `el`. */
export function mountElement(el, opts = {}) { return mountElementWith(renderElement, el, opts) }

/** Mount a live periodic-table tile (renderElementCard) into `el`. */
export function mountElementCard(el, opts = {}) { return mountElementWith(renderElementCard, el, opts) }
