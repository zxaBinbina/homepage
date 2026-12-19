import { parse as parseSfc } from '@vue/compiler-sfc'
import { baseParse, NodeTypes, type TemplateChildNode } from '@vue/compiler-dom'
import type { Plugin } from 'vite'

/** Translate rendered UI, keeping model values, events, routes and user documents intact. */
export function localization(): Plugin {
  return {
    name: 'local-ui-language',
    enforce: 'pre',
    transform(source, id) {
      if (
        !id.endsWith('.vue') ||
        !id.includes('/src/') ||
        id.includes('/src/gaze/') ||
        id.endsWith('/LanguageToggle.vue') ||
        id.endsWith('/ReaderParagraph.vue')
      )
        return
      const template = parseSfc(source).descriptor.template
      if (!template) return
      const ast = baseParse(template.content)
      const edits: { start: number; end: number; value: string }[] = []
      const offset = template.loc.start.offset
      const replace = (start: number, end: number, value: string) =>
        edits.push({ start: start + offset, end: end + offset, value })
      function walk(node: TemplateChildNode, protectedContent = false) {
        if (node.type === NodeTypes.ELEMENT) {
          const ownProtected =
            ['pre', 'code', 'textarea', 'svg'].includes(node.tag) ||
            node.props.some(
              (prop) =>
                prop.type === NodeTypes.ATTRIBUTE &&
                (prop.name === 'data-no-translate' ||
                  prop.name === 'contenteditable' ||
                  (prop.name === 'class' &&
                    /(?:reader-synopsis|reader-search-results|reader-bookmark-text|reader-chapter-title)/.test(
                      prop.value?.content || '',
                    ))),
            )
          const skip = protectedContent || ownProtected
          for (const prop of node.props) {
            if (
              prop.type === NodeTypes.ATTRIBUTE &&
              prop.value &&
              ['title', 'alt', 'aria-label', 'aria-valuetext', 'placeholder', 'label'].includes(
                prop.name,
              ) &&
              /\p{Script=Han}/u.test(prop.value.content)
            ) {
              replace(
                prop.loc.start.offset,
                prop.loc.end.offset,
                `:${prop.name}="$t(${JSON.stringify(prop.value.content).replace(/"/g, '&quot;')})"`,
              )
            }
            if (
              prop.type === NodeTypes.DIRECTIVE &&
              prop.exp &&
              prop.exp.type === NodeTypes.SIMPLE_EXPRESSION
            ) {
              const argument =
                prop.arg?.type === NodeTypes.SIMPLE_EXPRESSION ? prop.arg.content : ''
              if (
                prop.name === 'bind' &&
                ['title', 'alt', 'aria-label', 'aria-valuetext', 'placeholder', 'label'].includes(
                  argument,
                ) &&
                !/\bt\(/.test(prop.exp.content)
              ) {
                replace(
                  prop.exp.loc.start.offset,
                  prop.exp.loc.end.offset,
                  `$t(${prop.exp.content})`,
                )
              }
              if (prop.name === 'html' && id.includes('/src/rdp/'))
                replace(
                  prop.exp.loc.start.offset,
                  prop.exp.loc.end.offset,
                  `$translateHtml(${prop.exp.content})`,
                )
            }
          }
          for (const child of node.children) walk(child, skip)
        } else if (
          !protectedContent &&
          node.type === NodeTypes.TEXT &&
          /\p{Script=Han}/u.test(node.content)
        ) {
          replace(
            node.loc.start.offset,
            node.loc.end.offset,
            `{{ $t(${JSON.stringify(node.content)}) }}`,
          )
        } else if (!protectedContent && node.type === NodeTypes.INTERPOLATION) {
          const expression = node.content.loc.source
          // Book source material, lyrics, file names and user-generated output stay verbatim.
          const original =
            /(?:book|volume|collection|selectedBook|currentBook|track|current|line|fragment|part)\.(?:title|name|alias|author|translator|description|synopsis|text|translation|album|artist)|(?:file|document)\.(?:name|text)|(?:r|row|seg|segment)\..*text|\.char$|^(?:output|result|preview|input|query|code|text|content|plainLyrics|filename|fileName|cell)$/.test(
              expression.trim(),
            ) ||
            (id.includes('/src/books/') &&
              /^(?:title|paragraph|entry\.name|child\.name|progress.*\.title|latest\.title|bookmark.*\.(?:title|text)|parentEntry.*)$/.test(
                expression.trim(),
              ))
          if (!original && !/(?:\$t|\bt)\(/.test(expression))
            replace(node.content.loc.start.offset, node.content.loc.end.offset, `$t(${expression})`)
        }
      }
      for (const child of ast.children) walk(child)
      if (!edits.length) return
      for (const edit of edits.sort((a, b) => b.start - a.start))
        source = source.slice(0, edit.start) + edit.value + source.slice(edit.end)
      return { code: source, map: null }
    },
  }
}
