// Headless render check: serve the demo, seek every scenario to its moments with window.__lanesKit.seek(t),
// assert the right pieces are on screen and nothing overflows, in every theme, and save screenshots.
// Usage: node scripts/render-check.mjs [outDir]   (env CHROMIUM=/path/to/chrome overrides the browser)
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './serve.mjs'
import { SCENARIOS } from '../demo/scenarios.js'
import { THEME_NAMES } from '../dist/orbitals.js'

const out = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'shots'
mkdirSync(out, { recursive: true })
const server = await serve(0)
const base = `http://127.0.0.1:${server.address().port}/demo/`
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
let failed = 0
let passed = 0
const check = (ok, msg) => { if (!ok) { console.log(`FAIL ${msg}`); failed++ } else passed++ }

/** What must be on screen at a named moment. */
const EXPECT = {
  supersede: i => i.was >= 1, verify: i => i.verified >= 1, bargeIn: i => i.bump >= 1, refused: i => i.dropped >= 1,
  conflict: i => i.disputes >= 1, council: i => i.council === 1, verdict: i => i.verdict >= 1, escalate: i => i.meta >= 1,
  blocked: i => i.blocked >= 1 && i.lockNote >= 1, rebind: i => i.retrying >= 1 || i.flip >= 1, milestone: i => i.steps >= 1,
  done: i => i.steps >= 4, spinUp: i => i.planets >= 5, fanOut: i => i.planets >= 6, answer: i => i.said >= 1
}

async function info(page) {
  return page.evaluate(() => {
    const panel = document.getElementById('panel')
    const q = s => panel.querySelectorAll(s).length
    const rect = el => el.getBoundingClientRect()
    const pr = rect(panel)
    const over = [...panel.querySelectorAll('.lk-row, .lk-entry, .lk-call')].filter(el => el.scrollWidth > el.clientWidth + 1).length
    const outside = [...panel.querySelectorAll('.lk-row, .lk-entry, .lk-orbit')].filter(el => { const r = rect(el); return r.right > pr.right + 1 || r.left < pr.left - 1 }).length
    const small = [...panel.querySelectorAll('.lk-text, .lk-words, .lk-model, .lk-heard, .lk-said, .lk-note')].filter(el => parseFloat(getComputedStyle(el).fontSize) < 13.5).length
    const text = panel.textContent
    return {
      planets: q('.lk-planet'), was: q('.lk-was'), verified: q('.lk-status[data-status="verified"]'), bump: q('.lk-bump'), dropped: q('.lk-entry[data-view="dropped"]'),
      disputes: q('[data-tag="disputes"]'), council: q('.lk-council'), verdict: q('.lk-entry[data-kind="verdict"]'), meta: q('.lk-entry[data-kind="meta"]'),
      blocked: q('.lk-entry[data-view="blocked"]'), lockNote: q('.lk-note[data-note="blocked"]'), retrying: q('.lk-pill[data-state="retrying"]'), flip: q('.lk-flip'),
      steps: q('.lk-steps li'), said: q('.lk-said'), over, outside, small, oneLanes: /\b1 lanes\b/.test(text)
    }
  })
}

try {
  for (const sc of Object.values(SCENARIOS)) {
    for (const themeName of THEME_NAMES) {
      const own = themeName === sc.theme
      const page = await browser.newPage({ viewport: { width: own ? 1200 : 900, height: 1000 }, deviceScaleFactor: 1 })
      const errors = []
      page.on('pageerror', e => errors.push(String(e)))
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
      await page.goto(`${base}?capture&scenario=${sc.id}&theme=${themeName}`)
      await page.waitForFunction(() => window.__lanesKit)
      const moments = own ? Object.entries(sc.moments) : Object.entries(sc.moments).slice(0, 3)
      for (const [name, t] of moments) {
        await page.evaluate(s => window.__lanesKit.seek(s), t)
        const i = await info(page)
        check(i.over === 0 && i.outside === 0, `${sc.id}/${themeName} ${name}@${t}: no overflow ${JSON.stringify(i)}`)
        check(i.small === 0, `${sc.id}/${themeName} ${name}: body text >= 14 px`)
        check(!i.oneLanes, `${sc.id}/${themeName} ${name}: pluralised lane count`)
        if (EXPECT[name]) check(EXPECT[name](i), `${sc.id}/${themeName} ${name}@${t}: shows the state ${JSON.stringify(i)}`)
        if (own) await page.locator('#panel').screenshot({ path: join(out, `${sc.id}-${themeName}-${String(t).padStart(4, '0')}-${name}.png`) })
      }
      check(errors.length === 0, `${sc.id}/${themeName}: no page errors ${errors.join(' | ')}`)
      await page.close()
    }
  }
} finally {
  await browser.close()
  server.close()
}
console.log(`render check: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
