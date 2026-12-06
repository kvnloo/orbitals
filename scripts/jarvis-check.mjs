// Browser check for the jarvis-orb adapter's WebGL build (the unit tests cover the maths and the vector build in node):
//   - the three.js scene (TheStack-ai/jarvis-orb's shader + bloom) is live and draws a lit orb for every state
//     (not blank, an opaque body, transparent corners)
//   - each of the orb's reactions shows in pixels: absorb (particles outside the body), pulse (redder), flash
//     (bigger, cyan), violet shift (bluer-red mix), compact (smaller), split (sub-orbs outside the body)
//   - frame-exact: the same (state, t, fx) gives the same bytes, in any order of asking, across reactions
//   - t moves the orb (the noise is driven by t); reduced motion holds still
//   - the demo and the 1080p film stage with ?orb=jarvis seek to identical pixels twice, with no page errors
// Usage: node scripts/jarvis-check.mjs [outDir]   (env CHROMIUM=/path/to/chrome overrides the browser)
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './serve.mjs'

const out = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'shots-jarvis'
mkdirSync(out, { recursive: true })
const server = await serve(0)
const base = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) })
let passed = 0
let failed = 0
const check = (ok, msg) => { if (!ok) { console.log(`FAIL ${msg}`); failed++ } else passed++ }
const sha = b => createHash('sha256').update(b).digest('hex').slice(0, 12)
const STATES = ['idle', 'listening', 'thinking', 'speaking', 'answered', 'verified', 'barge-in', 'error']

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(`${base}/demo/?capture&orb=jarvis`)
  await page.waitForFunction(() => window.__lanesKit && window.__jarvisOrb)
  check(await page.evaluate(() => window.__jarvisOrb.jarvisRenderer()) === 'webgl', 'the three.js scene is live (WebGL available)')

  // Everything below runs in the page, on the real adapter and theme.
  const report = await page.evaluate(async STATES => {
    const { THEMES } = await import('/dist/orbitals.js')
    const { jarvisOrbAdapter: ad, setJarvisRenderer } = window.__jarvisOrb
    const th = THEMES.jarvis
    const cap = { cx: 100, cy: 100, size: 84, theme: th }
    const frame = (state, t, extra = {}) => { ad.clearCache(); return ad.marks(state, t, { ...cap, ...extra }) }
    const url = m => /href="(data:[^"]+)"/.exec(m)?.[1] ?? null
    const pixels = async u => {
      const img = new Image(); img.src = u; await img.decode()
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      const g = c.getContext('2d'); g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const at = (x, y) => { const i = (Math.floor(y * c.height) * c.width + Math.floor(x * c.width)) * 4; return d[i + 3] }
      // body = alpha > 160 (the orb's 0.9 opacity); radius of the body as the sqrt of its area; light outside it
      let lit = 0, sum = 0, body = 0, sr = 0, sg = 0, sb = 0, outside = 0
      const R0 = c.width * (0.8 / 1.8) * 0.5 * 1.45 // well outside the resting blob (radius 0.8 of a 1.8 half-frame, +45%)
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4
        const a = d[i + 3]
        if (a > 24) lit++
        sum += (d[i] + d[i + 1] + d[i + 2]) * a
        if (a > 160) { body++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2] }
        if (a > 40 && Math.hypot(x - c.width / 2, y - c.height / 2) > R0) outside++
      }
      return { w: c.width, lit: lit / (c.width * c.height), core: at(0.5, 0.5), corner: Math.max(at(0.02, 0.02), at(0.98, 0.02), at(0.02, 0.98), at(0.98, 0.98)), energy: sum / (d.length / 4), radius: Math.sqrt(body / Math.PI) / c.width, rgb: body ? [sr / body, sg / body, sb / body] : [0, 0, 0], outside }
    }
    const r = { states: {}, ms: [], reactions: {} }
    for (const s of STATES) {
      const t0 = performance.now(); const m = frame(s, 6, { prev: 'idle', since: 1 }); r.ms.push(performance.now() - t0)
      const u = url(m)
      r.states[s] = u ? { ...(await pixels(u)), len: u.length, hash: u.slice(-64) } : null
    }
    // the reactions, each inside its window, against rest at the same t
    const T = 6.6
    const lanes = [{ id: 'a', since: 6 }, { id: 'b', since: 6.2 }, { id: 'c', since: 6.4 }]
    const cases = {
      rest: ['idle', {}],
      absorb: ['idle', { fx: [{ kind: 'packet', at: 6.35 }] }],
      pulse: ['idle', { fx: [{ kind: 'conflict', at: 5.2 }] }],
      flash: ['idle', { fx: [{ kind: 'verify', at: 5.4 }] }],
      search: ['thinking', { prev: 'idle', since: 3 }],
      compact: ['idle', { fx: [{ kind: 'bump', at: 5.7 }] }],
      split: ['dispatching', { prev: 'idle', since: 5.8, lanes }]
    }
    for (const [k, [s, o]] of Object.entries(cases)) {
      const m = frame(s, T, o)
      r.reactions[k] = { reaction: /data-orb-reaction="([^"]+)"/.exec(m)?.[1], ...(await pixels(url(m))) }
    }
    // frame-exact: twice, then in a scrambled order, across reactions and the error tint
    const fx = [{ kind: 'packet', at: 3 }, { kind: 'verify', at: 3.8 }]
    const a = url(frame('thinking', 4.25, { prev: 'idle', since: 2, fx, lanes }))
    for (const t of [9, 0.1, 7, 3]) frame('verified', t, { prev: 'thinking', since: 1, fx })
    frame('error', 8, { prev: 'thinking', since: 1 })
    const b = url(frame('thinking', 4.25, { prev: 'idle', since: 2, fx, lanes }))
    r.exact = a === b && a !== null
    r.moves = url(frame('thinking', 2)) !== url(frame('thinking', 2.5))
    r.reduceHolds = url(frame('thinking', 1, { reduce: true })) === url(frame('thinking', 8, { reduce: true }))
    r.reduceDiffersFromMotion = url(frame('thinking', 1, { reduce: true })) !== url(frame('thinking', 1))
    // the vector build is still reachable and different from the WebGL frame
    setJarvisRenderer('vector'); const v = frame('thinking', 4.25); setJarvisRenderer('auto')
    r.vector = !/<image/.test(v) && /<circle/.test(v)
    r.webglMarks = /<image/.test(frame('thinking', 4.25))
    return r
  }, STATES)
  for (const s of STATES) {
    const p = report.states[s]
    check(p && p.core > 160 && p.lit > 0.05 && p.corner < 8, `${s}: a lit orb with an opaque body and clear corners ${JSON.stringify(p && { lit: +p.lit.toFixed(3), core: p.core, corner: p.corner })}`)
  }
  check(new Set(['idle', 'thinking', 'speaking', 'error'].map(s => report.states[s].hash)).size === 4, 'rest, violet shift, speaking and the error overlay all draw differently')
  const R = report.reactions
  const fmt = k => JSON.stringify({ reaction: R[k].reaction, radius: +R[k].radius.toFixed(3), rgb: R[k].rgb.map(Math.round), outside: R[k].outside })
  for (const k of ['absorb', 'pulse', 'flash', 'compact', 'split']) check(R[k].reaction === k, `the ${k} reaction is the one live ${fmt(k)}`)
  check(R.absorb.outside > R.rest.outside + 20, `absorb: particles fly in from outside the body ${fmt('absorb')} vs ${fmt('rest')}`)
  check(R.pulse.rgb[0] > R.rest.rgb[0] + 40 && R.pulse.rgb[2] < R.rest.rgb[2], `pulse: the body turns red / orange ${fmt('pulse')}`)
  check(R.flash.radius > R.rest.radius * 1.05, `flash: the orb swells ${fmt('flash')}`)
  check(R.search.rgb[0] > R.rest.rgb[0] + 15, `search: the violet shift adds red to the blue ${fmt('search')}`)
  check(R.compact.radius < R.rest.radius * 0.8, `compact: the orb shrinks ${fmt('compact')}`)
  check(R.split.outside > R.rest.outside + 200 && R.split.radius < R.rest.radius, `split: sub-orbs bud out while the orb shrinks ${fmt('split')}`)
  check(report.exact, 'frame-exact: the same (state, t) is the same bytes, in any order and across the error tint')
  check(report.moves, 't moves the orb')
  check(report.reduceHolds && report.reduceDiffersFromMotion, 'reduce holds one pose (the settled one)')
  check(report.vector && report.webglMarks, 'WebGL marks embed an <image>; the vector build is one call away')
  report.ms.shift() // the first frame builds the scene (shaders, geometry); the film seeks, so only steady frames are timed
  // Software GL (SwiftShader) here; a GPU draws the same frame in a fraction of this. The budget guards a seek, not the live loop.
  check(Math.max(...report.ms) < 400, `a steady frame draws in ${Math.round(Math.max(...report.ms))} ms on software GL (budget 400 ms for a seek)`)

  // prefers-reduced-motion in the real mount: one frame per change, no loop.
  const rp = await browser.newPage({ viewport: { width: 400, height: 400 } })
  await rp.emulateMedia({ reducedMotion: 'reduce' })
  await rp.goto(`${base}/demo/?capture&orb=jarvis`)
  await rp.waitForFunction(() => window.__lanesKit && window.__jarvisOrb)
  const rm = await rp.evaluate(async () => {
    const { mountVoiceOrb } = await import('/dist/orbitals.js')
    const el = document.createElement('div'); document.body.append(el)
    const orb = mountVoiceOrb(el, { theme: 'jarvis', orb: 'jarvis-orb', state: 'thinking' })
    orb.seek(1); const a = el.innerHTML
    orb.seek(8); const b = el.innerHTML
    await new Promise(r => setTimeout(r, 400))
    return { same: a === b, real: /<image/.test(a) }
  })
  check(rm.real && rm.same, 'prefers-reduced-motion: the mounted orb holds one frame as t moves')
  await rp.close()

  // The demo and the film stage seek to identical pixels, twice, in any order.
  const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 80)))))
  // The orb (the .lk-orbit element) must be byte-identical; the whole panel may differ only by sub-visible raster
  // noise at a corner (a handful of pixels, a few levels), which Chromium's gradient and rounded-corner raster adds.
  const diffPixels = (p, a, b) => p.evaluate(async ([x, y]) => {
    const load = async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data }
    const [da, db] = [await load(x), await load(y)]
    let n = 0, max = 0
    for (let k = 0; k < da.length; k += 4) { const d = Math.max(Math.abs(da[k] - db[k]), Math.abs(da[k + 1] - db[k + 1]), Math.abs(da[k + 2] - db[k + 2])); if (d > 12) n++; if (d > max) max = d }
    return { n, max }
  }, [a.toString('base64'), b.toString('base64')])
  const shot = async (url, ts, w, h) => {
    const p = await browser.newPage({ viewport: { width: w, height: h } })
    p.on('pageerror', e => errors.push(String(e)))
    await p.goto(url)
    await p.waitForFunction(() => window.__lanesKit)
    const first = {}
    const res = { orbBad: [], panelBad: [], panelNoise: 0 }
    for (const t of [...ts, ...ts.slice().reverse()]) {
      await p.evaluate(s => window.__lanesKit.seek(s), t)
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 80)))))
      const orb = await p.locator('#panel .lk-orbit').first().screenshot()
      const panel = await p.locator('#panel').screenshot()
      if (first[t]) {
        if (sha(first[t].orb) !== sha(orb)) res.orbBad.push(t)
        if (sha(first[t].panel) !== sha(panel)) {
          const d = await diffPixels(p, first[t].panel, panel)
          res.panelNoise = Math.max(res.panelNoise, d.max)
          if (d.n > 0) res.panelBad.push([t, d])
        }
      } else first[t] = { orb, panel }
    }
    await p.close()
    return res
  }
  void settle
  for (const [name, url, w, h] of [
    ['demo', `${base}/demo/?capture&orb=jarvis`, 1200, 900],
    ['stage', `${base}/demo/stage.html?orb=jarvis&scenario=ci-triage`, 1920, 1080]
  ]) {
    const r = await shot(url, [3, 6.4, 11.2, 15.4, 23], w, h)
    check(r.orbBad.length === 0, `${name} (?orb=jarvis): the orbit (orb + lanes) is byte-identical on a repeat seek, in any order ${JSON.stringify(r.orbBad)}`)
    check(r.panelBad.length === 0, `${name} (?orb=jarvis): the whole panel matches on a repeat seek (noise <= 12 levels: ${r.panelNoise}) ${JSON.stringify(r.panelBad)}`)
  }
  // In the lane orbit: the lanes are the original's sub-orbs (lit in the WebGL frame where each planet is, no
  // lanes-kit planet bodies), and the blob's on-screen radius stays <= 1.15x its idle radius over a whole scenario.
  for (const [name, vp] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
    const p = await browser.newPage(vp)
    p.on('pageerror', e => errors.push(String(e)))
    await p.goto(`${base}/demo/?capture&orb=jarvis&scenario=ci-triage`)
    await p.waitForFunction(() => window.__lanesKit && window.__jarvisOrb)
    const rows = []
    for (let t = 0; t <= 28; t += 0.25) {
      await p.evaluate(s => window.__lanesKit.seek(s), t)
      rows.push(await p.evaluate(async () => {
        const svg = [...document.querySelectorAll('.lk-orbit')].find(s => s.getBoundingClientRect().width > 0)
        const g = svg.querySelector('[data-orb]')
        const im = g.querySelector('image')
        const img = new Image(); img.src = im.getAttribute('href'); await img.decode()
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
        const x = c.getContext('2d'); x.drawImage(img, 0, 0)
        const d = x.getImageData(0, 0, c.width, c.height).data
        const W = c.width
        const ix = Number(im.getAttribute('x')), iy = Number(im.getAttribute('y')), iw = Number(im.getAttribute('width'))
        const hits = [...svg.querySelectorAll('.lk-planet')]
        const pl = hits.map(h => h.querySelector('circle')).filter(Boolean).map(e => ({ x: (Number(e.getAttribute('cx')) - ix) / iw * W, y: (Number(e.getAttribute('cy')) - iy) / iw * W, r: (Number(e.getAttribute('r')) + 1.5) / iw * W }))
        // the blob: from the centre along 180 rays until alpha < 128 or a planet
        let r = 0
        for (let a = 0; a < 180; a++) {
          const th = (a / 180) * Math.PI * 2
          for (let k = 0; k < W / 2; k++) {
            const px = Math.round(W / 2 + Math.cos(th) * k), py = Math.round(W / 2 + Math.sin(th) * k)
            if (pl.some(q => Math.hypot(px - q.x, py - q.y) < q.r) || d[(py * W + px) * 4 + 3] < 128) break
            r = Math.max(r, k)
          }
        }
        // each planet's spot in the WebGL frame is lit (the sub-orb is drawn there)
        const lit = pl.map(q => { let m = 0; for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { const px = Math.round(q.x + xx), py = Math.round(q.y + yy); if (px >= 0 && py >= 0 && px < W && py < W) m = Math.max(m, d[(py * W + px) * 4 + 3]) } return m })
        return { state: g.dataset.orb, reaction: g.dataset.orbReaction, lobes: Number(g.dataset.lobes ?? 0), r: r / W * iw, planets: g.dataset.planets, subs: Number(g.dataset.subOrbs ?? 0), hits: hits.length, subOrbHits: svg.querySelectorAll('.lk-planet[data-planet="sub-orb"]').length, lit, bodies: svg.querySelectorAll('.lk-planet circle:not([fill-opacity="0"]), .lk-planet path, .lk-planet rect').length }
      }))
    }
    await p.close()
    const idle = rows.filter(r => r.state === 'idle' && r.reaction === 'none').map(r => r.r).sort((a, b) => a - b)
    const idleR = idle[Math.floor(idle.length / 2)]
    // the blob itself (no birth / retire lobe on it): a lobe is a lane being born or taken back, and reaches out to the
    // neck's distance by design, so it gets its own bound (it stays inside the innermost ring)
    const bare = rows.filter(r => r.lobes === 0)
    const max = bare.reduce((m, r) => (r.r > m.r ? r : m), bare[0])
    const lobeMax = rows.filter(r => r.lobes > 0).reduce((m, r) => Math.max(m, r.r), 0)
    check(lobeMax < 61.5, `${name}: a birth / retire lobe reaches the innermost ring at most (max ${lobeMax.toFixed(1)} units, ring 60, 1.5 units of measuring slack)`)
    check(idle.length > 3 && max.r / idleR <= 1.15, `${name}: the blob's on-screen radius stays <= 1.15x idle across ci-triage (max ${(max.r / idleR).toFixed(3)} at ${max.state}/${max.reaction}, idle ${idleR?.toFixed(1)} units)`)
    check(max.r < 60 - 6, `${name}: the blob never reaches the inner ring's sub-orbs (max radius ${max.r.toFixed(1)} units, ring 60)`)
    const withLanes = rows.filter(r => r.hits > 0)
    check(withLanes.length > 10 && withLanes.every(r => r.planets === 'sub-orbs' && r.subOrbHits === r.hits && r.bodies === 0), `${name}: every lane is drawn as the original's sub-orb (no lanes-kit planet bodies) ${JSON.stringify(withLanes.find(r => !(r.planets === 'sub-orbs' && r.subOrbHits === r.hits && r.bodies === 0)) ?? {})}`)
    const spots = withLanes.flatMap(r => r.lit)
    check(spots.filter(a => a > 60).length / spots.length > 0.9, `${name}: the sub-orbs are lit in the WebGL frame where the planets are (${spots.filter(a => a > 60).length}/${spots.length})`)
  }

  check(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' | ')}`)
  writeFileSync(join(out, 'jarvis-check.json'), JSON.stringify({ passed, failed, report: { ...report, states: Object.fromEntries(Object.entries(report.states).map(([k, v]) => [k, { ...v, hash: undefined }])) } }, null, 2))
} finally {
  await browser.close()
  server.close()
}
console.log(`jarvis check: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
