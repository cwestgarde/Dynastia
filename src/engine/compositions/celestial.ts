import { graduation, moon, star, sunburst } from '../art/heavens.ts'
import { Ink, lerp, mix, polar, TAU, type Pt } from '../geometry.ts'
import { shareSpace, type TreeNode } from '../tree.ts'
import { ground, type Canvas } from './context.ts'
import { Seats, type Obstacle } from './seek.ts'

const SIZES: Record<number, readonly number[]> = {
  1: [34],
  2: [31, 30],
  3: [30, 26, 24],
  4: [29, 23, 21, 19.5],
  5: [28, 23, 20, 18.5, 17.5],
}

const ORBITS: Record<number, readonly number[]> = {
  1: [0],
  2: [0, 0.62],
  3: [0, 0.43, 0.7],
  4: [0, 0.37, 0.56, 0.75],
  5: [0, 0.33, 0.475, 0.625, 0.775],
}

export function celestial(c: Canvas): void {
  const { sheet, tree, colours, unit: u } = c
  const W = c.width
  const H = c.height
  const G = tree.generations
  ground(c)

  const R = H / 2 - 84 * u
  const cx = W - R - 92 * u
  const cy = H / 2
  const column = { from: c.edge + 50 * u, to: cx - R - 34 * u }
  sky(c, cx, cy, R)
  chart(c, cx, cy, R)

  const orbits = (ORBITS[G] ?? ORBITS[5]!).map((r) => r * R)
  const sizes = SIZES[G] ?? SIZES[5]!
  const spans = shareSpace(tree.root, G)
  sheet.step = 1
  orbits.slice(1).forEach((r, i) => {
    sheet.path(new Ink().circle(cx, cy, r), { stroke: colours.accent2, width: (i % 2 ? 0.7 : 1) * u })
  })

  // --- Places: the father's line fills the left of the sky ----------------
  type Body = { node: TreeNode; p: Pt; angle: number }
  const bodies: Body[] = []
  const visit = (node: TreeNode): void => {
    const span = spans.get(node.path)!
    const angle = Math.PI / 2 + span.mid * TAU
    const r = orbits[node.generation] ?? R
    bodies.push({ node, angle, p: polar(cx, cy, node.generation === 0 ? 0 : r, angle) })
    if (node.known && node.parents?.some((p) => p.known)) node.parents.forEach(visit)
  }
  visit(tree.root)
  const at = new Map(bodies.map((b) => [b.node.path, b]))

  const sun = { inner: 88 * u, outer: 152 * u }
  const obstacles: Obstacle[] = [[cx, cy, sun.outer + 2 * u]]
  const magnitude = (k: number): number => [0, 15, 12.5, 10.5, 9][k]! * u

  // --- Constellation lines --------------------------------------------------
  const rulings: Array<{ step: number; ink: Ink }> = []
  for (const body of bodies) {
    const k = body.node.generation
    if (k === 0) continue
    const child = at.get(body.node.path.slice(0, -1))!
    const from = child.node.generation === 0 ? polar(cx, cy, sun.outer + 5 * u, body.angle) : child.p
    const length = Math.hypot(body.p[0] - from[0], body.p[1] - from[1])
    const a = Math.atan2(body.p[1] - from[1], body.p[0] - from[0])
    const near = polar(from[0], from[1], child.node.generation === 0 ? 0 : magnitude(k - 1) + 5 * u, a)
    const far = polar(body.p[0], body.p[1], -(magnitude(k) + 5 * u), a)
    rulings.push({ step: k, ink: new Ink(undefined, true).seg(near[0], near[1], far[0], far[1]) })
    const steps = Math.max(3, Math.round(length / (9 * u)))
    for (let i = 0; i <= steps; i += 1) {
      obstacles.push([lerp(near[0], far[0], i / steps), lerp(near[1], far[1], i / steps), 1 * u])
    }
    obstacles.push([body.p[0], body.p[1], magnitude(k)])
  }
  for (const line of rulings) {
    sheet.step = line.step
    sheet.path(line.ink, { stroke: colours.accent, width: 1.15 * u })
  }

  // --- Names ----------------------------------------------------------------
  const seats = new Seats(c, obstacles)
  const ordered = [...bodies].sort((a, b) => b.node.generation - a.node.generation)
  for (const body of ordered) {
    const k = body.node.generation
    if (k === 0) continue
    if (!body.node.known) {
      sheet.step = k + 1
      sheet.path(new Ink().circle(body.p[0], body.p[1], 4.5 * u), { fill: colours.paper, stroke: colours.line, width: 1 * u })
      continue
    }
    const outward: Pt = [Math.cos(body.angle), Math.sin(body.angle)]
    // Names favour the space above or below their star; it reads most calmly.
    const lean: Pt = k === G - 1
      ? outward
      : Math.abs(outward[1]) > 0.35 ? [outward[0] * 0.5, outward[1]] : [outward[0], 0.9]
    const norm = Math.hypot(lean[0], lean[1])
    const seat = seats.seek(body.node, {
      from: polar(body.p[0], body.p[1], magnitude(k) * 0.9, Math.atan2(lean[1], lean[0])),
      out: [lean[0] / norm, lean[1] / norm],
      style: c.labelStyle(sizes[k] ?? 16, 11.8),
      maxWidth: (G < 5 ? 210 : 158) * u,
      maxHeight: (G < 5 ? 100 : 76) * u,
      gap: 3.5 * u,
      reach: 60 * u,
      slides: [0, 8, -8, 16, -16, 24, -24, 32, -32, 42, -42, 54, -54, 66, -66],
      within: (b) =>
        [b.x, b.x + b.width].every((x) =>
          [b.y, b.y + b.height].every((y) => Math.hypot(x - cx, y - cy) < R - 25 * u),
        ),
      bounds: { x: cx - R + 24 * u, y: cy - R + 22 * u, width: 2 * R - 48 * u, height: 2 * R - 44 * u },
    })
    sheet.step = k + 1
    // A breath of clear sky, so orbits never run through lettering.
    const pad = 5 * u
    sheet.path(veil(seat.box.x - pad, seat.box.y - pad * 0.5, seat.box.width + pad * 2, seat.box.height + pad, 9 * u), { fill: colours.paper })
    c.labels.push({ path: body.node.path, box: sheet.label(seat.fitted, ...seat.centre) })
  }
  for (const body of bodies) {
    const k = body.node.generation
    if (k === 0 || !body.node.known) continue
    sheet.step = k + 1
    const r = magnitude(k)
    sheet.path(new Ink().circle(body.p[0], body.p[1], r * 0.96), { fill: colours.paper })
    sheet.path(star(body.p[0], body.p[1], r, 8, 0.34), { fill: colours.accent })
    sheet.path(new Ink(undefined, true).circle(body.p[0], body.p[1], r * 0.2), { fill: colours.paper })
  }

  // --- The sun ----------------------------------------------------------------
  sheet.step = 1
  sunburst(sheet, cx, cy, sun.inner, sun.outer, colours.accent, colours.ground, colours.line)
  const root = tree.root
  const label = sheet.fit('R', root.name, root.dates, c.labelStyle(sizes[0] ?? 28, 14, { focal: true }), sun.inner * 1.62, sun.inner * 1.16)
  c.labels.push({ path: 'R', box: sheet.label(label, cx, cy) })

  legend(c, column)
}

function veil(x: number, y: number, w: number, h: number, r: number): Ink {
  return new Ink()
    .move(x + r, y).line(x + w - r, y).quad(x + w, y, x + w, y + r)
    .line(x + w, y + h - r).quad(x + w, y + h, x + w - r, y + h)
    .line(x + r, y + h).quad(x, y + h, x, y + h - r)
    .line(x, y + r).quad(x, y, x + r, y).close()
}

/** Title, moons and dedication down the left margin, like the key to a map. */
function legend(c: Canvas, column: { from: number; to: number }): void {
  const { sheet, colours, unit: u } = c
  const width = column.to - column.from
  const x = (column.from + column.to) / 2
  const H = c.height
  sheet.step = 0
  const words = c.title.split(/\s+/)
  const lines = words.length <= 4 ? words : chunk(words, 4)
  let size = 62 * u
  const shaped = (): number[] => lines.map((line) => sheet.type.shape(line, c.style(c.type.title, size, colours.ink)).width)
  while (Math.max(...shaped()) > width && size > 9 * u) size *= 0.97
  if (size < 20 * u) sheet.warn('title', 'overflow', 'The title is long for this design. A shorter one would read better.')
  // Small words such as “The” step back, as they would on a title page.
  const scale = lines.map((line) => (lines.length > 1 && line.length <= 3 ? 0.56 : 1))
  const heights = scale.map((s) => size * s * 1.16)
  const total = heights.reduce((a, b) => a + b, 0)
  let y = H * 0.435 - total / 2
  lines.forEach((line, i) => {
    y += heights[i]!
    sheet.text(line, c.style(c.type.title, size * scale[i]!, colours.ink), x, y - size * scale[i]! * 0.18)
  })

  const rule = (at: number): void => {
    const ink = new Ink(undefined, true)
      .swell([[x - width * 0.4, at], [x - width * 0.22, at], [x - 15 * u, at]], 1.5 * u, 0.85, 0.1)
      .swell([[x + 15 * u, at], [x + width * 0.22, at], [x + width * 0.4, at]], 1.5 * u, 0.15, 0.1)
    sheet.path(ink, { fill: colours.accent })
    sheet.path(star(x, at, 10 * u, 8, 0.34), { fill: colours.accent })
  }
  const upper = H * 0.435 - total / 2 - 26 * u
  rule(upper)
  const lower = y + 34 * u
  rule(lower)
  if (c.dedication) {
    const style = c.style(c.type.note, 21 * u, colours.soft)
    const wrapped = wrap(c, c.dedication, width * 0.96, style)
    wrapped.forEach((line, i) => sheet.text(line, style, x, lower + (44 + i * 27) * u))
  }

  const phases = [0.1, 0.25, 0.5, 0.75, 0.9]
  phases.forEach((phase, i) => {
    const offset = i - 2
    moon(sheet, x + offset * width * 0.17, 150 * u + Math.abs(offset) * 8 * u, (i === 2 ? 23 : 16 - Math.abs(offset) * 1.5) * u, phase, colours.accent, colours.ground)
  })
  compass(c, x, H - 176 * u, 66 * u)
}

function wrap(c: Canvas, text: string, width: number, style: ReturnType<Canvas['style']>): string[] {
  const lines: string[] = []
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1)
    if (last && c.sheet.type.shape(`${last} ${word}`, style).width <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

function chunk(words: string[], count: number): string[] {
  const size = Math.ceil(words.length / count)
  return Array.from({ length: Math.ceil(words.length / size) }, (_, i) => words.slice(i * size, (i + 1) * size).join(' '))
}

function compass(c: Canvas, x: number, y: number, r: number): void {
  const { sheet, colours, unit: u } = c
  sheet.path(new Ink().circle(x, y, r), { stroke: colours.line, width: 0.8 * u })
  sheet.path(new Ink().circle(x, y, r * 0.9), { stroke: colours.accent2, width: 0.6 * u })
  sheet.path(graduation(x, y, r, 72, r * 0.05, r * 0.1, 6), { stroke: colours.line, width: 0.6 * u })
  for (const [turn, length, half] of [[Math.PI / 4, 0.62, 0.11], [0, 0.86, 0.13]] as const) {
    const light = new Ink(undefined, true)
    const dark = new Ink(undefined, true)
    for (let i = 0; i < 4; i += 1) {
      const a = turn + (i * Math.PI) / 2
      const tip = polar(x, y, r * length, a)
      light.poly([[x, y], polar(x, y, r * half * 1.42, a - Math.PI / 4), tip], true)
      dark.poly([[x, y], tip, polar(x, y, r * half * 1.42, a + Math.PI / 4)], true)
    }
    sheet.path(light, { fill: colours.accent, stroke: colours.accent, width: 0.7 * u })
    sheet.path(dark, { fill: colours.ground, stroke: colours.accent, width: 0.7 * u })
  }
}

/** Scattered stars, a faint river of them, and a few unnamed figures. */
function sky(c: Canvas, cx: number, cy: number, R: number): void {
  const { sheet, colours, unit: u, rng } = c
  const W = c.width
  const H = c.height
  const e = c.edge
  sheet.path(new Ink().rect(e, e, W - 2 * e, H - 2 * e), { stroke: colours.accent, width: 1.8 * u })
  sheet.path(new Ink().rect(e + 6 * u, e + 6 * u, W - 2 * e - 12 * u, H - 2 * e - 12 * u), { stroke: colours.line, width: 0.6 * u })
  const faint = new Ink(undefined, true)
  const bright = new Ink(undefined, true)
  const inside = (x: number, y: number, pad: number): boolean =>
    x > e + pad && x < W - e - pad && y > e + pad && y < H - e - pad
  for (let i = 0; i < 620; i += 1) {
    const x = rng.between(e, W - e)
    const y = rng.between(e, H - e)
    if (!inside(x, y, 14 * u)) continue
    const d = Math.hypot(x - cx, y - cy)
    if (Math.abs(d - R) < 16 * u) continue
    if (d > R || rng() < 0.55) faint.circle(x, y, rng.between(0.45, 1.25) * u)
  }
  for (let i = 0; i < 46; i += 1) {
    const x = rng.between(e, W - e)
    const y = rng.between(e, H - e)
    if (!inside(x, y, 24 * u) || Math.hypot(x - cx, y - cy) < R + 24 * u) continue
    if (x < cx - R - 20 * u && y > 200 * u && y < H - 260 * u) continue
    sheetStar(bright, x, y, rng.between(3, 6.5) * u)
  }
  sheet.path(faint, { fill: mix(colours.paper, colours.line, 0.62) })
  sheet.path(bright, { fill: mix(colours.paper, colours.accent, 0.72) })
}

function sheetStar(ink: Ink, x: number, y: number, r: number): void {
  const k = r * 0.14
  ink.move(x, y - r).quad(x + k, y - k, x + r, y).quad(x + k, y + k, x, y + r).quad(x - k, y + k, x - r, y).quad(x - k, y - k, x, y - r).close()
}

function chart(c: Canvas, cx: number, cy: number, R: number): void {
  const { sheet, colours, unit: u } = c
  sheet.path(new Ink().circle(cx, cy, R), { fill: colours.paper, stroke: colours.accent, width: 2.2 * u })
  const dust = new Ink(undefined, true)
  for (let i = 0; i < 300; i += 1) {
    const p = polar(cx, cy, Math.sqrt(c.rng()) * (R - 30 * u), c.rng() * TAU)
    dust.circle(p[0], p[1], c.rng.between(0.4, 1) * u)
  }
  sheet.path(dust, { fill: mix(colours.paper, colours.line, 0.5) })
  sheet.path(new Ink().circle(cx, cy, R - 5 * u), { stroke: colours.line, width: 0.6 * u })
  sheet.path(new Ink().circle(cx, cy, R - 17 * u), { stroke: colours.line, width: 0.8 * u })
  sheet.path(graduation(cx, cy, R - 5 * u, 360, 5 * u, 12 * u, 10), { stroke: colours.line, width: 0.6 * u })
  const beads = new Ink(undefined, true)
  for (let i = 0; i < 12; i += 1) {
    const p = polar(cx, cy, R + 12 * u, (i / 12) * TAU)
    sheetStar(beads, p[0], p[1], 7 * u)
    const q = polar(cx, cy, R + 12 * u, ((i + 0.5) / 12) * TAU)
    beads.circle(q[0], q[1], 1.6 * u)
  }
  sheet.path(beads, { fill: colours.accent })
  // Meridians, drawn faintly enough to sit behind lettering.
  const meridians = new Ink(undefined, true)
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU + TAU / 24
    const p = polar(cx, cy, R * 0.28, a)
    const q = polar(cx, cy, R - 17 * u, a)
    meridians.seg(p[0], p[1], q[0], q[1])
  }
  sheet.path(meridians, { stroke: mix(colours.paper, colours.accent2, 0.42), width: 0.6 * u })
}
