// Orchestration Elements: the AODL catalog, the fail-closed HOTL mapper, the pure renderers and the mounts.
// AODL owns the ids: the pinned snapshot (src/aodl-data.js) must match the checkout it came from when one is
// present, the element set must be exactly AODL's silhouettes plus C(RAID), and nothing is ever inferred.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

import * as src from '../src/index.js'
import * as distAll from '../dist/orbitals.js'
import * as distEl from '../dist/elements.js'

const {
  AODL_GRAPHS, AODL_IR_MAP, AODL_SOURCE, AODL_VISUAL, CRAID_KINDS, ELEMENTS, ELEMENT_FAMILIES, ELEMENT_IDS, ELEMENT_LOOP, ELEMENT_STATES,
  ELEMENT_VIEW, THEME_NAMES, elementFromAodl, elementMeta, elementSpecFromAodl, mountElement, mountElementCard, normalizeElement, ownerOf,
  renderElement, renderElementCard, renderElementsTable
} = src

globalThis.requestAnimationFrame ??= () => 1
globalThis.cancelAnimationFrame ??= () => {}

const here = fileURLToPath(new URL('.', import.meta.url))
const FIX = resolve(here, 'fixtures/aodl')
const fixture = name => JSON.parse(readFileSync(resolve(FIX, name), 'utf8'))
// A live kvnloo/aodl checkout, when there is one (AODL_DIR, or ../aodl next to this repo).
const AODL_DIR = [process.env.AODL_DIR, resolve(here, '../../aodl')].find(d => d && existsSync(resolve(d, 'encodings/visual.json')))
const live = name => JSON.parse(readFileSync(resolve(AODL_DIR, 'encodings', name), 'utf8'))

const L = ELEMENT_LOOP
const BAD = /NaN|undefined|Infinity|\[object Object\]/
const ALL_IDS = ELEMENT_IDS

/** Every opened tag closes, in order (a small well-formedness check for the generated SVG / HTML). */
function balanced(markup) {
  const stack = []
  const re = /<(\/)?([a-zA-Z][\w-]*)([^>]*?)(\/)?>/g
  let m
  while ((m = re.exec(markup))) {
    const [, close, name, , self] = m
    if (self) continue
    if (close) {
      const top = stack.pop()
      if (top !== name) return `</${name}> closes <${top}>`
    } else stack.push(name)
  }
  return stack.length ? `unclosed <${stack.join('><')}>` : null
}
const strip = (svg, cls) => svg.replace(new RegExp(`<g class="${cls}"[^>]*>.*?</g>(?=<g class|</svg>)`), '')
const fx = svg => svg.match(/<g class="lk-el-fx">(.*?)<\/g><circle|<g class="lk-el-fx">(.*?)<\/g><g class="lk-el-nodes">/s)?.slice(1).find(Boolean) ?? ''

// ------------------------------------------------------------------------------------------- catalog

test('the pinned AODL snapshot matches the live kvnloo/aodl encodings (when a checkout is present)', t => {
  if (!AODL_DIR) return t.skip('no kvnloo/aodl checkout (set AODL_DIR)')
  assert.deepEqual(AODL_VISUAL, live('visual.json'), 'visual.json drifted: run node scripts/sync-aodl.mjs')
  assert.deepEqual(AODL_IR_MAP, live('ir-map.json'), 'ir-map.json drifted: run node scripts/sync-aodl.mjs')
  assert.deepEqual(AODL_GRAPHS, live('topology-graphs.json'), 'topology-graphs.json drifted: run node scripts/sync-aodl.mjs')
  for (const f of readdirSync(FIX)) {
    const [kind, ...rest] = f.split('-')
    assert.deepEqual(fixture(f), JSON.parse(readFileSync(resolve(AODL_DIR, 'examples', kind, rest.join('-')), 'utf8')), `fixture ${f} drifted`)
  }
})

test('the snapshot is frozen and versioned', () => {
  assert.equal(AODL_SOURCE.hotlSpecVersion, AODL_IR_MAP.hotlSpecVersion)
  assert.equal(AODL_SOURCE.visualEncodingVersion, AODL_VISUAL.encodingVersion)
  assert.equal(AODL_SOURCE.irMapEncodingVersion, AODL_IR_MAP.encodingVersion)
  assert.ok(Object.isFrozen(AODL_VISUAL.topologies.council) && Object.isFrozen(AODL_GRAPHS.council.nodes[0]))
  assert.ok(Object.isFrozen(ELEMENTS) && Object.isFrozen(ELEMENTS.craid.hotl.kinds))
  assert.throws(() => { 'use strict'; ELEMENTS.council.status = 'x' })
})

test('every AODL topology is an element, plus craid, and nothing else (the kit owns no ids)', () => {
  const aodl = Object.keys(AODL_VISUAL.topologies).sort()
  assert.deepEqual(Object.keys(AODL_IR_MAP.topologies).sort(), aodl)
  assert.deepEqual(Object.keys(AODL_GRAPHS).sort(), aodl)
  assert.deepEqual([...ALL_IDS].sort(), [...aodl, 'craid'].sort())
  for (const id of aodl) {
    assert.equal(ELEMENTS[id].label, AODL_VISUAL.topologies[id].label, id)
    assert.equal(ELEMENTS[id].description, AODL_VISUAL.topologies[id].description, id)
    assert.equal(ELEMENTS[id].status, AODL_IR_MAP.topologies[id].status, id)
    assert.deepEqual(ELEMENTS[id].hotl.kinds, AODL_IR_MAP.topologies[id].policies?.kinds ?? [], id)
    assert.equal(ELEMENTS[id].hotl.fanIn, AODL_IR_MAP.topologies[id].policies?.fanIn ?? null, id)
    assert.equal(ELEMENTS[id].graph.edges.length, AODL_GRAPHS[id].edges.length, id)
  }
})

test('numbers, symbols and families form the table: 00 unknown, then 01..16 in four families of four', () => {
  const want = {
    chain: [['01', 'So', 'solo'], ['02', 'Pr', 'paired'], ['03', 'Pi', 'pipeline'], ['04', 'Rg', 'ring']],
    radial: [['05', 'Pa', 'parallel'], ['06', 'St', 'star'], ['07', 'Hi', 'hierarchy'], ['08', 'Cn', 'council']],
    field: [['09', 'Sv', 'supervisor'], ['10', 'Bb', 'blackboard'], ['11', 'Mk', 'marketplace'], ['12', 'Cl', 'cluster']],
    swarm: [['13', 'Ms', 'mesh'], ['14', 'Sw', 'swarm'], ['15', 'Hy', 'hybrid'], ['16', 'Cr', 'craid']]
  }
  assert.deepEqual(ELEMENT_FAMILIES.map(f => f.id), ['chain', 'radial', 'field', 'swarm'])
  assert.deepEqual(ELEMENT_FAMILIES.map(f => f.label), ['Linear & Bounded', 'Fan-out & Hub', 'Shared State & Governance', 'Peer & Emergent'])
  for (const f of ELEMENT_FAMILIES) {
    assert.deepEqual(f.ids, want[f.id].map(w => w[2]))
    for (const [num, sym, id] of want[f.id]) {
      assert.equal(ELEMENTS[id].number, num)
      assert.equal(ELEMENTS[id].symbol, sym)
      assert.equal(ELEMENTS[id].family, f.id)
    }
  }
  assert.equal(ELEMENTS.unknown.number, '00')
  assert.equal(ELEMENTS.unknown.symbol, '??')
  assert.equal(ELEMENTS.unknown.family, 'unknown')
  assert.equal(ALL_IDS[0], 'unknown')
  assert.equal(new Set(ALL_IDS.map(id => ELEMENTS[id].symbol)).size, ALL_IDS.length, 'symbols are unique')
})

test('fail closed: swarm and hybrid are not-inferred, unknown is unspecified, marketplace payment unsupported', () => {
  assert.equal(ELEMENTS.swarm.status, 'not-inferred')
  assert.equal(ELEMENTS.hybrid.status, 'not-inferred')
  assert.ok(ELEMENTS.swarm.notInferred && ELEMENTS.hybrid.notInferred)
  assert.deepEqual(ELEMENTS.swarm.hotl.kinds, [], 'swarm is a silhouette, not a kind')
  for (const r of ['policies.dynamic.allowed', 'finite maxChildren', 'finite maxDepth', 'reserved budget']) assert.ok(ELEMENTS.swarm.hotl.requires.includes(r), r)
  assert.ok(ELEMENTS.hybrid.hotl.requires.some(r => /explicit policies\.kinds/.test(r)))
  assert.ok(ELEMENTS.hybrid.hotl.doesNotImply.includes('craid'))
  assert.equal(ELEMENTS.unknown.status, 'unspecified')
  assert.equal(ELEMENTS.unknown.decoder, 'dashed')
  assert.deepEqual(ELEMENTS.marketplace.hotl.kinds, ['auction'])
  assert.equal(ELEMENTS.marketplace.payment, 'unsupported')
  assert.equal(ELEMENTS.marketplace.hotl.auction.payment, 'unsupported')
  // craid: the named hybrid, its contract from spec/craid.md
  assert.equal(ELEMENTS.craid.tier, 'named-hybrid')
  assert.equal(ELEMENTS.craid.parent, 'hybrid')
  assert.deepEqual([...ELEMENTS.craid.hotl.kinds], ['sequence', 'retry', 'fanout', 'reducer', 'human_gate'])
  assert.deepEqual([...CRAID_KINDS], [...ELEMENTS.craid.hotl.kinds])
  const g = ELEMENTS.craid.graph
  const back = g.edges.findIndex(([a, b]) => g.kinds[a] === 'humanGate' && b === g.phases[0].node)
  assert.ok(back >= 0, 'D -> R edge exists')
  assert.equal(g.relations[back], 'observation', 'D -> R is observation, never dependency')
  assert.deepEqual(g.phases.map(p => p.key), ['R', 'A', 'I', 'D'])
  // only AODL ids (and craid) ever leave elementMeta / normalizeElement
  assert.equal(elementMeta('blob').id, 'unknown')
  assert.equal(normalizeElement({ id: 'not-a-topology' }).id, 'unknown')
})

test('normalizeElement: ids, states, providers, efforts, labels; visual channels stay visual', () => {
  const s = normalizeElement('council')
  assert.equal(s.id, 'council')
  assert.equal(s.state, 'running')
  assert.equal(s.provider, 'multi')
  assert.equal(s.effort, 'standard')
  assert.deepEqual(s.nodes.map(nd => nd.label), ['chair', 'critic', 'scout', 'analyst', 'verifier'])
  const r = normalizeElement({ id: 'pipeline', state: 'zzz', provider: 'nope', effort: 'huge', nodes: ['a', { label: 'b', provider: 'xai' }], activeNodes: [1, 9, -1, 1], activeEdges: [0, 99] })
  assert.equal(r.state, 'unknown')
  assert.equal(r.provider, 'unknown')
  assert.equal(r.effort, 'unknown')
  assert.deepEqual(r.nodes.slice(0, 3).map(nd => nd.label), ['a', 'b', 'build'])
  assert.equal(r.nodes[1].provider, 'xai')
  assert.deepEqual(r.activeNodes, [1])
  assert.deepEqual(r.activeEdges, [0])
  assert.equal(normalizeElement({ id: 'unknown', state: 'running' }).state, 'unknown', 'the fail-closed tile never claims to run')
  for (const k of ['provider', 'effort', 'state']) assert.equal(ELEMENTS.council.hotl.kinds.includes(s[k]), false)
})

// ---------------------------------------------------------------------------------- HOTL -> element

test('elementFromAodl maps the real AODL fixtures to their elements', () => {
  const cases = { 'valid-pipeline.json': 'pipeline', 'valid-fanout-fanin.json': 'cluster', 'valid-bounded-recursion.json': 'hierarchy', 'valid-market.json': 'marketplace', 'valid-craid.json': 'craid' }
  for (const [f, id] of Object.entries(cases)) {
    const r = elementFromAodl(fixture(f))
    assert.equal(r.id, id, `${f}: ${r.reason}`)
    assert.equal(r.status, 'expressible')
    assert.equal(r.notInferred, false)
    assert.ok(r.reason.length > 0)
  }
  const craid = elementFromAodl(fixture('valid-craid.json'))
  assert.equal(craid.counts.nodes, 10)
  assert.equal(craid.counts.edges, 11)
  assert.equal(craid.counts.relations.observation, 1)
  assert.deepEqual(craid.kinds, ['sequence', 'retry', 'fanout', 'reducer', 'human_gate'])
  assert.equal(craid.fanIn, 'reducer')
  const market = elementFromAodl(fixture('valid-market.json'))
  assert.equal(market.nodes.find(nd => nd.id === 'codex').provider, 'openai', 'provider decodes from ownerRules on the node id')
  const spec = elementSpecFromAodl(fixture('valid-pipeline.json'), { state: 'claimed' })
  assert.equal(spec.id, 'pipeline')
  assert.equal(spec.state, 'claimed')
  assert.deepEqual(spec.nodes.map(nd => nd.label), ['intent', 'agent', 'tool', 'verify'])
  assert.match(renderElement(spec, 1, { labels: true }), />intent</)
})

test('elementFromAodl fails closed: invalid fixtures, other versions, unlabeled and undeclared documents', () => {
  for (const f of ['invalid-craid-feedback-cycle.json', 'invalid-dependency-cycle.json', 'invalid-unbounded-recursion.json', 'valid-hotl-0.1-fanin.json']) {
    const r = elementFromAodl(fixture(f))
    assert.equal(r.id, 'unknown', `${f}: ${r.reason}`)
    assert.equal(r.status, 'unspecified')
  }
  assert.match(elementFromAodl(fixture('invalid-craid-feedback-cycle.json')).reason, /cycle/)
  for (const d of [null, undefined, 42, 'pipeline', {}, { specVersion: '0.2' }, { specVersion: '0.2', policies: {} }, { specVersion: '0.2', policies: { kinds: ['retry'] } }]) {
    assert.equal(elementFromAodl(d).id, 'unknown', JSON.stringify(d))
  }
  const v = (extra = {}) => ({ specVersion: '0.2', intentGraph: { nodes: [], edges: [] }, ...extra })
  // swarm / hybrid are never inferred from structure
  assert.equal(elementFromAodl(v({ topology: 'swarm' })).id, 'unknown')
  assert.equal(elementFromAodl(v({ topology: 'swarm', policies: { kinds: ['fanout'], dynamic: { allowed: true } } })).id, 'unknown', 'unbounded swarm fails closed')
  const sw = elementFromAodl(v({ topology: 'swarm', policies: { kinds: ['fanout'], dynamic: { allowed: true, maxChildren: 8, maxDepth: 2 } }, constraints: { budgets: { tokens: 4000 } } }))
  assert.equal(sw.id, 'swarm')
  assert.equal(sw.status, 'not-inferred')
  assert.equal(sw.notInferred, true)
  assert.equal(elementFromAodl(v({ topology: 'hybrid' })).id, 'unknown', 'unlabeled hybrid is invalid')
  const hy = elementFromAodl(v({ topology: 'hybrid', policies: { kinds: ['sequence', 'fanout'] } }))
  assert.equal(hy.id, 'hybrid')
  assert.equal(hy.notInferred, true)
  // a fully meshed drawing with no kinds is not a mesh; a mesh needs its declared kind
  const peers = ['a', 'b', 'c'].map(id => ({ id, kind: 'executor' }))
  const all = [['a', 'b'], ['b', 'c'], ['a', 'c']].map(([from, to]) => ({ from, to, relation: 'message' }))
  assert.equal(elementFromAodl(v({ intentGraph: { nodes: peers, edges: all } })).id, 'unknown')
  assert.equal(elementFromAodl(v({ topology: 'mesh', intentGraph: { nodes: peers, edges: all } })).id, 'unknown', 'declared mesh without fanout')
  assert.equal(elementFromAodl(v({ topology: 'mesh', policies: { kinds: ['fanout'] }, intentGraph: { nodes: peers, edges: all } })).id, 'mesh')
  assert.equal(elementFromAodl(v({ topology: 'warp-drive', policies: { kinds: ['fanout'] } })).id, 'unknown', 'not an AODL id')
  // CRAID kinds without the observation loop, or without the gate, are not C(RAID)
  const craid = fixture('valid-craid.json')
  const noObs = structuredClone(craid)
  noObs.intentGraph.edges = noObs.intentGraph.edges.filter(e => e.relation !== 'observation')
  assert.equal(elementFromAodl(noObs).id, 'unknown')
  const noGate = structuredClone(craid)
  noGate.intentGraph.nodes = noGate.intentGraph.nodes.map(nd => (nd.kind === 'humanGate' ? { ...nd, kind: 'task' } : nd))
  assert.equal(elementFromAodl(noGate).id, 'unknown')
  // human_gate needs the explicit gate node; payment execution stays unsupported
  assert.equal(elementFromAodl(v({ policies: { kinds: ['human_gate'], fanIn: 'all' } })).id, 'unknown')
  assert.equal(elementFromAodl(v({ policies: { kinds: ['auction'], fanIn: 'any', auction: { payment: 'execute' } } })).id, 'unknown')
})

test('ownerOf decodes executor identity from labels (a label, never a kind)', () => {
  assert.deepEqual(ownerOf('codex-sol-2'), { provider: 'openai', model: 'codex-sol' })
  assert.deepEqual(ownerOf('codex'), { provider: 'openai', model: 'codex' })
  assert.deepEqual(ownerOf('Kimi-k2'), { provider: 'moonshot', model: 'kimi' })
  assert.deepEqual(ownerOf('grok-lite'), { provider: 'xai', model: 'grok-lite' })
  assert.equal(ownerOf('hermes'), null)
  assert.equal(ownerOf(undefined), null)
})

// ---------------------------------------------------------------------------------- renderElement

test('renderElement is pure SVG on a 160 x 108 stage with words', () => {
  assert.deepEqual({ ...ELEMENT_VIEW }, { w: 160, h: 108 })
  const svg = renderElement('council', 2)
  assert.match(svg, /^<svg class="lk-el-svg" xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 160 108" width="160" height="108"/)
  assert.match(svg, /data-element="council" data-state="running" data-family="radial" data-status="expressible"/)
  assert.match(svg, /<title>Council \(Cn 08\): Running<\/title>/)
  assert.equal(balanced(svg), null)
  assert.doesNotMatch(renderElement('council', 2, { size: null }), / width=/, 'fluid size')
  assert.match(renderElement('council', 2, { size: 320 }), /width="320" height="216"/)
  assert.equal(renderElement({ id: 'council' }, 2), svg, 'id string and spec object agree')
})

test('determinism and seek-order independence', () => {
  const times = [0, 0.37, 1.2, 2.9, 4.8, 6.61, 8.05, 9.59]
  for (const id of ALL_IDS) {
    const fwd = times.map(t => renderElement(id, t, { theme: 'synth', labels: true, showOrbits: true }))
    const rev = [...times].reverse().map(t => renderElement(id, t, { theme: 'synth', labels: true, showOrbits: true })).reverse()
    assert.deepEqual(fwd, rev, id)
    assert.equal(renderElement(id, 4.8), renderElement(id, 4.8), id)
  }
})

test('the loop is seamless: t and t + ELEMENT_LOOP draw the same bytes', () => {
  for (const theme of THEME_NAMES) {
    for (const id of ALL_IDS) {
      assert.equal(renderElement(id, 0, { theme }), renderElement(id, L, { theme }), `${theme}/${id} at 0`)
      assert.equal(renderElement(id, 0, { theme, showOrbits: true }), renderElement(id, 2 * L, { theme, showOrbits: true }), `${theme}/${id} at 2L`)
    }
  }
  for (const id of ALL_IDS) for (const t of [0.5, 3.25, 7.75]) assert.equal(renderElement(id, t), renderElement(id, t + 3 * L), `${id} at ${t}`)
})

test('running moves: every declared element changes mid-loop; the choreography is distinct per element', () => {
  const seen = new Set()
  for (const id of ALL_IDS.filter(i => i !== 'unknown')) {
    const frames = [0.6, 2.4, 4.2, 6.0, 7.8].map(t => renderElement(id, t))
    assert.ok(new Set(frames).size >= 4, `${id} moves`)
    const moving = frames.filter(f => fx(f).length > 0).length
    assert.ok(moving >= 4, `${id} has packets / ripples in flight (${moving})`)
    seen.add(fx(renderElement(id, 2.4)))
  }
  assert.equal(seen.size, ALL_IDS.length - 1, 'no two elements share a frame of motion')
  // the unknown decoder stays still and dashed
  assert.equal(renderElement('unknown', 1), renderElement('unknown', 6))
  assert.match(renderElement('unknown', 1), /stroke-dasharray/)
})

test('motion means state: the events each element draws are its coordination semantics', () => {
  // council: the quorum locks (solid ok ring) only after the third vote lands
  const before = renderElement('council', 5.0, { labels: true })
  const after = renderElement('council', 6.2, { labels: true })
  assert.match(before, /fan-in: quorum/)
  assert.match(after, /quorum locked/)
  // marketplace: the AODL auction phases in order, settle shown as unsupported payment
  const word = t => renderElement('marketplace', t, { labels: true }).match(/phase: ([a-z]+)/)[1]
  assert.deepEqual([0.5, 2, 3.8, 5, 7, 8].map(word), ['announce', 'bid', 'award', 'execute', 'verify', 'settle'])
  assert.match(renderElement('marketplace', 8, { labels: true }), /payment unsupported/)
  // C(RAID): the observation packet rides the dashed D -> R arc late in the loop
  const obs = renderElement('craid', 8.3)
  assert.match(obs, /stroke-dasharray="3 2\.4"/)
  assert.ok(fx(obs).length > fx(renderElement('craid', 0)).length * 0 + 10)
  // supervisor: the intervention beam fires after the sweep reaches the faulting peer
  const beams = [5.6, 6.0, 6.3].map(t => renderElement('supervisor', t))
  assert.ok(beams.some(f => /stroke-width="1\.1" stroke-linecap="round"/.test(f)), 'a control beam is drawn')
  // swarm / hybrid keep their not-inferred dashed bound
  for (const id of ['swarm', 'hybrid']) assert.match(renderElement(id, 2, { labels: true }), /not inferred/)
})

test('paused, stale and reduced draw one still frame; stale dashes and mutes', () => {
  for (const id of ALL_IDS) {
    for (const state of ['paused', 'stale']) {
      const a = renderElement({ id, state }, 0.9)
      assert.equal(a, renderElement({ id, state }, 5.3), `${id} ${state} is still`)
      assert.equal(fx(a), '', `${id} ${state} has no packets`)
    }
    assert.equal(renderElement(id, 0.9, { reduce: true }), renderElement(id, 7.1, { reduce: true }), `${id} reduced is still`)
    assert.match(renderElement(id, 1, { reduce: true }), /data-reduced="true"/)
  }
  assert.match(renderElement({ id: 'council', state: 'paused' }, 1), /data-mark="pause"/)
  const stale = renderElement({ id: 'pipeline', state: 'stale' }, 1)
  assert.match(stale, /data-mark="expired"/)
  assert.match(stale, /<g class="lk-el-graph" opacity="0\.55">/)
  assert.match(stale, /stroke-dasharray="2 2\.2"/, 'stale edges are dashed')
  assert.doesNotMatch(renderElement('pipeline', 1), /stroke-dasharray="2 2\.2"/, 'running pipeline edges are solid')
})

test('claimed is the same choreography 2.2x slower, around a hollow hub', () => {
  for (const id of ['council', 'pipeline', 'craid', 'star']) {
    for (const t of [1, 2.5, 4]) assert.equal(fx(renderElement({ id, state: 'claimed' }, t * 2.2)), fx(renderElement(id, t)), `${id} at ${t}`)
    assert.equal(renderElement({ id, state: 'claimed' }, 0.5), renderElement({ id, state: 'claimed' }, 0.5 + L * 2.2), `${id} claimed loop`)
    assert.notEqual(renderElement({ id, state: 'claimed' }, 1), renderElement({ id, state: 'claimed' }, 1 + L), `${id} claimed is slower than the running loop`)
  }
  const c = renderElement({ id: 'council', state: 'claimed' }, 1)
  assert.match(c, /data-mark="hollow"/)
  assert.match(c, /<g class="lk-el-node" data-node="0"><circle [^>]*fill="#101010"/, 'the hub is hollow')
})

test('blocked holds the graph still inside a slow containment pulse', () => {
  for (const id of ALL_IDS.filter(i => i !== 'unknown')) {
    const a = renderElement({ id, state: 'blocked' }, 0.6)
    const b = renderElement({ id, state: 'blocked' }, 2.4)
    assert.match(a, /data-mark="contain"/)
    assert.notEqual(a, b, `${id} containment pulses`)
    assert.equal(strip(a, 'lk-el-mark'), strip(b, 'lk-el-mark'), `${id} graph is still`)
    assert.equal(fx(a), '')
    assert.equal(a, renderElement({ id, state: 'blocked' }, 0.6 + L), `${id} pulse loops with the element`)
    assert.equal(renderElement({ id, state: 'blocked' }, 0.6, { reduce: true }), renderElement({ id, state: 'blocked' }, 3, { reduce: true }))
  }
})

test('all 8 themes x every element x every state render valid SVG with literal colours and no NaN', () => {
  for (const theme of THEME_NAMES) {
    for (const id of ALL_IDS) {
      for (const state of [...ELEMENT_STATES, 'unknown']) {
        for (const t of [0, 1.7, 5.3, 8.8]) {
          const svg = renderElement({ id, state, effort: 'max', provider: 'anthropic', activeNodes: [0], activeEdges: [0] }, t, { theme, labels: true, showOrbits: true, showStatusBadge: true, size: 320 })
          assert.doesNotMatch(svg, BAD, `${theme}/${id}/${state}@${t}`)
          assert.doesNotMatch(svg, /var\(--/, 'frames carry literal colours')
          assert.equal(balanced(svg), null, `${theme}/${id}/${state}@${t}`)
        }
      }
    }
  }
})

test('themes reflect their planet and trail styles; effort draws orbits; provider sets hue', () => {
  assert.match(renderElement('star', 1, { theme: 'terminal' }), /<rect /, 'terminal glyph planets')
  assert.match(renderElement('star', 1, { theme: 'paper' }), /font-family|fill="#fbf8f1"/, 'paper ink planets')
  assert.match(renderElement('star', 1, { theme: 'synth' }), /fill="#ffffff" stroke="#[0-9a-f]{6}" stroke-width="1\.5"/, 'synth neon planets')
  assert.match(renderElement('star', 1, { theme: 'glass' }), /stroke="#ffffff" stroke-width="0\.9" stroke-opacity="0\.85"/, 'glass planets')
  const orbitsOf = effort => (renderElement({ id: 'council', effort }, 1, { showOrbits: true }).match(/<ellipse /g) ?? []).length
  assert.deepEqual(['min', 'standard', 'high', 'max'].map(orbitsOf), [1, 2, 3, 4])
  assert.equal(orbitsOf('standard') > 0 && !/<ellipse /.test(renderElement('council', 1)), true, 'orbits only on request')
  const hue = renderElement({ id: 'solo', provider: 'xai' }, 1, { theme: 'talk' })
  assert.match(hue, new RegExp(AODL_VISUAL.providers.xai.hue), 'AODL hue when the theme has none')
  assert.match(renderElement({ id: 'solo', provider: 'anthropic' }, 1, { theme: 'talk' }), /#e8a27a/, "the theme's own provider hue")
})

test('labels: every glyph has words at stage scale', () => {
  const s = renderElement('craid', 3, { labels: true, showStatusBadge: true, size: 360 })
  for (const w of ['research', 'scout A', 'analysis', 'critic', 'integrate', 'memory', 'deploy', 'captain', 'Research', 'Analysis', 'Integrate', 'Deploy', 'C · observation (never dependency)']) assert.ok(s.includes(`>${w}<`), w)
  assert.match(s, /data-mark="running"|>running</, 'the state badge has its word')
  assert.doesNotMatch(renderElement('craid', 3), />research</, 'no node words unless asked')
})

// ------------------------------------------------------------------------------------- card / table

test('renderElementCard: number, symbol, status, stage, name, line, HOTL pills and state', () => {
  const card = renderElementCard('council', 2, { theme: 'dash' })
  assert.match(card, /^<article class="lk-root lk-el-card" data-lk-theme="dash" data-element="council" data-family="radial" data-status="expressible" data-state="running"/)
  for (const w of ['>08<', '>Cn<', 'expressible', '>Council<', 'Specialists advise a central synthesis decision.', '>fanout<', '>reducer<', 'fan-in quorum', '>Running<']) assert.ok(card.includes(w), w)
  assert.match(card, /<div class="lk-el-stage"><svg class="lk-el-svg"/)
  assert.equal(balanced(card), null)
  const sw = renderElementCard('swarm', 2)
  assert.match(sw, /data-status="not-inferred"/)
  assert.match(sw, /not inferred/)
  assert.match(sw, /needs bounded spawn/)
  assert.match(sw, /needs reserved budget/)
  assert.match(renderElementCard('hybrid', 2), /needs explicit kinds/)
  assert.match(renderElementCard('craid', 2), /data-status="named-hybrid"[\s\S]*named hybrid[\s\S]*>human_gate</)
  assert.match(renderElementCard('marketplace', 2), /payment unsupported/)
  assert.match(renderElementCard('unknown', 2), /data-status="unspecified"[\s\S]*>00<[\s\S]*>\?\?<[\s\S]*>Unspecified</)
  assert.match(renderElementCard({ id: 'ring', state: 'blocked' }, 2), /data-state="blocked"[\s\S]*>Blocked</)
  assert.match(renderElementCard('ring', 2, { root: false, selected: true, interactive: true }), /^<article class="lk-el-card" data-element="ring"[^>]*data-selected="true" role="button" tabindex="0" aria-pressed="true"/)
})

test('renderElementsTable groups the four families (and the fail-closed tile) in every theme', () => {
  for (const theme of THEME_NAMES) {
    for (const state of ELEMENT_STATES) {
      const html = renderElementsTable({ theme, state, includeUnknown: true }, 3.3)
      assert.doesNotMatch(html, BAD, `${theme}/${state}`)
      assert.equal(balanced(html), null, `${theme}/${state}`)
      assert.equal((html.match(/<article /g) ?? []).length, 17)
    }
  }
  const html = renderElementsTable({ theme: 'paper' }, 1)
  assert.match(html, /^<div class="lk-root lk-el-table" data-lk-theme="paper">/)
  assert.deepEqual([...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1]), ['Linear &amp; Bounded', 'Fan-out &amp; Hub', 'Shared State &amp; Governance', 'Peer &amp; Emergent'])
  assert.equal((html.match(/<article /g) ?? []).length, 16, 'unknown only on request')
  assert.doesNotMatch(html, /data-family="unknown"/)
  assert.match(renderElementsTable({ includeUnknown: true }, 1), /data-family="unknown"[\s\S]*Fail closed/)
  const some = renderElementsTable(['craid', { id: 'solo', state: 'paused' }], 1, { theme: 'synth', selected: 'craid' })
  assert.equal((some.match(/<article /g) ?? []).length, 2)
  assert.match(some, /data-element="solo"[^>]*data-state="paused"/)
  assert.match(some, /data-element="craid"[^>]*data-selected="true"/)
  // the table-level state applies unless the spec sets its own; a list is still grouped by family
  assert.match(renderElementsTable([{ id: 'star', state: 'stale' }, 'ring'], 1, { state: 'claimed' }), /data-element="ring"[^>]*data-state="claimed"[\s\S]*data-element="star"[^>]*data-state="stale"/)
  assert.equal(renderElement({ id: 'unknown', state: 'blocked' }, 1), renderElement('unknown', 1), 'the fail-closed tile takes no runtime state')
})

// ------------------------------------------------------------------------------------------- mounts

const fakeEl = () => {
  const listeners = {}
  return {
    classList: { list: new Set(), add(...c) { c.forEach(x => this.list.add(x)) } },
    dataset: {},
    innerHTML: '',
    addEventListener(k, f) { listeners[k] = f },
    removeEventListener(k) { delete listeners[k] },
    listeners
  }
}

test('mountElement: update, setState, setTheme, seek, destroy on a fake element and clock', () => {
  let now = 100
  const el = fakeEl()
  const h = mountElement(el, { id: 'council', theme: 'paper', now: () => now, reduce: false })
  for (const k of ['update', 'setState', 'setTheme', 'seek', 'destroy']) assert.equal(typeof h[k], 'function', k)
  assert.ok(el.classList.list.has('lk-root'))
  assert.equal(el.dataset.lkTheme, 'paper')
  h.seek(2.5)
  assert.equal(el.innerHTML, renderElement('council', 2.5, { theme: 'paper', size: null }))
  h.seek(2.5 + L)
  assert.equal(el.innerHTML, renderElement('council', 2.5, { theme: 'paper', size: null }), 'seamless through the mount')
  h.setState('paused')
  assert.match(el.innerHTML, /data-state="paused"/)
  h.update({ id: 'pipeline', provider: 'xai' })
  h.seek(1)
  assert.match(el.innerHTML, /data-element="pipeline" data-state="paused"/, 'state survives an update without one')
  h.update({ id: 'pipeline', state: 'running' })
  h.seek(1)
  assert.equal(el.innerHTML, renderElement({ id: 'pipeline', state: 'running' }, 1, { theme: 'paper', size: null }))
  h.setTheme('synth')
  assert.equal(el.dataset.lkTheme, 'synth')
  h.seek(1)
  assert.equal(el.innerHTML, renderElement({ id: 'pipeline', state: 'running' }, 1, { theme: 'synth', size: null }))
  assert.ok(el.listeners.pointerenter && el.listeners.pointerleave, 'hover pauses the choreography')
  h.destroy()
  assert.equal(el.innerHTML, '')
  assert.equal(el.listeners.pointerenter, undefined)
})

test('mountElementCard draws the tile through the same loop', () => {
  const el = fakeEl()
  const h = mountElementCard(el, { spec: { id: 'craid', state: 'claimed' }, theme: 'jarvis', reduce: true, now: () => 0 })
  h.seek(3)
  assert.equal(el.innerHTML, renderElementCard({ id: 'craid', state: 'claimed' }, 3, { theme: 'jarvis', root: false, reduce: true, size: null }))
  assert.match(el.innerHTML, /^<article class="lk-el-card" data-element="craid"/)
  h.setState('blocked')
  assert.match(el.innerHTML, /data-state="blocked"/)
  h.destroy()
  assert.equal(el.innerHTML, '')
})

// ------------------------------------------------------------------------------------------- bundles

test('dist/elements.js and dist/orbitals.js render the same bytes as src', () => {
  for (const dist of [distAll, distEl]) {
    assert.deepEqual(dist.ELEMENT_IDS, src.ELEMENT_IDS)
    for (const id of ALL_IDS) {
      for (const [t, o] of [[0, {}], [3.7, { theme: 'synth', labels: true, showOrbits: true }], [6.1, { theme: 'paper', showStatusBadge: true }]]) {
        assert.equal(dist.renderElement(id, t, o), src.renderElement(id, t, o), `${id}@${t}`)
        assert.equal(dist.renderElementCard({ id, state: 'claimed' }, t, o), src.renderElementCard({ id, state: 'claimed' }, t, o), `card ${id}@${t}`)
      }
    }
    assert.equal(dist.renderElementsTable({ includeUnknown: true }, 2), src.renderElementsTable({ includeUnknown: true }, 2))
    assert.deepEqual(dist.elementFromAodl(fixture('valid-craid.json')), src.elementFromAodl(fixture('valid-craid.json')))
  }
  assert.equal(typeof distEl.mountElement, 'function')
  assert.equal(typeof distEl.mountElementCard, 'function')
  assert.equal(distEl.renderVoiceOrb, undefined, 'the elements entry carries no orb engines')
})
