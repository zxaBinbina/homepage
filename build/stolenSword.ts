import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import type { Plugin } from 'vite'
import { withFrameLanguage } from './frameLanguage'

const runtimePath = '/game-assets/stolen-sword/runtime.html'
const licensePaths = ['public/licenses/stolen-sword.txt', 'public/licenses/zzfx.txt']

async function runtimeDocument(watch: (path: string) => void) {
  const result = await build({
    entryPoints: ['src/games/stolen-sword/runtime.js'],
    format: 'iife',
    bundle: true,
    write: false,
    metafile: true,
    charset: 'utf8',
    plugins: [
      {
        name: 'adapt-stolen-sword',
        setup({ onLoad }) {
          onLoad(
            {
              filter:
                /github-games\/stolen-sword\/src\/(state|helper\/(sound|graphic)|stages\/(index|stage[1-4]))\.js$/,
            },
            ({ path }) => {
              const source = readFileSync(path, 'utf8')
              if (path.endsWith('/stages/index.js')) {
                const stages = JSON.stringify(resolve('src/games/stolen-sword/extraStages.js'))
                return {
                  contents: source
                    .replace(
                      'export default [',
                      `import extraStages from ${stages};\nexport default [`,
                    )
                    .replace('  stage4', '  ...extraStages,\n  stage4'),
                }
              }
              // Keep checkpoints for the lifetime of the frame. Sandbox storage is opaque.
              if (path.endsWith('/state.js')) {
                return {
                  contents: source
                    .replace(
                      'export const save =',
                      'const storage = new Map();\nexport const save =',
                    )
                    .replace('window.localStorage.setItem', 'storage.set')
                    .replace('window.localStorage.getItem', 'storage.get'),
                }
              }
              if (path.endsWith('/sound.js')) {
                return {
                  contents: source + '\nexport function pauseAudio() { zzfxX.suspend(); }\n',
                }
              }
              if (path.endsWith('/graphic.js')) {
                const titleStart = source.indexOf('const LETTER_S =')
                if (titleStart < 0) throw new Error('Missing Stolen Sword title art')
                const titleSource = JSON.stringify(resolve('src/games/stolen-sword/title.js'))
                return {
                  contents:
                    source.slice(0, titleStart) + `export { drawTitle } from ${titleSource};`,
                }
              }
              return {
                contents: source
                  .replace(
                    "Can't find the theft. I think I lost him.",
                    '找不到偷剑的人。我好像把他跟丢了。',
                  )
                  .replace('Still not found the theft.', '还是没找到偷剑的人。')
                  .replace("Still can't find him.", '还是不见他的踪影。')
                  .replace('(To be continued)', '（未完待续）'),
              }
            },
          )
        },
      },
    ],
  })
  for (const path of [...Object.keys(result.metafile.inputs), ...licensePaths]) watch(resolve(path))
  const notices = licensePaths
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n\n')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  return withFrameLanguage(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>飞剑追影</title>
<style>
body { display: grid; place-items: center; height: 100dvh; margin: 0; overflow: hidden; background: #142621; }
canvas { display: block; touch-action: none; user-select: none; }
</style>
</head>
<body>
<canvas aria-label="飞剑追影游戏画面"></canvas>
<pre hidden>${notices}</pre>
<script>
window.addEventListener('error', () => parent.postMessage({ channel: 'homepage-stolen-sword', type: 'error' }, location.origin))
</script>
<script>${result.outputFiles[0].text}</script>
</body>
</html>`)
}

export function stolenSwordAssets(): Plugin {
  let document: string
  return {
    name: 'stolen-sword-local-runtime',
    async buildStart() {
      document = await runtimeDocument((path) => this.addWatchFile(path))
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.url?.split('?')[0] !== runtimePath) return next()
        try {
          const runtime = await runtimeDocument(() => {})
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(runtime)
        } catch (error) {
          next(error)
        }
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: runtimePath.slice(1), source: document })
    },
  }
}
