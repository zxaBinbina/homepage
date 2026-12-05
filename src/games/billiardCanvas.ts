import {
  BALL_R,
  POCKET_R,
  RAIL,
  RETURN_H,
  TABLE_H,
  TABLE_W,
  VIEW_H,
  VIEW_W,
  canPlaceCue,
  pockets,
  type BilliardState,
} from './billiards'

// Ball hues identify the conventional numbered balls, independently of theme.
export const ballColors = [
  '#f7f5ee',
  '#e6b947',
  '#4384c4',
  '#d85755',
  '#9569b5',
  '#e39342',
  '#609c78',
  '#945846',
  '#222530',
]
export type BilliardView = {
  portrait: boolean
  point: { x: number; y: number }
  angle: number
  power: number
  paused: boolean
  seat?: 0 | 1
  active?: boolean
}
export function drawBilliards(canvas: HTMLCanvasElement, game: BilliardState, view: BilliardView) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const style = getComputedStyle(canvas)
  const color = (name: string) => style.getPropertyValue(name).trim()
  const width = view.portrait ? VIEW_H : VIEW_W,
    height = view.portrait ? VIEW_W : VIEW_H
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  ctx.clearRect(0, 0, width, height)
  if (view.portrait) {
    ctx.translate(VIEW_H, 0)
    ctx.rotate(Math.PI / 2)
  }
  ctx.fillStyle = color('--billiard-frame')
  ctx.beginPath()
  ctx.roundRect(0, 0, VIEW_W, VIEW_H, 24)
  ctx.fill()
  ctx.save()
  ctx.translate(RAIL, RAIL)
  ctx.fillStyle = color('--billiard-felt')
  ctx.fillRect(-POCKET_R, -POCKET_R, TABLE_W + POCKET_R * 2, TABLE_H + POCKET_R * 2)
  const light = ctx.createLinearGradient(0, 0, TABLE_W, TABLE_H)
  light.addColorStop(0, 'rgba(255,255,255,.045)')
  light.addColorStop(1, 'rgba(0,0,0,.08)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, TABLE_W, TABLE_H)
  ctx.fillStyle = color('--billiard-cushion')
  for (const x of [POCKET_R * 1.5, TABLE_W / 2 + POCKET_R * 1.4]) {
    const length = TABLE_W / 2 - POCKET_R * 2.9
    ctx.fillRect(x, -18, length, 18)
    ctx.fillRect(x, TABLE_H, length, 18)
  }
  ctx.fillRect(-18, POCKET_R * 1.5, 18, TABLE_H - POCKET_R * 3)
  ctx.fillRect(TABLE_W, POCKET_R * 1.5, 18, TABLE_H - POCKET_R * 3)
  ctx.fillStyle = color('--billiard-pocket')
  for (const p of pockets) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = color('--billiard-mark')
  for (let i = 1; i < 8; i++) {
    if (i === 4) continue
    for (const y of [-RAIL / 2 - 2, TABLE_H + RAIL / 2 + 2]) {
      const x = (TABLE_W * i) / 8
      ctx.beginPath()
      ctx.moveTo(x, y - 4)
      ctx.lineTo(x + 4, y)
      ctx.lineTo(x, y + 4)
      ctx.lineTo(x - 4, y)
      ctx.fill()
    }
  }
  if (game.breaking) {
    ctx.strokeStyle = color('--billiard-mark')
    ctx.lineWidth = 1.5
    ctx.setLineDash([6, 9])
    ctx.beginPath()
    ctx.moveTo(TABLE_W / 4, 0)
    ctx.lineTo(TABLE_W / 4, TABLE_H)
    ctx.stroke()
    ctx.setLineDash([])
  }
  const cue = game.balls[0]!
  const placing = game.phase === 'placing' && game.current === (view.seat ?? 0)
  const drawBall = (number: number, x: number, y: number, alpha = 1) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.globalAlpha = alpha
    ctx.shadowColor = 'rgba(0,0,0,.24)'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 3
    ctx.fillStyle = ballColors[number > 8 ? number - 8 : number]!
    ctx.beginPath()
    ctx.arc(0, 0, BALL_R, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.save()
    ctx.clip()
    if (number > 8) {
      ctx.fillStyle = ballColors[0]!
      ctx.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 0.55)
      ctx.fillRect(-BALL_R, BALL_R * 0.45, BALL_R * 2, BALL_R)
    }
    const sheen = ctx.createRadialGradient(-4, -5, 1, 0, 0, BALL_R * 1.3)
    sheen.addColorStop(0, 'rgba(255,255,255,.28)')
    sheen.addColorStop(1, 'rgba(0,0,0,.22)')
    ctx.fillStyle = sheen
    ctx.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2)
    ctx.restore()
    if (number) {
      ctx.fillStyle = ballColors[0]!
      ctx.beginPath()
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2)
      ctx.fill()
      if (view.portrait) ctx.rotate(-Math.PI / 2)
      ctx.fillStyle = ballColors[8]!
      ctx.font = 'bold 12px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(number), 0, 0.5)
    }
    ctx.restore()
  }
  if (game.phase === 'aiming' && !view.paused && view.active !== false) {
    ctx.save()
    ctx.strokeStyle = color('--billiard-aim')
    ctx.lineCap = 'round'
    ctx.lineWidth = 2
    ctx.setLineDash([8, 9])
    ctx.beginPath()
    ctx.moveTo(
      cue.x + Math.cos(view.angle) * BALL_R * 1.4,
      cue.y + Math.sin(view.angle) * BALL_R * 1.4,
    )
    ctx.lineTo(cue.x + Math.cos(view.angle) * 250, cue.y + Math.sin(view.angle) * 250)
    ctx.stroke()
    ctx.setLineDash([])
    const length = 100 + view.power * 100
    ctx.lineWidth = 5
    ctx.strokeStyle = color('--billiard-mark')
    ctx.beginPath()
    ctx.moveTo(
      cue.x - Math.cos(view.angle) * (BALL_R + 18),
      cue.y - Math.sin(view.angle) * (BALL_R + 18),
    )
    ctx.lineTo(
      cue.x - Math.cos(view.angle) * (BALL_R + 18 + length),
      cue.y - Math.sin(view.angle) * (BALL_R + 18 + length),
    )
    ctx.stroke()
    ctx.restore()
  }
  for (const ball of game.balls)
    if (!ball.pocketed && !(placing && !ball.number)) drawBall(ball.number, ball.x, ball.y)
  if (placing) {
    drawBall(0, view.point.x, view.point.y, 0.8)
    const valid = canPlaceCue(game, view.point.x, view.point.y)
    ctx.strokeStyle = color(valid ? '--status-success' : '--status-danger')
    if (!valid) ctx.setLineDash([4, 4])
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(view.point.x, view.point.y, BALL_R + 5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.restore()
  ctx.fillStyle = color('--billiard-pocket')
  ctx.beginPath()
  ctx.roundRect(12, TABLE_H + RAIL * 2 + 5, VIEW_W - 24, RETURN_H - 12, 12)
  ctx.fill()
  ctx.save()
  ctx.translate(RAIL, RAIL)
  game.balls
    .filter((b) => b.pocketed && b.number)
    .forEach((b, i) => drawBall(b.number, i * BALL_R * 2.5, TABLE_H + RAIL + RETURN_H / 2))
  ctx.restore()
}
