// The Periodic Table of Orchestration Elements: every AODL coordination silhouette as one element, plus the
// one named hybrid program AODL defines (C(RAID), spec/craid.md). AODL owns the ids, the HOTL contract and
// the fail-closed statuses; this file only gives each a number, a symbol, a family and plain words, and it
// never invents a topology. A visual channel (provider hue, effort orbits, runtime cadence) is decoration on
// an element; it never becomes a HOTL kind.
import { AODL_GRAPHS, AODL_IR_MAP, AODL_SOURCE, AODL_VISUAL } from './aodl-data.js'

export { AODL_GRAPHS, AODL_IR_MAP, AODL_SOURCE, AODL_VISUAL }

const freeze = o => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    for (const v of Object.values(o)) freeze(v)
  }
  return o
}

/** The four families, in table order. `unknown` (00) sits outside them as the fail-closed tile. */
export const ELEMENT_FAMILIES = freeze([
  { id: 'chain', label: 'Linear & Bounded', blurb: 'One owner or a fixed order of hand-offs.', ids: ['solo', 'paired', 'pipeline', 'ring'] },
  { id: 'radial', label: 'Fan-out & Hub', blurb: 'One source spreads work out and gathers it back.', ids: ['parallel', 'star', 'hierarchy', 'council'] },
  { id: 'field', label: 'Shared State & Governance', blurb: 'Coordination through a shared surface or a rule-keeper.', ids: ['supervisor', 'blackboard', 'marketplace', 'cluster'] },
  { id: 'swarm', label: 'Peer & Emergent', blurb: 'Peers, local signals and declared compositions.', ids: ['mesh', 'swarm', 'hybrid', 'craid'] }
])

/** Number, symbol and the role words drawn under each node at stage scale. */
const TABLE = {
  unknown: { z: 0, symbol: '??', family: 'unknown', roles: [] },
  solo: { z: 1, symbol: 'So', roles: ['agent'] },
  paired: { z: 2, symbol: 'Pr', roles: ['maker', 'checker'] },
  pipeline: { z: 3, symbol: 'Pi', roles: ['intake', 'plan', 'build', 'verify', 'ship'] },
  ring: { z: 4, symbol: 'Rg', roles: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] },
  parallel: { z: 5, symbol: 'Pa', roles: ['source', 'lane A', 'lane B', 'lane C'], hub: 0 },
  star: { z: 6, symbol: 'St', roles: ['hub', 'spoke 1', 'spoke 2', 'spoke 3', 'spoke 4', 'spoke 5', 'spoke 6'], hub: 0 },
  hierarchy: { z: 7, symbol: 'Hi', roles: ['manager', 'lead A', 'lead B', 'w1', 'w2', 'w3', 'w4'], hub: 0, directed: true },
  council: { z: 8, symbol: 'Cn', roles: ['chair', 'critic', 'scout', 'analyst', 'verifier'], hub: 0 },
  supervisor: { z: 9, symbol: 'Sv', roles: ['supervisor', 'peer 1', 'peer 2', 'peer 3', 'peer 4', 'peer 5'], hub: 0, kinds: ['humanGate'] },
  blackboard: { z: 10, symbol: 'Bb', roles: ['agent 1', 'agent 2', 'agent 3', 'agent 4', 'agent 5', 'agent 6', 'board'], hub: 6 },
  marketplace: { z: 11, symbol: 'Mk', roles: ['bidder 1', 'bidder 2', 'bidder 3', 'bidder 4', 'bidder 5', 'bidder 6', 'auction'], hub: 6 },
  cluster: { z: 12, symbol: 'Cl', roles: ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'reducer', 'c2', 'c3'], hub: 6 },
  mesh: { z: 13, symbol: 'Ms', roles: ['peer A', 'peer B', 'peer C', 'peer D', 'peer E', 'peer F'] },
  swarm: { z: 14, symbol: 'Sw', roles: [] },
  hybrid: { z: 15, symbol: 'Hy', roles: [] },
  craid: { z: 16, symbol: 'Cr', roles: ['product', 'research', 'scout A', 'scout B', 'analysis', 'critic', 'integrate', 'memory', 'deploy', 'captain'], hub: 1, directed: true }
}

const FAMILY_OF = Object.fromEntries(ELEMENT_FAMILIES.flatMap(f => f.ids.map(id => [id, f.id])))

/**
 * C(RAID) is not an AODL silhouette: it is the one named hybrid program (spec/craid.md, fixture
 * examples/valid/craid.json). Its contract is copied from that spec, never inferred from a drawing.
 */
export const CRAID_KINDS = freeze(['sequence', 'retry', 'fanout', 'reducer', 'human_gate'])
const CRAID = {
  label: 'C(RAID)',
  description: 'Research, Analysis, Integration, Deployment, observed back into research.',
  status: 'expressible',
  hotl: {
    status: 'expressible',
    policies: { kinds: [...CRAID_KINDS], fanIn: 'reducer' },
    typicalNodes: ['task', 'executor', 'verifier', 'memory', 'humanGate'],
    typicalEdges: ['dependency', 'verification', 'data', 'control', 'observation'],
    forbidden: ['dependency from D back to R (feedback cycle)'],
    requires: ['policies.kinds lists sequence, retry, fanout, reducer, human_gate', 'an explicit humanGate on D', 'D to R declared as observation'],
    doesNotImply: ['swarm', 'an unlabeled hybrid'],
    example: 'examples/valid/craid.json',
    note: 'Named hybrid program, not a silhouette. D to R is observation, never dependency. Missing humanGate makes it a pipeline. See spec/craid.md.'
  },
  // Bespoke 160x108 stage: R, A, I, D left to right, scouts fanned out of R, memory under I, and the dashed
  // observation arc from the captain gate back to research along the floor.
  graph: {
    nodes: [[10, 48, 4.4], [30, 48, 7.4], [50, 30, 5], [50, 66, 5], [72, 48, 7.4], [90, 31, 5], [108, 48, 7.4], [108, 76, 5.4], [130, 48, 7.4], [150, 48, 5.6]],
    edges: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7], [6, 8], [8, 9], [9, 1]],
    relations: ['dependency', 'dependency', 'dependency', 'dependency', 'dependency', 'verification', 'dependency', 'data', 'dependency', 'control', 'observation'],
    kinds: ['task', 'task', 'executor', 'executor', 'task', 'verifier', 'task', 'memory', 'task', 'humanGate'],
    phases: [{ key: 'R', label: 'Research', node: 1 }, { key: 'A', label: 'Analysis', node: 4 }, { key: 'I', label: 'Integrate', node: 6 }, { key: 'D', label: 'Deploy', node: 8 }],
    directed: true,
    native: true
  },
  accent: '#d9bd7a',
  satellites: 9,
  power: 0.9
}

// The AODL grid is 72 x 44; the element stage is 160 x 108 (scale 2.2, centred).
const GX = 2.2
const OX = (160 - 72 * GX) / 2
const OY = (108 - 44 * GX) / 2
const RX = 1.95

/** Map an AODL topology-graphs entry onto the 160 x 108 stage; a `center` becomes a virtual node at the end. */
function stageGraph(id, g, extra) {
  const nodes = g.nodes.map(([x, y, r]) => [+(OX + x * GX).toFixed(2), +(OY + y * GX).toFixed(2), +(r * RX).toFixed(2)])
  if (g.center && g.center !== 'unknown') nodes.push([80, 54, g.center === 'blackboard' ? 9.5 : 8.6])
  const kinds = nodes.map((_, i) => (g.center && i === nodes.length - 1 ? (g.center === 'blackboard' ? 'memory' : 'auction') : 'executor'))
  if (extra.kinds) extra.kinds.forEach((k, i) => { kinds[i] = k })
  return {
    nodes,
    edges: g.edges.map(e => [...e]),
    kinds,
    directed: Boolean(g.directed || extra.directed),
    envelope: g.envelope ?? null,
    center: g.center ?? null,
    soft: Boolean(g.soft)
  }
}

function build() {
  const out = {}
  const order = ['unknown', ...ELEMENT_FAMILIES.flatMap(f => f.ids)]
  for (const id of order) {
    const row = TABLE[id]
    const isCraid = id === 'craid'
    const vis = isCraid ? CRAID : AODL_VISUAL.topologies[id]
    const ir = isCraid ? CRAID.hotl : AODL_IR_MAP.topologies[id]
    const graph = isCraid ? CRAID.graph : stageGraph(id, AODL_GRAPHS[id], row)
    const status = ir.status
    const tier = isCraid ? 'named-hybrid' : status
    const policies = ir.policies ?? null
    out[id] = {
      id,
      z: row.z,
      number: String(row.z).padStart(2, '0'),
      symbol: row.symbol,
      label: vis.label,
      name: vis.label,
      description: vis.description,
      family: row.family ?? FAMILY_OF[id],
      status,
      tier,
      named: isCraid,
      parent: isCraid ? 'hybrid' : null,
      notInferred: status === 'not-inferred',
      expressible: status === 'expressible',
      accent: isCraid ? CRAID.accent : vis.nodeAccent,
      satellites: isCraid ? CRAID.satellites : vis.satellites,
      power: isCraid ? CRAID.power : vis.power,
      roles: row.roles,
      hub: row.hub ?? null,
      hotl: {
        status,
        kinds: policies?.kinds ?? [],
        fanIn: policies?.fanIn ?? null,
        dynamic: policies?.dynamic ?? null,
        auction: policies?.auction ?? null,
        typicalNodes: ir.typicalNodes ?? [],
        typicalEdges: ir.typicalEdges ?? [],
        forbidden: ir.forbidden ?? [],
        requires: ir.requires ?? [],
        doesNotImply: ir.doesNotImply ?? [],
        example: ir.example ?? null,
        note: ir.note ?? null
      },
      payment: policies?.auction?.payment ?? null,
      graph: { ...graph, nodes: graph.nodes.map(n => [...n]), edges: graph.edges.map(e => [...e]) },
      decoder: status === 'expressible' ? 'solid' : 'dashed'
    }
  }
  return freeze(out)
}

/** Every element by id, in table order (00 unknown first, then 01..16). Frozen. */
export const ELEMENTS = build()
/** Element ids in atomic-number order, `unknown` (00) first. */
export const ELEMENT_IDS = Object.freeze(Object.keys(ELEMENTS))

/** AODL runtime states the stage draws (observed S_t, never intent). */
export const ELEMENT_STATES = Object.freeze(['running', 'claimed', 'paused', 'stale', 'blocked'])
const STATE_SET = new Set([...ELEMENT_STATES, 'unknown'])
const EFFORTS = Object.keys(AODL_VISUAL.efforts)
const PROVIDERS = Object.keys(AODL_VISUAL.providers)

/** An element's catalog entry; unknown ids fail closed to `unknown` (00). */
export const elementMeta = id => ELEMENTS[id] ?? ELEMENTS.unknown

/**
 * Normalise an element spec: a topology id string or `{ id, state, provider, effort, nodes, activeNodes,
 * activeEdges, label, orb }`. Unknown ids become `unknown`; an unknown state becomes `unknown` (drawn still);
 * provider and effort fall back to AODL's `multi` / `standard`, `unknown` stays `unknown`.
 */
export function normalizeElement(input) {
  const spec = typeof input === 'string' ? { id: input } : input && typeof input === 'object' ? input : {}
  const meta = elementMeta(spec.id ?? spec.topology)
  // the fail-closed tile reports no runtime state: a still dashed hex never claims to be running
  const state = meta.id === 'unknown' ? 'unknown' : spec.state == null ? 'running' : STATE_SET.has(spec.state) ? spec.state : 'unknown'
  const provider = spec.provider == null ? 'multi' : PROVIDERS.includes(spec.provider) ? spec.provider : 'unknown'
  const effort = spec.effort == null ? 'standard' : EFFORTS.includes(spec.effort) ? spec.effort : 'unknown'
  const count = meta.graph.nodes.length
  const nodes = []
  for (let i = 0; i < count; i++) {
    const given = Array.isArray(spec.nodes) ? spec.nodes[i] : null
    const g = typeof given === 'string' ? { label: given } : given ?? {}
    const p = g.provider != null && PROVIDERS.includes(g.provider) ? g.provider : null
    nodes.push({ label: String(g.label ?? meta.roles[i] ?? ''), provider: p, kind: meta.graph.kinds?.[i] ?? 'executor' })
  }
  const ints = (a, max) => (Array.isArray(a) ? [...new Set(a.map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < max))].sort((x, y) => x - y) : [])
  return {
    id: meta.id,
    meta,
    state,
    provider,
    effort,
    nodes,
    activeNodes: ints(spec.activeNodes, count),
    activeEdges: ints(spec.activeEdges, meta.graph.edges.length),
    label: spec.label != null ? String(spec.label) : meta.label,
    orb: typeof spec.orb === 'string' ? spec.orb : null,
    source: spec.source ?? null
  }
}

// ---------------------------------------------------------------------------- HOTL 0.2 -> element (tau^-1)

const has = (list, k) => Array.isArray(list) && list.includes(k)
const finite = v => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** The executor identity a node label decodes to through visual.json ownerRules (a label, never a kind). */
export function ownerOf(label) {
  const s = String(label ?? '').toLowerCase()
  for (const r of AODL_VISUAL.ownerRules) if (s.startsWith(r.prefix)) return { provider: r.provider, model: r.model }
  return null
}

/** Does the document's policy set equal an ir-map contract (same kinds, same fanIn)? */
const sameKinds = (kinds, want) => kinds.length === want.length && want.every(k => kinds.includes(k))

/**
 * Fail-closed mapper from a HOTL 0.2 document to an element spec (the display inverse tau^-1 of
 * spec/translation.md). Order:
 *   1. an explicit `doc.topology` that ir-map marks expressible (swarm / hybrid only with their bounds / kinds)
 *   2. C(RAID): every CRAID kind declared AND an `observation` edge in the intent graph
 *   3. an exact ir-map contract match (policies.kinds + fanIn)
 *   4. the fromHotl table on the leading kind (auction > recursion > blackboard > reducer > fanout >
 *      human_gate > sequence); `retry` alone has no silhouette
 * Anything else is `unknown`. Swarm and hybrid are never inferred from structure.
 * @returns {{id:string, status:string, notInferred:boolean, reason:string, nodes:object[], edges:object[], provider:string, counts:object, kinds:string[], fanIn:string|null}}
 */
export function elementFromAodl(doc) {
  const fail = reason => ({ ...base, id: 'unknown', status: 'unspecified', notInferred: false, reason })
  const ok = (id, reason, extra = {}) => ({ ...base, id, status: elementMeta(id).status, notInferred: elementMeta(id).notInferred, reason, ...extra })
  const graph = doc && typeof doc === 'object' ? doc.intentGraph : null
  const rawNodes = Array.isArray(graph?.nodes) ? graph.nodes : []
  const rawEdges = Array.isArray(graph?.edges) ? graph.edges : []
  const policies = doc?.policies && typeof doc.policies === 'object' ? doc.policies : {}
  const kinds = Array.isArray(policies.kinds) ? policies.kinds.filter(k => typeof k === 'string') : []
  const nodes = rawNodes.map(nd => {
    const label = String(nd?.label ?? nd?.id ?? '')
    const owner = ownerOf(nd?.harness) ?? ownerOf(nd?.owner) ?? ownerOf(nd?.id) ?? ownerOf(nd?.label)
    return { id: String(nd?.id ?? ''), label, kind: String(nd?.kind ?? 'unknown'), provider: owner?.provider ?? null }
  })
  const edges = rawEdges.map(e => ({ from: String(e?.from ?? ''), to: String(e?.to ?? ''), relation: String(e?.relation ?? e?.kind ?? 'unknown') }))
  const provs = [...new Set(nodes.map(nd => nd.provider).filter(Boolean))]
  const relations = {}
  for (const e of edges) relations[e.relation] = (relations[e.relation] ?? 0) + 1
  const base = {
    nodes, edges, kinds, fanIn: typeof policies.fanIn === 'string' ? policies.fanIn : null,
    provider: provs.length === 1 ? provs[0] : provs.length > 1 ? 'multi' : 'unknown',
    counts: { nodes: nodes.length, edges: edges.length, relations },
    graphId: typeof doc?.graphId === 'string' ? doc.graphId : null,
    specVersion: typeof doc?.specVersion === 'string' ? doc.specVersion : null
  }
  if (!doc || typeof doc !== 'object') return fail('not a HOTL document')
  if (base.specVersion !== AODL_IR_MAP.hotlSpecVersion) return fail(`specVersion ${base.specVersion ?? 'missing'} is not HOTL ${AODL_IR_MAP.hotlSpecVersion}`)
  if (dependencyCycle(edges)) return fail('dependency cycle (HOTL fails closed)')
  const dyn = policies.dynamic ?? {}
  const bounded = dyn.allowed === true && finite(dyn.maxChildren) && finite(dyn.maxDepth)
  const reserved = finite(doc.constraints?.budgets?.tokens) && doc.constraints.budgets.tokens > 0

  // 1. declared topology
  const declared = typeof doc.topology === 'string' ? doc.topology : null
  if (declared) {
    if (declared === 'craid') {
      if (CRAID_KINDS.every(k => has(kinds, k)) && edges.some(e => e.relation === 'observation')) return ok('craid', 'declared craid with its kinds and the observation loop')
      return fail('craid declared without every CRAID kind and an observation edge')
    }
    const ir = AODL_IR_MAP.topologies[declared]
    if (!ir) return fail(`topology ${declared} is not an AODL id`)
    if (declared === 'swarm') {
      if (bounded && reserved) return ok('swarm', 'declared swarm with bounded dynamic spawn and a reserved budget (still not inferred)')
      return fail('swarm declared without finite maxChildren, maxDepth and a reserved budget')
    }
    if (declared === 'hybrid') {
      if (kinds.length >= 2) return ok('hybrid', 'declared hybrid with explicit policies.kinds (still not inferred)')
      return fail('hybrid declared without explicit policies.kinds')
    }
    if (ir.status === 'expressible') {
      const need = ir.policies?.kinds ?? []
      if (need.every(k => has(kinds, k))) return ok(declared, `declared ${declared}; policies.kinds carries ${need.join(', ')}`)
      return fail(`declared ${declared} but policies.kinds lacks ${need.filter(k => !has(kinds, k)).join(', ')}`)
    }
    return fail(`topology ${declared} is ${ir.status}`)
  }

  // 2. C(RAID): the named hybrid program
  if (CRAID_KINDS.every(k => has(kinds, k))) {
    if (!edges.some(e => e.relation === 'observation')) return fail('every CRAID kind but no observation loop: an unlabeled hybrid is not inferred')
    if (!nodes.some(nd => nd.kind === 'humanGate')) return fail('CRAID kinds without a humanGate on D')
    return ok('craid', 'policies.kinds lists every CRAID kind and D to R is observation')
  }
  if (!kinds.length) return fail('no policies.kinds declared')

  // 3. exact contract match (ignoring not-inferred and unspecified ids)
  const exact = Object.entries(AODL_IR_MAP.topologies).filter(([, ir]) => ir.status === 'expressible' && ir.policies && sameKinds(kinds, ir.policies.kinds) && ir.policies.fanIn === base.fanIn)
  // several silhouettes share a contract (sequence: solo / paired / ring / blackboard / pipeline): prefer the fromHotl one
  const lead = LEAD.find(k => has(kinds, k))
  const viaTable = lead ? AODL_IR_MAP.fromHotl[lead] : null
  if (exact.length === 1) return guard(exact[0][0], `policies match ${exact[0][0]} (${kinds.join(', ')}; fanIn ${base.fanIn})`)
  if (exact.length > 1 && viaTable && exact.some(([id]) => id === viaTable)) return guard(viaTable, `policies match ${viaTable} via fromHotl.${lead}`)

  // 4. fromHotl on the leading kind
  if (!viaTable) return fail(lead ? `fromHotl.${lead} has no silhouette` : `no kind in fromHotl (${kinds.join(', ')})`)
  return guard(viaTable, `fromHotl.${lead} -> ${viaTable}`)

  function guard(id, reason) {
    const el = elementMeta(id)
    if (el.status !== 'expressible') return fail(`${id} is ${el.status}`)
    if (id === 'hierarchy' && !(dyn.allowed === true ? bounded : true)) return fail('recursion without finite maxChildren / maxDepth (unbounded spawn)')
    if (id === 'supervisor' && !nodes.some(nd => nd.kind === 'humanGate')) return fail('human_gate without an explicit humanGate node')
    if (id === 'marketplace' && policies.auction?.payment && policies.auction.payment !== 'unsupported') return fail('auction payment execution is unsupported')
    return ok(id, reason)
  }
}

/** A cycle through `dependency` edges (the one cycle HOTL forbids; observation / message loops are fine). */
function dependencyCycle(edges) {
  const next = new Map()
  for (const e of edges) if (e.relation === 'dependency') next.set(e.from, [...(next.get(e.from) ?? []), e.to])
  const mark = new Map()
  const visit = v => {
    if (mark.get(v) === 1) return true
    if (mark.get(v) === 2) return false
    mark.set(v, 1)
    for (const w of next.get(v) ?? []) if (visit(w)) return true
    mark.set(v, 2)
    return false
  }
  return [...next.keys()].some(visit)
}

const LEAD = ['auction', 'recursion', 'blackboard', 'reducer', 'fanout', 'human_gate', 'sequence', 'retry']

/**
 * An element spec ready for renderElement from a HOTL document: the mapped id plus node labels and provider
 * hues from the document (ownerRules on harness / id), laid onto the element's nodes in order.
 */
export function elementSpecFromAodl(doc, extra = {}) {
  const m = elementFromAodl(doc)
  const meta = elementMeta(m.id)
  const labels = m.nodes.slice(0, meta.graph.nodes.length).map(nd => ({ label: nd.label, provider: nd.provider }))
  return { id: m.id, provider: m.provider === 'unknown' ? 'multi' : m.provider, nodes: labels.length ? labels : undefined, source: m, ...extra }
}
