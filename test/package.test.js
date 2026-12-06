// The package surface Talk imports: every export-map target exists in the committed dist, each theme
// file stands alone (its tokens, motion tokens and structure, nothing for other themes), and the
// adapter entry points plug into the core through registerOrbAdapter.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

import { THEME_NAMES, registerOrbAdapter, renderVoiceOrb } from '../dist/orbitals.js'
import * as compat from '../dist/lanes-kit.js'
import * as orbitals from '../dist/orbitals.js'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const root = new URL('../', import.meta.url)

test('every export-map target exists (themes/* expands to every theme file)', () => {
  for (const [key, target] of Object.entries(pkg.exports)) {
    const t = typeof target === 'string' ? target : target.import
    if (t.includes('*')) {
      if (key.startsWith('./themes')) for (const n of THEME_NAMES) assert.ok(existsSync(new URL(t.replace('*', n), root)), `${key} -> ${n}`)
      continue
    }
    assert.ok(existsSync(new URL(t, root)), `${key} -> ${t}`)
  }
})

test('each theme file is standalone: own tokens + motion tokens, no other theme', () => {
  for (const n of THEME_NAMES) {
    const css = readFileSync(new URL(`dist/themes/${n}.css`, root), 'utf8')
    assert.match(css, new RegExp(`data-lk-theme='${n}'`))
    for (const k of ['--lk-fg', '--lk-accent', '--lk-motion-ease', '--lk-motion-split', '--lk-role-fast', '--lk-provider-local']) assert.ok(css.includes(k), `${n} ${k}`)
    for (const other of THEME_NAMES.filter(o => o !== n)) assert.ok(!css.includes(`data-lk-theme='${other}'`), `${n} leaks ${other}`)
  }
  const all = readFileSync(new URL('dist/orbitals.css', root), 'utf8')
  const base = readFileSync(new URL('dist/orbitals.base.css', root), 'utf8')
  assert.ok(!/data-lk-theme='/.test(base), 'base is theme-agnostic')
  for (const n of THEME_NAMES) assert.ok(all.includes(`data-lk-theme='${n}'`), `orbitals.css has ${n}`)
})

test('adapter entry points register into the core and draw their library unchanged', async () => {
  const { iceOrbAdapter } = await import('../dist/adapters/ice-orb.js')
  const { thinkingOrbsAdapter } = await import('../dist/adapters/thinking-orbs.js')
  registerOrbAdapter('ice-orb-ext', iceOrbAdapter)
  registerOrbAdapter('thinking-orbs-ext', thinkingOrbsAdapter)
  assert.equal(renderVoiceOrb('listening', 2, { orb: 'ice-orb-ext', size: 80 }), renderVoiceOrb('listening', 2, { orb: 'ice-orb', size: 80 }))
  assert.equal(renderVoiceOrb('thinking', 2, { orb: 'thinking-orbs-ext', size: 80 }), renderVoiceOrb('thinking', 2, { size: 80 }))
  // jarvis-orb: three.js inlined, so it imports in node too; without WebGL it draws the same vectors as the core's build
  const { jarvisOrbAdapter, jarvisRenderer } = await import('../dist/adapters/jarvis-orb.js')
  registerOrbAdapter('jarvis-orb-ext', jarvisOrbAdapter)
  assert.equal(jarvisRenderer(), 'vector')
  assert.equal(renderVoiceOrb('thinking', 2, { orb: 'jarvis-orb-ext', size: 80, theme: 'jarvis' }).replace(/jv\d+x\d+/g, 'ID'), renderVoiceOrb('thinking', 2, { orb: 'jarvis-orb', size: 80, theme: 'jarvis' }).replace(/jv\d+x\d+/g, 'ID'))
})

test('dependencies: ice-orb from its GitHub repo pinned to a commit, thinking-orbs from npm', () => {
  assert.match(pkg.dependencies['ice-orb'], /^github:kvnloo\/ice-orb#[0-9a-f]{40}$/)
  assert.match(pkg.dependencies['thinking-orbs'], /^\^0\.3\./)
})

test('package identity: @kvnloo/orbitals 0.3.0, primary bundles named orbitals', () => {
  assert.equal(pkg.name, '@kvnloo/orbitals')
  assert.equal(pkg.version, '0.3.0')
  assert.equal(pkg.main, './dist/orbitals.js')
  assert.equal(pkg.exports['.'].import, './dist/orbitals.js')
  assert.equal(pkg.exports['./elements'].import, './dist/elements.js')
  assert.equal(pkg.exports['./orbitals.css'], './dist/orbitals.css')
  assert.equal(pkg.exports['./base.css'], './dist/orbitals.base.css')
  assert.match(pkg.repository.url, /kvnloo\/orbitals\.git$/)
  for (const k of ['orbitals', 'aodl', 'orchestration', 'swarm', 'topologies', 'elements']) assert.ok(pkg.keywords.includes(k), `keyword ${k}`)
  assert.match(readFileSync(new URL('dist/orbitals.js', root), 'utf8'), /^\/\*! orbitals 0\.3\.0 \|/)
  assert.match(readFileSync(new URL('dist/elements.js', root), 'utf8'), /^\/\*! orbitals 0\.3\.0 elements \|/)
})

test('lanes-kit compat aliases: old imports and CDN URLs keep working, byte-for-byte the same renderers', () => {
  assert.equal(pkg.exports['./lanes-kit'].import, './dist/lanes-kit.js')
  assert.equal(pkg.exports['./lanes-kit.css'], './dist/lanes-kit.css')
  const shim = readFileSync(new URL('dist/lanes-kit.js', root), 'utf8')
  assert.match(shim, /\(lanes-kit compat\)/)
  assert.match(shim, /export \* from '\.\/orbitals\.js'/)
  assert.equal(readFileSync(new URL('dist/lanes-kit.css', root), 'utf8'), readFileSync(new URL('dist/orbitals.css', root), 'utf8'), 'lanes-kit.css is orbitals.css')
  assert.equal(readFileSync(new URL('dist/lanes-kit.base.css', root), 'utf8'), readFileSync(new URL('dist/orbitals.base.css', root), 'utf8'), 'lanes-kit.base.css is orbitals.base.css')
  assert.deepEqual(Object.keys(compat).sort(), Object.keys(orbitals).sort(), 'same export names')
  for (const k of Object.keys(orbitals)) assert.equal(compat[k], orbitals[k], `${k} is the same binding`)
  assert.equal(compat.renderVoiceOrb('thinking', 2, { size: 80 }), orbitals.renderVoiceOrb('thinking', 2, { size: 80 }))
  assert.equal(compat.renderElement(orbitals.ELEMENT_IDS[0], 1), orbitals.renderElement(orbitals.ELEMENT_IDS[0], 1))
  // CSS contract unchanged for hosts: .lk-* and data-lk-theme
  assert.match(readFileSync(new URL('dist/orbitals.css', root), 'utf8'), /\.lk-root\[data-lk-theme='talk'\]/)
})
