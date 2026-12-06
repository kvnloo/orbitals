// Print what read_blackboard would hand the voice at t in the context-board scenario.
//   node scripts/context-readout.mjs [t=26.4]
import { contextBoard } from '../demo/context-board.js'
import { compactJson, readContext } from '../dist/orbitals.js'

const t = Number(process.argv[2] ?? 26.4)
console.log(compactJson(readContext(contextBoard.timeline.at(t), { t })))
