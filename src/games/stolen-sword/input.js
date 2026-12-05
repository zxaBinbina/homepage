import {
  backToNormal,
  cursorPos,
  dash,
  isAbleToDash,
  player,
  pressDownPos,
  resolveClick,
  slowDown,
  $isPressing,
} from '../../../third_party/github-games/stolen-sword/src/state'
import {
  KEY_OBJECT_FRAME,
  KEY_PLAYER_CHARGE_FRAME,
} from '../../../third_party/github-games/stolen-sword/src/constants'
import { drawDragTrack } from '../../../third_party/github-games/stolen-sword/src/helper/graphic'
import { resumeAudio } from '../../../third_party/github-games/stolen-sword/src/helper/sound'

export function swordInput(canvas, isPaused) {
  let pointer
  function position(event) {
    const box = canvas.getBoundingClientRect()
    cursorPos.x = event.clientX - box.left
    cursorPos.y = event.clientY - box.top
  }
  function cancel() {
    if (pointer === undefined) return
    const captured = pointer
    pointer = undefined
    $isPressing.$ = false
    backToNormal()
    if (canvas.hasPointerCapture(captured)) canvas.releasePointerCapture(captured)
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (isPaused() || pointer !== undefined || event.button !== 0) return
    pointer = event.pointerId
    canvas.setPointerCapture(pointer)
    position(event)
    pressDownPos.x = cursorPos.x
    pressDownPos.y = cursorPos.y
    $isPressing.$ = true
    resolveClick()
    if (isAbleToDash()) slowDown()
    resumeAudio()
    player[KEY_PLAYER_CHARGE_FRAME] = player[KEY_OBJECT_FRAME]
  })
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointer) position(event)
  })
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pointer) return
    position(event)
    $isPressing.$ = false
    dash()
    cancel()
  })
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('lostpointercapture', cancel)
  return {
    cancel,
    render() {
      if ($isPressing.$) drawDragTrack(pressDownPos.x, pressDownPos.y, cursorPos.x, cursorPos.y)
    },
  }
}
