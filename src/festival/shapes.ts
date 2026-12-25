/**
 * 节日图形：齿轮轮廓在角饰（SVG）、氛围粒子与彩蛋（Canvas）之间共用，
 * 三处的齿数与比例保持一致。纯几何计算，不含任何日期或 DOM 依赖。
 */

/** 齿轮齿数。 */
export const GEAR_TEETH = 8
/** 齿根半径与外径之比。 */
export const GEAR_ROOT = 0.72
/** 中心孔半径与外径之比。 */
export const GEAR_HOLE = 0.34

/** 单个齿在整圈步长中的四个折点：齿根 → 齿顶 → 齿顶 → 齿根。 */
const TOOTH_STEPS = [
  { offset: 0, root: true },
  { offset: 0.28, root: false },
  { offset: 0.5, root: false },
  { offset: 0.78, root: true },
] as const

/** 外径为 outer 的齿轮轮廓顶点，按角度顺序排列。 */
function gearPoints(outer: number): [number, number][] {
  const step = (Math.PI * 2) / GEAR_TEETH
  const points: [number, number][] = []
  for (let index = 0; index < GEAR_TEETH; index++) {
    for (const tooth of TOOTH_STEPS) {
      const angle = (index + tooth.offset) * step
      const radius = tooth.root ? outer * GEAR_ROOT : outer
      points.push([Math.cos(angle) * radius, Math.sin(angle) * radius])
    }
  }
  return points
}

/** 齿轮轮廓的 SVG path；中心孔由调用方单独绘制，便于与线稿风格统一。 */
export function gearOutline(outer = 1): string {
  return (
    gearPoints(outer)
      .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
      .join('') + 'Z'
  )
}

/** 单位外径齿轮的 Path2D，含中心孔子路径，配合 evenodd 填充即可挖空。 */
export function gearPath(): Path2D | null {
  if (typeof Path2D === 'undefined') return null
  const points = gearPoints(1)
  const [first, ...rest] = points
  const path = new Path2D()
  path.moveTo(first[0], first[1])
  for (const [x, y] of rest) path.lineTo(x, y)
  path.closePath()
  path.moveTo(GEAR_HOLE, 0)
  path.arc(0, 0, GEAR_HOLE, 0, Math.PI * 2)
  return path
}

/** 麦粒：根部在 (x, y)、按 angle 朝向伸展的梭形，返回绝对坐标的 SVG 子路径。 */
function grainPath(x: number, y: number, angle: number, length: number): string {
  const rad = (angle * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const bulge = length * 0.3
  const at = (px: number, py: number) => {
    const rx = x + px * cos - py * sin
    const ry = y + px * sin + py * cos
    return `${rx.toFixed(2)} ${ry.toFixed(2)}`
  }
  return (
    `M${at(0, 0)}C${at(length * 0.3, -bulge)} ${at(length * 0.7, -bulge)} ${at(length, 0)}` +
    `C${at(length * 0.7, bulge)} ${at(length * 0.3, bulge)} ${at(0, 0)}Z`
  )
}

/**
 * 麦穗：沿二次贝塞尔曲线排布成对麦粒，穗尖朝向 to，越靠近穗尖越短。
 * 茎由调用方单独描边，本函数只返回麦粒部分。
 */
export function wheatEar(
  from: [number, number],
  control: [number, number],
  to: [number, number],
  pairs = 5,
): string {
  const parts: string[] = []
  const at = (t: number) => {
    const x = (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * control[0] + t ** 2 * to[0]
    const y = (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * control[1] + t ** 2 * to[1]
    const dx = 2 * (1 - t) * (control[0] - from[0]) + 2 * t * (to[0] - control[0])
    const dy = 2 * (1 - t) * (control[1] - from[1]) + 2 * t * (to[1] - control[1])
    return { x, y, tangent: (Math.atan2(dy, dx) * 180) / Math.PI }
  }
  for (let index = 0; index < pairs; index++) {
    const { x, y, tangent } = at(0.35 + (index / pairs) * 0.6)
    const length = 11 - index * 1.1
    parts.push(grainPath(x, y, tangent - 38, length))
    parts.push(grainPath(x, y, tangent + 38, length))
  }
  // 穗尖：沿切线方向的一粒收尾。
  const tip = at(1)
  parts.push(grainPath(tip.x, tip.y, tip.tangent, 9))
  return parts.join('')
}
