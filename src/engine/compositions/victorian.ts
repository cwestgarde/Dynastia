import { briarRose, fern, guilloche, ivyLeaf, rosette, type Plate } from '../art/engraving.ts'
import { Ink, lerp, normals, place, polar, sampleBezier, TAU, type Pt } from '../geometry.ts'
import type { FittedLabel } from '../sheet.ts'
import { shareSpace, type TreeNode } from '../tree.ts'
import { ground, type Canvas } from './context.ts'

const SIZES: Record<number, readonly number[]> = {
  1: [46],
  2: [44, 30],
  3: [44, 33, 29],
  4: [43, 31, 27, 24],
  5: [42, 29, 25, 21.5, 20],
}

const FRAME = 60

export function victorian(c: Canvas): void {
  const { sheet, tree, colours, unit: u, rng } = c
  const W = c.width
  const H = c.height
  const G = tree.generations
  const cx = W / 2
  // When only one parent is known, their line takes the height of the sheet.
  const known = tree.root.parents?.map((p) => p.known) ?? [false, false]
  const shift = known[0] === known[1] ? 0 : known[0] ? 1 : -1
  const cy = H / 2 + shift * 190 * u
  const plate: Plate = { ink: colours.line, tints: colours.tints, paper: colours.paper }
  ground(c)
  frame(c)

  const inner = c.edge + FRAME * u
  const wreath = { x: 212 * u, y: 106 * u }
  const near = wreath.y + 70 * u
  const far = (up: -1 | 1): number => (up < 0 ? cy : H - cy) - inner - 62 * u
  const sizes = SIZES[G] ?? SIZES[5]!
  const root = tree.root
  const left = inner + 20 * u
  const right = W - inner - 20 * u

  type Seat = { node: TreeNode; x: number; y: number; up: -1 | 1; label: FittedLabel | null }
  const seats: Seat[] = []
  root.parents?.forEach((branch, index) => {
    if (!root.known || !root.parents?.some((p) => p.known)) return
    const up = index === 0 ? -1 : 1
    const spans = shareSpace(branch, G - 1)
    const visit = (node: TreeNode): void => {
      const span = spans.get(node.path)
      if (!span) return
      const k = node.generation
      const row = G <= 2 || !branch.known ? near + 30 * u : lerp(near, far(up), (k - 1) / (G - 2))
      const room = (span.to - span.from) * (right - left)
      const pitch = G <= 2 ? 130 * u : (far(up) - near) / (G - 2)
      const label = node.known
        ? sheet.fit(node.path, node.name, node.dates, c.labelStyle(sizes[k] ?? 16, 13.5, { prefer: k < G - 1 || k <= 2 ? 'line' : 'stack' }), Math.min(room - 22 * u, (k === 1 ? 380 : 260) * u), Math.min(pitch - 34 * u, 84 * u))
        : null
      seats.push({ node, x: k === 1 ? cx : lerp(left, right, span.mid), y: cy + up * row, up, label })
      if (node.known && node.parents?.some((p) => p.known)) node.parents.forEach(visit)
    }
    visit(branch)
  })
  const at = new Map(seats.map((s) => [s.node.path, s]))
  const tall = (s: Seat): number => (s.label ? s.label.height / 2 + 7 * u : 9 * u)
  const blocks = seats.map((s) => ({
    x: s.x, y: s.y, w: (s.label?.width ?? 0) / 2 + 5 * u, h: (s.label?.height ?? 0) / 2 + 4 * u,
  }))
  const clear = (points: readonly Pt[]): boolean =>
    points.every(([x, y]) =>
      x > inner + 8 * u && x < W - inner - 8 * u && y > inner + 10 * u && y < H - inner - 10 * u &&
      blocks.every((b) => Math.abs(x - b.x) > b.w || Math.abs(y - b.y) > b.h),
    )

  // --- Ferns fill the quiet space beside the wreath -----------------------
  sheet.step = 1
  for (const side of [-1, 1] as const) {
    const p = (x: number, y: number): Pt => [cx + side * x * u, cy + y * u]
    fern(sheet, [p(208, 24), p(330, 62), p(470, 66), p(600, 34)], 40 * u, plate, { pairs: 27, clear })
    fern(sheet, [p(208, -24), p(330, -62), p(470, -66), p(600, -34)], 40 * u, plate, { pairs: 27, clear })
    fern(sheet, [p(205, 0), p(380, 4), p(540, -3), p(706, 0)], 50 * u, plate, { pairs: 32, clear })
    briarRose(sheet, cx + side * 252 * u, cy, 35 * u, side * 0.3, plate)
    briarRose(sheet, cx + side * 240 * u, cy + 55 * u, 23 * u, side * 0.9, plate)
    briarRose(sheet, cx + side * 240 * u, cy - 55 * u, 23 * u, side * 0.1, plate)
  }

  // --- Ivy climbs from each person to their parents -----------------------
  for (const seat of seats) {
    const k = seat.node.generation
    sheet.step = k
    const child = at.get(seat.node.path.slice(0, -1))
    const start: Pt = child
      ? [child.x + Math.sign(seat.x - child.x) * Math.min((child.label?.width ?? 0) * 0.32, Math.abs(seat.x - child.x) * 0.4), child.y + seat.up * tall(child)]
      : [cx, cy + seat.up * (wreath.y + 8 * u)]
    const end: Pt = [seat.x, seat.y - seat.up * tall(seat)]
    const dy = end[1] - start[1]
    const stem = child
      ? sampleBezier(start, [start[0], start[1] + dy * 0.82], [end[0], start[1] + dy * 0.1], end, 40)
      : sampleBezier(start, [start[0] + 9 * u, start[1] + dy * 0.3], [end[0] - 9 * u, start[1] + dy * 0.7], end, 14)
    const thick = [0, 3.4, 2.8, 2.2, 1.8][k]! * u
    sheet.path(new Ink().swell(stem, thick, 0.3, 0.55), { fill: plate.ink })
    const nn = normals(stem)
    const span = Math.hypot(end[0] - start[0], dy)
    const leaves = child ? Math.max(3, Math.round(span / (24 * u))) : 2
    for (let i = 0; i < leaves; i += 1) {
      const index = Math.round(lerp(4, stem.length - 4, (i + 0.5) / leaves))
      const p = stem[index] as Pt
      const q = nn[index] as Pt
      const side = i % 2 ? 1 : -1
      const size = (k <= 2 ? 17 : 14) * u * rng.between(0.84, 1.14)
      const angle = Math.atan2(q[1] * side, q[0] * side) + rng.between(-0.5, 0.5)
      const base = polar(p[0], p[1], size * 0.34, angle)
      if (clear([polar(base[0], base[1], size, angle), polar(base[0], base[1], size * 0.6, angle + 0.8), polar(base[0], base[1], size * 0.6, angle - 0.8)])) {
        ivyLeaf(sheet, rng, base[0], base[1], angle, size, plate)
      }
    }
  }

  for (const seat of seats) {
    sheet.step = seat.node.generation + 1
    if (!seat.label) {
      // No name recorded: the stem simply comes into bud.
      for (const a of [-0.75, 0, 0.75]) ivyLeaf(sheet, rng, seat.x, seat.y - seat.up * 5 * u, (seat.up * Math.PI) / 2 + a, 17 * u, plate)
      continue
    }
    c.labels.push({ path: seat.node.path, box: sheet.label(seat.label, seat.x, seat.y) })
  }

  // --- The wreath -----------------------------------------------------------
  sheet.step = 1
  const oval = (grow: number): Ink => new Ink().circle(cx, cy, wreath.x + grow * u, wreath.y + grow * u)
  sheet.path(oval(0), { fill: colours.paper, stroke: plate.ink, width: 1.6 * u })
  sheet.path(oval(-15), { stroke: plate.ink, width: 0.7 * u })
  sheet.path(oval(-18.5), { stroke: plate.ink, width: 0.45 * u })
  const count = 66
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < count; i += 1) {
      const a = ((i + pass * 0.5) / count) * TAU
      const p: Pt = [cx + Math.cos(a) * (wreath.x + (pass ? 1 : -3) * u), cy + Math.sin(a) * (wreath.y + (pass ? 1 : -3) * u)]
      const tangent = Math.atan2(Math.cos(a) * wreath.y, -Math.sin(a) * wreath.x)
      // Both halves climb from the foot of the wreath to its crown.
      const climb = Math.cos(a) > 0 ? tangent + Math.PI : tangent
      const splay = (pass ? 1 : -1) * (Math.cos(a) > 0 ? 1 : -1) * rng.between(0.35, 0.8)
      ivyLeaf(sheet, rng, p[0], p[1], climb + splay, 18.5 * u * rng.between(0.85, 1.1), plate)
    }
  }
  for (const [a, r] of [[Math.PI / 2, 21], [Math.PI / 2 - 0.27, 15], [Math.PI / 2 + 0.27, 15]] as const) {
    if (seats.length > 0 && Math.abs(a - Math.PI / 2) < 0.01) continue
    briarRose(sheet, cx + Math.cos(a) * wreath.x, cy + Math.sin(a) * wreath.y, r * u, a, plate)
  }
  const label = sheet.fit('R', root.name, root.dates, c.labelStyle(sizes[0] ?? 39, 15.5, { focal: true }), wreath.x * 1.5, wreath.y * 1.24)
  c.labels.push({ path: 'R', box: sheet.label(label, cx, cy) })

  tablet(c, c.title, -1)
  if (c.dedication) tablet(c, c.dedication, 1)
}

/** A lettered tablet set into the frame, top or bottom. */
function tablet(c: Canvas, text: string, end: -1 | 1): void {
  const { sheet, colours, unit: u } = c
  const cx = c.width / 2
  const main = end < 0
  const y = main ? c.edge + 32 * u : c.height - c.edge - 30 * u
  sheet.step = 0
  const heading = sheet.heading(
    text, c.style(main ? c.type.title : c.type.note, (main ? 46 : 20) * u, colours.ink), c.width * (main ? 0.5 : 0.44), 1,
  )
  const h = (main ? 41 : 26) * u
  const w = heading.width / 2 + (main ? 62 : 46) * u
  const shape = (d: number): Ink => {
    const hw = w - d
    const hh = h - d
    const s = hh * 0.52
    return new Ink()
      .move(cx - hw + s, y - hh).line(cx + hw - s, y - hh)
      .curve(cx + hw - s, y - hh + s * 0.9, cx + hw - s * 0.2, y - s * 0.75, cx + hw, y)
      .curve(cx + hw - s * 0.2, y + s * 0.75, cx + hw - s, y + hh - s * 0.9, cx + hw - s, y + hh)
      .line(cx - hw + s, y + hh)
      .curve(cx - hw + s, y + hh - s * 0.9, cx - hw + s * 0.2, y + s * 0.75, cx - hw, y)
      .curve(cx - hw + s * 0.2, y - s * 0.75, cx - hw + s, y - hh + s * 0.9, cx - hw + s, y - hh)
      .close()
  }
  sheet.path(shape(0), { fill: colours.paper, stroke: colours.line, width: 1.9 * u })
  sheet.path(shape(5 * u), { stroke: colours.line, width: 0.6 * u })
  const cap = sheet.type.capHeight(heading.style.face, heading.style.size)
  sheet.text(heading.lines[0] ?? '', heading.style, cx, y + cap / 2)
  const small = new Ink(undefined, true)
  for (const side of [-1, 1]) {
    small.m = place(cx + side * (w - (main ? 31 : 23) * u), y, 0, (main ? 7 : 5) * u)
    small.move(-1, 0).quad(-0.15, -0.15, 0, -1).quad(0.15, -0.15, 1, 0).quad(0.15, 0.15, 0, 1).quad(-0.15, 0.15, -1, 0).close()
  }
  sheet.path(small, { fill: colours.accent })
}

function frame(c: Canvas): void {
  const { sheet, colours, unit: u } = c
  const W = c.width
  const H = c.height
  const e = c.edge
  const ring = (d: number): Ink => new Ink().rect(e + d * u, e + d * u, W - 2 * (e + d * u), H - 2 * (e + d * u))
  sheet.path(ring(0), { stroke: colours.line, width: 2.8 * u })
  sheet.path(ring(5), { stroke: colours.line, width: 0.6 * u })
  sheet.path(ring(12), { fill: colours.ground, stroke: colours.line, width: 1 * u })
  sheet.path(ring(46), { fill: colours.paper, stroke: colours.line, width: 1 * u })
  sheet.path(ring(51), { stroke: colours.line, width: 0.6 * u })
  sheet.path(ring(FRAME - 4), { stroke: colours.line, width: 1.7 * u })

  const mid = e + 29 * u
  const half = 13.5 * u
  const gap = 66 * u
  const pitch = 54 * u
  for (const ink of [
    guilloche(place(e + gap, mid), W - 2 * (e + gap), half, pitch),
    guilloche(place(e + gap, H - mid), W - 2 * (e + gap), half, pitch),
    guilloche(place(mid, e + gap, Math.PI / 2), H - 2 * (e + gap), half, pitch),
    guilloche(place(W - mid, e + gap, Math.PI / 2), H - 2 * (e + gap), half, pitch),
  ]) sheet.path(ink, { stroke: colours.line, width: 0.5 * u })

  for (const [x, y] of [[mid, mid], [W - mid, mid], [W - mid, H - mid], [mid, H - mid]] as const) {
    const r = 35 * u
    sheet.path(new Ink().circle(x, y, r), { fill: colours.paper, stroke: colours.line, width: 1.7 * u })
    sheet.path(rosette(x, y, r - 4 * u, 12, 6), { stroke: colours.line, width: 0.45 * u })
    sheet.path(new Ink().circle(x, y, 9 * u), { fill: colours.paper, stroke: colours.line, width: 0.8 * u })
    sheet.path(new Ink().circle(x, y, 3 * u), { fill: colours.accent })
  }
}
