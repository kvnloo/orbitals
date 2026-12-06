// Scripted, deterministic scenarios for the demo, gallery and films. Each is a createScenario() spec:
// lanes (with spin-up times), the voice's track, and timed board operations. viewAt(t) is pure, so
// ?scenario=<id>&t=<s> and window.__lanesKit.seek(t) are frame-exact. Content is neutral and
// Talk-shaped. Imports the committed bundle, so it runs from a static server with no build.
import { createScenario } from '../dist/orbitals.js'

const lane = (id, role, model, since, extra = {}) => ({ id, role, model, since, ...extra })
const thinking = (ls, epoch = 0, gap = 0.35) => ls.map(l => [l.since + gap, b => b.setLane(l.id, 'thinking', { epoch })])

// ------------------------------------------------------------------ (a) ci-triage
const CI_LANES = [
  lane('fast-1', 'fast', 'qwen3-0.6b-q8', 4.2),
  lane('fast-2', 'fast', 'llama-3.1-8b-instant', 4.55),
  lane('small-1', 'small', 'qwen3.5-4b', 4.9),
  lane('small-2', 'small', 'claude-haiku-4-5', 5.25, { effort: 'standard' }),
  lane('large-1', 'large', 'claude-sonnet-5', 5.65),
  lane('council', 'council', 'socratic-council', 6.1)
]
const ciTriage = createScenario({
  id: 'ci-triage',
  title: 'CI triage',
  blurb: 'Did the test run pass? Six lanes draft, verify and correct; a barge-in cancels epoch 0; the voice answers once.',
  duration: 30,
  theme: 'talk',
  lanes: CI_LANES,
  call: [
    [0, 'idle'],
    [1.6, 'listening', { heard: 'Did the test run pass?', heardAt: 1.7, cps: 13 }],
    [3.8, 'dispatching'],
    [5.0, 'thinking'],
    [10.4, 'verified'],
    [11.4, 'corrected'],
    [12.6, 'answered', { said: 'So far the unit suite passed: 212 tests, three skipped, and', saidAt: 12.7 }],
    [14.0, 'barge-in', { heard: 'What about the end-to-end tests?', heardAt: 14.0, said: '' }],
    [15.0, 'thinking'],
    [19.2, 'verified'],
    [20.4, 'answered', { said: 'Yes. Unit: 212 passed, 3 skipped. End-to-end: all 40 passed, one after a retry.', saidAt: 20.5 }],
    [27.4, 'idle']
  ],
  ops: [
    ...thinking(CI_LANES),
    [6.8, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'Yes: 212 passed, 0 failed on the last run.', confidence: 0.55, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }],
    [7.7, (b, id) => { id.b = b.write({ author: 'small-1', text: 'That run was the unit suite; the end-to-end job started after it.', confidence: 0.7, epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }],
    [8.6, (b, id) => { id.c = b.write({ author: 'fast-2', text: 'CI is green on main.', confidence: 0.5, epoch: 0 }); b.setLane('fast-2', 'answered', { epoch: 0 }) }],
    [10.0, (b, id) => { b.verify(id.b, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 0 }) }],
    [11.2, (b, id) => { id.d = b.correct(id.a, { author: 'large-1', text: '212 passed and 3 skipped; one flaky test passed on retry.', confidence: 0.9 }) }],
    [14.0, b => b.bump('barge-in')],
    ...['fast-1', 'small-2', 'large-1', 'council'].map((a, i) => [14.6 + i * 0.15, b => b.setLane(a, 'thinking', { epoch: 1 })]),
    // A result dispatched before the barge-in lands late: the board refuses it (StaleEpoch).
    [15.4, b => b.tryWrite({ author: 'fast-2', text: 'The end-to-end job looks green too.', confidence: 0.4, epoch: 0 })],
    [16.6, (b, id) => { id.e = b.write({ author: 'small-2', text: 'End-to-end: 38 of 40 passed; 2 still running.', confidence: 0.6, epoch: 1 }); b.setLane('small-2', 'answered', { epoch: 1 }) }],
    [17.6, (b, id) => { id.f = b.write({ author: 'fast-1', text: 'The last two end-to-end specs just passed.', confidence: 0.5, epoch: 1 }); b.setLane('fast-1', 'answered', { epoch: 1 }) }],
    [18.8, (b, id) => { id.g = b.correct(id.e, { author: 'large-1', text: 'End-to-end: all 40 passed; one needed a retry.', confidence: 0.92 }); b.verify(id.f, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 1 }) }],
    [19.8, b => { b.write({ author: 'council', text: 'Both suites are green; nothing blocks the merge.', confidence: 0.85, epoch: 1 }); b.setLane('council', 'answered', { epoch: 1 }) }],
    ...['fast-1', 'fast-2', 'small-1', 'small-2', 'council', 'large-1'].map((a, i) => [26.2 + i * 0.3, b => b.setLane(a, 'retired', { epoch: 1 })])
  ],
  captions: [
    [0, 'One voice, helper lanes behind it'], [1.6, 'You ask a question'], [4.2, 'Lanes spring out of the orb'],
    [6.8, 'Fast lanes land drafts on the board'], [10.0, 'The large lane verifies one'], [11.2, '…and corrects another'],
    [14.0, 'You barge in: epoch 0 → 1'], [15.4, 'A late write bounces off the epoch ring'], [18.8, 'New answers, verified'],
    [20.4, 'The voice answers once'], [26.2, 'Lanes retire into the orb']
  ],
  moments: { spinUp: 5.9, verify: 10.9, supersede: 12.4, bargeIn: 14.4, refused: 15.9, answer: 23.0, retire: 27.0 }
})

// ------------------------------------------------------------------ (b) parallel-research
const PR_LANES = [
  lane('fast-1', 'fast', 'qwen3-1.7b', 3.4),
  lane('small-1', 'small', 'claude-haiku-4-5', 3.7),
  lane('small-2', 'small', 'gemini-3-flash', 4.0),
  lane('large-1', 'large', 'gpt-5.2', 4.3),
  lane('large-2', 'large', 'claude-opus-5-5', 4.6),
  lane('large-3', 'large', 'gemini-3-pro', 4.9),
  lane('council', 'council', 'socratic-council', 5.3)
]
const parallelResearch = createScenario({
  id: 'parallel-research',
  title: 'Parallel research',
  blurb: 'Compare three schema libraries: seven lanes across five providers fan out, converge, and one dispute goes to council.',
  duration: 34,
  theme: 'dash',
  zoom: 1.3, // seven lanes: the 1080p stage scales the panel a little less so every row fits
  lanes: PR_LANES,
  call: [
    [0, 'idle'],
    [1.0, 'listening', { heard: 'Compare zod, valibot and arktype for our form schemas.', heardAt: 1.1, cps: 14 }],
    [3.2, 'dispatching'],
    [5.4, 'searching'],
    [12.0, 'thinking'],
    [16.8, 'conflict'],
    [18.0, 'escalating'],
    [19.2, 'council'],
    [25.6, 'verified'],
    [26.6, 'answered', { said: 'Use valibot for the forms: it is the smallest per schema. Keep zod for shared API types, where its ecosystem matters. Arktype is fastest but newest.', saidAt: 26.7 }],
    [33.4, 'idle']
  ],
  ops: [
    ...thinking(PR_LANES.slice(0, 6)),
    [7.0, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'All three validate at runtime and infer TypeScript types.', confidence: 0.5, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }],
    [8.4, (b, id) => { id.b = b.write({ author: 'small-1', text: 'Zod has the largest ecosystem: form, tRPC and OpenAPI adapters.', confidence: 0.7, epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }],
    [9.6, (b, id) => { id.c = b.write({ author: 'small-2', text: 'Valibot is modular, so unused validators tree-shake away.', confidence: 0.68, epoch: 0 }); b.setLane('small-2', 'answered', { epoch: 0 }) }],
    [11.6, (b, id) => { id.d = b.write({ author: 'large-1', text: 'Bundle: valibot is smallest for a typical form; zod is several times larger.', confidence: 0.82, epoch: 0 }); b.setLane('large-1', 'answered', { epoch: 0 }) }],
    [13.0, (b, id) => { b.verify(id.b, { author: 'large-2' }); b.setLane('large-2', 'answered', { epoch: 0 }) }],
    [14.6, (b, id) => { id.e = b.write({ author: 'large-2', text: 'Arktype parses fastest in benchmarks, but its API is the newest.', confidence: 0.8, epoch: 0 }) }],
    [16.8, (b, id) => { id.f = b.write({ author: 'large-3', text: 'With zod 4 mini the bundle gap mostly closes.', confidence: 0.7, epoch: 0, disputes: id.d }); b.setLane('large-3', 'answered', { epoch: 0 }) }],
    [18.0, (b, id) => { id.g = b.write({ author: 'small-2', kind: 'meta', to: 'council', text: 'GPT and Gemini disagree on bundle size. Sending it to council.', epoch: 0 }) }],
    [18.6, b => b.setLane('council', 'thinking', { epoch: 0 })],
    [19.2, b => b.convene({ id: 'c1', topic: 'Bundle size: valibot vs zod 4 mini', seats: ['claude-opus-5-5', 'gpt-5.2', 'gemini-3-pro'], rounds: 3 })],
    [20.4, b => b.round(1)], [22.0, b => b.round(2)], [23.6, b => b.round(3)],
    [25.0, (b, id) => { b.verdict(); id.v = b.correct(id.f, { author: 'council', kind: 'verdict', seats: 3, rounds: 3, text: 'Zod 4 mini narrows the gap, but valibot stays smallest for form schemas.', confidence: 0.9 }); b.setLane('council', 'answered', { epoch: 0 }) }],
    [25.6, (b, id) => { b.verify(id.d, { author: 'council' }) }],
    [26.4, b => b.closeCouncil()],
    ...['fast-1', 'small-1', 'small-2'].map((a, i) => [31.0 + i * 0.3, b => b.setLane(a, 'retired', { epoch: 0 })])
  ],
  captions: [
    [0, 'Seven lanes, five providers'], [1.0, '“Compare these three libraries”'], [3.4, 'The question fans out'],
    [7.0, 'Fast and small lanes report first'], [11.6, 'Large lanes go deep'], [16.8, 'Two large lanes disagree'],
    [18.0, 'A lane escalates to council'], [19.2, 'Council: three seats, three rounds'], [25.0, 'Verdict lands on the board'],
    [26.6, 'The voice gives one answer'], [31.0, 'Small lanes retire']
  ],
  moments: { fanOut: 6.0, converge: 12.4, conflict: 17.9, escalate: 19.0, council: 22.4, verdict: 26.1, answer: 29.0 }
})

// ------------------------------------------------------------------ (c) council-dispute
const CD_LANES = [
  lane('small-1', 'small', 'claude-haiku-4-5', 3.6),
  lane('large-1', 'large', 'claude-opus-5-5', 4.0),
  lane('large-2', 'large', 'gpt-5.2', 4.4),
  lane('council', 'council', 'socratic-council', 4.8)
]
const councilDispute = createScenario({
  id: 'council-dispute',
  title: 'Council dispute',
  blurb: 'Two large lanes disagree about dropping an endpoint; a three-seat council debates three rounds and its verdict corrects the verified entry.',
  duration: 32,
  theme: 'paper',
  lanes: CD_LANES,
  call: [
    [0, 'idle'],
    [1.0, 'listening', { heard: 'Is it safe to drop the legacy login endpoint this release?', heardAt: 1.1, cps: 14 }],
    [3.4, 'thinking'],
    [8.8, 'verified'],
    [11.0, 'conflict'],
    [13.0, 'council'],
    [22.6, 'corrected'],
    [24.0, 'answered', { said: 'Not yet. The mobile app still refreshes tokens through it. Drop it after the next mobile release ships.', saidAt: 24.1 }],
    [30.6, 'idle']
  ],
  ops: [
    ...thinking(CD_LANES.slice(0, 3)),
    [6.4, (b, id) => { id.a = b.write({ author: 'small-1', text: 'Server logs show no calls to it in the last 30 days.', confidence: 0.66, epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }],
    [8.6, (b, id) => { b.verify(id.a, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 0 }) }],
    [11.0, (b, id) => { id.b = b.write({ author: 'large-2', text: 'Not safe: the mobile app refreshes tokens through it, and those calls skip the web logs.', confidence: 0.78, epoch: 0, disputes: id.a }); b.setLane('large-2', 'answered', { epoch: 0 }) }],
    [12.4, b => b.setLane('council', 'thinking', { epoch: 0 })],
    [13.0, b => b.convene({ id: 'c1', topic: 'Drop the legacy login endpoint?', seats: ['claude-opus-5-5', 'gpt-5.2', 'gemini-3-pro'], rounds: 3 })],
    [14.6, b => b.round(1)], [17.4, b => b.round(2)], [20.2, b => b.round(3)],
    [22.4, (b, id) => { b.verdict(); id.v = b.correct(id.a, { author: 'council', kind: 'verdict', seats: 3, rounds: 3, text: 'Not yet: mobile token refresh still uses it. Drop it after the next mobile release.', confidence: 0.93 }); b.setLane('council', 'answered', { epoch: 0 }) }],
    [23.6, b => b.closeCouncil()],
    [28.6, b => b.setLane('small-1', 'retired', { epoch: 0 })]
  ],
  captions: [
    [0, 'Four lanes and a council'], [1.0, 'A risky question'], [6.4, 'A small lane finds no traffic'], [8.6, 'A large lane verifies it'],
    [11.0, 'The other large lane disputes it'], [13.0, 'Council convenes: three seats'], [14.6, 'Round 1'], [17.4, 'Round 2'], [20.2, 'Round 3'],
    [22.4, 'The verdict corrects the verified entry'], [24.0, 'The voice answers'], [28.6, 'Done']
  ],
  moments: { verified: 9.6, conflict: 12.1, convene: 13.8, rounds: 18.0, verdict: 23.6, answer: 27.0 }
})

// ------------------------------------------------------------------ (d) interrupt-storm
const IS_LANES = [
  lane('fast-1', 'fast', 'qwen3-1.7b', 3.0),
  lane('small-1', 'small', 'claude-haiku-4-5', 3.3),
  lane('large-1', 'large', 'claude-sonnet-5', 3.6)
]
const interruptStorm = createScenario({
  id: 'interrupt-storm',
  title: 'Interrupt storm',
  blurb: 'You barge in twice: epochs 0 → 1 → 2, late writes from old epochs bounce off the ring, and the voice recovers to answer once.',
  duration: 30,
  theme: 'synth',
  lanes: IS_LANES,
  call: [
    [0, 'idle'],
    [0.8, 'listening', { heard: 'Summarise the open pull requests.', heardAt: 0.9, cps: 14 }],
    [2.8, 'thinking'],
    [6.6, 'barge-in', { heard: 'Actually, only the ones waiting on me.', heardAt: 6.6, said: '' }],
    [8.2, 'thinking'],
    [12.0, 'answered', { said: 'Two are waiting on you: the cache fix and', saidAt: 12.1 }],
    [13.8, 'barge-in', { heard: 'Which one is oldest?', heardAt: 13.8, said: '' }],
    [15.2, 'thinking'],
    [19.4, 'verified'],
    [20.4, 'answered', { said: 'The cache fix. It has waited six days for your review; the other one opened yesterday.', saidAt: 20.5 }],
    [28.0, 'idle']
  ],
  ops: [
    ...thinking(IS_LANES),
    [5.0, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'Seven pull requests are open.', confidence: 0.6, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }],
    [6.6, b => b.bump('barge-in')],
    ...IS_LANES.map((l, i) => [7.2 + i * 0.15, b => b.setLane(l.id, 'thinking', { epoch: 1 })]),
    [8.0, b => b.tryWrite({ author: 'small-1', text: 'Three are drafts; four are ready for review.', confidence: 0.6, epoch: 0 })],
    [10.2, (b, id) => { id.b = b.write({ author: 'fast-1', text: 'Two wait on your review: the cache fix and the docs update.', confidence: 0.62, epoch: 1 }); b.setLane('fast-1', 'answered', { epoch: 1 }) }],
    [11.4, (b, id) => { b.verify(id.b, { author: 'small-1' }); b.setLane('small-1', 'answered', { epoch: 1 }) }],
    [13.8, b => b.bump('barge-in')],
    ...IS_LANES.map((l, i) => [14.4 + i * 0.15, b => b.setLane(l.id, 'thinking', { epoch: 2 })]),
    [15.0, b => b.tryWrite({ author: 'large-1', text: 'Of the seven, two are stale for over a week.', confidence: 0.7, epoch: 0 })],
    [16.0, b => b.tryWrite({ author: 'large-1', text: 'Both are small; the docs update can merge as is.', confidence: 0.7, epoch: 1 })],
    [17.6, (b, id) => { id.c = b.write({ author: 'fast-1', text: 'The cache fix is oldest: opened six days ago.', confidence: 0.6, epoch: 2 }); b.setLane('fast-1', 'answered', { epoch: 2 }) }],
    [19.0, (b, id) => { b.verify(id.c, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 2 }) }],
    ...IS_LANES.map((l, i) => [26.4 + i * 0.3, b => b.setLane(l.id, 'retired', { epoch: 2 })])
  ],
  captions: [
    [0, 'Three lanes'], [0.8, 'You ask'], [5.0, 'A first draft lands'], [6.6, 'Barge-in: epoch 0 → 1'], [8.0, 'Epoch 0 write refused'],
    [10.2, 'Lanes answer the new question'], [12.0, 'The voice starts…'], [13.8, 'Barge-in again: epoch 1 → 2'], [15.0, 'Two late writes bounce'],
    [17.6, 'Fresh answer, verified'], [20.4, 'The voice answers once'], [26.4, 'Lanes retire']
  ],
  moments: { first: 5.6, barge1: 6.9, refused1: 8.5, barge2: 14.1, refused2: 15.4, refused3: 16.4, answer: 23.0 }
})

// ------------------------------------------------------------------ (e) delegate-long-run
const DL_LANES = [
  lane('agent', 'agent', 'coding-agent', 4.4),
  lane('fast-1', 'fast', 'qwen3-1.7b', 9.4),
  lane('small-1', 'small', 'claude-haiku-4-5', 18.4)
]
const STEPS = [
  [7.0, 0.2, 'Reproduced: the checkout test fails 3 of 20 runs.'],
  [11.6, 0.45, 'Cause: the payment stub replies after the 5 s timeout.'],
  [16.2, 0.65, 'Fix: wait for the stub’s ready event.'],
  [21.4, 0.85, 'Ran it 50 times: all green.'],
  [26.8, 1.0, 'Opened a pull request with the fix.']
]
const delegateLongRun = createScenario({
  id: 'delegate-long-run',
  title: 'Delegate a long run',
  blurb: 'A background agent fixes a flaky test and opens a PR, posting milestones, while the voice keeps chatting; it announces once at the end.',
  duration: 36,
  theme: 'glass',
  lanes: DL_LANES,
  call: [
    [0, 'idle'],
    [0.8, 'listening', { heard: 'Fix the flaky checkout test and open a PR.', heardAt: 0.9, cps: 14 }],
    [3.4, 'answered', { said: 'On it. I will tell you when the PR is up.', saidAt: 3.5 }],
    [6.6, 'working', { said: '' }],
    [8.4, 'listening', { heard: 'Meanwhile, what is on my calendar this afternoon?', heardAt: 8.4 }],
    [10.4, 'thinking'],
    [11.4, 'answered', { said: 'Two things: the design review at two, and a one-to-one at four.', saidAt: 11.5 }],
    [16.4, 'working', { said: '' }],
    [17.4, 'listening', { heard: 'What is the design review about?', heardAt: 17.4 }],
    [19.0, 'thinking'],
    [20.0, 'answered', { said: 'The new settings page. Two mockups to choose between.', saidAt: 20.1 }],
    [24.4, 'working', { said: '' }],
    [27.8, 'answered', { said: 'The flaky test is fixed and the pull request is open.', saidAt: 27.9 }],
    [33.0, 'idle']
  ],
  ops: [
    [4.8, b => b.setLane('agent', 'thinking', { epoch: 0 })],
    ...STEPS.map(([at, p, text], i) => [at, (b, id) => { id[`s${i}`] = b.write({ author: 'agent', kind: 'progress', progress: p, text, confidence: null, epoch: 0, supersedes: i ? id[`s${i - 1}`] : null }) }]),
    [9.8, b => b.setLane('fast-1', 'thinking', { epoch: 0 })],
    [10.9, (b, id) => { id.c = b.write({ author: 'fast-1', text: 'Design review at 2 pm; one-to-one at 4 pm.', confidence: 0.8, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }],
    [18.8, b => b.setLane('small-1', 'thinking', { epoch: 0 })],
    [19.6, (b, id) => { id.d = b.write({ author: 'small-1', text: 'Review of the settings page: two mockups.', confidence: 0.75, epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }],
    [24.0, b => b.setLane('fast-1', 'retired', { epoch: 0 })],
    [25.0, b => b.setLane('small-1', 'retired', { epoch: 0 })],
    [27.2, b => b.setLane('agent', 'answered', { epoch: 0 })],
    [33.6, b => b.setLane('agent', 'retired', { epoch: 0 })]
  ],
  captions: [
    [0, 'Hand off a long job'], [0.8, '“Fix the flaky test and open a PR”'], [4.4, 'A background agent takes it'], [7.0, 'Milestones land on the board'],
    [8.4, 'Meanwhile you keep talking'], [11.6, 'The run keeps going'], [17.4, 'Another question'], [21.4, 'Almost there'],
    [26.8, 'Pull request opened'], [27.8, 'The voice announces it once'], [33.6, 'The agent retires']
  ],
  moments: { handoff: 5.4, milestone: 8.1, chat: 12.4, progress: 17.0, chat2: 21.0, done: 27.4, announce: 30.0 }
})

// ------------------------------------------------------------------ (f) lane-failure
const LF_LANES = [
  lane('fast-1', 'fast', 'qwen3-1.7b', 3.2),
  lane('small-1', 'small', 'deepseek-v4.1-flash-free', 3.5),
  lane('small-2', 'small', 'claude-haiku-4-5', 3.8),
  lane('large-1', 'large', 'claude-sonnet-5', 4.1)
]
const laneFailure = createScenario({
  id: 'lane-failure',
  title: 'Lane failure',
  blurb: 'A personal question: the privacy filter locks out a non-approved provider, a lane times out and retries on a local model, the rest verify.',
  duration: 30,
  theme: 'terminal',
  lanes: LF_LANES,
  call: [
    [0, 'idle'],
    [0.8, 'listening', { heard: 'What did I spend on groceries last month? Is that more than usual?', heardAt: 0.9, cps: 15 }],
    [3.0, 'thinking'],
    [9.2, 'error'],
    [10.2, 'thinking'],
    [17.0, 'verified'],
    [18.2, 'answered', { said: 'About 410 dollars across nine shops. That is 12 percent above your six-month average.', saidAt: 18.3 }],
    [25.6, 'idle']
  ],
  ops: [
    [3.55, b => b.setLane('fast-1', 'thinking', { epoch: 0 })],
    [4.9, b => b.block('small-1', 'Personal data: this provider is not approved for it.', { epoch: 0 })],
    [4.15, b => b.setLane('small-2', 'thinking', { epoch: 0 })],
    [4.45, b => b.setLane('large-1', 'thinking', { epoch: 0 })],
    [7.0, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'About $410 across 9 receipts last month.', confidence: 0.6, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }],
    [9.2, b => b.setLane('small-2', 'timeout', { epoch: 0 })],
    [10.6, b => { b.rebind('small-2', 'qwen3.5-4b'); b.setLane('small-2', 'retrying', { epoch: 0 }) }],
    [13.6, (b, id) => { id.b = b.write({ author: 'small-2', text: 'That is 12% above the six-month average of $366.', confidence: 0.7, epoch: 0 }); b.setLane('small-2', 'answered', { epoch: 0 }) }],
    [15.6, (b, id) => { b.verify(id.a, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 0 }) }],
    [16.6, (b, id) => { b.verify(id.b, { author: 'large-1' }) }],
    ...['fast-1', 'small-2', 'large-1'].map((a, i) => [26.4 + i * 0.3, b => b.setLane(a, 'retired', { epoch: 0 })])
  ],
  captions: [
    [0, 'A personal question'], [3.2, 'Four lanes spin up'], [4.9, 'Privacy filter: a free cloud lane is locked out'], [7.0, 'The local lane drafts'],
    [9.2, 'A lane times out'], [10.6, 'Rebound to a local model: retry'], [13.6, 'The retry lands'], [15.6, 'The large lane verifies both'],
    [18.2, 'The voice answers'], [26.4, 'Lanes retire']
  ],
  moments: { blocked: 5.6, draft: 7.6, timeout: 9.7, rebind: 10.9, retry: 12.4, verified: 17.2, answer: 21.0 }
})

export const SCENARIOS = { 'ci-triage': ciTriage, 'parallel-research': parallelResearch, 'council-dispute': councilDispute, 'interrupt-storm': interruptStorm, 'delegate-long-run': delegateLongRun, 'lane-failure': laneFailure }
export const SCENARIO_IDS = Object.keys(SCENARIOS)

// ------------------------------------------------------------------ animation states, one at a time (loops)
// Each is a tiny scenario a few seconds long that shows exactly one state, for the gallery's states strip.
const one = (id, title, duration, lanes, call, ops, note) => createScenario({ id, title, blurb: note, duration, lanes, call, ops })
const F = lane('fast-1', 'fast', 'qwen3-1.7b', 0.2)
const S = lane('small-1', 'small', 'claude-haiku-4-5', 0.2)
const L = lane('large-1', 'large', 'claude-sonnet-5', 0.2)
const L2 = lane('large-2', 'large', 'gpt-5.2', 0.2)
const K = lane('council', 'council', 'socratic-council', 0.2)
const think = (...ids) => ids.map(i => [0.3, b => b.setLane(i, 'thinking', { epoch: 0 })])

export const STATES = {
  spawn: one('spawn', 'Lane spawn', 4, [lane('fast-1', 'fast', 'qwen3-1.7b', 0.6), lane('small-1', 'small', 'claude-haiku-4-5', 1.0), lane('large-1', 'large', 'claude-sonnet-5', 1.4)],
    [[0, 'idle'], [0.5, 'dispatching']], [[0.9, b => b.setLane('fast-1', 'thinking', { epoch: 0 })], [1.3, b => b.setLane('small-1', 'thinking', { epoch: 0 })], [1.7, b => b.setLane('large-1', 'thinking', { epoch: 0 })]],
    'Planets spring out of the orb on the theme\'s spring; seats ease apart.'),
  thinking: one('thinking', 'Lane thinking', 4, [F, L], [[0, 'thinking']], think('fast-1', 'large-1'), 'Glow pulses, trail lengthens; fast laps 4x the large lane.'),
  streaming: one('streaming', 'Streaming words', 5, [S], [[0, 'thinking']], [...think('small-1'), [0.6, b => { b.write({ author: 'small-1', text: 'The end-to-end job started after the unit suite finished.', epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }]],
    'Words arrive in the rail at speech speed, each fading in.'),
  draft: one('draft', 'Draft landed', 3.5, [F], [[0, 'thinking']], [...think('fast-1'), [0.8, b => { b.write({ author: 'fast-1', text: 'Tests passed: 212 of 212.', confidence: 0.55, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }]],
    'A packet flies from the planet to the slate; the entry lands with a flash.'),
  verified: one('verified', 'Verified', 4, [F, L], [[0, 'thinking'], [1.6, 'verified']], [...think('fast-1', 'large-1'), [0.2, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'Tests passed: 212 of 212.', confidence: 0.55, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }], [1.4, (b, id) => { b.verify(id.a, { author: 'large-1' }); b.setLane('large-1', 'answered', { epoch: 0 }) }]],
    'A ring locks round the verifier, a check draws, a sweep crosses the entry.'),
  superseded: one('superseded', 'Corrected / superseded', 4.5, [F, L], [[0, 'thinking'], [1.6, 'corrected']], [...think('fast-1', 'large-1'), [0.2, (b, id) => { id.a = b.write({ author: 'fast-1', text: 'Yes: 212 passed, 0 failed.', confidence: 0.55, epoch: 0 }); b.setLane('fast-1', 'answered', { epoch: 0 }) }], [1.4, (b, id) => { b.correct(id.a, { author: 'large-1', text: '212 passed, 3 skipped; one passed on retry.', confidence: 0.9 }); b.setLane('large-1', 'answered', { epoch: 0 }) }]],
    'The replaced lane is struck; the old words strike and slide under the correction.'),
  conflict: one('conflict', 'Conflict', 4.5, [L, L2], [[0, 'thinking'], [1.4, 'conflict']], [...think('large-1', 'large-2'), [0.2, (b, id) => { id.a = b.write({ author: 'large-1', text: 'Safe to drop: no calls in 30 days.', confidence: 0.7, epoch: 0 }); b.setLane('large-1', 'answered', { epoch: 0 }) }], [1.2, (b, id) => { b.write({ author: 'large-2', text: 'Not safe: mobile still calls it.', confidence: 0.75, epoch: 0, disputes: id.a }); b.setLane('large-2', 'answered', { epoch: 0 }) }]],
    'Two planets tug on a tension line; the entry says who it disputes.'),
  council: one('council', 'Council convene', 7, [K], [[0, 'thinking'], [0.6, 'council'], [5.6, 'verified']], [[0.3, b => b.setLane('council', 'thinking', { epoch: 0 })], [0.6, b => b.convene({ id: 'c1', topic: 'x', seats: ['claude-opus-5-5', 'gpt-5.2', 'gemini-3-pro'], rounds: 3 })], [1.8, b => b.round(1)], [3.0, b => b.round(2)], [4.2, b => b.round(3)], [5.2, b => { b.verdict(); b.write({ author: 'council', kind: 'verdict', seats: 3, rounds: 3, text: 'Not yet: drop it after the next mobile release.', confidence: 0.9, epoch: 0 }); b.setLane('council', 'answered', { epoch: 0 }) }], [6.4, b => b.closeCouncil()]],
    'Seats form on the council ring, a pulse runs each round, the verdict converges.'),
  escalation: one('escalation', 'Escalation', 4, [S, L], [[0, 'thinking'], [1.0, 'escalating']], [...think('small-1'), [1.0, b => { b.write({ author: 'small-1', kind: 'meta', to: 'large-1', text: 'Needs the large lane: the logs disagree.', epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }], [1.8, b => b.setLane('large-1', 'thinking', { epoch: 0 })]],
    'A small lane hands a meta packet to the large lane, which flares and picks it up.'),
  bargeIn: one('barge-in', 'Barge-in', 4, [F, S], [[0, 'thinking'], [1.4, 'barge-in', { heard: 'Wait, only the flaky one.', heardAt: 1.4 }]], [...think('fast-1', 'small-1'), [0.3, b => { b.write({ author: 'fast-1', text: 'Tests passed.', epoch: 0 }) }], [1.15, b => { b.write({ author: 'small-1', text: 'Lint failed on main.', epoch: 0 }) }], [1.4, b => b.bump('barge-in')]],
    'The epoch bumps: a shockwave, in-flight packets void, old entries fade.'),
  stale: one('stale', 'Stale write refused', 3.6, [F], [[0, 'thinking']], [[0.1, b => b.bump('barge-in')], [0.9, b => b.tryWrite({ author: 'fast-1', text: 'Late answer from epoch 0.', epoch: 0 })]],
    'A late packet hits the epoch ring and bounces back, refused.'),
  error: one('error', 'Error / timeout / retry', 5, [S], [[0, 'thinking'], [1.0, 'error'], [2.2, 'thinking']], [...think('small-1'), [1.0, b => b.setLane('small-1', 'timeout', { epoch: 0 })], [2.2, b => { b.rebind('small-1', 'qwen3.5-4b'); b.setLane('small-1', 'retrying', { epoch: 0 }) }], [4.0, b => { b.write({ author: 'small-1', text: 'Retry landed.', epoch: 0 }); b.setLane('small-1', 'answered', { epoch: 0 }) }]],
    'The planet stalls in place and turns red, then rebinds and spins a retry.'),
  rebind: one('rebind', 'Rebind', 3.5, [S], [[0, 'thinking']], [...think('small-1'), [1.0, b => { b.rebind('small-1', 'gemini-3-flash') }]],
    'The model badge flips; the planet crossfades to the new provider\'s hue.'),
  retire: one('retire', 'Retire', 3.5, [F, S], [[0, 'idle']], [[0.3, b => { b.write({ author: 'fast-1', text: 'Done.', epoch: 0 }) }], [1.0, b => b.setLane('fast-1', 'retired', { epoch: 0 })], [1.4, b => b.setLane('small-1', 'retired', { epoch: 0 })]],
    'The planet spirals back into the orb; its row slides out.'),
  blocked: one('blocked', 'Privacy block', 3.5, [lane('small-1', 'small', 'deepseek-v4.1-flash-free', 0.2)], [[0, 'thinking']], [[0.9, b => b.block('small-1', 'Personal data: this provider is not approved for it.', { epoch: 0 })]],
    'A padlock snaps on, the planet dims, the feed says the question was not sent.'),
  speaking: one('speaking', 'Voice speaking', 5, [], [[0, 'idle'], [0.6, 'answered', { said: 'Yes. Both suites passed, one test after a retry.', saidAt: 0.7 }]], [],
    'The orb crossfades to its speaking mode; the caption arrives at speech speed.')
}
export const STATE_IDS = Object.keys(STATES)
