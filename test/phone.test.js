// Phone layout: pure-render checks on the one-screen arrangement (the browser check covers pixels).
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { THEME_NAMES, knowRows, renderLanesPanel, renderLaneChips, renderPhonePanel, renderPhoneTop, renderSheetPeek, sheetOpen, shortLabel, theme } from '../dist/orbitals.js'
import { SCENARIOS } from '../demo/scenarios.js'

const main = html => html.split('<div class="lk-scrim"')[0]
const count = (s, re) => (s.match(re) ?? []).length

test('shortLabel drops vendor, quantisation and version noise so chips stay one line', () => {
  assert.equal(shortLabel({ label: 'Claude Haiku 4.5' }), 'Haiku 4.5')
  assert.equal(shortLabel({ label: 'Qwen3 0.6B Q8' }), 'Qwen3 0.6B')
  assert.equal(shortLabel({ label: 'DeepSeek V4.1 Flash' }), 'DeepSeek Flash')
  assert.equal(shortLabel({ label: 'Socratic council' }), 'Council')
  assert.equal(shortLabel({ label: 'GPT-5.2' }), 'GPT-5.2')
})

test('renderLanesPanel({layout: "phone"}) is the phone frame and is deterministic in every theme', () => {
  const sc = SCENARIOS['ci-triage']
  for (const th of THEME_NAMES) {
    const a = renderLanesPanel(sc.viewAt(12.4), 12.4, { theme: th, layout: 'phone' })
    assert.equal(a, renderPhonePanel(sc.viewAt(12.4), 12.4, { theme: th }))
    assert.match(a, /data-lk-layout="phone"/)
  }
})

test('the phone screen says each thing once: no lane quotes, one epoch chip, no SVG labels, each board text once', () => {
  for (const sc of Object.values(SCENARIOS)) {
    for (const t of Object.values(sc.moments)) {
      const html = main(renderPhonePanel(sc.viewAt(t), t, { theme: sc.theme }))
      assert.equal(count(html, /class="lk-words/g), 0, `${sc.id}@${t} lane quotes`)
      assert.equal(count(html, /class="lk-epoch"/g), 1, `${sc.id}@${t} epoch chip`)
      assert.equal(count(html, /<text /g), 0, `${sc.id}@${t} svg text`)
      assert.ok(!/>BOARD</.test(html), `${sc.id}@${t} slate label`)
      const texts = [...html.matchAll(/<p class="lk-text">([^<]*)<\/p>/g)].map(m => m[1])
      assert.equal(new Set(texts).size, texts.length, `${sc.id}@${t} duplicate entry`)
    }
  }
})

test('the feed is newest first and a barge-in folds the cancelled epoch into one line', () => {
  const sc = SCENARIOS['ci-triage']
  const rows = knowRows(sc.viewAt(16.0).feed, 16.0)
  const ats = rows.map(r => r.at)
  assert.deepEqual(ats, [...ats].sort((a, b) => b - a))
  const bump = rows.find(r => r.bump)
  assert.ok(bump && bump.stale >= 3 && bump.refused >= 1, JSON.stringify(bump))
  assert.ok(!rows.some(r => r.item && r.item.view === 'stale'), 'stale entries are folded, not listed')
})

test('a correction carries the draft it replaced as one struck line', () => {
  const sc = SCENARIOS['ci-triage']
  const html = renderPhonePanel(sc.viewAt(12.4), 12.4, { theme: 'talk' })
  assert.equal(count(main(html), /class="lk-know-was"/g), 1)
})

test('one chip per live lane; retired lanes leave; the focused chip is pressed only while the sheet is open', () => {
  const sc = SCENARIOS['ci-triage']
  assert.equal(count(renderLaneChips(sc.viewAt(9), 9), /class="lk-chip[ "]/g), 6)
  assert.match(renderLaneChips(sc.viewAt(29.5), 29.5), /All lanes done/)
  const open = renderLaneChips(sc.viewAt(9), 9, { ui: { sheet: true, focus: 'large-1' } })
  assert.equal(count(open, /aria-pressed="true"/g), 1)
  const closed = renderLaneChips(sc.viewAt(9), 9, { ui: { sheet: false, focus: 'large-1' } })
  assert.equal(count(closed, /aria-pressed="true"/g), 0)
})

test('status strip: the council round is a chip and the voice state word does not repeat it', () => {
  const sc = SCENARIOS['parallel-research']
  const top = renderPhoneTop(sc.viewAt(22.4), 22.4)
  assert.match(top, /COUNCIL \d\/\d/)
  assert.ok(!/Council in session/.test(top))
})

test('the sheet eases open and closed on its own clock, and the peek is History when closed', () => {
  const th = theme('talk')
  assert.equal(sheetOpen({ sheet: true, at: 0 }, 0, th), 0)
  assert.equal(sheetOpen({ sheet: true, at: 0 }, 1, th), 1)
  assert.equal(sheetOpen({ sheet: false, at: 0 }, 1, th), 0)
  const mid = sheetOpen({ sheet: true, at: 0 }, 0.2, th)
  assert.ok(mid > 0 && mid < 1)
  const sc = SCENARIOS['ci-triage']
  assert.match(renderSheetPeek(sc.viewAt(20), 20, { ui: { sheet: false, at: 0, focus: 'large-1' }, uiT: 5 }), /History/)
  assert.match(renderSheetPeek(sc.viewAt(20), 20, { ui: { sheet: true, at: 0, focus: 'large-1' }, uiT: 5 }), /LARGE lane/)
})
