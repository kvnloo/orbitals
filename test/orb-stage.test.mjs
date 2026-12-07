import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('dist/orb-stage.html is self-contained, transparent, offline, and exposes window.Z0Orb', () => {
  const html = readFileSync(new URL('../dist/orb-stage.html', import.meta.url), 'utf8')
  assert.ok(html.startsWith('<!doctype html>'), 'valid HTML5 doctype')
  assert.ok(html.includes('id="z0-orb-stage"'), 'mounts stage container')
  assert.ok(html.includes('background: transparent !important'), 'transparent canvas for floating overlays')
  assert.ok(html.includes('Z0Orb'), 'exposes global Z0Orb host bridge')
  assert.ok(html.includes('jarvis-orb') && html.includes('ice-orb') && html.includes('thinking-orbs'), 'all 3 orb families bundled')
  assert.ok(!/<script[^>]+src=/i.test(html), 'no external script tags (zero network egress)')
  assert.ok(!/<link[^>]+rel=["']?stylesheet/i.test(html), 'no external stylesheet links (zero network egress)')
})
