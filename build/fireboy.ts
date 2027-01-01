import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'
import type { Plugin } from 'vite'

const prefix = '/game-assets/fireboy-watergirl-4/'
const archive = 'third_party/fireboy-watergirl-4/original.swf'
const ruffle = 'node_modules/@ruffle-rs/ruffle'
export const fireboyHeaders = `${prefix}*\n  Access-Control-Allow-Origin: *\n`

// Offsets refer only to this exact archive, after decompressing each CWS body.
function gameMovie(hostname: string) {
  const source = readFileSync(archive)
  if (
    createHash('sha256').update(source).digest('hex') !==
    'eac4297b4aba6816ef725abc5affa4decec5a571e44608d4d228511c014fdcf4'
  )
    throw new Error('Unexpected Fireboy and Watergirl archive')

  // The outer 4399 loader depends on retired online services. Use its embedded movie.
  const movie = inflateSync(source.subarray(8)).subarray(42773, 42773 + 4626081)
  const body = inflateSync(movie.subarray(8))
  const tag = 1435341 // DoABC, long tag header
  const domains = Buffer.from('\x084399.com\x0b4399api.com\x0dedit.4399.com\x0bs1.4399.com')
  const offset = body.indexOf(domains)
  if (
    body.readUInt16LE(tag) >> 6 !== 82 ||
    offset < tag ||
    offset >= tag + body.readUInt32LE(tag + 2)
  )
    throw new Error('Unexpected Fireboy and Watergirl game data')

  // Preserve all four constant pool indices. These strings use one-byte UTF-8 lengths.
  const hosts = [hostname, 'zxabinbina.us.ci', '127.0.0.1', 'localhost']
  const replacement = Buffer.concat(
    hosts.map((host) => {
      if (!host || host.length > 127) throw new Error('Invalid game host')
      return Buffer.concat([Buffer.from([host.length]), Buffer.from(host)])
    }),
  )
  const delta = replacement.length - domains.length
  body.writeUInt32LE(body.readUInt32LE(tag + 2) + delta, tag + 2)
  const header = movie.subarray(0, 8)
  header.writeUInt32LE(body.length + delta + 8, 4)
  return Buffer.concat([
    header,
    deflateSync(
      Buffer.concat([
        body.subarray(0, offset),
        replacement,
        body.subarray(offset + domains.length),
      ]),
    ),
  ])
}

export function fireboyAssets(siteUrl: string): Plugin {
  const assets = new Map<string, { source: Buffer; type: string }>()
  function prepare() {
    const add = (name: string, source: Buffer, type: string) =>
      assets.set(prefix + name, { source, type })
    add('game.swf', gameMovie(new URL(siteUrl).hostname), 'application/octet-stream')
    add('runtime.html', readFileSync('src/games/fireboy/runtime.html'), 'text/html; charset=utf-8')
    add('ruffle.js', readFileSync(`${ruffle}/ruffle.js`), 'text/javascript')
    add('LICENSE_MIT.txt', readFileSync(`${ruffle}/LICENSE_MIT`), 'text/plain; charset=utf-8')
    for (const file of readdirSync(ruffle).filter((file) => file.endsWith('.wasm')))
      add(file, readFileSync(`${ruffle}/${file}`), 'application/wasm')
  }
  return {
    name: 'fireboy-local-runtime',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!path.startsWith(prefix)) return next()
        if (!assets.size) prepare()
        const asset = assets.get(path)
        if (!asset) return next()
        res.setHeader('Content-Type', asset.type)
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.end(asset.source)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use(prefix, (_req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*')
        next()
      })
    },
    generateBundle() {
      prepare()
      for (const [path, { source }] of assets)
        this.emitFile({ type: 'asset', fileName: path.slice(1), source })
    },
  }
}
