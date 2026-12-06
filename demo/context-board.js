// The 'context-board' scenario: a ~43 s scripted call that shows the board v2 design (the ephemeral
// context board). One script drives both boards from the same beats, so ?board=v1 and ?board=v2 show the
// same call at the same t:
//   - the v1 ops write every draft, verify and correction to the classic blackboard (what v1 lists);
//   - the v2 events feed contextTimeline(): slots, evidence, decisions, heard-tracking, topics, call end.
// Neutral data. Kept out of SCENARIOS so the existing render and phone checks run exactly as before.
import { contextTimeline, createScenario } from '../dist/orbitals.js'

const lane = (id, role, model, since, extra = {}) => ({ id, role, model, since, ...extra })
const LANES = [
  lane('fast-1', 'fast', 'qwen3-0.6b-q8', 4.5),
  lane('fast-2', 'fast', 'llama-3.1-8b-instant', 4.8),
  lane('small-1', 'small', 'claude-haiku-4-5', 5.1),
  lane('large-1', 'large', 'claude-opus-5-5', 5.4),
  lane('agent-1', 'agent', 'coding-agent', 5.7)
]
const ROLE = Object.fromEntries(LANES.map(l => [l.id, l.role]))
/** Short names the OPEN line uses ("Why CI went red · Opus checking"). */
const NAME = { 'fast-1': 'Qwen', 'fast-2': 'Llama', 'small-1': 'Haiku', 'large-1': 'Opus', 'agent-1': 'Coding agent' }

const ops = []
const events = []
const ids = {}
const op = (at, fn) => ops.push([at, fn])
const ev = (at, e) => events.push({ at, ...e })
/** One lane result: a v1 board write (draft, or a verify / correction) and a v2 evidence event. */
function evidence(at, laneId, slot, claim, text, confidence, more = {}) {
  ev(at, { type: 'evidence', slot, lane: laneId, role: ROLE[laneId], label: NAME[laneId], claim, text, confidence, ...more })
  op(at, (b, id) => {
    if (more.v1verify) { b.verify(id[more.v1verify], { author: laneId }); b.setLane(laneId, 'answered', { epoch: b.epoch }); return }
    if (more.v1correct) { id[`${slot}:${claim}`] = b.correct(id[more.v1correct], { author: laneId, text, confidence }); b.setLane(laneId, 'answered', { epoch: b.epoch }); return }
    id[`${slot}:${claim}:${laneId}`] = b.write({ author: laneId, text, confidence, epoch: b.epoch })
    b.setLane(laneId, 'answered', { epoch: b.epoch })
  })
}
function work(at, laneId, slot) {
  ev(at, { type: 'work', slot, lane: laneId, role: ROLE[laneId], label: NAME[laneId] })
  op(at, b => b.setLane(laneId, 'thinking', { epoch: b.epoch }))
}

// ------------------------------------------------------------------ topic 1: the CI run
ev(1.0, { type: 'topic', id: 'ci', title: 'CI run' })
ev(1.0, { type: 'ask', id: 'q1', text: 'Did the test run pass, and why did CI go red?' })
// The editor splits the question into two slots (two OPEN lines).
ev(4.5, { type: 'slot', id: 'run', question: 'Did the test run pass?', label: 'Did the run pass', tag: 'Test run' })
ev(4.75, { type: 'slot', id: 'ci-red', question: 'Why did CI go red?', label: 'Why CI went red', tag: 'Why CI went red' })
work(4.9, 'fast-1', 'run')
work(5.2, 'fast-2', 'ci-red')
work(5.5, 'small-1', 'run')
work(5.8, 'large-1', 'run')
work(6.1, 'agent-1', 'ci-red')
// Fast drafts stay in their chips (one lane, unverified).
evidence(7.0, 'fast-1', 'run', 'pass-0', 'Passed: 212 tests, 0 skipped', 0.55)
evidence(8.0, 'fast-2', 'ci-red', 'lint', 'The lint step failed', 0.45)
// A second, independent lane agrees: the editor promotes ONE conclusion card with two backer dots.
evidence(9.2, 'small-1', 'run', 'pass-0', 'Passed: 212 tests, 0 skipped', 0.62)
// The large lane verifies: a third dot, confidence up, the check draws. Then it moves to the CI question.
evidence(11.4, 'large-1', 'run', 'pass-0', 'Passed: 212 tests, 0 skipped', 0.9, { verified: true, v1verify: 'run:pass-0:small-1' })
work(12.2, 'large-1', 'ci-red')
// The voice reads the board and says only what is new.
ev(13.3, { type: 'read' })
ev(13.5, { type: 'speak', ids: ['run'] })
ev(18.6, { type: 'heard', ids: ['run'] })
// CI cause: the coding agent's draft stays in its chip until Opus agrees (verified): conclusion, two dots.
evidence(16.6, 'agent-1', 'ci-red', 'flaky', 'A flaky end-to-end test; it passed on retry', 0.7)
evidence(18.6, 'large-1', 'ci-red', 'flaky', 'A flaky end-to-end test; it passed on retry', 0.88, { verified: true })
ev(20.4, { type: 'read' })
ev(20.6, { type: 'speak', ids: ['ci-red'] })
ev(24.6, { type: 'heard', ids: ['ci-red'] })
// The agent reads the test report: 3 were skipped. The user already heard "0 skipped", so this is the
// one thing allowed to interrupt: the card turns CHANGED and the voice corrects itself.
work(21.0, 'agent-1', 'run')
evidence(25.2, 'agent-1', 'run', 'pass-3', 'Passed: 212 tests, 3 skipped', 0.93, { verified: true, corrects: 'pass-0', say: 'Actually, 3 were skipped, not 0.', v1correct: 'run:pass-0:fast-1' })
ev(25.4, { type: 'read' })
ev(25.5, { type: 'speak', ids: ['run'] })
ev(27.6, { type: 'heard', ids: ['run'] })
work(25.6, 'large-1', 'run')
evidence(26.6, 'large-1', 'run', 'pass-3', 'Passed: 212 tests, 3 skipped', 0.9, { verified: true, v1verify: 'run:pass-3' })
// A decision for the user pins on top.
ev(28.2, { type: 'decision', id: 'rerun', text: 'Re-run the flaky job?', actions: ['Re-run', 'Not now'], lane: 'agent-1', role: 'agent' })
op(28.2, b => { b.write({ author: 'agent-1', text: 'Re-run the flaky job? Needs your OK.', confidence: 0.8, epoch: b.epoch }) })
ev(28.4, { type: 'read' })
ev(28.5, { type: 'speak', ids: ['rerun'] })
ev(30.6, { type: 'heard', ids: ['rerun'] })

// ------------------------------------------------------------------ topic 2: the calendar
ev(32.8, { type: 'ask', id: 'q2', text: "Ok, what's on my calendar?" })
ev(32.8, { type: 'topic', id: 'cal', title: 'Calendar' })
ev(33.3, { type: 'slot', id: 'today', question: "What's on the calendar today?", label: "Today's calendar", tag: 'Today' })
work(33.5, 'small-1', 'today')
work(33.7, 'fast-1', 'today')
for (const [i, id] of ['fast-2', 'large-1', 'agent-1'].entries()) op(33.0 + i * 0.25, b => b.setLane(id, 'retired', { epoch: b.epoch }))
evidence(35.0, 'fast-1', 'today', 'two', 'Design review 2 pm, 1:1 at 4 pm', 0.6)
evidence(35.8, 'small-1', 'today', 'two', 'Design review 2 pm, 1:1 at 4 pm', 0.92, { verified: true, v1verify: 'today:two:fast-1' })
ev(36.2, { type: 'read' })
ev(36.4, { type: 'speak', ids: ['today'] })
ev(39.0, { type: 'heard', ids: ['today'] })
// Call end: "keep that" keeps the board to notes; otherwise it would be discarded.
ev(40.6, { type: 'end', keep: true })
for (const [i, id] of ['fast-1', 'small-1'].entries()) op(40.6 + i * 0.25, b => b.setLane(id, 'retired', { epoch: b.epoch }))

const base = createScenario({
  id: 'context-board',
  title: 'Context board (v2)',
  blurb: 'Board v2: one card per question, drafts stay in the lanes, agreement adds dots not cards, the voice says only what is new, one interrupt for a heard correction, topics shelve, call end keeps to notes.',
  duration: 43,
  theme: 'talk',
  limit: 12,
  lanes: LANES,
  call: [
    [0, 'idle'],
    [1.0, 'listening', { heard: 'Did the test run pass, and why did CI go red?', heardAt: 1.1, cps: 14 }],
    [4.4, 'dispatching'],
    [5.8, 'thinking'],
    [13.5, 'answered', { said: 'The test run passed: 212 tests, none skipped. Still checking why CI went red.', saidAt: 13.5 }],
    [18.6, 'thinking'],
    [20.6, 'answered', { said: 'CI went red on one flaky end-to-end test. It passed on retry.', saidAt: 20.6 }],
    [25.5, 'corrected', { said: 'Actually, 3 were skipped, not 0.', saidAt: 25.5 }],
    [28.5, 'answered', { said: 'Want me to re-run the flaky job?', saidAt: 28.5 }],
    [31.2, 'listening', { heard: "Ok, what's on my calendar?", heardAt: 31.3, said: '', cps: 14 }],
    [33.4, 'thinking'],
    [36.4, 'answered', { said: 'Design review at two, and a one-to-one at four.', saidAt: 36.4 }],
    [39.6, 'listening', { heard: 'Keep that.', heardAt: 39.7, said: '', cps: 12 }],
    [40.8, 'answered', { said: 'Kept to your notes.', saidAt: 40.9 }],
    [42.6, 'idle']
  ],
  ops,
  captions: [
    [0, 'An ephemeral context board'], [1.0, 'One question, two parts'], [4.5, 'The editor splits it into two slots'],
    [7.0, 'Fast drafts stay in their lanes'], [9.2, 'Two lanes agree: one card, two dots'], [11.4, 'Opus verifies: three dots'],
    [13.5, 'The voice says only what is new'], [18.6, 'The CI cause is concluded'], [25.2, 'A heard card changes: the one interrupt'],
    [28.2, 'A decision pins on top'], [32.8, 'New topic: the old cards shelve'], [35.8, 'A new conclusion'], [40.6, '"Keep that": kept to notes']
  ],
  moments: { slots: 6.6, drafts: 8.4, agree: 10.0, verify: 12.4, speaking: 16.0, ciCause: 20.0, changed: 26.4, needs: 29.4, topic: 34.2, kept: 42.0 }
})

const timeline = contextTimeline(events, { cap: 5, fadeAfter: 14 })

export const contextBoard = {
  ...base,
  events,
  timeline,
  viewAt(t) { return { ...base.viewAt(t), context: timeline } }
}
