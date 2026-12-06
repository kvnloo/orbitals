// The scripted demo: one call, about 27 seconds, fully deterministic. viewAt(t) replays the board up
// to t and returns the view the kit renders, so ?t= seeks frame-exact and films can capture any time.
// Content is neutral and Talk-shaped: the user asks whether the test run passed.
// Imports the committed bundle, so the demo runs from a static server with no build or node_modules.
import { createBlackboard, feedFrom, normalize } from '../dist/orbitals.js'

export const DURATION = 27

/** Lane config: the optional list a host passes beside Blackboard.read(). `since` = spin-up time. */
export const LANES = [
  { id: 'fast-1', role: 'fast', model: 'qwen3-0.6b-q8', since: 4.2 },
  { id: 'fast-2', role: 'fast', model: 'llama-3.1-8b-instant', since: 4.55 },
  { id: 'small-1', role: 'small', model: 'qwen3.5-4b', since: 4.9 },
  { id: 'small-2', role: 'small', model: 'claude-haiku-4-5', effort: 'standard', since: 5.25 },
  { id: 'large-1', role: 'large', model: 'claude-sonnet-5', since: 5.65 },
  { id: 'council', role: 'council', model: 'socratic-council', since: 6.1 }
]

const QUESTION = 'Did the test run pass?'
const BARGE = 'What about the end-to-end tests?'
const ANSWER = 'Yes. Unit: 212 passed, 3 skipped. End-to-end: all 40 passed, one after a retry.'
const CUT = 'So far the unit suite passed: 212 tests, three skipped, and'

/** The voice's state over time: [from, state, extra]. */
const CALL = [
  [0, 'idle', {}],
  [2.0, 'listening', { heard: QUESTION, heardAt: 2.0 }],
  [3.8, 'thinking', {}],
  [10.4, 'verified', {}],
  [11.2, 'thinking', {}],
  [11.6, 'corrected', {}],
  [12.3, 'answered', { said: CUT, saidAt: 12.3 }],
  [13.6, 'barge-in', { heard: BARGE, heardAt: 13.6, said: '' }],
  [14.3, 'thinking', {}],
  [18.8, 'verified', {}],
  [19.6, 'thinking', {}],
  [20.6, 'answered', { said: ANSWER, saidAt: 20.6 }],
  [25.2, 'idle', {}]
]

/** Board operations in time order: [t, (board, ids) => void]. */
const OPS = [
  ...LANES.map(l => [l.since + 0.35, b => b.setLane(l.id, 'thinking', { epoch: 0 })]),
  [6.8, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'Yes: 212 passed, 0 failed on the last run.', confidence: 0.55, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }],
  [7.6, (b, id) => { id.b = b.write({ author: 'small-1', text: 'That run was the unit suite; the end-to-end job started after it.', confidence: 0.7, epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }],
  [8.5, (b, id) => { id.c = b.write({ author: 'fast-2', text: 'CI is green on main.', confidence: 0.5, epoch: 0 }); b.setLane('fast-2', 'answered', { epoch: 0 }) }],
  [10.4, (b, id) => { b.verify(id.b, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 0 }) }],
  [11.6, (b, id) => { id.d = b.correct(id.a, { author: 'large-1', text: '212 passed and 3 skipped; one flaky test passed on retry.', confidence: 0.9 }) }],
  [13.6, b => b.bump('barge-in')],
  ...['fast-1', 'small-2', 'large-1', 'council'].map((a, i) => [14.3 + i * 0.15, b => b.setLane(a, 'thinking', { epoch: 1 })]),
  // A result dispatched before the barge-in lands late: the board refuses it (StaleEpoch).
  [14.9, b => b.tryWrite({ author: 'fast-2', text: 'The end-to-end job looks green too.', confidence: 0.4, epoch: 0 })],
  [16.4, (b, id) => { id.e = b.write({ author: 'small-2', text: 'End-to-end: 38 of 40 passed; 2 still running.', confidence: 0.6, epoch: 1 }); b.setLane('small-2', 'answered', { epoch: 1 }) }],
  [17.6, (b, id) => { id.f = b.write({ author: 'fast-1', text: 'The last two end-to-end specs just passed.', confidence: 0.5, epoch: 1 }); b.setLane('fast-1', 'answered', { epoch: 1 }) }],
  [18.8, (b, id) => { id.g = b.correct(id.e, { author: 'large-1', text: 'End-to-end: all 40 passed; one needed a retry.', confidence: 0.92 }); b.verify(id.f, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 1 }) }],
  [19.8, b => { b.write({ author: 'council', text: 'Both suites are green; nothing blocks the merge.', confidence: 0.85, epoch: 1 }); b.setLane('council', 'answered', { epoch: 1 }) }]
].sort((a, b) => a[0] - b[0])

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
  // A lane's words "arrived" at the first read where its text became what it is now.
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
    call: { ...call, heard: call.heard ? typedPart(call.heard, call.heardAt, t) : '', said: call.said || '' },
    lanes,
    epoch: last.epoch,
    feed: feedFrom(rs, t)
  }
}

/** Five moments worth capturing (also used by the render check). */
export const MOMENTS = { idle: 1.0, listening: 3.0, spinUp: 5.9, supersede: 12.6, bargeIn: 15.4, answer: 23.0 }
