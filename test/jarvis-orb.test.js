// jarvis-orb adapter (TheStack-ai/jarvis-orb): the event -> reaction mapping, the closed-form time model (determinism,
// continuity, seek order independence, the filter matches the original's per-frame lerp), each reaction's targets,
// the split, the particle burst, the voice breath, reduced motion, the vector build's purity and the bundle
// contract (core dependency-free, adapter self-contained, original's licence carried).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { JARVIS_MOOD, ORBIT_R, ORB_STATES, THEMES, orbAdapters, renderLaneOrbit, renderVoiceOrb } from '../src/index.js'
import { ENTRY_REACTION, FX_REACTION, LOOKS, MOOD_OF, ORIGINAL, REACTIONS, SIZE_CAP, SPEAK, SUB, TAU, burstAt, drawnOf, eventsOf, frameOf, isSpeaking, moodOf, restBound, voiceLevel } from '../src/adapters/jarvis-orb/mood.js'
import { snoise } from '../src/adapters/jarvis-orb/noise.js'
import { createJarvisAdapter, jarvisVectorAdapter } from '../src/adapters/jarvis-orb/adapter.js'
import { SCENARIOS } from '../demo/scenarios.js'

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`)
const root = new URL('../', import.meta.url)

test('the README event table maps onto lanes-kit events', () => {
  // memory saved -> a draft / evidence lands; contradiction -> conflict / correction;
  // entity state changed -> verify / verdict; search -> escalate; context compressed -> epoch bump / council shelved
  assert.equal(FX_REACTION.packet, 'absorb')
  assert.equal(FX_REACTION.progress, 'absorb')
  for (const k of ['conflict', 'correct']) assert.equal(FX_REACTION[k], 'pulse', k)
  assert.equal(FX_REACTION.refused, undefined, 'a refused late write is the epoch ring\'s, not a contradiction')
  for (const k of ['verify', 'verdict', 'council-verdict']) assert.equal(FX_REACTION[k], 'flash', k)
  assert.equal(FX_REACTION.escalate, 'search')
  assert.equal(FX_REACTION.bump, 'compact')
  assert.equal(FX_REACTION['council-close'], 'compact')
  assert.deepEqual(ENTRY_REACTION, { verified: 'flash', conflict: 'pulse', corrected: 'pulse', 'barge-in': 'compact' })
  for (const r of [...Object.values(FX_REACTION), ...Object.values(ENTRY_REACTION)]) assert.ok(REACTIONS[r], r)
})

test('every kit state holds a mood: thinking and the lane work states shift violet, speaking breathes, error turns red', () => {
  for (const s of [...ORB_STATES, 'speaking']) assert.ok(MOOD_OF[s], `${s} is mapped`)
  for (const s of ['thinking', 'searching', 'dispatching', 'working', 'escalating', 'council']) assert.equal(moodOf(s), 'search', s)
  assert.equal(moodOf('idle'), 'rest')
  assert.equal(moodOf('speaking'), 'speak')
  assert.equal(moodOf('answered'), 'speak')
  assert.equal(moodOf('error'), 'error')
  assert.equal(moodOf('no-such-state'), 'rest')
  assert.equal(JARVIS_MOOD, MOOD_OF)
  close(frameOf('thinking', 30, { prev: 'idle', since: 1 }).violet, 1, 1e-6)
  close(frameOf('error', 30, { prev: 'idle', since: 1 }).alertMix, 0.8, 1e-6)
})

test('the reactions keep the original\'s numbers (orb.js triggerAnimation)', () => {
  assert.deepEqual(ORIGINAL.idle, { scale: 1.0, displacement: 0.08, glow: 0.3, alertMix: 0, bloom: 0.12 })
  assert.deepEqual(REACTIONS.absorb.set, { glow: 0.8, displacement: 0.22, scale: 1.1, bloom: 0.25 })
  assert.deepEqual(REACTIONS.pulse.set, { alertMix: 0.8, displacement: 0.28, glow: 0.7, bloom: 0.3, scale: 1.05 })
  assert.deepEqual(REACTIONS.flash.set, { scale: 1.15, displacement: 0.25, glow: 0.7, bloom: 0.2, flash: 1 })
  assert.deepEqual(REACTIONS.search.set, { violet: 1, scale: 0.9, glow: 0.7, displacement: 0.18, bloom: 0.2 })
  assert.deepEqual(REACTIONS.compact.set, { scale: 0.45, glow: 0.9, displacement: 0.03, bloom: 0.3 })
  assert.equal(REACTIONS.absorb.dur, 3.0)
  assert.equal(REACTIONS.pulse.dur, 3.5)
  assert.equal(ORIGINAL.colors.color1, 0x4a9ebf)
  assert.equal(ORIGINAL.colors.alert, 0xcc4466)
  assert.equal(LOOKS.v3.restDisplacement, 0.08)
  close(TAU, -1 / (60 * Math.log(0.97)))
})

test('the closed form equals the original\'s per-frame lerp (3% per 60 fps frame), event after event', () => {
  const fx = [{ kind: 'packet', at: 1 }, { kind: 'conflict', at: 2.2 }, { kind: 'verify', at: 6 }]
  const o = { fx, prev: 'idle', since: 0.5 }
  // replay the original's loop: targets set by the latest event, reset to idle when its timer runs out
  const targetAt = u => {
    const evs = fx.filter(f => f.at <= u)
    const last = evs.at(-1)
    const r = last && u < last.at + REACTIONS[FX_REACTION[last.kind]].dur ? REACTIONS[FX_REACTION[last.kind]].set : {}
    return { ...ORIGINAL.idle, ...r }
  }
  const v = { ...ORIGINAL.idle }
  const dt = 1 / 600 // a fine step of the same filter
  for (let u = 0; u < 9; u += dt) {
    const T = targetAt(u)
    for (const c of ['displacement', 'glow', 'alertMix', 'bloom']) v[c] += (T[c] - v[c]) * (1 - Math.exp(-dt / TAU))
  }
  const f = frameOf('idle', 9, o)
  for (const c of ['displacement', 'glow', 'alertMix', 'bloom']) close(f[c], v[c], 2e-3)
})

test('frameOf is pure: the same arguments give the same frame, in any order of asking', () => {
  const o = { prev: 'thinking', since: 2, fx: [{ kind: 'packet', at: 3 }, { kind: 'verify', at: 4.5 }], lanes: [{ id: 'a', since: 1 }] }
  const direct = frameOf('verified', 5.3, o)
  for (const t of [0, 1.7, 2.1, 9, 3.3, 5.3]) frameOf('verified', t, o)
  assert.deepEqual(frameOf('verified', 5.3, o), direct)
  assert.deepEqual(frameOf('verified', 5.3, structuredClone(o)), direct)
})

test('a change eases (no cut): every channel is continuous across an event and across a state change', () => {
  const o = { prev: 'idle', since: 3, fx: [{ kind: 'conflict', at: 4 }, { kind: 'bump', at: 6 }] }
  for (const at of [3, 4, 4 + REACTIONS.pulse.dur, 6, 6 + REACTIONS.compact.dur]) {
    const a = frameOf('thinking', at - 1e-5, o)
    const b = frameOf('thinking', at + 1e-5, o)
    for (const c of ['scale', 'displacement', 'glow', 'alertMix', 'bloom', 'violet', 'flash']) close(a[c], b[c], 1e-3)
  }
  // the noise is driven by t: the frame time is t itself
  assert.equal(frameOf('idle', 7.25).t, 7.25)
})

test('each reaction moves its own channel: absorb swells, pulse reddens, flash goes cyan and big, compact shrinks then expands', () => {
  const at = 2
  const f = (kind, dt) => frameOf('idle', at + dt, { fx: [{ kind, at }] })
  const rest = frameOf('idle', 20)
  assert.ok(f('packet', 1).scale > rest.scale + 0.05 && f('packet', 1).glow > 0.6)
  assert.ok(f('packet', 1).burst, 'a burst of particles flies in')
  assert.ok(f('conflict', 1.2).alertMix > 0.6)
  assert.ok(f('verify', 1).flash > 0.8 && f('verify', 1).scale > 1.1)
  const shrunk = f('bump', REACTIONS.compact.dur)
  assert.ok(shrunk.scale < 0.75 && shrunk.glow > 0.7, 'shrinks and brightens')
  assert.ok(f('bump', REACTIONS.compact.dur + 3).scale > 0.95, 'then expands back')
  assert.ok(frameOf('thinking', 6, { prev: 'idle', since: 2 }).violet > 0.99, 'searching shifts violet')
  assert.equal(f('verify', 1).reaction, 'flash')
  assert.equal(frameOf('idle', 3, { fx: [{ kind: 'think', at: 2 }] }).reaction, null, 'unmapped fx do nothing')
})

test('latest wins, as in the original: a new event cuts the previous one short', () => {
  const o = { fx: [{ kind: 'conflict', at: 1 }, { kind: 'verify', at: 1.5 }] }
  assert.equal(frameOf('idle', 2, o).reaction, 'flash')
  assert.ok(frameOf('idle', 5, o).alertMix < frameOf('idle', 5, { fx: [{ kind: 'conflict', at: 1 }] }).alertMix)
})

test('lanes spinning up split the orb: one split per dispatch, sub-orbs bud out and hand over to the planets', () => {
  const lanes = [{ id: 'a', since: 4.2 }, { id: 'b', since: 4.55 }, { id: 'c', since: 4.9 }, { id: 'd', since: 12 }]
  const ev = eventsOf('thinking', 13, { lanes }).filter(e => e.r === 'split')
  assert.equal(ev.length, 2, 'two dispatches')
  assert.equal(ev[0].n, 3)
  const mid = frameOf('dispatching', 5, { lanes })
  assert.equal(mid.subs.length, 3)
  assert.ok(mid.scale < 0.95, 'the orb shrinks while it splits')
  assert.equal(frameOf('dispatching', 4.1, { lanes }).subs.length, 0)
  assert.equal(frameOf('thinking', 4.2 + REACTIONS.split.dur + 0.7, { lanes }).subs.length, 0, 'brief: gone once the planets are out')
})

test('the burst follows the original\'s damped inward flight and is absorbed at the surface', () => {
  const b0 = burstAt({ age: 0, seed: 1 })
  assert.equal(b0.length, 50)
  for (const [x, y, z] of b0) { const r = Math.hypot(x, y, z); assert.ok(r >= 1.8 - 1e-9 && r <= 2.4 + 1e-9) }
  const later = burstAt({ age: 0.2, seed: 1 })
  assert.ok(Math.hypot(...later[0].slice(0, 3)) < Math.hypot(...b0[0].slice(0, 3)), 'flies inward')
  assert.ok(burstAt({ age: 1.5, seed: 1 }).every(p => p[3] === 0), 'absorbed, not out the far side')
  assert.deepEqual(burstAt({ age: 0.3, seed: 9 }), burstAt({ age: 0.3, seed: 9 }))
})

test('speaking breathes with a smoothed level (never raw loudness), eased in and out', () => {
  assert.equal(isSpeaking('speaking'), true)
  const lv = []
  for (let t = 0; t < 10; t += 1 / 60) lv.push(voiceLevel(t))
  assert.ok(Math.min(...lv) >= 0 && Math.max(...lv) <= 1)
  const maxStep = Math.max(...lv.slice(1).map((v, i) => Math.abs(v - lv[i])))
  assert.ok(maxStep < 0.08, `smooth: at most ${maxStep.toFixed(3)} per frame`)
  const quiet = frameOf('idle', 10).displacement
  let loud = 0
  for (let t = 10; t < 13; t += 0.05) loud = Math.max(loud, frameOf('speaking', t, { prev: 'thinking', since: 2 }).displacement)
  assert.ok(loud > quiet + 0.03, `the surface livens while it talks (${loud.toFixed(3)} vs ${quiet.toFixed(3)})`)
  close(frameOf('speaking', 2, { prev: 'thinking', since: 2 }).speak, 0)
  assert.ok(frameOf('idle', 5.2, { prev: 'speaking', since: 5 }).speak > 0, 'fades out, not cut')
  close(frameOf('speaking', 10, { prev: 'idle', since: 1, level: 0.5 }).level, 0.5)
  assert.ok(SPEAK.displacement > 0)
})

test('reduced motion: one settled pose, independent of t and of events, no particles or sub-orbs', () => {
  const fx = [{ kind: 'packet', at: 0.9 }]
  const lanes = [{ id: 'a', since: 0.8 }]
  for (const s of ['idle', 'thinking', 'speaking', 'verified', 'error']) {
    const a = frameOf(s, 1, { reduce: true, prev: 'idle', since: 0.5, fx, lanes })
    assert.deepEqual(a, frameOf(s, 77, { reduce: true, prev: 'thinking', since: 60 }), s)
    assert.equal(a.burst, null)
    assert.deepEqual(a.subs, [])
  }
})

test('the JS noise is the shader\'s simplex noise (bounded, smooth, deterministic)', () => {
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < 2000; i++) { const v = snoise(i * 0.137, i * 0.071, i * 0.043); lo = Math.min(lo, v); hi = Math.max(hi, v) }
  assert.ok(lo >= -1.01 && hi <= 1.01 && hi - lo > 1.2, `${lo} ${hi}`)
  close(snoise(0.3, 0.4, 0.5), snoise(0.3, 0.4, 0.5))
  close(snoise(1.2, -0.7, 2.25), snoise(1.2 + 1e-6, -0.7, 2.25), 1e-4)
  // exact multiples of 1/7 are where float32 and float64 floors disagree; the GPU's rounding is used
  for (let i = 0; i < 300; i++) { const v = snoise(-i * 0.37, i * 0.29, -i * 0.11); assert.ok(Math.abs(v) <= 1.01, `${i}: ${v}`) }
})

test('jarvis theme pairs with the jarvis-orb adapter, registered in the core as the vector build', () => {
  assert.equal(THEMES.jarvis.orb, 'jarvis-orb')
  assert.equal(orbAdapters['jarvis-orb'], jarvisVectorAdapter)
  const svg = renderVoiceOrb('thinking', 2, { theme: 'jarvis', size: 84 })
  assert.match(svg, /data-orb="thinking" data-orb-mode="jarvis-search" data-orb-mood="search"/)
  assert.equal(svg, renderVoiceOrb('thinking', 2, { orb: 'jarvis-orb', theme: 'jarvis', size: 84 }))
  assert.match(renderVoiceOrb('speaking', 2, { theme: 'jarvis' }), /data-orb-mode="jarvis-speak"/)
})

test('the orb draws in its own colours whatever the theme: the layer does not restyle it', () => {
  const a = renderVoiceOrb('idle', 3, { orb: 'jarvis-orb', theme: 'talk' })
  for (const theme of ['dash', 'paper', 'synth', 'jarvis']) assert.equal(renderVoiceOrb('idle', 3, { orb: 'jarvis-orb', theme }), a, theme)
})

test('renderVoiceOrb (jarvis) is pure and moves with t; reduced motion holds one frame; seek order does not matter', () => {
  for (const s of ['idle', 'listening', 'thinking', 'speaking', 'answered', 'verified', 'barge-in', 'error']) {
    assert.equal(renderVoiceOrb(s, 2.5, { theme: 'jarvis' }), renderVoiceOrb(s, 2.5, { theme: 'jarvis' }), s)
  }
  assert.notEqual(renderVoiceOrb('thinking', 1, { theme: 'jarvis' }), renderVoiceOrb('thinking', 1.5, { theme: 'jarvis' }))
  assert.equal(renderVoiceOrb('thinking', 1, { theme: 'jarvis', reduce: true }), renderVoiceOrb('thinking', 7, { theme: 'jarvis', reduce: true }))
  const late = renderVoiceOrb('thinking', 9, { theme: 'jarvis', prev: 'idle', since: 2 })
  renderVoiceOrb('thinking', 3, { theme: 'jarvis', prev: 'idle', since: 2 })
  assert.equal(renderVoiceOrb('thinking', 9, { theme: 'jarvis', prev: 'idle', since: 2 }), late)
})

test('inside the lane orbit the orb reacts to the board: a landed draft absorbs, a verify flashes, the lanes split it', () => {
  const lanes = [{ id: 'a', role: 'fast', state: 'thinking', since: 0.5 }]
  const view = (fx, state = 'thinking') => ({ call: { state, prev: 'listening', at: 0.2 }, lanes, fx, epoch: 0 })
  assert.match(renderLaneOrbit(view([]), 1.0, { theme: 'jarvis' }), /data-orb-reaction="split"/)
  assert.match(renderLaneOrbit(view([{ kind: 'packet', at: 3, lane: 'a' }]), 3.4, { theme: 'jarvis' }), /data-orb-reaction="absorb"/)
  assert.match(renderLaneOrbit(view([{ kind: 'verify', at: 3, lane: 'a', target: 'a' }]), 3.4, { theme: 'jarvis' }), /data-orb-reaction="flash"/)
  assert.match(renderLaneOrbit(view([{ kind: 'bump', at: 3, epoch: 1, from: 0 }]), 3.4, { theme: 'jarvis' }), /data-orb-reaction="compact"/)
  assert.match(renderLaneOrbit(view([]), 3, { theme: 'jarvis' }), /lk-planet|<circle/)
  // other orb families ignore the board events: unchanged by them
  const plain = v => renderLaneOrbit(v, 3.4, { theme: 'talk' })
  assert.equal(plain(view([{ kind: 'verify', at: 3, lane: 'a', target: 'a' }])).includes('data-orb-reaction'), false)
})

// ---------------------------------------------------------------- size cap

/** The main blob's silhouette in a vector LaneOrbit frame (the shader's own noise on the rim): its max radius. */
const C0 = 144
function blobRadius(svg) {
  const d = /<path d="(M[^"]+)" fill="url\(#jv[^"]*b\)"/.exec(svg)?.[1]
  assert.ok(d, 'the main rim path is drawn')
  let r = 0
  for (const m of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) r = Math.max(r, Math.hypot(Number(m[1]) - C0, Number(m[2]) - C0))
  return r
}

test('size cap: the drawn envelope never passes SIZE_CAP x rest, for every reaction, state and the voice', () => {
  const look = LOOKS.demo
  const rest = restBound(look) * look.size
  let worst = 0
  const lanes = [{ id: 'a', since: 3 }, { id: 'b', since: 3.3 }]
  for (const state of ['idle', 'listening', 'thinking', 'speaking', 'verified', 'corrected', 'barge-in', 'error']) {
    for (const kind of [null, 'packet', 'conflict', 'verify', 'escalate', 'bump']) {
      for (let t = 2; t < 9; t += 0.05) {
        const f = frameOf(state, t, { prev: 'idle', since: 2.5, fx: kind ? [{ kind, at: 3 }, { kind, at: 3.4 }] : [], lanes })
        const d = drawnOf(f, look)
        worst = Math.max(worst, (d.scale * (0.75 + d.displacement * 1.05)) / rest)
      }
    }
  }
  assert.ok(worst <= SIZE_CAP + 1e-9, `envelope ${worst.toFixed(3)} <= ${SIZE_CAP}`)
  assert.ok(worst > 1.08, `the reactions still swell (${worst.toFixed(3)})`)
  // small motion (breathing) passes untouched
  const f = frameOf('idle', 20)
  close(drawnOf(f, look).scale, f.scale * look.size, 0.004)
})

test('size cap, measured: across whole scenarios the blob\'s on-screen radius stays <= 1.15x idle and inside the inner ring', () => {
  for (const id of ['ci-triage', 'parallel-research', 'interrupt-storm']) {
    const sc = SCENARIOS[id]
    for (const compact of [false, true]) {
      const rows = []
      for (let t = 0; t <= sc.duration; t += 0.1) {
        const svg = renderLaneOrbit(sc.viewAt(t), t, { theme: 'jarvis', compact })
        rows.push({ r: blobRadius(svg), idle: /data-orb="idle"[^>]*data-orb-reaction="none"/.test(svg) })
      }
      const idle = rows.filter(r => r.idle).map(r => r.r).sort((a, b) => a - b)
      const idleR = idle.length ? idle[Math.floor(idle.length / 2)] : Math.min(...rows.map(r => r.r))
      const max = Math.max(...rows.map(r => r.r))
      assert.ok(max / idleR <= 1.15, `${id}${compact ? ' (phone)' : ''}: max/idle ${(max / idleR).toFixed(3)} (idle ${idleR.toFixed(1)}, max ${max.toFixed(1)})`)
      // the sub-orbs on the innermost ring stay clear of it: ring radius minus a sub-orb's radius
      const k = (compact ? 84 * 1.12 : 84) / 2 / 0.75
      assert.ok(max < Math.min(...Object.values(ORBIT_R)) - SUB.r * SUB.scale * k, `${id}: the blob (${max.toFixed(1)}) never reaches the inner ring's sub-orbs`)
    }
  }
})

// ---------------------------------------------------------------- planets = the original's sub-orbs

test('jarvis planets: the adapter draws every lane as one of the original\'s sub-orbs; other orb families keep lanes-kit planets', () => {
  const lanes = [
    { id: 'f', role: 'fast', state: 'thinking', since: 0.2, stateAt: 0.2 },
    { id: 's', role: 'small', state: 'answered', since: 0.3, stateAt: 2 },
    { id: 'l', role: 'large', state: 'verified', since: 0.4, stateAt: 2.5 }
  ]
  const view = { call: { state: 'thinking', prev: 'listening', at: 0.1 }, lanes, fx: [{ kind: 'verify', at: 5.6, lane: 'l', target: 's' }], epoch: 0 }
  const svg = renderLaneOrbit(view, 6, { theme: 'jarvis' })
  assert.match(svg, /data-planets="sub-orbs" data-sub-orbs="3"/)
  assert.equal((svg.match(/class="lk-planet"[^>]*data-planet="sub-orb"/g) ?? []).length, 3, 'one hit target per lane, kept in the layer')
  assert.ok(!/stroke-dasharray="[\d.]+ [\d.]+" transform="rotate\(-90/.test(svg), 'no lanes-kit badge arcs on the planets')
  // the WebGL path gets the sub-orbs: spy on the frame source
  let got = null
  const spy = createJarvisAdapter({ name: 'jarvis-orb', frame: (f, look, L, half, subs) => { got = { f, L, half, subs }; return 'data:image/png;base64,AA==' } })
  const was = orbAdapters['jarvis-orb']
  orbAdapters['jarvis-orb'] = spy
  try { renderLaneOrbit(view, 6, { theme: 'jarvis' }) } finally { orbAdapters['jarvis-orb'] = was }
  assert.equal(got.subs.length, 3)
  assert.equal(got.L, 288, 'the frame covers the whole orbit')
  assert.deepEqual(got.f.subs, [], 'no stand-in dispatch sub-orbs: the lanes are the sub-orbs')
  const k = 84 / 2 / 0.75
  for (const [i, lane] of lanes.entries()) {
    const s = got.subs[i]
    // (the orb's breath reaches the rings as about 1 %; an idle sag only starts after 6 s)
    close(Math.hypot(s.x, s.y) * k, ORBIT_R[lane.role], 1.0)
    assert.ok(s.s > 0.4 && s.s < 0.8, `orb.js sub-orb scale ${s.s}`)
    assert.ok(SUB.r * s.s / 0.75 >= 0.12 && SUB.r * s.s / 0.75 <= 0.2, 'a sub-orb is 0.12-0.2x the main radius')
  }
  assert.ok(got.subs[0].cue.busy > 0.99, 'a thinking lane takes the violet shift')
  assert.ok(got.subs[2].cue.flash > 0.5, 'a verifying lane flashes cyan')
  // the wake is drawn as shed motes in the SVG (jarvis design language), each fainter than the one before it
  assert.equal(got.subs[0].wake.length, 0, 'the adapter gets no wake: the layer draws it')
  const wakes = /<g class="lk-wakes">(.*?)<\/g>/.exec(svg)?.[1] ?? ''
  assert.ok((wakes.match(/<circle/g) ?? []).length >= 12, 'a mote wake')
  // the role leans the orb's colours but keeps its gradient: colour1 != colour2 and both stay close to the look's
  assert.notDeepEqual(got.subs[1].color1, got.subs[1].color2)
  // another orb family: lanes-kit's own planets and badges, no sub-orbs
  const talk = renderLaneOrbit(view, 6, { theme: 'talk' })
  assert.ok(!/data-planet="sub-orb"/.test(talk) && !/data-planets=/.test(talk))
  assert.match(talk, /class="lk-planet"/)
})

test('jarvis planets: fast lanes visibly faster, born from the orb\'s surface (clay.js) and carried onto the ring (continuous)', () => {
  const lanes = [{ id: 'f', role: 'fast', state: 'idle', since: 1 }, { id: 'l', role: 'large', state: 'idle', since: 1 }]
  const view = { call: { state: 'dispatching', prev: 'idle', at: 0.9 }, lanes, fx: [], epoch: 0 }
  const at = t => {
    let subs = null
    const spy = createJarvisAdapter({ name: 'jarvis-orb', frame: (f, look, L, half, s) => { subs = s; return 'data:image/png;base64,AA==' } })
    const was = orbAdapters['jarvis-orb']
    orbAdapters['jarvis-orb'] = spy
    try { renderLaneOrbit(view, t, { theme: 'jarvis' }) } finally { orbAdapters['jarvis-orb'] = was }
    return subs
  }
  const ang = s => Math.atan2(s.y, s.x)
  const d = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  const a0 = at(6), a1 = at(6.2)
  assert.ok(d(ang(a1[0]), ang(a0[0])) > 2 * d(ang(a1[1]), ang(a0[1])), 'the fast sub-orb sweeps more angle')
  // birth: nothing outside the orb at first (the lobe grows on the orb itself), then it is born just outside the
  // body, smaller than its settled size, and moves out frame by frame without jumps
  assert.equal(at(1.02)[0].s, 0, 'not a separate orb yet: the orb\'s surface bulges first')
  let prev = null
  let first = null
  for (let t = 1; t < 3.6; t += 1 / 30) {
    const s = at(t)[1]
    if (s.s === 0) { assert.equal(prev, null, 'never hidden again once born'); continue }
    // (the first 30 fps sample can land up to 33 ms after the snap, with the newborn already launched)
    if (!first) { first = s; assert.ok(Math.hypot(s.x, s.y) < 0.95 && s.s < SUB.scale, 'born at the body, small') }
    if (prev) assert.ok(Math.hypot(s.x - prev.x, s.y - prev.y) < 0.2 && Math.abs(s.s - prev.s) < 0.1 && s.alpha > 0, `continuous at ${t.toFixed(2)}`)
    prev = s
  }
  assert.ok(first, 'born')
  assert.ok(Math.abs(at(4.5)[1].s - SUB.scale) < 0.02, 'settles at the sub-orb size on its ring')
})

test('dist: the core carries no three.js; the jarvis adapter bundle is self-contained and carries the original\'s licence', () => {
  const core = readFileSync(new URL('dist/orbitals.js', root), 'utf8')
  assert.ok(!/from\s*["']three["']/.test(core) && !/WebGLRenderer/.test(core), 'core is dependency-free')
  const compat = readFileSync(new URL('dist/lanes-kit.js', root), 'utf8')
  assert.ok(!/WebGLRenderer/.test(compat) && /export \* from '\.\/orbitals\.js'/.test(compat), 'the lanes-kit compat shim re-exports the core and carries no three.js')
  const adapter = readFileSync(new URL('dist/adapters/jarvis-orb.js', root), 'utf8')
  assert.ok(!/^import\s.*from\s*["']three["']/m.test(adapter), 'three is inlined')
  assert.match(adapter, /WebGLRenderer/)
  assert.match(adapter, /UnrealBloomPass|luminosityThreshold/, 'the bloom pass is bundled')
  assert.match(adapter, /Copyright \(c\) 2026 thestack-ai/)
  assert.match(adapter, /Permission is hereby granted/)
  assert.match(readFileSync(new URL('src/adapters/jarvis-orb/LICENSE', root), 'utf8'), /Copyright \(c\) 2026 thestack-ai/)
  for (const f of ['dist/adapters/jarvis-orb.js', 'dist/orbitals.js', 'dist/lanes-kit.js', 'README.md']) assert.match(readFileSync(new URL(f, root), 'utf8'), /thestack-ai/i, `${f} credits the orb`)
  const pkg = JSON.parse(readFileSync(new URL('package.json', root)))
  assert.equal(pkg.exports['./adapters/jarvis-orb'], './dist/adapters/jarvis-orb.js')
  assert.ok(!pkg.dependencies.three, 'three is not a runtime dependency of the core')
})
