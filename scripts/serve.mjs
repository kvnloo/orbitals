// A tiny static server for the demo: node scripts/serve.mjs [port] -> http://127.0.0.1:PORT/demo/ (and /demo/elements.html)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }

export function serve(port = 0) {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '')
    const file = join(root, path.endsWith('/') || path === '' ? join(path, 'index.html') : path)
    if (!file.startsWith(root) || file.split(sep).includes('node_modules')) { res.writeHead(403).end(); return }
    try {
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file))
    } catch {
      res.writeHead(404).end('not found')
    }
  })
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve(Number(process.argv[2] ?? 4173))
  const base = `http://127.0.0.1:${s.address().port}`
  console.log(`orbitals demo: ${base}/demo/   elements: ${base}/demo/elements.html`)
}
