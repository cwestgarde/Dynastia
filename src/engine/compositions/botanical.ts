import { acorn, drawLimbs, oakLeaf, spray, weather, type Limb, type OakPalette } from '../art/oak.ts'
import { clamp, Ink, lerp, mix, sampleBezier, type Pt } from '../geometry.ts'
import { shareSpace, type TreeNode } from '../tree.ts'
import { ground, type Canvas } from './context.ts'
import { Seats, type Seat } from './seek.ts'

/** How far out each generation forks, across and up, as shares of the crown. */
const RINGS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[0, 0]],
  2: [[0, 0], [0.62, 0.55]],
  3: [[0, 0], [0.48, 0.36], [0.88, 0.84]],
  4: [[0, 0], [0.42, 0.27], [0.68, 0.58], [0.95, 0.92]],
  5: [[0, 0], [0.385, 0.235], [0.575, 0.48], [0.785, 0.72], [1, 0.96]],
}

const SIZES: Record<number, readonly number[]> = {
  1: [60],
  2: [52, 38],
  3: [48, 32, 27],
  4: [46, 28, 22.5, 20],
  5: [46, 28, 22, 18.5, 16.5],
}

type Placed = {
  node: TreeNode
  /** Unit vector pointing away from the trunk. */
  out: Pt
  /** Where this branch divides, or ends. The name rests just beyond it. */
  fork: Pt
  seat: Seat | null
  weight: number
}

export function botanical(c: Canvas): void {
  const { sheet, tree, colours, unit: u, rng } = c
  const W = c.width
  const H = c.height
  const G = tree.generations
  const cx = W / 2
  ground(c)

  const palette: OakPalette = {
    ink: colours.line,
    wood: colours.accent2,
    leafInk: mix(colours.ink, colours.tints[2] ?? colours.ink, 0.18),
    leaves: colours.tints,
    acorn: mix(colours.accent2, colours.accent, 0.45),
  }

  // Crown geometry. The heart of the tree is where the trunk first divides.
  const heartY = H - 408 * u
  const rx = W / 2 - 168 * u
  const ry = heartY - 138 * u
  const rings = RINGS[G] ?? RINGS[5]!
  const sizes = SIZES[G] ?? SIZES[5]!
  const spans = shareSpace(tree.root, G)
  const groundY = H - 222 * u

  const placed = new Map<string, Placed>()
  const weigh = (node: TreeNode): number =>
    node.known ? 1 + (node.parents ? weigh(node.parents[0]) + weigh(node.parents[1]) : 0) : 0.6

  const settle = (node: TreeNode): void => {
    const span = spans.get(node.path)
    if (!span) return
    const k = node.generation
    const [acrossShare, upShare] = rings[k] ?? [1, 1]
    const theta = Math.PI * (1 + lerp(0.02, 0.98, span.mid))
    const lift = 96 * u
    const fork: Pt = k === 0
      ? [cx, heartY]
      : [cx + Math.cos(theta) * rx * acrossShare, heartY - 4 * u + Math.sin(theta) * ry * upShare - lift * (1 - upShare) * 0.5]
    const dx = k === 0 ? 0 : (fork[0] - cx) / rx
    const dy = k === 0 ? -1 : Math.min(-0.2, (fork[1] - heartY - 60 * u) / ry)
    const norm = Math.hypot(dx, dy)
    placed.set(node.path, {
      node, fork, out: [dx / norm, dy / norm], seat: null, weight: weigh(node),
    })
    if (node.known && node.parents?.some((p) => p.known)) node.parents.forEach(settle)
  }
  settle(tree.root)
  const root = placed.get('R')!

  // --- Limbs -------------------------------------------------------------
  const limbs: Limb[] = []
  const thickness = (p: Placed): number =>
    clamp(Math.sqrt(p.weight / root.weight) * 92 * u, 4.2 * u, 90 * u)

  const trunkTop = root.fork
  const trunkWidth = 104 * u
  const trunkPoints = sampleBezier(
    [cx - 7 * u, groundY + 6 * u],
    [cx - 9 * u, lerp(groundY, trunkTop[1], 0.4)],
    [cx, lerp(groundY, trunkTop[1], 0.62)],
    [cx, trunkTop[1] + 14 * u],
    46,
  )
  const trunk = weather(
    trunkPoints,
    trunkPoints.map((_, i) => {
      const t = i / 46
      const flare = (1 - t) ** 3.4 * 92 * u
      const crotch = t > 0.45 ? ((t - 0.45) / 0.55) ** 2.4 * 18 * u : 0
      return trunkWidth + flare + crotch
    }),
    rng,
  )
  trunk.step = 1
  trunk.knot = true
  trunk.caps = [0, 0.5]

  const roots: Limb[] = []
  for (const [side, reach, drop, girth, start] of [
    [-1, 250, 34, 46, 46], [1, 262, 30, 48, 44], [-1, 158, 50, 38, 24],
    [1, 148, 54, 36, 26], [-1, 60, 58, 30, 8], [1, 74, 60, 28, 12],
  ] as const) {
    const pts = sampleBezier(
      [cx + side * start * u, groundY - 26 * u],
      [cx + side * (start + reach * 0.28) * u, groundY + 4 * u],
      [cx + side * reach * 0.66 * u, groundY + drop * 0.35 * u],
      [cx + side * reach * u, groundY + drop * u],
      24,
    )
    const limb = weather(pts, pts.map((_, i) => lerp(girth, 1.2, (i / 24) ** 0.72) * u), rng, 2.2)
    limb.step = 1
    roots.push(limb)
  }

  const grow = (parent: Placed, child: Placed, side: -1 | 1): void => {
    const k = child.node.generation
    const { out } = parent
    const turn = (k === 1 ? 1.34 : 1.24) * side
    const leave: Pt = [
      out[0] * Math.cos(turn) - out[1] * Math.sin(turn),
      out[0] * Math.sin(turn) + out[1] * Math.cos(turn),
    ]
    const from = parent.fork
    const to = child.fork
    const reach = Math.hypot(to[0] - from[0], to[1] - from[1])
    const hold = k === 1 ? 0.52 : 0.5
    const points = sampleBezier(
      from,
      [from[0] + leave[0] * reach * hold, from[1] + leave[1] * reach * hold],
      [to[0] - child.out[0] * reach * 0.4, to[1] - child.out[1] * reach * 0.4],
      to,
      34,
    )
    const begin = Math.min(thickness(child) * 1.12, thickness(parent) * 0.94)
    const end = child.node.known && child.node.parents?.some((p) => p.known)
      ? thickness(child) * 0.86
      : 1.6 * u
    const limb = weather(points, points.map((_, i) => lerp(begin, end, (i / 34) ** 0.8)), rng)
    limb.step = k + 1
    limbs.push(limb)
  }
  for (const p of placed.values()) {
    if (!p.node.parents) continue
    const [father, mother] = p.node.parents
    const a = placed.get(father.path)
    const b = placed.get(mother.path)
    if (a) grow(p, a, -1)
    if (b) grow(p, b, 1)
  }
  limbs.sort((a, b) => (b.widths[0] ?? 0) - (a.widths[0] ?? 0))

  // --- Names -------------------------------------------------------------
  // Each name looks for the nearest clear space beyond its fork, and gives up
  // a little size before it will touch a limb or another name.
  const solid = [trunk, ...limbs].flatMap((limb) =>
    limb.points.map((p, i) => [p[0], p[1], (limb.widths[i] ?? 0) / 2] as const),
  )
  const seats = new Seats(c, solid)
  const grown = G < 5 ? 1.3 : 1
  for (const p of placed.values()) {
    if (!p.node.known) continue
    const k = p.node.generation
    const seat = seats.seek(p.node, {
      from: p.fork,
      out: p.out,
      style: c.labelStyle(sizes[k] ?? 15, k === 0 ? 17 : k === 1 ? 14 : 12, { focal: k === 0 }),
      maxWidth: (k === 0 ? 350 : k === G - 1 ? 158 : 172) * u * grown,
      maxHeight: (k === 0 ? 150 : 92) * u * grown,
      gap: (k === 0 ? 14 : 7) * u,
      reach: (k === 0 ? 170 : 74) * u,
      slides: [0, 6, -6, 12, -12, 20, -20, 28, -28],
      bounds: { x: 66 * u, y: 62 * u, width: W - 132 * u, height: H - 124 * u },
    })
    p.seat = seat
  }

  earth(c, groundY)
  drawLimbs(sheet, [...roots, trunk, ...limbs], rng, palette)

  // --- Foliage -----------------------------------------------------------
  const inside = (x: number, y: number): boolean =>
    x > 64 * u && x < W - 64 * u && y > 62 * u && y < groundY - 40 * u
  const used: Pt[] = []
  const clear = (points: readonly Pt[]): boolean =>
    points.every(([x, y]) => inside(x, y)) && seats.clear(points, 5 * u)

  /** Try a spray at full size, then smaller, so tight places still get leaves. */
  const sprout = (from: Pt, angle: number, size: number, reach: number, acorns: number): void => {
    for (const k of [1, 0.78, 0.6]) {
      const turn = k === 1 ? 0 : rng.between(-0.35, 0.35)
      if (spray(sheet, rng, from, angle + turn, size * k * reach, size * k, palette, clear, { acorns, leaves: rng.pick([3, 4, 5]) })) return
    }
  }

  // Sprays along the limbs, smaller and denser towards the crown.
  for (const limb of limbs) {
    const k = limb.step - 1
    sheet.step = limb.step
    const n = limb.points.length
    const every = k === 1 ? 6 : k === 2 ? 5 : 4
    for (let i = k === 1 ? 9 : 7; i < n - 1; i += every) {
      for (const side of [-1, 1] as const) {
        if (rng() < (k === 1 ? 0.25 : 0.12)) continue
        const p = limb.points[i] as Pt
        const q = limb.points[i + 1] as Pt
        const heading = Math.atan2(q[1] - p[1], q[0] - p[0])
        const angle = heading + side * rng.between(0.6, 1.25)
        const half = (limb.widths[i] ?? 0) * 0.36
        const from: Pt = [
          p[0] + Math.cos(heading + (side * Math.PI) / 2) * half,
          p[1] + Math.sin(heading + (side * Math.PI) / 2) * half,
        ]
        if (used.some((o) => Math.hypot(o[0] - from[0], o[1] - from[1]) < 21 * u)) continue
        used.push(from)
        const size = rng.between(35, 48) * u * (G < 5 ? 1.18 : 1)
        sprout(from, angle, size, rng.between(0.9, 1.6), rng() < 0.17 ? 2 : 0)
      }
    }
  }

  // A crown of leaves cradles every outermost name.
  for (const p of placed.values()) {
    const terminal = !p.node.known || !p.node.parents?.some((q) => q.known)
    if (!terminal) continue
    sheet.step = p.node.generation + 2
    const heading = Math.atan2(p.out[1], p.out[0])
    const size = 42 * u * (G < 5 ? 1.25 : 1)
    const fan = p.node.known ? [-2.1, 2.1, -1.5, 1.5, -1.0, 1.0] : [-1.2, 1.2, -0.65, 0.65, 0]
    for (const a of fan) {
      sprout(p.fork, heading + a + rng.between(-0.12, 0.12), size, rng.between(0.8, 1.6), rng() < 0.14 ? 1 : 0)
    }
  }

  for (const p of placed.values()) {
    if (!p.seat) continue
    sheet.step = p.node.generation + 1
    c.labels.push({ path: p.node.path, box: sheet.label(p.seat.fitted, ...p.seat.centre) })
  }

  titleBlock(c, palette)
  border(c)
}

function earth(c: Canvas, y: number): void {
  const { sheet, rng, colours, unit: u } = c
  sheet.step = 1
  const cx = c.width / 2
  const ink = new Ink(undefined, true)
  for (let row = 0; row < 15; row += 1) {
    const reach = (430 - row * 17) * u
    let x = cx - reach
    while (x < cx + reach) {
      const fade = 1 - Math.abs(x - cx) / reach
      const run = rng.between(16, 74) * u * (0.35 + fade)
      if (rng() < 0.3 + fade * 0.55) {
        const yy = y + (row * 4.1 + rng.between(-1.2, 1.2)) * u + Math.sin(x / (60 * u)) * 2.4 * u
        ink.swell([[x, yy], [x + run * 0.5, yy + rng.between(-1, 1) * u], [x + run, yy + 0.6 * u]], 0.95 * u)
      }
      x += run + rng.between(4, 20) * u
    }
  }
  // Grass and seedlings along the horizon.
  for (let i = 0; i < 120; i += 1) {
    const side = rng.sign()
    const x = cx + side * rng.between(70, 400) * u
    const h = rng.between(6, 19) * u * (1.15 - Math.abs(x - cx) / (430 * u))
    const lean = rng.between(-6, 6) * u
    ink.swell([[x, y + rng.between(-1, 7) * u], [x + lean * 0.3, y - h * 0.55], [x + lean, y - h]], 1.15 * u, 0.2, 0.3)
  }
  sheet.path(ink, { fill: mix(colours.line, colours.paper, 0.22) })
}

function titleBlock(c: Canvas, palette: OakPalette): void {
  const { sheet, colours, unit: u, rng } = c
  sheet.step = 0
  const cx = c.width / 2
  const heading = sheet.heading(c.title, c.style(c.type.title, 66 * u, colours.ink), c.width * 0.62, 1)
  const baseline = c.height - (c.dedication ? 102 : 88) * u
  heading.lines.forEach((line) => sheet.text(line, heading.style, cx, baseline))
  if (c.dedication) {
    const note = sheet.heading(c.dedication, c.style(c.type.note, 22 * u, colours.soft), c.width * 0.6, 1)
    sheet.text(note.lines[0] ?? '', note.style, cx, c.height - 69 * u)
  }
  const half = heading.width / 2 + 34 * u
  for (const side of [-1, 1] as const) {
    const x = cx + side * half
    const y = baseline - 17 * u
    const sprig = new Ink(undefined, true).swell(
      [[x, y], [x + side * 42 * u, y - 3 * u], [x + side * 98 * u, y + 2 * u]], 1.7 * u, 0.3, 0.1,
    )
    sheet.path(sprig, { fill: palette.ink })
    const base = side > 0 ? 0 : Math.PI
    oakLeaf(sheet, rng, x + side * 44 * u, y - 2 * u, base - side * 0.72, 32 * u, palette)
    oakLeaf(sheet, rng, x + side * 58 * u, y - 1 * u, base + side * 0.66, 29 * u, palette)
    oakLeaf(sheet, rng, x + side * 92 * u, y + 1 * u, base + side * 0.05, 36 * u, palette)
    acorn(sheet, x + side * 30 * u, y - 1 * u, base + side * 0.95, 17 * u, palette)
  }
}

function border(c: Canvas): void {
  const { sheet, colours, unit: u } = c
  const e = c.edge
  const W = c.width
  const H = c.height
  const notch = 20 * u
  const inner = e + 6 * u
  const rule = (at: number, cut: number): Ink =>
    new Ink(undefined, true)
      .move(at + cut, at).line(W - at - cut, at)
      .curve(W - at - cut, at + cut * 0.55, W - at - cut * 0.55, at + cut, W - at, at + cut)
      .line(W - at, H - at - cut)
      .curve(W - at - cut * 0.55, H - at - cut, W - at - cut, H - at - cut * 0.55, W - at - cut, H - at)
      .line(at + cut, H - at)
      .curve(at + cut, H - at - cut * 0.55, at + cut * 0.55, H - at - cut, at, H - at - cut)
      .line(at, at + cut)
      .curve(at + cut * 0.55, at + cut, at + cut, at + cut * 0.55, at + cut, at)
      .close()
  sheet.path(rule(e, notch), { stroke: colours.ink, width: 1.3 * u })
  sheet.path(rule(inner, notch), { stroke: colours.ink, width: 0.5 * u })
}
