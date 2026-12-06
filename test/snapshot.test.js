// Snapshot stability: each demo moment renders to the same bytes every run (hashes in snapshots.json),
// through the committed dist bundle the demo uses. UPDATE_SNAPSHOTS=1 rewrites them after an intended change.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

import * as dist from '../dist/orbitals.js'
import * as src from '../src/index.js'
import { DURATION, MOMENTS, viewAt } from '../demo/timeline.js'

const FILE = new URL('./snapshots.json', import.meta.url)
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 16)

function frames() {
  const out = {}
  for (const theme of ['talk', 'canvas']) {
    for (const [name, t] of Object.entries(MOMENTS)) out[`${theme}/${name}@${t}`] = sha(dist.renderLanesPanel(viewAt(t), t, { theme }))
  }
  out['orb/thinking@2.5'] = sha(dist.renderVoiceOrb('thinking', 2.5))
  return out
}

test('renderLanesPanel is deterministic across calls', () => {
  for (const t of Object.values(MOMENTS)) assert.equal(dist.renderLanesPanel(viewAt(t), t), dist.renderLanesPanel(viewAt(t), t))
})

test('dist bundle renders the same bytes as src', () => {
  for (const t of Object.values(MOMENTS)) assert.equal(dist.renderLanesPanel(viewAt(t), t), src.renderLanesPanel(viewAt(t), t))
})

test('demo moments match the committed snapshots', () => {
  const now = frames()
  if (process.env.UPDATE_SNAPSHOTS || !existsSync(FILE)) writeFileSync(FILE, JSON.stringify(now, null, 2) + '\n')
  assert.deepEqual(now, JSON.parse(readFileSync(FILE, 'utf8')))
})

test('the demo tells the whole story', () => {
  const at = t => viewAt(t)
  assert.equal(at(MOMENTS.idle).call.state, 'idle')
  assert.equal(at(MOMENTS.idle).lanes.length, 0)
  assert.equal(at(MOMENTS.listening).call.state, 'listening')
  assert.ok(at(MOMENTS.spinUp).lanes.length >= 5)
  const sup = at(MOMENTS.supersede).feed.items
  assert.ok(sup.some(i => i.view === 'superseded') && sup.some(i => i.status === 'verified'))
  const barge = at(MOMENTS.bargeIn)
  assert.equal(barge.epoch, 1)
  assert.ok(barge.feed.items.some(i => i.view === 'stale'))
  assert.equal(barge.feed.items.filter(i => i.view === 'dropped').length, 1)
  const end = at(DURATION)
  assert.equal(end.call.state, 'idle')
  assert.ok(at(MOMENTS.answer).call.said.startsWith('Yes.'), 'the voice answers once, after the lanes settle')
  assert.equal(at(MOMENTS.bargeIn).call.said, '', 'the interrupted answer is cut, not finished')
})
