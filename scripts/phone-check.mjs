// Phone render check: every scenario x theme x moment at 390x844 and 360x780 (isMobile, touch).
// Asserts the phone layout's contract and exits non-zero on any failure:
//   - one screen: no sideways scroll, no page scroll, everything inside the viewport;
//   - key state above the fold: status strip, orb, caption, every lane chip, the start of the feed;
//   - chips are one line and never truncated; headers (status strip, section heads, sheet peek) never truncate;
//   - no text under 12 px; the orb draws no SVG text;
//   - no duplicated content: no lane quotes outside the sheet, each board text once, EPOCH once, the
//     voice's state word once;
//   - each moment shows its state (supersede, verify, barge-in, council, block, rebind ...);
//   - the sheet opens from the peek and from a chip with a real tap, and closes from the scrim.
// Usage: node scripts/phone-check.mjs [outDir]   (env CHROMIUM=/path/to/chrome overrides the browser)
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './serve.mjs'
import { SCENARIOS } from '../demo/scenarios.js'
import { THEME_NAMES } from '../dist/orbitals.js'

const out = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'shots/phone'
mkdirSync(out, { recursive: true })
const VIEWPORTS = [{ width: 390, height: 844 }, { width: 360, height: 780 }]
const layoutOnly = process.argv.includes('--layout-only')
const server = await serve(0)
const base = `http://127.0.0.1:${server.address().port}/demo/`
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
let failed = 0
let passed = 0
const check = (ok, msg) => { if (!ok) { console.log(`FAIL ${msg}`); failed++ } else passed++ }

/** What must be on screen at a named moment (phone vocabulary). */
const EXPECT = {
  supersede: i => i.was >= 1, verify: i => i.verified >= 1, verified: i => i.verified >= 1, bargeIn: i => i.bump >= 1, barge1: i => i.bump >= 1, barge2: i => i.bump >= 2,
  refused: i => i.refused >= 1, refused1: i => i.refused >= 1, conflict: i => i.chips >= 2, council: i => i.council === 1, rounds: i => i.council === 1,
  verdict: i => i.verdict >= 1, escalate: i => i.meta >= 1, blocked: i => i.lock >= 1, rebind: i => i.retrying >= 1, retry: i => i.retrying >= 1 || i.verified >= 1,
  milestone: i => i.progress >= 1, done: i => i.progress >= 1, spinUp: i => i.planets >= 5 && i.chips >= 5, fanOut: i => i.planets >= 6 && i.chips >= 6,
  answer: i => i.voice >= 1, announce: i => i.voice >= 1, timeout: i => i.timeout >= 1
}

async function info(page) {
  return page.evaluate(() => {
    const panel = document.getElementById('panel')
    const vw = innerWidth
    const vh = innerHeight
    const sheet = panel.querySelector('.lk-sheet')
    const peekH = panel.querySelector('.lk-sheet-peek')?.getBoundingClientRect().height ?? 0
    const fold = vh - peekH
    const main = panel.querySelector('.lk-phone') ?? panel
    const q = (s, root = panel) => [...root.querySelectorAll(s)]
    const r = el => el.getBoundingClientRect()
    const issues = []
    // one screen
    if (document.documentElement.scrollWidth > vw + 1) issues.push(`sideways scroll ${document.documentElement.scrollWidth}`)
    if (document.documentElement.scrollHeight > vh + 1) issues.push(`page scrolls ${document.documentElement.scrollHeight}`)
    for (const el of q('.lk-chip, .lk-know-item, .lk-top-end, .lk-top .lk-call-state, .lk-orbit, .lk-caption, .lk-sheet-peek')) {
      const b = r(el)
      if (b.width && (b.left < -1 || b.right > vw + 1)) issues.push(`outside x: ${el.className} ${Math.round(b.left)}..${Math.round(b.right)}`)
    }
    // above the fold
    for (const s of ['.lk-top', '.lk-orbit', '.lk-caption', '.lk-chips']) {
      const el = panel.querySelector(s)
      if (!el) { issues.push(`missing ${s}`); continue }
      if (r(el).bottom > fold + 1) issues.push(`${s} below the fold (${Math.round(r(el).bottom)} > ${Math.round(fold)})`)
    }
    const firstFeed = panel.querySelector('.lk-know-list > li')
    if (firstFeed && r(firstFeed).top > fold - 36) issues.push(`feed starts below the fold (${Math.round(r(firstFeed).top)})`)
    // chips: one line, never truncated, tap-sized
    for (const c of q('.lk-chip')) {
      const n = c.querySelector('.lk-chip-name')
      if (n.scrollWidth > n.clientWidth + 1) issues.push(`chip truncated: ${n.textContent}`)
      if (r(n).height > 24) issues.push(`chip wraps: ${n.textContent}`)
      if (r(c).height < 36) issues.push(`chip under 36 px: ${n.textContent}`)
    }
    // headers never truncate
    for (const el of q('.lk-top > *, .lk-top-end > *, .lk-know .lk-head > *, .lk-sheet-title, .lk-sheet-sum')) {
      if (el.scrollWidth > el.clientWidth + 1) issues.push(`header truncated: ${el.textContent}`)
    }
    // text size: every element that owns text, outside a closed sheet body
    const open = sheet?.hasAttribute('data-open')
    const small = []
    for (const el of q('*')) {
      if (el.closest('svg')) continue
      if (!open && el.closest('.lk-sheet-body')) continue
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
      if (!own) continue
      const fs = parseFloat(getComputedStyle(el).fontSize)
      if (fs < 11.9) small.push(`${el.className || el.tagName}:${fs}`)
    }
    if (small.length) issues.push(`text under 12 px: ${small.slice(0, 4).join(', ')}`)
    if (panel.querySelector('.lk-orbit text')) issues.push('orbit draws SVG text')
    // no duplicated content in the main screen
    if (main.querySelector('.lk-words, .lk-rail, .lk-feed')) issues.push('desktop rail/feed inside the phone screen')
    const texts = q('.lk-know-item .lk-text', main).map(e => e.textContent.trim())
    if (new Set(texts).size !== texts.length) issues.push('a board entry shows twice')
    const mainText = main.textContent
    // The current epoch once (the chip); a barge-in line names the epoch it opened, as an event.
    const chipsE = q('.lk-epoch', main).length
    const loose = q('*', main).filter(e => !e.closest('.lk-epoch, .lk-know-bump, .lk-know-wait') && [...e.childNodes].some(n => n.nodeType === 3 && /\bEPOCH \d/i.test(n.textContent))).length
    if (chipsE !== 1 || loose) issues.push(`epoch shown ${chipsE} times as a chip and ${loose} times loose`)
    const word = [...q('.lk-top .lk-cs')].map(e => e.textContent.trim()).filter(Boolean).pop()
    if (word) {
      const n = (mainText.match(new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g')) ?? []).length - (q('.lk-top .lk-cs').length - 1)
      if (n > 1) issues.push(`state word "${word}" shown ${n} times`)
    }
    const cnt = s => q(s, main).length
    return {
      issues,
      planets: q('.lk-planet').length, chips: cnt('.lk-chip'), was: cnt('.lk-know-was'), verified: cnt('.lk-know-status[aria-label^="verified"]') + cnt('.lk-chip-state[aria-label="verified"]'),
      bump: cnt('.lk-know-bump'), refused: q('.lk-bump-sum', main).filter(e => /refused/.test(e.textContent)).length, council: cnt('.lk-council-chip'),
      verdict: cnt('.lk-know-item[data-kind="verdict"]'), meta: cnt('.lk-know-item[data-kind="meta"]'), lock: cnt('.lk-chip[data-state="blocked"], .lk-know-item[data-view="blocked"]'),
      retrying: cnt('.lk-chip[data-state="retrying"]'), progress: cnt('.lk-know-item[data-kind="progress"]'), voice: cnt('.lk-cap-voice'), timeout: cnt('.lk-chip[data-state="timeout"]')
    }
  })
}

async function sheetJourney(page, tag) {
  // Real taps: peek opens the history, the scrim closes it, a chip opens that lane.
  const state = () => page.evaluate(() => ({ open: document.querySelector('.lk-sheet')?.hasAttribute('data-open'), history: !!document.querySelector('.lk-sheet-body .lk-entries, .lk-sheet-body .lk-empty'), lane: !!document.querySelector('.lk-sheet-body .lk-sheet-lane .lk-row'), top: Math.round(document.querySelector('.lk-sheet').getBoundingClientRect().top) }))
  await page.tap('.lk-sheet-peek')
  await page.waitForTimeout(650)
  let s = await state()
  check(s.open && s.history && s.top > 0, `${tag}: peek tap opens the history sheet ${JSON.stringify(s)}`)
  await page.touchscreen.tap(20, 40)
  await page.waitForTimeout(650)
  s = await state()
  check(!s.open, `${tag}: scrim tap closes the sheet ${JSON.stringify(s)}`)
  const chip = await page.$('.lk-chip')
  if (chip) {
    await chip.tap()
    await page.waitForTimeout(650)
    s = await state()
    check(s.open && s.lane, `${tag}: chip tap opens that lane ${JSON.stringify(s)}`)
    await page.tap('.lk-sheet-peek')
    await page.waitForTimeout(650)
    check(!(await state()).open, `${tag}: peek tap closes the lane sheet`)
  }
}

async function readingJourney(vp) {
  const page = await browser.newPage({ viewport: vp, isMobile: true, hasTouch: true })
  try {
    await page.goto(`${base}?capture&scenario=parallel-research&theme=dash&t=19.6`, { waitUntil: 'networkidle' })
    const layout = await page.locator('.lk-phone').evaluate(el => {
      const get = s => el.querySelector(s).getBoundingClientRect()
      const first = get('.lk-know-item .lk-text')
      const list = el.querySelector('.lk-know-list')
      const bounds = list.getBoundingClientRect()
      const dock = get('.lk-chips-host')
      return { first: first.top, full: first.bottom <= bounds.bottom, boardBeforeDock: bounds.bottom <= dock.top,
        aligned: Math.abs(bounds.left - dock.left) < 2 && Math.abs(bounds.right - dock.right) < 2,
        dockLabel: !!el.querySelector('.lk-chips-host .lk-micro'), canScroll: list.scrollHeight > list.clientHeight && getComputedStyle(list).overflowY === 'auto' }
    })
    check(layout.first < vp.height / 2 + 20 && layout.full && layout.boardBeforeDock, `${vp.width}: newest finding fully readable before lanes ${JSON.stringify(layout)}`)
    check(layout.dockLabel && layout.canScroll, `${vp.width}: labeled lanes and independently scrollable findings ${JSON.stringify(layout)}`)
    check(layout.aligned, `${vp.width}: findings and lane dock share the same edges`)
    if (layout.canScroll) {
      const list = page.locator('.lk-know-list')
      await list.focus()
      await page.keyboard.press('End')
      await page.waitForFunction(() => document.querySelector('.lk-know-list').scrollTop > 0, undefined, { timeout: 1200 })
      check(await page.evaluate(() => scrollY === 0), `${vp.width}: finding scroll does not move page`)
      const retained = await list.evaluate(el => {
        el.scrollTop = 60
        window.__lanesKit.seek(19.7)
        return el.isConnected && el.scrollTop > 0 && document.activeElement === el
      })
      check(retained, `${vp.width}: findings keep scroll and focus across a scene update`)
    }
  } finally { await page.close() }
}

try {
  for (const vp of VIEWPORTS) await readingJourney(vp)
  for (const vp of layoutOnly ? [] : VIEWPORTS) {
    for (const sc of Object.values(SCENARIOS)) {
      for (const themeName of THEME_NAMES) {
        const own = themeName === sc.theme
        const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
        const errors = []
        page.on('pageerror', e => errors.push(String(e)))
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
        await page.goto(`${base}?capture&scenario=${sc.id}&theme=${themeName}`)
        await page.waitForFunction(() => window.__lanesKit)
        const layout = await page.evaluate(() => document.getElementById('panel').dataset.lkLayout)
        check(layout === 'phone', `${sc.id}/${themeName} ${vp.width}: phone layout (${layout})`)
        for (const [name, t] of Object.entries(sc.moments)) {
          await page.evaluate(s => window.__lanesKit.seek(s), t)
          const i = await info(page)
          const tag = `${sc.id}/${themeName} ${vp.width}x${vp.height} ${name}@${t}`
          check(i.issues.length === 0, `${tag}: ${i.issues.join(' | ')}`)
          if (EXPECT[name]) check(EXPECT[name](i), `${tag}: shows the state ${JSON.stringify({ ...i, issues: undefined })}`)
          if (own && vp.width === 390) await page.screenshot({ path: join(out, `${sc.id}-${themeName}-${String(t).padStart(4, '0')}-${name}.png`) })
        }
        if (own) await sheetJourney(page, `${sc.id}/${themeName} ${vp.width}`)
        check(errors.length === 0, `${sc.id}/${themeName} ${vp.width}: no page errors ${errors.join(' | ')}`)
        await page.close()
      }
    }
  }
} finally {
  await browser.close()
  server.close()
}
console.log(`phone check: ${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
