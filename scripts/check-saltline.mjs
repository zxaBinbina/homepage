import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const source = readFileSync('third_party/saltline/saltline-cn.html')
const manifest = JSON.parse(readFileSync('third_party/saltline/upstream.json', 'utf8'))
assert.equal(source.length, manifest.bytes)
assert.equal(createHash('sha256').update(source).digest('hex'), manifest.sha256)
assert.match(source.toString(), /REVISION:.*?H3/)
assert.match(source.toString(), /var H3="180"/)
assert.match(source.toString(), /汉化：前端嘛/)
assert.match(manifest.gameLicense, /Unconfirmed/)
const notices = readFileSync('public/licenses/saltline.txt', 'utf8')
assert.match(notices, /Copyright © 2010-2025 three.js authors/)
assert.match(notices, /未找到可确认/)
const result = await build({
  entryPoints: ['build/saltline.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
})
const { saltlineDocument } = await import(
  `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`
)
const runtime = saltlineDocument()
assert.doesNotMatch(runtime, /<link\b/)
assert.match(runtime, /name="robots" content="noindex"/)
assert.match(runtime, /connect-src 'none'/)
assert.match(runtime, /frame-src 'none'/)
assert.match(runtime, /Copyright © 2010-2025 three.js authors/)
assert.match(runtime, /homepage-saltline/)
console.log('Saltline archive integrity, version, license notices and local runtime policy passed.')
