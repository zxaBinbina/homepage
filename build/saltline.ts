import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { withFrameLanguage } from './frameLanguage'

const sourcePath = 'third_party/saltline/saltline-cn.html'
const runtimePath = '/game-assets/saltline/runtime.html'

export function saltlineDocument(): string {
  let source = readFileSync(sourcePath, 'utf8')
  const manifest = JSON.parse(readFileSync('third_party/saltline/upstream.json', 'utf8'))
  if (createHash('sha256').update(source).digest('hex') !== manifest.sha256)
    throw new Error('Saltline source archive differs from the supplied version')
  // Keep the archive intact. The runtime uses system font fallbacks and cannot
  // request remote assets or persist the upstream settings / high scores.
  source = source.replace(/<link\b[^>]*>/g, '')
  const policy =
    "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; connect-src 'none'; worker-src blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
  const notice = readFileSync('public/licenses/saltline.txt', 'utf8')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  source = source.replace(
    '<meta charset="utf-8">',
    `<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="${policy}">`,
  )
  const bridge = readFileSync('src/games/saltline/bridge.js', 'utf8')
  return withFrameLanguage(`${source}\n<pre hidden id="third-party-notices">${notice}</pre>
<script>${bridge}</script>`)
}

export function saltlineAssets(): Plugin {
  let html: string
  return {
    name: 'saltline-local-runtime',
    buildStart() {
      for (const file of [
        sourcePath,
        'third_party/saltline/upstream.json',
        'src/games/saltline/bridge.js',
        'public/licenses/saltline.txt',
      ])
        this.addWatchFile(resolve(file))
      html = saltlineDocument()
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== runtimePath) return next()
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(saltlineDocument())
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: runtimePath.slice(1), source: html })
    },
  }
}
