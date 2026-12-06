// Quick probe: print the context board readout at each moment of the context-board scenario.
//   node scripts/context-probe.mjs
import { contextBoard } from '../demo/context-board.js'
import { readContext, renderContextBoard } from '../dist/orbitals.js'

for (const [name, t] of Object.entries(contextBoard.moments)) {
  const st = contextBoard.timeline.at(t)
  const r = readContext(st, { t })
  console.log(`\n== ${name} @${t}`)
  console.log(JSON.stringify(r))
  const html = renderContextBoard(contextBoard.viewAt(t), t, {})
  console.log('cards drawn:', (html.match(/class="lk-cb-card/g) ?? []).length, 'shelf rows:', (html.match(/lk-cb-shelf-row/g) ?? []).length)
}
