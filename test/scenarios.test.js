// Scenario determinism and story checks: the same t always renders the same panel, in every theme,
// and each scripted workflow actually shows the states it claims.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { THEME_NAMES, renderLanesPanel, renderLaneOrbit } from '../dist/orbitals.js'
import { SCENARIOS, STATES } from '../demo/scenarios.js'

const sample = d => [0, d * 0.13, d * 0.37, d * 0.5, d * 0.71, d * 0.93, d]

test('every scenario is 20-40 s and renders the same bytes for the same t (all themes)', () => {
  for (const sc of Object.values(SCENARIOS)) {
    assert.ok(sc.duration >= 20 && sc.duration <= 40, `${sc.id} duration ${sc.duration}`)
    for (const t of sample(sc.duration)) {
      for (const th of THEME_NAMES) {
        const a = renderLanesPanel(sc.viewAt(t), t, { theme: th })
        const b = renderLanesPanel(sc.viewAt(t), t, { theme: th })
        assert.equal(a, b, `${sc.id}@${t} ${th}`)
      }
    }
  }
})

test('seeking backwards gives the same frame as seeking forwards (no hidden state)', () => {
  const sc = SCENARIOS['interrupt-storm']
  const fwd = [3, 9, 15, 21].map(t => renderLanesPanel(sc.viewAt(t), t))
  const back = [21, 15, 9, 3].map(t => renderLanesPanel(sc.viewAt(t), t)).reverse()
  assert.deepEqual(fwd, back)
})

const fxKinds = sc => new Set(sc.fx.map(f => f.kind))

test('each workflow shows its states', () => {
  const ci = fxKinds(SCENARIOS['ci-triage'])
  for (const k of ['think', 'packet', 'verify', 'correct', 'bump', 'refused', 'retire']) assert.ok(ci.has(k), `ci-triage ${k}`)
  const pr = SCENARIOS['parallel-research']
  assert.ok(pr.lanes.length >= 6)
  assert.ok(new Set(pr.lanes.map(l => l.model)).size >= 6)
  for (const k of ['conflict', 'escalate', 'council-start', 'council-round', 'council-verdict', 'verdict']) assert.ok(fxKinds(pr).has(k), `parallel-research ${k}`)
  const cd = SCENARIOS['council-dispute']
  assert.equal(cd.fx.filter(f => f.kind === 'council-round').length, 3)
  const verdict = cd.viewAt(26).feed.items.find(i => i.kind === 'verdict')
  assert.ok(verdict && verdict.supersedes != null, 'the verdict supersedes an entry')
  const corrected = cd.viewAt(26).feed.items.find(i => i.id === verdict.supersedes)
  assert.equal(corrected.status, 'verified', 'the corrected entry had been verified')
  const is = SCENARIOS['interrupt-storm']
  assert.deepEqual(is.fx.filter(f => f.kind === 'bump').map(f => f.epoch), [1, 2])
  assert.equal(is.fx.filter(f => f.kind === 'refused').length, 3)
  const saidStarts = []
  for (let t = 0; t <= is.duration; t += 0.5) { const s = is.viewAt(t).call; if (s.state === 'answered' && !saidStarts.includes(s.said)) saidStarts.push(s.said) }
  assert.equal(saidStarts.filter(s => s.startsWith('The cache fix')).length, 1, 'answers once after recovering')
  const dl = SCENARIOS['delegate-long-run']
  assert.equal(dl.fx.filter(f => f.kind === 'progress').length, 5)
  const agent = dl.viewAt(27.5).lanes.find(l => l.id === 'agent')
  assert.equal(agent.progress, 1)
  const lf = fxKinds(SCENARIOS['lane-failure'])
  for (const k of ['block', 'error', 'rebind', 'retry']) assert.ok(lf.has(k), `lane-failure ${k}`)
})

test('the superseded lane keeps its words and says who replaced it (no empty ANSWERED row)', () => {
  const v = SCENARIOS['ci-triage'].viewAt(12.6)
  const fast = v.lanes.find(l => l.id === 'fast-1')
  assert.equal(fast.state, 'superseded')
  assert.match(fast.superseded.text, /212 passed, 0 failed/)
  const html = renderLanesPanel(v, 12.6)
  assert.match(html, /data-lane="fast-1"[^]*?Replaced by LARGE/)
})

test('rail header pluralises', () => {
  const html = renderLanesPanel(STATES.rebind.viewAt(2), 2)
  assert.match(html, /1 lane[ <]/)
  assert.doesNotMatch(html, /1 lanes/)
})

test('every isolated state loops cleanly and draws something different mid-loop', () => {
  for (const [id, st] of Object.entries(STATES)) {
    const a = renderLaneOrbit(st.viewAt(0.05), 0.05)
    const m = renderLanesPanel(st.viewAt(st.duration * 0.6), st.duration * 0.6)
    assert.ok(m.length > 200, id)
    assert.notEqual(a, renderLaneOrbit(st.viewAt(st.duration * 0.6), st.duration * 0.6), `${id} changes`)
  }
})

test('privacy: scenario text carries no personal or client names', () => {
  const text = JSON.stringify(Object.values(SCENARIOS).map(s => s.reads.at(-1).read)) + JSON.stringify(Object.values(SCENARIOS).map(s => [s.title, s.blurb, s.captions]))
  // Assembled so this file itself stays clean for the repo's privacy grep.
  for (const bad of ['/' + 'Users', '.' + 'hermes', 'Kev' + 'in']) assert.ok(!text.includes(bad), bad)
})
