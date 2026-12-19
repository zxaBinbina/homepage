/** Generate a local English UI catalog from public site sources. No visitor data is sent. */
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import ts from 'typescript'
import { parse as parseSfc } from '@vue/compiler-sfc'
import { baseParse, NodeTypes } from '@vue/compiler-dom'

const run = promisify(execFile)
const root = resolve(import.meta.dirname, '..')
const destination = resolve(root, 'src/i18n/en.json')
const strings = new Set()
const normalize = (value) => value.replace(/\s+/g, ' ').trim()
function add(value) {
  value = normalize(value)
  if (/\p{Script=Han}/u.test(value) && value.length < 12000) strings.add(value)
}
function script(source, filename) {
  const tree = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true)
  function walk(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node.text)
    if (ts.isTemplateExpression(node)) {
      add(
        node.head.text +
          node.templateSpans.map((span, i) => `ZXAVAR${i} ${span.literal.text}`).join(''),
      )
      add(node.head.text)
      for (const span of node.templateSpans) add(span.literal.text)
    }
    ts.forEachChild(node, walk)
  }
  walk(tree)
}
function html(source) {
  const tree = baseParse(source, { onError() {} })
  function walk(node, skip = false) {
    if (node.type === NodeTypes.ELEMENT) {
      skip ||= ['script', 'style', 'pre', 'code', 'textarea', 'noscript'].includes(node.tag)
      for (const prop of node.props) {
        if (
          prop.type === NodeTypes.ATTRIBUTE &&
          ['title', 'alt', 'placeholder', 'aria-label', 'label'].includes(prop.name)
        )
          add(prop.value?.content || '')
        if (prop.type === NodeTypes.DIRECTIVE && prop.exp)
          script(`const value = (${prop.exp.content})`, 'expression.ts')
      }
    }
    if (!skip && node.type === NodeTypes.TEXT) add(node.content)
    if (!skip && node.type === NodeTypes.INTERPOLATION)
      script(`const value = (${node.content.content})`, 'expression.ts')
    if (node.children) for (const child of node.children) walk(child, skip)
  }
  walk(tree)
}
async function files(directory) {
  const result = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) result.push(...(await files(path)))
    else result.push(path)
  }
  return result
}
for (const file of await files(resolve(root, 'src'))) {
  if (
    file.includes('/i18n/') ||
    file.includes('/gaze/') ||
    file.includes('/books/library.json') ||
    file.includes('/books/overrides.json')
  )
    continue
  const extension = extname(file)
  if (!['.vue', '.ts', '.js', '.json'].includes(extension)) continue
  const source = await readFile(file, 'utf8')
  if (extension === '.vue') {
    const sfc = parseSfc(source).descriptor
    for (const block of [sfc.script, sfc.scriptSetup]) if (block) script(block.content, file)
    if (sfc.template) html(sfc.template.content)
  } else if (extension === '.ts' || extension === '.js') script(source, file)
  else {
    const walk = (value) => {
      if (typeof value === 'string') add(value)
      else if (value && typeof value === 'object') Object.values(value).forEach(walk)
    }
    // Song titles/lyrics and the original imported novel text stay in their source language.
    if (!file.endsWith('/data/music.json')) walk(JSON.parse(source))
  }
}
script(await readFile(resolve(root, 'site.config.ts'), 'utf8'), 'site.config.ts')
for (const directory of ['server', 'worker']) {
  for (const file of await files(resolve(root, directory))) {
    if (extname(file) === '.ts') script(await readFile(file, 'utf8'), file)
  }
}
for (const file of await files(resolve(root, 'dist'))) {
  if (
    extname(file) !== '.html' ||
    file.includes('/tool-assets/office/') ||
    file.includes('/projects/gaze')
  )
    continue
  const source = await readFile(file, 'utf8')
  html(source)
  if (file.includes('/tool-assets/xcpdf/') || file.includes('/game-assets/')) {
    for (const match of source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))
      script(match[1], 'xcpdf.js')
  }
}
let catalog = {}
try {
  catalog = JSON.parse(await readFile(destination, 'utf8'))
} catch {}
const pending = [...strings].filter((value) => !catalog[value]).sort()
await mkdir(resolve(root, 'artifacts/language'), { recursive: true })
await writeFile(
  resolve(root, 'artifacts/language/source-strings.json'),
  JSON.stringify([...strings], null, 2),
)
console.log(`${strings.size} source strings; ${pending.length} need translation`)
if (process.argv.includes('--extract-only')) process.exit(0)

const batches = []
let current = [],
  size = 0
for (const value of pending) {
  if (current.length && size + value.length > 3200) {
    batches.push(current)
    current = []
    size = 0
  }
  current.push(value)
  size += value.length + 14
}
if (current.length) batches.push(current)
let cursor = 0,
  completed = 0
async function translate(batch) {
  const input = batch
    .map(
      (value, i) => `N${String(i).padStart(4, '0')} | ${value.replaceAll('a彬彬a', 'zxabinbina')}`,
    )
    .join('\n')
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const { stdout } = await run(
        'curl',
        [
          '-fsSL',
          '--retry',
          '2',
          '--max-time',
          '45',
          '--get',
          '--data-urlencode',
          'client=gtx',
          '--data-urlencode',
          'sl=zh-CN',
          '--data-urlencode',
          'tl=en',
          '--data-urlencode',
          'dt=t',
          '--data-urlencode',
          `q=${input}`,
          'https://translate.googleapis.com/translate_a/single',
        ],
        { maxBuffer: 2 * 1024 * 1024 },
      )
      const translated = JSON.parse(stdout)[0]
        .map((part) => part[0] || '')
        .join('')
      const result = new Map()
      for (const match of translated.matchAll(
        /N\s*(\d{4})\s*[|｜]\s*([\s\S]*?)(?=\n?N\s*\d{4}\s*[|｜]|$)/g,
      ))
        result.set(Number(match[1]), normalize(match[2]))
      if (result.size !== batch.length) {
        if (batch.length > 1) {
          const middle = Math.ceil(batch.length / 2)
          await translate(batch.slice(0, middle))
          await translate(batch.slice(middle))
          return
        }
        result.set(0, normalize(translated.replace(/^N\s*\d{4}\s*[|｜:：]?\s*/, '')))
      }
      for (let i = 0; i < batch.length; i++) catalog[batch[i]] = result.get(i)
      return
    } catch (error) {
      if (attempt === 3) {
        if (batch.length > 1) {
          const middle = Math.ceil(batch.length / 2)
          await translate(batch.slice(0, middle))
          await translate(batch.slice(middle))
          return
        }
        throw error
      }
      await new Promise((done) => setTimeout(done, 1000 * (attempt + 1)))
    }
  }
}
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (cursor < batches.length) {
      const index = cursor++
      await translate(batches[index])
      completed++
      if (completed % 10 === 0 || completed === batches.length) {
        await writeFile(destination, JSON.stringify(catalog, null, 2) + '\n')
        console.log(
          `${completed}/${batches.length} batches; ${Object.keys(catalog).length} translations saved`,
        )
      }
    }
  }),
)
await writeFile(
  destination,
  JSON.stringify(
    Object.fromEntries(Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b))),
    null,
    2,
  ) + '\n',
)
