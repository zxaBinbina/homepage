/** A small spring surface and a bounded school of fish, inspired by the supplied pond demo. */
interface SurfacePoint {
  offset: number
  velocity: number
}

interface Fish {
  x: number
  y: number
  depth: number
  speed: number
  direction: number
  size: number
  phase: number
  angle: number
  stroke: number
  leap?: { elapsed: number; duration: number; startY: number; height: number }
  nextJump: number
}

export interface PondColors {
  air: string
  water: string
  fish: string
  underwaterFish: string
}

const random = (min: number, max: number) => min + Math.random() * (max - min)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export class FooterPondScene {
  width = 1
  height = 1
  surfaceY = 1
  private time = 0
  private airSpace = 0
  private points: SurfacePoint[] = []
  private fish: Fish[] = []

  constructor(width: number, height: number, airSpace = 0) {
    this.resize(width, height, airSpace)
  }

  resize(width: number, height: number, airSpace = this.airSpace) {
    const oldWidth = this.width
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.airSpace = clamp(airSpace, 0, this.height - 1)
    this.surfaceY = this.airSpace + Math.min(6, (this.height - this.airSpace) * 0.2)
    this.points = Array.from({ length: clamp(Math.ceil(width / 12) + 1, 24, 180) }, () => ({
      offset: 0,
      velocity: 0,
    }))
    const count = clamp(Math.round(width / 420) + 1, 2, 6)
    this.fish = Array.from({ length: count }, (_, index) => {
      const existing = this.fish[index]
      if (existing) {
        existing.x = clamp((existing.x / oldWidth) * width, 0, width)
        existing.depth = this.swimDepth()
        existing.leap = undefined
        existing.angle = 0
        existing.y = this.surfaceY + existing.depth
        return existing
      }
      const depth = this.swimDepth()
      return {
        x: (width * (index + 0.5)) / count,
        y: this.surfaceY + depth,
        depth,
        speed: random(60, 96),
        direction: Math.random() < 0.5 ? -1 : 1,
        size: random(0.3, 0.4),
        phase: random(0, Math.PI * 2),
        angle: 0,
        stroke: 0,
        nextJump: random(0.6, 2.4) + index * 0.35,
      }
    })
  }

  private swimDepth() {
    return random(0.4, 0.55) * (this.height - this.surfaceY)
  }

  private swimmingY(fish: Fish) {
    return this.surfaceY + fish.depth + Math.sin(this.time * 0.9 + fish.phase) * 0.6
  }

  settle() {
    for (const point of this.points) point.offset = point.velocity = 0
    for (const fish of this.fish) {
      fish.leap = undefined
      fish.angle = 0
      fish.y = this.surfaceY + fish.depth
      fish.nextJump = random(0.6, 2.4)
    }
  }

  ripple(x: number, strength = 18, radius = 2) {
    const index = Math.round(clamp(x / this.width, 0, 1) * (this.points.length - 1))
    for (let offset = -radius; offset <= radius; offset++) {
      const point = this.points[index + offset]
      if (point)
        point.velocity = clamp(
          point.velocity + strength * (1 - Math.abs(offset) / (radius + 1)),
          -140,
          140,
        )
    }
  }

  jump(x: number) {
    const visible = this.fish.filter((fish) => fish.x >= 0 && fish.x <= this.width)
    if (!visible.length) return
    const nearest = visible.reduce((a, b) => (Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b))
    this.startJump(nearest)
  }

  private startJump(fish: Fish) {
    if (fish.leap) return
    const peakY = Math.max(fish.size * 60 + 2, this.surfaceY - 12)
    fish.leap = {
      elapsed: 0,
      duration: random(1, 1.25),
      startY: fish.y,
      height: Math.min(30, Math.max(0, fish.y - peakY)),
    }
    fish.nextJump = random(2.5, 5)
  }

  step(seconds: number) {
    const dt = clamp(seconds, 0, 1 / 30)
    if (!dt) return
    this.time += dt
    const acceleration = this.points.map((point, index) => {
      const previous = this.points[index - 1]?.offset ?? point.offset
      const next = this.points[index + 1]?.offset ?? point.offset
      return -point.offset * 16 - point.velocity * 2.8 + (previous + next - point.offset * 2) * 160
    })
    this.points.forEach((point, index) => {
      point.velocity = clamp(point.velocity + acceleration[index]! * dt, -140, 140)
      const nextOffset = point.offset + point.velocity * dt
      // Keep troughs within the overlap with the previous section; crests can rise into it.
      point.offset = clamp(nextOffset, -9, 5)
      if (point.offset !== nextOffset) point.velocity = 0
    })
    for (const fish of this.fish) {
      fish.x += fish.direction * fish.speed * dt
      if (fish.x < -36) fish.x = this.width + 36
      if (fish.x > this.width + 36) fish.x = -36
      const previousY = fish.y
      const restingY = this.swimmingY(fish)
      if (!fish.leap) {
        fish.y = restingY
        fish.nextJump -= dt
        if (fish.nextJump <= 0 && fish.x > 36 && fish.x < this.width - 36) {
          const jumping = this.fish.filter((other) => other.leap).length
          if (jumping < (this.width <= 760 ? 1 : 2)) this.startJump(fish)
          else fish.nextJump = random(0.2, 0.6)
        }
      } else {
        const leap = fish.leap
        leap.elapsed += dt
        const progress = clamp(leap.elapsed / leap.duration, 0, 1)
        const blend = progress * progress * (3 - 2 * progress)
        // Zero vertical speed at both ends prevents teleporting or snapping back underwater.
        fish.y =
          leap.startY +
          (restingY - leap.startY) * blend -
          Math.sin(Math.PI * progress) ** 2 * leap.height
        if (progress === 1) {
          fish.leap = undefined
        }
      }
      const velocityY = (fish.y - previousY) / dt
      if (
        (previousY >= this.surfaceY && fish.y < this.surfaceY) ||
        (previousY < this.surfaceY && fish.y >= this.surfaceY)
      ) {
        const impact = Math.sign(velocityY) * clamp(Math.abs(velocityY) * 1.4, 65, 110)
        this.ripple(fish.x, impact, 3)
      }
      const targetAngle = Math.atan2(velocityY, fish.speed)
      fish.angle += (targetAngle - fish.angle) * (1 - Math.exp(-16 * dt))
      if (fish.y >= this.surfaceY) fish.stroke += dt
    }
  }

  private surface(context: CanvasRenderingContext2D) {
    let previousX = 0
    let previousY = this.surfaceY + this.points[0]!.offset + Math.sin(this.time * 0.7) * 0.6
    context.moveTo(previousX, previousY)
    for (let index = 1; index < this.points.length; index++) {
      const x = (index * this.width) / (this.points.length - 1)
      const y =
        this.surfaceY + this.points[index]!.offset + Math.sin(this.time * 0.7 + x / 110) * 0.6
      context.quadraticCurveTo(previousX, previousY, (previousX + x) / 2, (previousY + y) / 2)
      previousX = x
      previousY = y
    }
    context.quadraticCurveTo(previousX, previousY, previousX, previousY)
  }

  private drawFish(context: CanvasRenderingContext2D, color: string, eye: string) {
    context.fillStyle = color
    for (const fish of this.fish) {
      context.save()
      context.translate(fish.x, fish.y)
      context.scale(fish.direction * fish.size, fish.size)
      // Match the demo's orientation, long tail and moving fin along the swimming direction.
      context.rotate(Math.PI + fish.angle)
      context.scale(1, -1)
      context.beginPath()
      context.moveTo(-30, 0)
      context.bezierCurveTo(-20, 15, 15, 10, 40, 0)
      context.bezierCurveTo(15, -10, -20, -15, -30, 0)
      context.fill()
      context.save()
      context.translate(40, 0)
      context.scale(0.9 + 0.2 * Math.sin(fish.stroke * 9.4 + fish.phase), 1)
      context.beginPath()
      context.moveTo(0, 0)
      context.quadraticCurveTo(5, 10, 20, 8)
      context.quadraticCurveTo(12, 5, 10, 0)
      context.quadraticCurveTo(12, -5, 20, -8)
      context.quadraticCurveTo(5, -10, 0, 0)
      context.fill()
      context.restore()
      context.save()
      context.translate(-3, 0)
      context.rotate(Math.PI / 3 + (Math.PI / 10) * Math.sin(fish.stroke * 6.3 + fish.phase))
      context.beginPath()
      context.moveTo(-5, 0)
      context.bezierCurveTo(-10, -10, -10, -30, 0, -40)
      context.bezierCurveTo(12, -25, -8, -10, 0, 0)
      context.closePath()
      context.fill()
      context.restore()
      context.fillStyle = eye
      context.beginPath()
      context.arc(-20, -2, 1.2, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = color
      context.restore()
    }
  }

  draw(context: CanvasRenderingContext2D, colors: PondColors) {
    context.clearRect(0, 0, this.width, this.height)
    context.save()
    context.globalAlpha = 0.8
    this.drawFish(context, colors.fish, colors.air)
    context.restore()
    context.beginPath()
    this.surface(context)
    context.lineTo(this.width, this.height)
    context.lineTo(0, this.height)
    context.closePath()
    context.fillStyle = colors.water
    context.fill()
    context.save()
    context.clip()
    context.globalAlpha = 0.62
    this.drawFish(context, colors.underwaterFish, colors.water)
    context.restore()
    context.beginPath()
    this.surface(context)
    context.strokeStyle = colors.fish
    context.globalAlpha = 0.3
    context.lineWidth = 1
    context.stroke()
    context.globalAlpha = 1
  }
}
