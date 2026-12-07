// Build the committed dist/ (no-build consumers load these straight from a CDN or a git checkout):
//   dist/orbitals.js            core: every renderer and mount, all orb adapters registered (thinking-orbs
//                                engine and ice-orb inlined), one ESM file
//   dist/elements.js             the Orchestration Elements layer alone (catalog, renderers, mounts)
//   dist/adapters/<name>.js      one orb adapter + its library, standalone (registerOrbAdapter seam)
//   dist/orbitals.base.css      layout and components, theme-agnostic
//   dist/themes/<name>.css       one theme: generated tokens from src/themes.js (colours, role and
//                                provider hues, motion) + the theme's hand-written CSS (src/themes/<name>.css)
//   dist/orbitals.css           base + every theme
//   dist/lanes-kit.{js,css,base.css}  backwards-compatible aliases of the three above (the package was lanes-kit
//                                before 0.3.0): existing imports and CDN URLs keep working
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { THEMES, THEME_NAMES } from '../src/themes.js'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const CREDIT = 'Bundles thinking-orbs/engine (MIT, Jakub Antalik), ice-orb (MIT, Kevin Rajan) and the vector build of the jarvis orb (MIT, thestack-ai).'
mkdirSync('dist/adapters', { recursive: true })
mkdirSync('dist/themes', { recursive: true })
const common = { bundle: true, format: 'esm', platform: 'neutral', target: 'es2020', legalComments: 'inline' }
await build({ ...common, entryPoints: ['src/index.js'], outfile: 'dist/orbitals.js', banner: { js: `/*! orbitals ${pkg.version} | MIT | Kevin Rajan. ${CREDIT} */` } })
// The Orchestration Elements layer on its own: catalog, renderers and mounts, no orb engines.
await build({ ...common, entryPoints: ['src/elements-entry.js'], outfile: 'dist/elements.js', banner: { js: `/*! orbitals ${pkg.version} elements | MIT | Kevin Rajan. AODL encodings (kvnloo/aodl) pinned in src/aodl-data.js. */` } })
for (const name of ['thinking-orbs', 'ice-orb']) {
  await build({ ...common, entryPoints: [`src/adapters/${name}.js`], outfile: `dist/adapters/${name}.js`, banner: { js: `/*! orbitals ${pkg.version} adapters/${name} | MIT | Kevin Rajan. ${CREDIT} */` } })
}

// The jarvis-orb adapter draws with three.js, so it is its own bundle (three is inlined and tree-shaken);
// the core above stays dependency-free and carries only the vector build of the same orb.
await build({
  ...common, minify: true, entryPoints: ['src/adapters/jarvis-orb.js'], outfile: 'dist/adapters/jarvis-orb.js',
  banner: { js: `/*! orbitals ${pkg.version} adapters/jarvis-orb | MIT | Kevin Rajan. Bundles TheStack-ai/jarvis-orb's orb (MIT, thestack-ai) and three (MIT, three.js authors). */` }
})

/** Theme tokens generated from the JS theme (one source of truth for colours and motion). */
function tokens(th) {
  const sel = `.lk-root[data-lk-theme='${th.name}']`
  const m = th.motion
  const lines = [
    `--lk-motion-ease: ${Math.round(m.ease * 1000)}ms;`, `--lk-motion-split: ${Math.round(m.split * 1000)}ms;`,
    `--lk-motion-spring-decay: ${m.decay};`, `--lk-motion-spring-freq: ${m.freq};`,
    `--lk-motion-trail: ${m.trail};`, `--lk-motion-trail-dt: ${Math.round(m.trailDt * 1000)}ms;`, `--lk-motion-pulse: ${m.pulse};`,
    ...Object.entries(th.roles).map(([k, v]) => `--lk-role-${k}: ${v};`),
    ...Object.entries(th.providers).map(([k, v]) => `--lk-provider-${k}: ${v};`)
  ]
  return `/* generated from src/themes.js: motion personality and the hue per role ring / provider */\n${sel} {\n  ${lines.join('\n  ')}\n}\n`
}

const base = readFileSync('src/css/base.css', 'utf8')
const head = `/*! orbitals ${pkg.version} | MIT | Kevin Rajan */\n`
writeFileSync('dist/orbitals.base.css', head + base)
const themeCss = {}
for (const name of THEME_NAMES) {
  themeCss[name] = tokens(THEMES[name]) + readFileSync(`src/themes/${name}.css`, 'utf8')
  writeFileSync(`dist/themes/${name}.css`, head + themeCss[name])
}
writeFileSync('dist/orbitals.css', head + base + '\n' + THEME_NAMES.map(n => themeCss[n]).join('\n'))

// Backwards compatibility: the package was `lanes-kit` until 0.3.0. Keep every old file name alive.
writeFileSync('dist/lanes-kit.js', `/*! orbitals ${pkg.version} (lanes-kit compat) | MIT | Kevin Rajan. ${CREDIT} */\nexport * from './orbitals.js'\n`)
writeFileSync('dist/lanes-kit.base.css', readFileSync('dist/orbitals.base.css'))
writeFileSync('dist/lanes-kit.css', readFileSync('dist/orbitals.css'))

// Self-contained floating-orb WebView stage (zero network calls, transparent canvas, 120Hz-ready).
// Consumed directly by app.zer0.z0live, Elements mobile, and Taku OS hosts without duplicating orb code.
await build({
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  entryPoints: ['src/orb-stage-entry.js'],
  outfile: 'dist/orb-stage.js',
  banner: { js: `/*! orbitals ${pkg.version} orb-stage | MIT | Kevin Rajan. ${CREDIT} */` }
})
const stageCss = readFileSync('dist/orbitals.css', 'utf8')
const stageJs = readFileSync('dist/orb-stage.js', 'utf8').replaceAll('</script>', '<\\/script>')
const stageHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent !important;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  touch-action: none;
}
#z0-orb-stage {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent !important;
}
#z0-orb-stage.lk-root, #z0-orb-stage .lk-root {
  background: transparent !important;
  color-scheme: dark;
}
#z0-orb-stage svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
${stageCss}
</style>
</head>
<body>
<div id="z0-orb-stage"></div>
<script>${stageJs}</script>
</body>
</html>
`
writeFileSync('dist/orb-stage.html', stageHtml)

const OUT = ['dist/orbitals.js', 'dist/elements.js', 'dist/orb-stage.js', 'dist/orb-stage.html', 'dist/adapters/thinking-orbs.js', 'dist/adapters/ice-orb.js', 'dist/adapters/jarvis-orb.js', 'dist/orbitals.base.css', 'dist/orbitals.css', ...THEME_NAMES.map(n => `dist/themes/${n}.css`), 'dist/lanes-kit.js', 'dist/lanes-kit.base.css', 'dist/lanes-kit.css']
for (const f of OUT) console.log(f.padEnd(34), String(statSync(f).size).padStart(8), 'bytes')
