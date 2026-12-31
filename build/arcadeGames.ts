import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import type { Plugin } from 'vite'
import { withFrameLanguage } from './frameLanguage'
import { localizeDriftMarkup, localizeDriftScript } from './driftDockChinese'

const ids = ['drift-dock', 'elematter'] as const
type ArcadeGameId = (typeof ids)[number]

const sourceRoot = 'third_party/github-games'
const adapterRoot = 'src/games/arcade'
const runtimePath = (id: ArcadeGameId) => `/game-assets/${id}/runtime.html`

async function arcadeDocument(id: ArcadeGameId, watch: (path: string) => void) {
  function read(path: string) {
    watch(resolve(path))
    return readFileSync(path, 'utf8')
  }
  const base = `${sourceRoot}/${id}`
  const bridge = read(`${adapterRoot}/bridge.js`)
  let body: string
  let style: string
  let script: string
  let title: string
  const licenses = [read(`public/licenses/${id}.txt`)]

  if (id === 'drift-dock') {
    title = '冰面泊位'
    const worker = await build({
      entryPoints: [`${base}/src/solver-worker.js`],
      bundle: true,
      write: false,
      format: 'iife',
      metafile: true,
    })
    const game = await build({
      entryPoints: [`${base}/src/main.js`],
      bundle: true,
      write: false,
      format: 'iife',
      metafile: true,
      plugins: [
        {
          name: 'adapt-drift-dock',
          setup({ onLoad }) {
            onLoad({ filter: /drift-dock\/src\/(main|storage|board|levels)\.js$/ }, ({ path }) => {
              const file = path.split('/').at(-1)!
              const source = read(path)
              if (file === 'board.js') return { contents: localizeDriftScript(file, source) }
              if (file === 'levels.js') {
                const extra = JSON.parse(read(`${adapterRoot}/driftDockLevels.json`))
                return {
                  contents:
                    localizeDriftScript(file, source) +
                    `\nCHAPTERS.push(${JSON.stringify(extra.chapter)});\nLEVELS.push(...${JSON.stringify(extra.levels)});`,
                }
              }
              const contents = path.endsWith('/storage.js')
                ? source.replace('music: true', 'music: false')
                : source
                    .replace(
                      "new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' })",
                      `new Worker(URL.createObjectURL(new Blob([${JSON.stringify(worker.outputFiles[0].text)}], { type: 'text/javascript' })))`,
                    )
                    .replace(
                      "} else if (e.key === 'Tab' || e.key === ' ') {",
                      "} else if (e.key === ' ' && e.target.id === 'board') {",
                    )
                    .replace(
                      "  show('game');",
                      "  show('game');\n  $('board').focus({ preventScroll: true });",
                    )
                    .replace(
                      "if (open && open.id !== 'modal-win') closeModal(open.id);\n      else if (!open && document.body.dataset.screen === 'game') show('levels');",
                      "if (open && open.id !== 'modal-win') {\n        closeModal(open.id);\n        e.preventDefault();\n      } else if (!open && !arcadeBridge.fullscreen && document.body.dataset.screen === 'game') {\n        show('levels');\n        e.preventDefault();\n      }",
                    )
              return {
                contents: file === 'main.js' ? localizeDriftScript(file, contents) : contents,
              }
            })
          },
        },
      ],
    })
    for (const path of [
      ...Object.keys(worker.metafile.inputs),
      ...Object.keys(game.metafile.inputs),
    ])
      watch(resolve(path))
    body = localizeDriftMarkup(
      read(`${base}/index.html`).split('<body>')[1].split('</body>')[0],
    ).replace('id="board" role=', 'id="board" tabindex="0" role=')
    style = read(`${base}/css/style.css`) + '\n' + read(`${adapterRoot}/drift-dock.css`)
    script = game.outputFiles[0].text + '\narcadeBridge.notify("ready");'
  } else {
    title = '四元素塔防'
    const source = read(`${base}/src/index.php`)
    const markup = source
      .slice(source.indexOf('<div class="g x1">'))
      .split('<?php')[0]
      .replace('Elematter <span>by Jack Rugile for js13kGames</span>', '四元素塔防')
      .replace('>Play</a>', '>开始 / 暂停</a>')
      .replace('>Wave</div>', '>波次</div>')
      .replace('class="d d-lives s2"', 'class="d d-lives s2" aria-label="剩余生命"')
      .replace('class="d d-fragments s2"', 'class="d d-fragments s2" aria-label="可用碎片"')
      .replace('>Next</div>', '>下一波</div>')
      .replace('Send Next +', '提前迎战 +')
      .replaceAll('Damage:', '伤害')
      .replaceAll('Range:', '射程')
      .replaceAll('Rate:', '射速')
      .replace('data-action="upgrade"', 'data-action="upgrade" aria-label="升级塔"')
      .replace('data-action="reclaim"', 'data-action="reclaim" aria-label="回收塔"')
    body = `<div id="arena">${markup}</div><dialog id="result"><p role="status"></p><button>重新开始</button></dialog>`
    style = read(`${base}/src/css/main.css`) + '\n' + read(`${adapterRoot}/elematter.css`)
    licenses.push(read('public/licenses/jsfxr-apache-2.0.txt'))
    const extraWaves = JSON.parse(read(`${adapterRoot}/elematterWaves.json`))
    const scripts = Array.from(source.matchAll(/<script src="([^"]+)">/g), ([, path]) => {
      const original = read(`${base}/src/${path}`)
      return path === 'js/data/waves.js'
        ? original + `\ng.data.waves.push(...${JSON.stringify(extraWaves)});`
        : original
    })
    script =
      scripts
        .join('\n;\n')
        .replace('g.init();', '')
        .replace(
          'g.play.step();',
          'if (arcadeBridge.paused || elematterFinished) return;\n\tg.play.step();',
        )
        .replace(
          'this.wavesTotal = g.data.waves.length;',
          'this.wavesTotal = endlessMode ? Infinity : g.data.waves.length;',
        )
        .replace(
          'StatePlay.prototype.setupWaves = function() {',
          'StatePlay.prototype.setupWaves = function(start = 0, end = endlessMode ? 1 : g.data.waves.length) {',
        )
        .replace(
          'var i = 0, ilength = g.data.waves.length; i < ilength; i++',
          'var i = start; i < end; i++',
        )
        .replace(
          'var wave = g.data.waves[ i ],',
          'var wave = g.data.waves[i] ?? elematterEndlessWave(i),',
        )
        .replaceAll(
          "+ ' / ' + this.wavesTotal",
          "+ ' / ' + ( endlessMode ? '∞' : this.wavesTotal )",
        )
        .replace(
          'this.tickMax = 50 - this.num;',
          'this.tickMax = endlessMode ? Math.max(12, 50 - this.num) : 50 - this.num;',
        )
        .replace(
          'this.speed += this.wave * 0.05;',
          'this.speed += endlessMode ? Math.min(3, this.wave * 0.05) : this.wave * 0.05;',
        )
        .replace(
          "g.audio.play( 'gameover' );",
          "g.audio.play( 'gameover' );\n\t\tif (endlessMode) return finishEndless(this.wave);",
        )
        .replace('while( count-- )', 'for (var i = 0; i < count; i++)')
        .replace("title: 'Earth'", "title: '土塔'")
        .replace("title: 'Water'", "title: '水塔'")
        .replace("title: 'Air'", "title: '风塔'")
        .replace("title: 'Fire'", "title: '火塔'")
        .replace('+50% vs Air', '对风元素 +50%')
        .replace('+50% vs Fire', '对火元素 +50%')
        .replace('+50% vs Water', '对水元素 +50%')
        .replace('+50% vs Earth', '对土元素 +50%')
        .replace("data.dmg + ' ' + data.bonus", "towerRank[data.dmg] + ' · ' + data.bonus")
        .replace('this.dom.buildRng, data.rng', 'this.dom.buildRng, towerRank[data.rng]')
        .replace('this.dom.buildRte, data.rte', 'this.dom.buildRte, towerRank[data.rte]')
        .replace("'Upgrade to Level ' + ( tower.lvl + 2 )", "'升级至 ' + ( tower.lvl + 2 ) + ' 级'")
        .replaceAll("'Maxed'", "'满级'")
        .replace(
          "data.title + ' Level ' + ( tower.lvl + 1 )",
          "data.title + ' · ' + ( tower.lvl + 1 ) + ' 级'",
        )
        .replace('Reclaim 75%', '回收 75%')

        .replace(
          'soundData.pool[ soundData.tick ].play();',
          'if (!arcadeBridge.paused && navigator.userActivation?.hasBeenActive !== false) soundData.pool[ soundData.tick ].play().catch(() => {});',
        )
        .replace(
          "alert( 'You lost.' );\n\t\t\tlocation.reload();",
          "finishElematter('防线失守，本局结束。');",
        )
        .replace(
          "alert( 'You won! Based on lives and elemental fragments left, your score is: ' + g.formatCommas( score ) );\n\t\t\tlocation.reload();",
          "finishElematter('守住了全部波次！得分 ' + g.formatCommas( score ));",
        ) +
      '\n' +
      read(`${adapterRoot}/elematter.js`)
  }
  const notice = licenses.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  return withFrameLanguage(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data:; worker-src blob:; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<style>${style}</style>
</head>
<body>
${body}
<pre hidden>${notice}</pre>
<script>${bridge}</script>
<script>${script.replaceAll('</script', '<\\/script')}</script>
</body>
</html>`)
}

export function arcadeGameAssets(): Plugin {
  const documents = new Map<string, string>()
  return {
    name: 'arcade-games-local-runtime',
    async buildStart() {
      await Promise.all(
        ids.map(async (id) => {
          documents.set(
            runtimePath(id),
            await arcadeDocument(id, (path) => this.addWatchFile(path)),
          )
        }),
      )
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const id = ids.find((game) => request.url?.split('?')[0] === runtimePath(game))
        if (!id) return next()
        try {
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(await arcadeDocument(id, () => {}))
        } catch (error) {
          next(error)
        }
      })
    },
    generateBundle() {
      for (const [path, source] of documents)
        this.emitFile({ type: 'asset', fileName: path.slice(1), source })
    },
  }
}
