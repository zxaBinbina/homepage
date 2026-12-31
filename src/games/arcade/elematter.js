const towerRank = { Low: '低', Medium: '中', High: '高' }
// The original board is 800×600. Narrow frames scroll the board at a readable scale.
const board = document.querySelector('.g')
const result = document.querySelector('#result')
const view = document.querySelector('#arena')
const endlessMode = new URLSearchParams(location.search).get('mode') === 'endless'
let elematterFinished = false

function elematterEndlessWave(index) {
  const elements = ['e', 'w', 'a', 'f']
  const offset = (index - g.data.waves.length) % elements.length
  const waveNumber = index + 1
  const count = Math.min(18, 12 + Math.floor((index - g.data.waves.length) / 5))
  const groups = elements.map((_, i) => {
    const element = elements[(i + offset) % elements.length]
    return `${element} ${i < 2 ? count : count - 4}`
  })
  if (waveNumber % 5 === 0) {
    const lead = elements[(Math.floor(waveNumber / 5) - 1) % elements.length]
    const bosses =
      waveNumber % 20 === 0
        ? elements
        : waveNumber % 10 === 0
          ? [lead, elements[(elements.indexOf(lead) + 2) % elements.length]]
          : [lead]
    groups.unshift(...bosses.map((element) => `${element} 1 1`))
  }
  return groups
}

if (endlessMode) {
  const advanceWave = StatePlay.prototype.advanceWave
  StatePlay.prototype.advanceWave = function () {
    // Keep only one upcoming wave in memory. The original engine uses it for the preview.
    if (this.hasPlayed) this.setupWaves(this.wave + 1, this.wave + 2)
    advanceWave.call(this)
  }

  function canSendEarly(state) {
    const previous = state.wave - 1
    return (
      !elematterFinished &&
      state.isPlaying &&
      !state.activeWaves.collection.some((wave) => wave.num < previous) &&
      !state.enemies.collection.some((enemy) => enemy.wave < previous)
    )
  }

  const sendEarly = StatePlay.prototype.onSendClick
  StatePlay.prototype.onSendClick = function () {
    if (canSendEarly(this)) sendEarly.call(this)
  }

  const updateWaves = StatePlay.prototype.updateWaves
  StatePlay.prototype.updateWaves = function () {
    if (elematterFinished) return
    updateWaves.call(this)
    const disabled = String(!canSendEarly(this))
    if (this.dom.send.getAttribute('aria-disabled') !== disabled) {
      this.dom.send.setAttribute('aria-disabled', disabled)
    }
  }
}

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
  if (elematterFinished) return
  elematterFinished = true
  arcadeBridge.paused = true
  result.querySelector('p').textContent = message
  result.showModal()
}

function finishEndless(wave) {
  g.play.isPlaying = 0
  finishElematter(`防线失守，坚持到第${g.formatCommas(wave)}波。`)
}

result.addEventListener('cancel', (event) => event.preventDefault())
result.querySelector('button').addEventListener('click', () => arcadeBridge.notify('restart'))

g.init()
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
