import { shallowRef } from 'vue'
import overrides from './overrides.json'
import books from '../books/library.json'
import collections from '../books/collections.json'

type Catalog = Record<string, string>
export const englishCatalog = shallowRef<Catalog | null>(null)
let pending: Promise<void> | undefined
let patterns: { expression: RegExp; replacement: string }[] = []
type Trie = { value?: string; children: Map<string, Trie> }
let trie: Trie = { children: new Map() }
const normalize = (value: string) => value.replace(/\s+/g, ' ').trim()
const originalBookNames = [
  ...books.map((book) => book.title),
  ...collections.map((collection) => collection.title),
]
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function loadEnglishCatalog() {
  return (pending ??= import('./en.json')
    .then(({ default: catalog }) => {
      const merged: Catalog = { ...catalog, ...overrides }
      for (const key of Object.keys(merged)) {
        if (originalBookNames.some((name) => key.includes(name))) delete merged[key]
        else if (key.includes('万象')) merged[key] = merged[key]!.replace(/Vientiane/g, 'Myriad')
      }
      patterns = []
      trie = { children: new Map() }
      for (const [key, value] of Object.entries(merged)) {
        if (key.includes('ZXAVAR')) {
          const parts = key.split(/ZXAVAR\d+\s*/)
          patterns.push({
            expression: new RegExp('^' + parts.map(escape).join('(.+?)') + '$'),
            replacement: value,
          })
        } else if (key.length >= 2 && /\p{Script=Han}/u.test(key)) {
          let node = trie
          for (const character of key) {
            if (!node.children.has(character)) node.children.set(character, { children: new Map() })
            node = node.children.get(character)!
          }
          node.value = value
        }
      }
      englishCatalog.value = merged
    })
    .catch((error) => {
      pending = undefined
      throw error
    }))
}

export function translateEnglish(value: string): string {
  const catalog = englishCatalog.value
  if (!catalog || !/\p{Script=Han}/u.test(value)) return value
  const source = normalize(value)
  if (originalBookNames.includes(source)) return value
  let translated = catalog[source]
  if (!translated) {
    for (const pattern of patterns) {
      const match = source.match(pattern.expression)
      if (!match) continue
      translated = pattern.replacement.replace(
        /ZXAVAR\s*(\d+)/gi,
        (_token, index) => match[Number(index) + 1] ?? '',
      )
      break
    }
  }
  if (!translated) {
    const characters = Array.from(source)
    const result: string[] = []
    for (let i = 0; i < characters.length;) {
      let node = trie,
        end = i,
        best = ''
      for (let j = i; j < characters.length; j++) {
        const next = node.children.get(characters[j]!)
        if (!next) break
        node = next
        if (node.value) {
          end = j + 1
          best = node.value
        }
      }
      if (best) {
        result.push(' ' + best + ' ')
        i = end
      } else result.push(characters[i++]!)
    }
    translated = normalize(result.join(''))
  }
  const leading = value.match(/^\s*/)?.[0] || ''
  const trailing = value.match(/\s*$/)?.[0] || ''
  return (
    leading +
    translated
      .replace(/a彬彬a|\babinbina\b/gi, 'zxabinbina')
      .replace(/backgammon/gi, 'Gomoku')
      .replace(/happy fighting landlords/gi, 'Doudizhu')
      .replace(/military flag/gi, 'Junqi') +
    trailing
  )
}

/** Only trusted project documentation uses this; user previews and code are left untouched. */
export function translateHtml(html: string): string {
  if (import.meta.env.SSR || !englishCatalog.value) return html
  const template = document.createElement('template')
  template.innerHTML = html
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.parentElement?.closest('pre,code,script,style,[data-no-translate]')) continue
    const value = node.textContent || ''
    node.textContent = translateEnglish(value)
  }
  return template.innerHTML
}
