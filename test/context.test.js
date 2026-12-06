// Board v2 (the context board) reducer: slots, the editor's promotion rule, agreement, corrections,
// heard-tracking, the cap and ranking, topics and the Earlier shelf, epochs, call end, and the readout.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { CB_LAYOUT, cardKind, combineConfidence, contextBoard, contextInit, contextReduce, contextTimeline, isHeard, panelParts, readContext, renderContextBoard, renderVoiceSees } from '../dist/orbitals.js'
import { contextBoard as scenario } from '../demo/context-board.js'

const fold = (events, opts) => events.reduce((s, e) => contextReduce(s, e), contextInit(opts))
const base = [
  { type: 'topic', id: 'ci', title: 'CI run', at: 0 },
  { type: 'ask', id: 'q1', text: 'Did the run pass, and why is CI red?', at: 0 },
  { type: 'slot', id: 'run', question: 'Did the run pass?', label: 'Did the run pass', at: 1 },
  { type: 'slot', id: 'ci', question: 'Why is CI red?', label: 'Why CI went red', at: 1 }
]
const ev = (at, lane, role, slot, claim, confidence, more = {}) => ({ type: 'evidence', at, lane, role, slot, claim, text: claim, confidence, ...more })

test('slots open as OPEN cards; one card per slot', () => {
  const s = fold(base)
  assert.equal(s.cards.length, 2)
  assert.deepEqual(s.cards.map(cardKind), ['open', 'open'])
  const r = readContext(s)
  assert.equal(r.cards.length, 0)
  assert.deepEqual(r.open.map(o => o.id), ['run', 'ci'])
})

test('a single unverified draft stays off the board (it lives in the lane chip)', () => {
  const s = fold([...base, ev(2, 'fast-1', 'fast', 'run', 'pass-0', 0.55)])
  const c = s.cards.find(x => x.id === 'run')
  assert.equal(cardKind(c), 'open')
  assert.equal(c.claim, null)
  assert.equal(readContext(s).cards.length, 0)
})

test('two independent lanes agreeing promote ONE card with two backers', () => {
  const s = fold([...base, ev(2, 'fast-1', 'fast', 'run', 'pass-0', 0.55), ev(3, 'small-1', 'small', 'run', 'pass-0', 0.62)])
  const c = s.cards.find(x => x.id === 'run')
  assert.equal(cardKind(c), 'conclusion')
  assert.equal(c.support.length, 2)
  assert.equal(s.cards.length, 2, 'agreement adds dots, never cards')
  assert.equal(c.promotedAt, 3)
})

test('the same lane twice is not agreement', () => {
  const s = fold([...base, ev(2, 'fast-1', 'fast', 'run', 'pass-0', 0.5), ev(3, 'fast-1', 'fast', 'run', 'pass-0', 0.6)])
  assert.equal(cardKind(s.cards.find(x => x.id === 'run')), 'open')
})

test('one verified lane promotes on its own; agreement raises confidence', () => {
  const one = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true })])
  const c1 = one.cards.find(x => x.id === 'run')
  assert.equal(cardKind(c1), 'conclusion')
  assert.ok(c1.confidence >= 0.85)
  const two = fold([...base, ev(2, 'fast-1', 'fast', 'run', 'pass-0', 0.55), ev(3, 'small-1', 'small', 'run', 'pass-0', 0.62)])
  const three = contextReduce(two, ev(4, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true }))
  const a = two.cards.find(x => x.id === 'run')
  const b = three.cards.find(x => x.id === 'run')
  assert.ok(b.confidence > a.confidence, `${b.confidence} > ${a.confidence}`)
  assert.equal(b.support.length, 3)
  assert.equal(b.verified, true)
})

test('combineConfidence is monotone, capped, and floors verified claims', () => {
  assert.ok(combineConfidence([0.5, 0.5]) > combineConfidence([0.5]))
  assert.ok(combineConfidence([0.99, 0.99, 0.99, 0.99]) <= 0.99)
  assert.equal(combineConfidence([0.2], true), 0.85)
})

test('a correction to an UNHEARD card silently replaces it (history kept, no interrupt)', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true })])
  s = contextReduce(s, ev(3, 'agent-1', 'agent', 'run', 'pass-3', 0.93, { verified: true, corrects: 'pass-0' }))
  const c = s.cards.find(x => x.id === 'run')
  assert.equal(c.claim, 'pass-3')
  assert.equal(cardKind(c), 'conclusion')
  assert.equal(c.history.length, 1)
  assert.equal(c.history[0].claim, 'pass-0')
  assert.equal(c.revisedAt, 3)
  assert.equal(s.interrupts.length, 0)
})

test('a correction to a HEARD card turns it CHANGED and is the only interrupt', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true }), { type: 'heard', ids: ['run'], at: 4 }])
  assert.equal(isHeard(s.cards.find(x => x.id === 'run')), true)
  s = contextReduce(s, ev(5, 'agent-1', 'agent', 'run', 'pass-3', 0.93, { verified: true, corrects: 'pass-0', say: 'Actually, 3 were skipped, not 0.' }))
  const c = s.cards.find(x => x.id === 'run')
  assert.equal(cardKind(c), 'changed')
  assert.equal(isHeard(c), false)
  assert.equal(s.interrupts.length, 1)
  assert.equal(readContext(s).interrupt.say, 'Actually, 3 were skipped, not 0.')
  assert.equal(readContext(s).cards[0].was, 'pass-0')
  // Once the voice has said the correction, it is a plain conclusion again and the interrupt clears.
  s = contextReduce(s, { type: 'heard', ids: ['run'], at: 7 })
  assert.equal(cardKind(s.cards.find(x => x.id === 'run')), 'conclusion')
  assert.equal(readContext(s).interrupt, null)
})

test('new and changed cards are new_since_last_read; reading resets it', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true })])
  assert.deepEqual(readContext(s).new_since_last_read, ['run'])
  s = contextReduce(s, { type: 'read', at: 3 })
  assert.deepEqual(readContext(s).new_since_last_read, [])
  s = contextReduce(s, ev(4, 'agent-1', 'agent', 'ci', 'flaky', 0.9, { verified: true }))
  assert.deepEqual(readContext(s).new_since_last_read, ['ci'])
})

test('hard cap: at most `cap` visible cards; overflow goes to the Earlier shelf', () => {
  const slots = Array.from({ length: 7 }, (_, i) => ({ type: 'slot', id: `s${i}`, question: `Q${i}?`, at: 1 + i * 0.1 }))
  const proofs = slots.map((sl, i) => ev(3 + i * 0.1, 'large-1', 'large', sl.id, `c${i}`, 0.5 + i * 0.05, { verified: true }))
  const s = fold([base[0], base[1], ...slots, ...proofs], { cap: 4 })
  const b = contextBoard(s)
  assert.equal(b.visible.length, 4)
  assert.equal(b.shelf.length, 1)
  assert.equal(b.shelf[0].cards.length, 3)
  assert.ok(readContext(s).cards.length <= 4)
  assert.equal(contextInit({ cap: 9 }).cap, 5, 'cap clamps to 3-5')
  assert.equal(contextInit({ cap: 1 }).cap, 3)
})

test('ranking: needs pinned > current question > needs action (changed) > confidence', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass', 0.95, { verified: true }), ev(2.2, 'small-1', 'small', 'run', 'pass', 0.9), ev(2.5, 'large-1', 'large', 'ci', 'flaky', 0.6, { verified: true })])
  s = contextReduce(s, { type: 'ask', id: 'q2', text: 'And the deploy?', at: 3 })
  s = contextReduce(s, { type: 'slot', id: 'deploy', question: 'Did the deploy finish?', at: 3.1 })
  s = contextReduce(s, ev(3.5, 'agent-1', 'agent', 'deploy', 'done', 0.5, { verified: true }))
  s = contextReduce(s, { type: 'decision', id: 'rerun', text: 'Re-run the flaky job?', actions: ['Re-run', 'Not now'], at: 4 })
  const order = contextBoard(s).visible.map(c => c.id)
  assert.deepEqual(order, ['rerun', 'deploy', 'run', 'ci'])
  s = contextReduce(s, { type: 'resolve', id: 'rerun', choice: 'Re-run', at: 5 })
  assert.ok(!contextBoard(s).visible.some(c => c.id === 'rerun'), 'a resolved decision leaves the board')
})

test('topic change shelves the old cards; the shelf fades after fadeAfter', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass', 0.9, { verified: true })], { fadeAfter: 60 })
  s = contextReduce(s, { type: 'topic', id: 'cal', title: 'Calendar', at: 10 })
  const b = contextBoard(s, 10)
  assert.equal(b.visible.length, 0)
  assert.equal(b.topic.title, 'Calendar')
  assert.equal(b.shelf.length, 1)
  assert.equal(b.shelf[0].title, 'CI run')
  assert.deepEqual(b.shelf[0].cards, ['run'], 'open (never concluded) slots do not shelve')
  assert.equal(contextBoard(s, 69).shelf.length, 1)
  assert.equal(contextBoard(s, 71).shelf.length, 0)
  // Evidence for a shelved slot does not revive it.
  const late = contextReduce(s, ev(11, 'agent-1', 'agent', 'ci', 'flaky', 0.9, { verified: true }))
  assert.equal(cardKind(late.cards.find(c => c.id === 'ci')), 'open')
})

test('barge-in bumps the epoch and voids in-flight work and stale evidence', () => {
  let s = fold([...base, { type: 'work', slot: 'run', lane: 'large-1', role: 'large', at: 2, epoch: 0 }])
  assert.equal(s.cards.find(c => c.id === 'run').working.length, 1)
  s = contextReduce(s, { type: 'bump', reason: 'barge-in', at: 3 })
  assert.equal(s.epoch, 1)
  assert.equal(s.cards.find(c => c.id === 'run').working.length, 0)
  s = contextReduce(s, ev(4, 'large-1', 'large', 'run', 'pass', 0.9, { verified: true, epoch: 0 }))
  assert.equal(cardKind(s.cards.find(c => c.id === 'run')), 'open', 'a late write from the old epoch is voided')
  assert.equal(s.voided.length, 2)
})

test('call end discards the board unless the user says keep that', () => {
  const live = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass', 0.9, { verified: true })])
  const gone = contextReduce(live, { type: 'end', at: 9 })
  assert.equal(contextBoard(gone).visible.length, 0)
  assert.equal(gone.kept, null)
  const kept = contextReduce(live, { type: 'end', keep: true, at: 9 })
  assert.equal(contextBoard(kept).visible.length, 0)
  assert.equal(kept.kept.topics[0].title, 'CI run')
  assert.deepEqual(kept.kept.topics[0].cards.map(c => c.id), ['run'])
})

test('the reducer is pure: inputs are not mutated and the same events give the same state', () => {
  const s0 = fold(base)
  const snap = JSON.stringify(s0)
  contextReduce(s0, ev(2, 'large-1', 'large', 'run', 'pass', 0.9, { verified: true }))
  assert.equal(JSON.stringify(s0), snap)
  assert.equal(JSON.stringify(fold([...base, ev(2, 'a', 'fast', 'run', 'x', 0.5)])), JSON.stringify(fold([...base, ev(2, 'a', 'fast', 'run', 'x', 0.5)])))
  assert.equal(contextReduce(s0, { type: 'nonsense' }), s0)
})

test('contextTimeline seeks: at(t) equals folding the events up to t', () => {
  const events = [...base, ev(2, 'fast-1', 'fast', 'run', 'p', 0.5), ev(3, 'small-1', 'small', 'run', 'p', 0.6)]
  const tl = contextTimeline(events)
  assert.equal(JSON.stringify(tl.at(2.5)), JSON.stringify(fold(events.slice(0, 5))))
  assert.equal(cardKind(tl.at(3).cards[0]), 'conclusion')
  assert.equal(tl.at(-1).cards.length, 0)
})

test('the context-board scenario tells its story (readout at each beat)', () => {
  const tl = scenario.timeline
  const r = t => readContext(tl.at(t), { t })
  assert.equal(r(6.6).open.length, 2)
  assert.equal(r(8.4).cards.length, 0, 'fast drafts stay in the chips')
  assert.equal(r(10).cards[0].backers.length, 2, 'two lanes agree: one card, two dots')
  assert.equal(r(12.4).cards[0].backers.length, 3, 'the large lane verifies: three dots')
  assert.ok(r(12.4).cards[0].confidence > r(10).cards[0].confidence)
  assert.equal(r(20).cards[0].heard, true, 'the voice said the run result')
  assert.equal(r(26).cards[0].kind, 'changed')
  assert.equal(r(26).interrupt.say, 'Actually, 3 were skipped, not 0.')
  assert.equal(r(29.4).cards[0].kind, 'needs')
  assert.equal(r(34.2).topic, 'Calendar')
  assert.equal(contextBoard(tl.at(34.2), 34.2).shelf[0].title, 'CI run')
  assert.equal(r(34.2).cards[0].kind, 'needs', 'the unanswered decision stays pinned on the new topic')
  assert.deepEqual(tl.at(42).kept.topics.map(x => x.title), ['Calendar'], '"keep that" keeps the current topic only')
  for (let t = 0; t <= scenario.duration; t += 0.5) assert.ok(r(t).cards.length <= 5)
})

test('pick 2: the cap is per view (phone 4, desktop 5) and never above the state cap', () => {
  const slots = Array.from({ length: 6 }, (_, i) => ({ type: 'slot', id: `s${i}`, question: `Q${i}?`, at: 1 + i * 0.1 }))
  const proofs = slots.map((sl, i) => ev(3 + i * 0.1, 'large-1', 'large', sl.id, `c${i}`, 0.5 + i * 0.05, { verified: true }))
  const s = fold([base[0], base[1], ...slots, ...proofs], { cap: 5 })
  assert.equal(CB_LAYOUT.phone.cap, 4)
  assert.equal(CB_LAYOUT.wide.cap, 5)
  const phone = contextBoard(s, s.at, { cap: CB_LAYOUT.phone.cap })
  const wide = contextBoard(s, s.at, { cap: CB_LAYOUT.wide.cap })
  assert.equal(phone.visible.length, 4)
  assert.equal(phone.shelf.find(x => x.overflow).cards.length, 2, 'the phone overflow goes to More on this')
  assert.equal(wide.visible.length, 5)
  assert.equal(contextBoard(fold([base[0], base[1], ...slots, ...proofs], { cap: 3 }), 9, { cap: 5 }).visible.length, 3, 'a view cap never raises the state cap')
  // The rendered boards follow the same caps.
  const tl = contextTimeline([base[0], base[1], ...slots, ...proofs], { cap: 5 })
  const count = html => (html.match(/class="lk-cb-card/g) ?? []).length
  assert.equal(count(renderContextBoard({ context: tl }, 20, { reduce: true })), 4)
  assert.equal(count(renderContextBoard({ context: tl }, 20, { reduce: true, wide: true })), 5)
})

test('pick 3: an unanswered NEEDS YOU card stays pinned across topic changes until answered', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass', 0.9, { verified: true }), { type: 'decision', id: 'rerun', text: 'Re-run the flaky job?', actions: ['Re-run', 'Not now'], at: 3 }])
  s = contextReduce(s, { type: 'topic', id: 'cal', title: 'Calendar', at: 10 })
  s = contextReduce(s, { type: 'slot', id: 'today', question: 'Today?', at: 10.5 })
  let b = contextBoard(s, 10.5)
  assert.deepEqual(b.visible.map(c => c.id), ['rerun', 'today'], 'pinned on top of the new topic')
  assert.deepEqual(b.shelf[0].cards, ['run'], 'the decision is not on the Earlier shelf')
  assert.equal(b.shelf[0].waiting, 0)
  assert.equal(readContext(s).cards[0].kind, 'needs')
  s = contextReduce(s, { type: 'topic', id: 'mail', title: 'Mail', at: 20 })
  assert.equal(contextBoard(s, 20).visible[0].id, 'rerun', 'still pinned after a second topic change')
  s = contextReduce(s, { type: 'resolve', id: 'rerun', choice: 'Re-run', at: 21 })
  b = contextBoard(s, 21)
  assert.ok(!b.visible.some(c => c.id === 'rerun'), 'answered: it leaves')
  assert.ok(!b.shelf.some(x => x.cards.includes('rerun')))
})

test('pick 4: a corrected HEARD card does not carry backers over; the new claim re-earns them', () => {
  // Heard claim pass-0 backed by fast + large. Small drafts pass-3 BEFORE the correction.
  let s = fold([...base, ev(2, 'fast-1', 'fast', 'run', 'pass-0', 0.55), ev(2.5, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true }), ev(3, 'small-1', 'small', 'run', 'pass-3', 0.6), { type: 'heard', ids: ['run'], at: 4 }])
  assert.equal(s.cards.find(c => c.id === 'run').support.length, 2)
  s = contextReduce(s, ev(5, 'agent-1', 'agent', 'run', 'pass-3', 0.93, { verified: true, corrects: 'pass-0' }))
  let c = s.cards.find(x => x.id === 'run')
  assert.equal(cardKind(c), 'changed')
  assert.deepEqual(c.support.map(x => x.lane), ['agent-1'], 'only the correcting lane: no old backers, no pre-correction draft')
  assert.equal(c.floor, 5)
  const fresh = c.confidence
  s = contextReduce(s, ev(6, 'small-1', 'small', 'run', 'pass-3', 0.6))
  c = s.cards.find(x => x.id === 'run')
  assert.deepEqual(c.support.map(x => x.lane), ['agent-1', 'small-1'], 'a lane re-earns its dot by saying it again')
  assert.ok(c.confidence >= fresh, 'agreement never lowers confidence (here the verified floor holds it)')
  // An unverified correction whose only agreement came before it stays OPEN until re-earned.
  let u = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true }), ev(3, 'small-1', 'small', 'run', 'pass-3', 0.6), { type: 'heard', ids: ['run'], at: 4 }])
  u = contextReduce(u, ev(5, 'agent-1', 'agent', 'run', 'pass-3', 0.7, { corrects: 'pass-0' }))
  assert.equal(cardKind(u.cards.find(x => x.id === 'run')), 'open')
  // When that correction is re-earned later, it is still a correction to something heard: CHANGED + interrupt.
  u = contextReduce(u, ev(6, 'small-1', 'small', 'run', 'pass-3', 0.6))
  const uc = u.cards.find(x => x.id === 'run')
  assert.equal(cardKind(uc), 'changed')
  assert.deepEqual(uc.support.map(x => x.lane), ['agent-1', 'small-1'])
  assert.equal(u.interrupts.length, 1)
  assert.equal(readContext(u).cards[0].was, 'pass-0')
  // A correction to an UNHEARD card is a silent replace and keeps the normal grouping (no floor).
  let q = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass-0', 0.9, { verified: true }), ev(3, 'small-1', 'small', 'run', 'pass-3', 0.6)])
  q = contextReduce(q, ev(5, 'agent-1', 'agent', 'run', 'pass-3', 0.7, { corrects: 'pass-0' }))
  assert.equal(q.cards.find(x => x.id === 'run').floor, null)
  assert.deepEqual(q.cards.find(x => x.id === 'run').support.map(x => x.lane), ['small-1', 'agent-1'])
})

test('pick 5: "keep that" saves only the current topic\'s cards', () => {
  let s = fold([...base, ev(2, 'large-1', 'large', 'run', 'pass', 0.9, { verified: true }), { type: 'decision', id: 'rerun', text: 'Re-run?', actions: ['Re-run'], at: 3 }])
  s = contextReduce(s, { type: 'topic', id: 'cal', title: 'Calendar', at: 10 })
  s = contextReduce(s, { type: 'slot', id: 'today', question: 'Today?', at: 10.5 })
  s = contextReduce(s, ev(11, 'small-1', 'small', 'today', 'two', 0.9, { verified: true }))
  const kept = contextReduce(s, { type: 'end', keep: true, at: 12 })
  assert.deepEqual(kept.kept.topics.map(x => x.id), ['cal'])
  assert.deepEqual(kept.kept.topics[0].cards.map(c => c.id), ['today'], 'no earlier-topic card, not even the pinned decision')
  assert.equal(contextReduce(s, { type: 'end', at: 12 }).kept, null)
  // Nothing promoted on the current topic: no empty "Kept to notes · 0 cards" toast.
  const empty = contextTimeline([...base, { type: 'topic', id: 'cal', title: 'Calendar', at: 5 }, { type: 'end', keep: true, at: 6 }])
  const html = renderContextBoard({ context: empty }, 9, { reduce: true })
  assert.doesNotMatch(html, /Kept to notes/)
  assert.match(html, /Nothing to keep on this topic/)
})

test('board v2 wide: rail is state-only, the voice panel is closed by default and crossfades its changes', () => {
  const wide = renderContextBoard(scenario.viewAt(26.4), 26.4, { theme: 'talk', wide: true })
  assert.doesNotMatch(wide, /lk-vs-json/, 'closed by default')
  const open = t => renderVoiceSees(scenario.timeline.at(t), t, { theme: 'talk', dev: true, tl: scenario.timeline })
  // 25.2: the correction lands; just after it both the old and the new readout are drawn, then only the new.
  const mid = open(25.3)
  assert.match(mid, /lk-vs-xf/)
  assert.match(mid, /0 skipped/)
  assert.match(mid, /3 skipped/)
  assert.doesNotMatch(open(25.39 + 0.5), /lk-vs-xf/)
  const rail = panelParts(scenario.viewAt(34.2), 34.2, { theme: 'talk', board: 'v2' }).rail
  assert.doesNotMatch(rail, /lk-words/, 'no answer quotes in the v2 rail')
  assert.doesNotMatch(rail, /Replaced by/, "the previous topic's notes clear")
  assert.match(panelParts(scenario.viewAt(26.4), 26.4, { theme: 'talk', board: 'v2' }).feed, /WHAT THE VOICE SEES/, 'the voice panel sits under the board (right column)')
  assert.doesNotMatch(panelParts(scenario.viewAt(26.4), 26.4, { theme: 'talk', board: 'v2' }).rail, /WHAT THE VOICE SEES/)
  assert.match(panelParts(scenario.viewAt(26.4), 26.4, { theme: 'talk', board: 'v1' }).rail, /lk-words/, 'v1 keeps its quotes')
})

test('backer dots in flight name their lane so the host can fly them from its chip', () => {
  const html = renderContextBoard(scenario.viewAt(9.45), 9.45, { theme: 'talk' })
  const from = [...html.matchAll(/data-from="([^"]+)"/g)].map(m => m[1])
  assert.ok(from.length >= 1)
  assert.ok(from.every(id => ['fast-1', 'small-1'].includes(id)), from.join())
  assert.match(html, /--lk-fx:-26px;--lk-fy:-86px/, 'string-only renders keep the fallback offset')
})

test('renderContextBoard is deterministic and seekable in any order', () => {
  const ts = [3, 9.5, 11.6, 25.4, 26.4, 28.4, 33.1, 41]
  const fwd = ts.map(t => renderContextBoard(scenario.viewAt(t), t, { theme: 'talk' }))
  const back = [...ts].reverse().map(t => renderContextBoard(scenario.viewAt(t), t, { theme: 'talk' })).reverse()
  assert.deepEqual(fwd, back)
  const wide = renderContextBoard(scenario.viewAt(26), 26, { theme: 'dash', wide: true })
  assert.match(wide, /WHAT THE VOICE SEES/)
  assert.match(wide, /data-kind="changed"/)
})
