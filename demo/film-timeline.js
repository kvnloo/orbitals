// The film's scripted call (demo/index.html?film): same kit, same board, slower pacing for a 46 s
// demo film cut on an 83 BPM beat grid (one beat = 60 / 83 s). Times are film seconds, so a film
// renderer can seek the page with the film's own clock. Content is neutral and Talk-shaped: a dev
// asks whether the test run passed and why CI went red, then barges in to narrow the question.
// Same export shape as timeline.js (DURATION, LANES, reads, viewAt, MOMENTS) so the demo page and
// the render check can load either one.
import { createBlackboard, feedFrom, normalize } from '../dist/orbitals.js'

export const BEAT = 60 / 83
const b = k => Math.round(k * BEAT * 1000) / 1000

export const DURATION = b(64)

/** Lane config. `since` = spin-up time; fast lanes split out first. */
export const LANES = [
  { id: 'fast-1', role: 'fast', model: 'qwen3-0.6b-q8', since: b(12) },
  { id: 'fast-2', role: 'fast', model: 'llama-3.1-8b-instant', since: b(12.5) },
  { id: 'small-1', role: 'small', model: 'qwen3.5-4b', since: b(13) },
  { id: 'large-1', role: 'large', model: 'claude-sonnet-5', since: b(13.5) },
  { id: 'council', role: 'council', model: 'socratic-council', since: b(14) }
]

/** What the two speakers say. `at` = first phoneme (film s); `cps` paces the heard line to the voice. */
export const LINES = {
  ask: { at: b(6), text: 'Did the test run pass, and why did CI go red?', cps: 15.3 },
  ack: { at: b(11), text: 'On it.' },
  barge: { at: b(30), text: 'Never mind. Just the flaky one.', cps: 15.3 },
  answer: { at: b(43), text: 'The flaky one is the checkout test. It timed out on the payment stub in three of the last 20 runs. A retry passes.' }
}

/** The voice's state over time: [from, state, extra]. */
const CALL = [
  [0, 'idle', {}],
  [b(5.5), 'listening', { heard: LINES.ask.text, heardAt: LINES.ask.at, cps: LINES.ask.cps }],
  [b(11), 'answered', { said: LINES.ack.text, saidAt: LINES.ack.at }],
  [b(12), 'thinking', { said: '' }],
  [b(24), 'corrected', {}],
  [b(25), 'verified', {}],
  [b(26), 'thinking', {}],
  [b(30), 'barge-in', { heard: LINES.barge.text, heardAt: LINES.barge.at, cps: LINES.barge.cps, said: '' }],
  [b(32), 'thinking', {}],
  [b(41), 'corrected', {}],
  [b(42), 'verified', {}],
  [b(43), 'answered', { said: LINES.answer.text, saidAt: LINES.answer.at }],
  [b(54), 'idle', {}]
]

/** Board operations in time order: [t, (board, ids) => void]. */
const OPS = [
  ...LANES.map(l => [l.since + 0.35, bd => bd.setLane(l.id, 'thinking', { epoch: 0 })]),
  [b(17), (bd, id) => { id.a = bd.write({ author: 'fast-1', text: 'Tests passed. CI went red on the lint step.', confidence: 0.5, epoch: 0 }); bd.setLane('fast-1', 'answered', { epoch: 0 }) }],
  [b(19), (bd, id) => { id.b = bd.write({ author: 'small-1', text: 'Lint is green. The red job is end-to-end: 1 of 40 failed.', confidence: 0.7, epoch: 0 }); bd.setLane('small-1', 'answered', { epoch: 0 }) }],
  [b(21), (bd, id) => { id.c = bd.write({ author: 'fast-2', text: 'Looks like a timeout in the checkout test.', confidence: 0.45, epoch: 0 }); bd.setLane('fast-2', 'answered', { epoch: 0 }) }],
  [b(24), (bd, id) => { id.d = bd.correct(id.a, { author: 'large-1', text: 'Unit: 212 passed. CI is red on one end-to-end test, checkout, which timed out.', confidence: 0.9 }); bd.setLane('large-1', 'answered', { epoch: 0 }) }],
  [b(25), (bd, id) => { bd.verify(id.b, { author: 'large-1' }) }],
  // The user barges in: the epoch bumps and every lane's epoch-0 work is cancelled.
  [b(30), bd => bd.bump('barge-in')],
  ...['fast-1', 'small-1', 'large-1'].map((a, i) => [b(31.5) + i * 0.18, bd => bd.setLane(a, 'thinking', { epoch: 1 })]),
  // The council was still on the old question; its answer lands late and the board refuses it.
  [b(33), bd => bd.tryWrite({ author: 'council', text: 'Root cause: a lint config change on main.', confidence: 0.6, epoch: 0 })],
  [b(36), (bd, id) => { id.e = bd.write({ author: 'fast-1', text: 'The checkout test timed out waiting for the payment stub.', confidence: 0.55, epoch: 1 }); bd.setLane('fast-1', 'answered', { epoch: 1 }) }],
  [b(38), (bd, id) => { id.f = bd.write({ author: 'small-1', text: 'It failed 3 of the last 20 runs.', confidence: 0.65, epoch: 1 }); bd.setLane('small-1', 'answered', { epoch: 1 }) }],
  [b(41), (bd, id) => {
    bd.verify(id.e, { author: 'large-1' })
    id.g = bd.correct(id.f, { author: 'large-1', text: 'Flaky: 3 of the last 20 runs, each on the payment stub timeout. A retry passes.', confidence: 0.92 })
    bd.setLane('large-1', 'answered', { epoch: 1 })
  }]
].sort((x, y) => x[0] - y[0])

/** Every read() the host would have polled, one per board change: [{at, read}]. */
export function reads(upTo = Infinity) {
  let clock = 0
  const board = createBlackboard({ now: () => clock })
  const ids = {}
  const out = [{ at: 0, read: board.read() }]
  for (const [at, op] of OPS) {
    if (at > upTo) break
    clock = at
    op(board, ids)
    out.push({ at, read: board.read() })
  }
  return out
}

const typedPart = (s, at, t, cps = 22) => (s ? s.slice(0, Math.max(0, Math.floor((t - at) * cps))) : '')

/** The view at t: exactly what a host's store would hold had it polled every change. */
export function viewAt(t) {
  const rs = reads(t)
  const last = rs[rs.length - 1].read
  const norm = normalize(last, LANES)
  const lanes = norm.lanes.filter(l => l.since <= t).map(l => {
    let textAt = null
    for (const r of rs) {
      const x = normalize(r.read, LANES).lanes.find(y => y.id === l.id)
      if (x?.text === l.text && l.text) { if (textAt == null) textAt = r.at } else textAt = null
    }
    return { ...l, textAt, pulseAt: textAt }
  })
  let call = { state: 'idle' }
  for (const [at, state, extra] of CALL) if (t >= at) call = { ...call, ...extra, state }
  return {
    call: { ...call, heard: call.heard ? typedPart(call.heard, call.heardAt, t, call.cps) : '', said: call.said || '' },
    lanes,
    epoch: last.epoch,
    feed: feedFrom(rs, t)
  }
}

/** Moments the render check asserts (same names as timeline.js). */
export const MOMENTS = { idle: b(2), listening: b(9), spinUp: b(16), supersede: b(27), bargeIn: b(35), answer: b(48) }
