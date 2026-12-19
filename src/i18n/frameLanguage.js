/* Local UI language bridge for the site's opaque game/PDF sandboxes. */
;(() => {
  let language = 'zh-CN',
    dictionary = {},
    expressions = []
  const texts = new WeakMap(),
    attributes = new WeakMap()
  let pending = false
  const normalize = (value) => value.replace(/\s+/g, ' ').trim()
  const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  function translate(value) {
    if (language !== 'en') return value
    const source = normalize(value)
    if (dictionary[source]) return dictionary[source]
    for (const [expression, replacement] of expressions) {
      const match = source.match(expression)
      if (match)
        return replacement.replace(/ZXAVAR\s*(\d+)/gi, (_, i) => match[Number(i) + 1] || '')
    }
    return value.replace(
      /[\p{Script=Han}][\p{Script=Han}，。！？：；、（）「」《》 ·/\w-]*/gu,
      (part) => dictionary[normalize(part)] || part,
    )
  }
  function update() {
    pending = false
    for (const option of document.querySelectorAll('option:not([value])')) {
      option.setAttribute('value', option.value)
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (
        node.parentElement?.closest(
          'script,style,pre,code,textarea,[contenteditable],.file-name,[data-no-translate]',
        )
      )
        continue
      let record = texts.get(node)
      if (!record || node.data !== record.display)
        record = { original: node.data, display: node.data }
      record.display = translate(record.original)
      texts.set(node, record)
      if (node.data !== record.display) node.data = record.display
    }
    for (const element of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')) {
      let records = attributes.get(element)
      if (!records) {
        records = {}
        attributes.set(element, records)
      }
      for (const name of ['aria-label', 'title', 'placeholder', 'alt']) {
        const value = element.getAttribute(name)
        if (value === null) continue
        let record = records[name]
        if (!record || value !== record.display) record = { original: value, display: value }
        record.display = translate(record.original)
        records[name] = record
        if (value !== record.display) element.setAttribute(name, record.display)
      }
    }
  }
  function schedule() {
    if (pending) return
    pending = true
    queueMicrotask(update)
  }
  // Native adapters may inspect status text; give them the original UI value.
  window.siteOriginalText = (element) =>
    texts.get(element?.firstChild)?.original ?? element?.textContent ?? ''
  for (const method of location.pathname.startsWith('/game-assets/')
    ? ['fillText', 'strokeText']
    : []) {
    const original = CanvasRenderingContext2D.prototype[method]
    CanvasRenderingContext2D.prototype[method] = function (text, ...args) {
      return original.call(this, translate(String(text)), ...args)
    }
  }
  addEventListener('message', (event) => {
    if (event.source !== parent || event.data?.type !== 'site:language') return
    language = event.data.language === 'en' ? 'en' : 'zh-CN'
    dictionary = event.data.dictionary || {}
    expressions = Object.entries(dictionary)
      .filter(([key]) => key.includes('ZXAVAR'))
      .map(([key, value]) => [
        new RegExp(
          '^' +
            key
              .split(/ZXAVAR\d+\s*/)
              .map(escape)
              .join('(.+?)') +
            '$',
        ),
        value,
      ])
    document.documentElement.lang = language
    schedule()
  })
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-label', 'title', 'alt', 'placeholder'],
  })
})()
