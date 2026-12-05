import { swordInput } from './input'
import {
  ASPECT_RATIO,
  FRAME_DURAITON,
} from '../../../third_party/github-games/stolen-sword/src/constants'
import { cameraFrameSize } from '../../../third_party/github-games/stolen-sword/src/state'
import { pauseAudio } from '../../../third_party/github-games/stolen-sword/src/helper/sound'
import background from '../../../third_party/github-games/stolen-sword/src/modules/background'
import time from '../../../third_party/github-games/stolen-sword/src/modules/time'
import objects from '../../../third_party/github-games/stolen-sword/src/modules/objects'
import '../../../third_party/github-games/stolen-sword/src/modules/player'

const channel = 'homepage-stolen-sword'
const parentOrigin = location.origin
const canvas = document.querySelector('canvas')
const context = canvas.getContext('2d')
let paused = false
let frame = 0
let lastFrame = -Infinity
let pixelRatio = 0

const input = swordInput(canvas, () => paused)
function resize() {
  input.cancel()
  pixelRatio = Math.min(devicePixelRatio || 1, 2)
  const width = Math.floor(Math.min(innerWidth, innerHeight / ASPECT_RATIO))
  const height = Math.floor(width * ASPECT_RATIO)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  canvas.width = Math.floor(width * pixelRatio)
  canvas.height = Math.floor(height * pixelRatio)
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.textBaseline = 'middle'
  context.textAlign = 'center'
  cameraFrameSize.x = width
  cameraFrameSize.y = height
}

function render(timestamp) {
  if (timestamp - lastFrame >= FRAME_DURAITON / 2) {
    background(context)
    time(context)
    objects(context)
    input.render()
    lastFrame = timestamp
  }
  frame = requestAnimationFrame(render)
}

function setPaused(value) {
  if (paused === value) return
  paused = value
  if (paused) {
    cancelAnimationFrame(frame)
    input.cancel()
    pauseAudio()
  } else {
    frame = requestAnimationFrame(render)
  }
}
function notify(type) {
  parent.postMessage({ channel, type }, parentOrigin)
}

window.addEventListener('resize', resize)
window.addEventListener('pagehide', () => setPaused(true))
window.addEventListener('blur', input.cancel)
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault()
    notify('escape')
  }
})
window.addEventListener('message', (event) => {
  if (event.source !== parent || event.origin !== parentOrigin || event.data?.channel !== channel)
    return
  if (event.data.type === 'pause') setPaused(true)
  if (event.data.type === 'resume') setPaused(false)
})

resize()
render(performance.now())
notify('ready')
