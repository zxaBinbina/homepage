import {
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  OrthographicCamera,
  Plane,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
} from 'three'
import {
  arenaRadius,
  fruitColors,
  powers,
  type Arena,
  type ArenaEvent,
  type Point,
  type WorldId,
} from './arena'
import { wormSkins, wormWorlds, type WormSkin } from './look'

export function createWormScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false })
  const scene = new Scene()
  const camera = new OrthographicCamera()
  const ground = new Group()
  scene.add(ground)
  const fill = new HemisphereLight('#fafdf0', '#647c81', 2.05)
  const key = new DirectionalLight('#fff3d4', 2.5)
  key.position.set(-17, 34, -19)
  scene.add(fill, key)

  const orb = new SphereGeometry(1, 18, 12)
  const gem = new OctahedronGeometry(1)
  const cone = new ConeGeometry(1, 2, 6)
  const disk = new CircleGeometry(1, 18)
  disk.rotateX(-Math.PI / 2)
  const standard = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.48 })
  const shade = new MeshBasicMaterial({
    color: '#162a1b',
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  })

  function instances(
    geometry: BufferGeometry,
    material: MeshStandardMaterial | MeshBasicMaterial,
    capacity: number,
  ) {
    const mesh = new InstancedMesh(geometry, material, capacity)
    mesh.count = 0
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const segments = instances(orb, standard, 120)
  const shadows = instances(disk, shade, 200)
  const produce = instances(orb, standard, 70)
  const leaves = instances(orb, standard, 55)
  const pickups = instances(gem, standard, 8)
  const thorns = instances(cone, standard, 40)
  const particles = instances(orb, new MeshBasicMaterial({ color: 0xffffff }), 120)
  const head = new Group()
  const headMaterial = standard.clone()
  const headOrb = new Mesh(orb, headMaterial)
  headOrb.scale.set(1.32, 1.16, 1.24)
  head.add(headOrb)
  const eyesWhite = new MeshBasicMaterial({ color: '#fffdf0' })
  const pupils = new MeshBasicMaterial({ color: '#1b2925' })
  const feelers = new MeshBasicMaterial({ color: '#eafabc' })
  for (const side of [-1, 1]) {
    const eye = new Mesh(orb, eyesWhite)
    eye.position.set(0.65, 0.63, side * 0.65)
    eye.scale.setScalar(0.34)
    head.add(eye)
    const pupil = new Mesh(orb, pupils)
    pupil.position.set(0.89, 0.73, side * 0.71)
    pupil.scale.setScalar(0.16)
    head.add(pupil)
    const tip = new Mesh(orb, feelers)
    tip.position.set(-0.14, 1.22, side * 0.53)
    tip.scale.setScalar(0.17)
    head.add(tip)
  }
  const aura = new Mesh(
    new RingGeometry(1.55, 1.75, 32),
    new MeshBasicMaterial({ color: '#85dfff', transparent: true, opacity: 0.6, depthWrite: false }),
  )
  aura.rotation.x = -Math.PI / 2
  aura.position.y = 0.07
  scene.add(head, aura)

  const projection = new Raycaster()
  const plane = new Plane(new Vector3(0, 1, 0), 0)
  const pointer = new Vector2()
  const hit = new Vector3()
  const offset = new Vector3()
  const size = new Vector3()
  const rotation = new Quaternion()
  const axis = new Vector3(0, 1, 0)
  const matrix = new Matrix4()
  const color = new Color()
  const baseColor = new Color()
  const tipColor = new Color()
  const segmentColor = new Color()
  const aim = new Vector3()
  let activeWorld: WorldId | undefined
  let activeArena: Arena | undefined
  let aspect = 1
  let fx: (ArenaEvent & { born: number })[] = []

  function put(
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    tint?: string | Color,
    flatten = 1,
    angle = 0,
  ) {
    offset.set(x, y, z)
    size.set(radius, radius * flatten, radius)
    rotation.setFromAxisAngle(axis, angle)
    matrix.compose(offset, rotation, size)
    mesh.setMatrixAt(index, matrix)
    if (tint) mesh.setColorAt(index, tint instanceof Color ? tint : color.set(tint))
  }
  function flush(mesh: InstancedMesh, count: number) {
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  function disposeGround() {
    for (const object of ground.children) {
      if (object instanceof InstancedMesh) object.dispose()
      if (object instanceof Mesh) {
        object.geometry.dispose()
        object.material.dispose()
      }
    }
    ground.clear()
  }
  function field(world: WorldId) {
    const theme = wormWorlds[world]
    disposeGround()
    scene.background = new Color(theme.sky)
    scene.fog = new Fog(theme.sky, 85, 170)
    const base = new Mesh(
      new CylinderGeometry(arenaRadius, arenaRadius - 1.3, 2.8, 96),
      new MeshStandardMaterial({ color: theme.earth, roughness: 1 }),
    )
    base.position.y = -1.51
    ground.add(base)
    const surface = new Mesh(
      new CircleGeometry(arenaRadius - 0.28, 96),
      new MeshStandardMaterial({ color: theme.grass, roughness: 0.94 }),
    )
    surface.rotation.x = -Math.PI / 2
    surface.position.y = -0.04
    ground.add(surface)
    const rim = new Mesh(
      new RingGeometry(arenaRadius - 1.3, arenaRadius - 0.18, 96),
      new MeshBasicMaterial({ color: theme.edge }),
    )
    rim.rotation.x = -Math.PI / 2
    rim.position.y = -0.015
    ground.add(rim)
    const markings = new InstancedMesh(
      new CircleGeometry(1, 10),
      new MeshBasicMaterial({ color: theme.marks, transparent: true, opacity: 0.45 }),
      120,
    )
    const rocks = new InstancedMesh(
      new SphereGeometry(1, 12, 8),
      new MeshStandardMaterial({ color: theme.detail, roughness: 0.88 }),
      36,
    )
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    markings.geometry.rotateX(-Math.PI / 2)
    for (let i = 0; i < 120; i++) {
      const angle = i * goldenAngle
      const r = Math.sqrt(i / 120) * (arenaRadius - 3)
      put(markings, i, Math.cos(angle) * r, -0.029, Math.sin(angle) * r, 0.4 + (i % 6) * 0.18)
      if (i < 36) {
        const edgeAngle = (i / 36) * Math.PI * 2
        put(
          rocks,
          i,
          Math.cos(edgeAngle) * (arenaRadius - 0.45),
          0.2,
          Math.sin(edgeAngle) * (arenaRadius - 0.45),
          0.32 + (i % 4) * 0.08,
          undefined,
          0.72,
        )
      }
    }
    flush(markings, 120)
    flush(rocks, 36)
    ground.add(markings, rocks)
  }
  function resize() {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65))
    renderer.setSize(width, height, false)
    aspect = width / height
  }
  function pointAt(x: number, y: number): Point | null {
    const bounds = canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return null
    pointer.set(
      ((x - bounds.left) / bounds.width) * 2 - 1,
      1 - ((y - bounds.top) / bounds.height) * 2,
    )
    projection.setFromCamera(pointer, camera)
    return projection.ray.intersectPlane(plane, hit) && { x: hit.x, y: hit.z }
  }

  function render(
    arena: Arena,
    skin: WormSkin,
    reduced: boolean,
    dt: number,
    events: ArenaEvent[] = [],
  ) {
    if (activeWorld !== arena.world) {
      activeWorld = arena.world
      field(activeWorld)
    }
    const fresh = activeArena !== arena
    if (fresh || reduced) fx = []
    activeArena = arena
    if (!reduced)
      fx = [
        ...fx.filter((entry) => arena.age - entry.born < 0.48),
        ...events.map((event) => ({ ...event, born: arena.age })),
      ].slice(-12)
    const { base, tip } = wormSkins[skin]
    baseColor.set(base)
    tipColor.set(tip)
    let silhouette = 0
    const follow = arena.body[0]!
    const heading = arena.heading
    head.position.set(follow.x, 1.24, follow.y)
    head.rotation.y = -heading
    headMaterial.color.copy(tipColor).lerp(baseColor, 0.57)
    headMaterial.emissive.set(arena.speeding ? base : '#000000')
    headMaterial.emissiveIntensity = arena.speeding ? 0.23 : 0
    aura.visible = arena.shield || arena.age < arena.ghostUntil
    aura.position.set(follow.x, 0.07, follow.y)
    put(shadows, silhouette++, follow.x + 0.35, 0.02, follow.y + 0.48, 1.47)

    arena.body.slice(1).forEach((p, index) => {
      const tail = index / Math.max(1, arena.body.length - 2)
      const radius = 1.02 - Math.pow(tail, 3) * 0.51
      put(
        segments,
        index,
        p.x,
        radius,
        p.y,
        radius,
        segmentColor.copy(baseColor).lerp(tipColor, (1 - tail) * 0.28 + (index % 2) * 0.12),
      )
      put(shadows, silhouette++, p.x + 0.35, 0.015, p.y + 0.48, radius * 1.17)
    })
    flush(segments, arena.body.length - 1)
    let fruit = 0
    let green = 0
    let power = 0
    let hazards = 0
    for (const item of arena.food) {
      const bob = reduced ? 0 : Math.sin(arena.age * 3 + item.id) * 0.15
      const tint = fruitColors[item.kind]
      if (item.kind === 'thorn') {
        for (let spike = 0; spike < 3; spike++) {
          const turn = (spike * Math.PI * 2) / 3
          put(
            thorns,
            hazards++,
            item.x + Math.cos(turn) * 0.68,
            0.73,
            item.y + Math.sin(turn) * 0.68,
            0.69,
            tint,
            1.3,
          )
        }
      } else if ((powers as string[]).includes(item.kind)) {
        put(
          pickups,
          power++,
          item.x,
          1.5 + bob,
          item.y,
          0.93,
          tint,
          1.2,
          reduced ? 0 : arena.age * 2,
        )
      } else {
        put(
          produce,
          fruit++,
          item.x,
          0.84 + bob,
          item.y,
          item.kind === 'gold' ? 0.92 : 0.78,
          tint,
          1.05,
        )
        if (item.kind !== 'gold') {
          put(leaves, green++, item.x + 0.21, 1.61 + bob, item.y, 0.28, '#3f7852', 0.32)
        }
      }
      put(
        shadows,
        silhouette++,
        item.x + 0.24,
        0.018,
        item.y + 0.27,
        item.kind === 'thorn' ? 1.55 : 0.82,
      )
    }
    flush(produce, fruit)
    flush(leaves, green)
    flush(pickups, power)
    flush(thorns, hazards)
    flush(shadows, silhouette)
    let bits = 0
    for (const effect of fx) {
      const progress = Math.max(0, (arena.age - effect.born) / 0.48)
      const tint =
        effect.kind === 'level' || effect.kind === 'rush'
          ? fruitColors.gold
          : effect.kind === 'shield-used'
            ? fruitColors.shield
            : fruitColors[effect.kind]
      for (let i = 0; i < 9; i++) {
        const angle = (i * Math.PI * 2) / 9
        const distance = 0.75 + progress * 4.2
        put(
          particles,
          bits++,
          effect.x + Math.cos(angle) * distance,
          0.8 + Math.sin(progress * Math.PI) * 1.7,
          effect.y + Math.sin(angle) * distance,
          Math.max(0.01, 0.29 * (1 - progress)),
          tint,
        )
      }
    }
    flush(particles, bits)

    const targetX = follow.x + Math.cos(heading) * 3
    const targetY = follow.y + Math.sin(heading) * 3
    const ease = fresh || reduced ? 1 : 1 - Math.exp(-dt * 7)
    aim.x += (targetX - aim.x) * ease
    aim.z += (targetY - aim.z) * ease
    const range = Math.max(17, 15 / Math.min(aspect, 1))
    camera.left = -range * aspect
    camera.right = range * aspect
    camera.top = range
    camera.bottom = -range
    camera.position.set(aim.x, 54, aim.z + 33)
    camera.lookAt(aim)
    camera.far = 230
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    renderer.render(scene, camera)
  }

  function dispose() {
    disposeGround()
    const meshes = [segments, shadows, produce, leaves, pickups, thorns, particles]
    for (const mesh of meshes) mesh.dispose()
    for (const geometry of [orb, gem, cone, disk, aura.geometry]) geometry.dispose()
    for (const material of [
      standard,
      shade,
      particles.material,
      headMaterial,
      eyesWhite,
      pupils,
      feelers,
      aura.material,
    ])
      material.dispose()
    renderer.dispose()
  }
  return { resize, render, pointAt, dispose }
}
export type WormScene = ReturnType<typeof createWormScene>
