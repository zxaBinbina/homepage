import { readFileSync } from 'node:fs'

export function withFrameLanguage(html: string) {
  const script = readFileSync('src/i18n/frameLanguage.js', 'utf8')
  return html.replace('</body>', () => `<script>${script}</script></body>`)
}
