import {
  $titleY,
  cameraFrameSize,
  draw,
  transform,
} from '../../../third_party/github-games/stolen-sword/src/state'
import { vector } from '../../../third_party/github-games/stolen-sword/src/utils'

export function drawTitle(opacity) {
  draw(61, (context) => {
    context.save()
    const [, y] = transform(vector(0, $titleY.$))
    const x = cameraFrameSize.x / 2
    const width = cameraFrameSize.x * 0.8
    context.globalAlpha = opacity
    context.textAlign = 'center'
    context.font = `bold ${transform(65)}px "Noto Serif CJK SC", "Songti SC", SimSun, serif`
    context.lineWidth = transform(4)
    context.lineJoin = 'round'
    context.strokeStyle = '#263a33'
    context.fillStyle = '#f3f9f5'
    context.strokeText('飞剑追影', x, y, width)
    context.fillText('飞剑追影', x, y, width)
    context.restore()
  })
}
