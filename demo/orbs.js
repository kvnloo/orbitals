// ?orb= for the demo, gallery and film stage. `?orb=jarvis` loads the three.js build of the jarvis-orb adapter
// (dist/adapters/jarvis-orb.js, its own bundle with three inlined) and registers it over the core's
// dependency-free vector build; `?jarvis=vector` keeps the vector build. Any other value is passed through
// (thinking-orbs, ice-orb). `?orb=jarvis` with no ?theme picks the jarvis theme, which is what it is paired with.
import { registerOrbAdapter } from '../dist/orbitals.js'

export const ORB_ALIAS = { jarvis: 'jarvis-orb' }

/** The orb name for a page (`undefined` = the theme's own), after registering WebGL jarvis if it is asked for. */
export async function chooseOrb(q, themeName) {
  const asked = q.get('orb')
  const name = ORB_ALIAS[asked] ?? asked ?? undefined
  if (name === 'jarvis-orb' || themeName === 'jarvis') {
    const m = await import('../dist/adapters/jarvis-orb.js')
    if (q.get('jarvis') === 'vector') m.setJarvisRenderer('vector')
    registerOrbAdapter('jarvis-orb', m.jarvisOrbAdapter)
    window.__jarvisOrb = m
  }
  return name
}

/** The theme for a page: ?theme= wins, else ?orb=jarvis means the jarvis theme, else the scenario's own. */
export const pairedTheme = (q, THEMES, own) => (THEMES[q.get('theme')] ? q.get('theme') : q.has('theme') ? 'talk' : ORB_ALIAS[q.get('orb')] === 'jarvis-orb' ? 'jarvis' : own ?? 'talk')
