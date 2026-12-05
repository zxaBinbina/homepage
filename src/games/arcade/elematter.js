const towerRank = { Low: '低', Medium: '中', High: '高' }
// The original board is 800×600. Narrow frames scroll the board at a readable scale.
const board = document.querySelector('.g')
const result = document.querySelector('#result')
const view = document.querySelector('#arena')

function fitBoard() {
  const minZoom = innerWidth < 600 ? 0.72 : 0
  const scale = Math.max(minZoom, Math.min(1, innerWidth / 800, innerHeight / 600))
  view.style.setProperty('--board-zoom', scale)
}
window.addEventListener('resize', fitBoard)
fitBoard()
arcadeBridge.pause = (paused) => {
  if (!paused) return
  for (const variants of Object.values(g.audio.sounds))
    for (const variant of variants) for (const audio of variant.pool) audio.pause()
}

function finishElematter(message) {
  arcadeBridge.paused = true
  result.querySelector('p').textContent = message
  result.showModal()
}

result.querySelector('button').addEventListener('click', () => arcadeBridge.notify('restart'))

const towerLabels = { e: '建造土塔', w: '建造水塔', a: '建造风塔', f: '建造火塔' }
for (const element of board.querySelectorAll('.build-button[data-type]')) {
  element.setAttribute('aria-label', towerLabels[element.dataset.type])
}
board.querySelector('.build-d').setAttribute('aria-label', '选择炮塔')
for (const element of board.querySelectorAll('.b, .build-button, .tower-button[data-action]')) {
  element.tabIndex = 0
  element.setAttribute('role', 'button')
  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    element.click()
  })
}
arcadeBridge.notify('ready')
