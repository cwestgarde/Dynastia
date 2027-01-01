import { bezant, blossom, rinceau, runningVine, shield, tendrilBranch, vineLeaf, type Gilding } from '../art/manuscript.ts'
import { Ink, lerp, mix, place, polar, sampleSpline, type Pt } from '../geometry.ts'
import { shareSpace, type TreeNode } from '../tree.ts'
import { ground, type Canvas } from './context.ts'

const BAND = 54

/** Centre line of each generation, as a share of the wing from heart to border. */
const COLUMNS: Record<number, readonly number[]> = {
  2: [0, 0.62],
  3: [0, 0.34, 0.8],
  4: [0, 0.25, 0.53, 0.855],
  5: [0, 0.225, 0.42, 0.635, 0.875],
}

const SIZES: Record<number, readonly number[]> = {
  1: [44],
  2: [38, 30],
  3: [40, 32, 29],
  4: [38, 29, 26, 23],
  5: [36, 27, 23.5, 21.5, 20],
}

export function imperial(c: Canvas): void {
  const { sheet, tree, colours, unit: u } = c
  const W = c.width
  const H = c.height
  const G = tree.generations
  const cx = W / 2
  const g: Gilding = { gold: colours.accent, light: colours.accent2, edge: colours.line }
  ground(c)
  frame(c, g)

  const inner = c.edge + BAND * u + 16 * u
  const top = inner + 128 * u
  const bottom = H - inner - (c.dedication ? 44 : 14) * u
  const middle = (top + bottom) / 2
  title(c, g, inner)

  const columns = COLUMNS[G] ?? COLUMNS[5]!
  const sizes = SIZES[G] ?? SIZES[5]!
  const wing = W / 2 - inner
  const root = tree.root

  // --- Places ------------------------------------------------------------
  type Seat = { node: TreeNode; x: number; y: number; side: -1 | 1; room: number; width: number; panel: boolean }
  const seats: Seat[] = []
  const columnWidth = (k: number): number => {
    const here = columns[k] ?? 0
    const before = columns[k - 1] ?? 0
    const after = k === G - 1 ? 1 : (columns[k + 1] ?? 1)
    return k === G - 1
      ? Math.min((after - here) * 2, (here - before) * 1.08) * wing
      : Math.min(here - before, after - here) * wing * 1.02
  }
  root.parents?.forEach((branch, index) => {
    if (!root.known) return
    const side = index === 0 ? -1 : 1
    const spans = shareSpace(branch, G - 1)
    const visit = (node: TreeNode): void => {
      const span = spans.get(node.path)
      if (!span) return
      const k = node.generation
      seats.push({
        node,
        side,
        x: cx + side * (columns[k] ?? 1) * wing,
        y: k === 1 ? middle : lerp(top, bottom, span.mid),
        room: (span.to - span.from) * (bottom - top),
        width: columnWidth(k),
        panel: k <= 2 && node.known,
      })
      if (node.known && node.parents?.some((p) => p.known)) node.parents.forEach(visit)
    }
    if (branch.known || root.parents?.some((p) => p.known)) visit(branch)
  })
  const at = new Map(seats.map((seat) => [seat.node.path, seat]))

  // --- Lettering is measured first, so vines can stop politely short of it --
  const fitted = new Map(
    seats.filter((s) => s.node.known).map((s) => {
      const k = s.node.generation
      const style = s.panel
        ? c.labelStyle(sizes[k] ?? 17, 14, { ink: colours.paper, soft: colours.accent2 })
        : c.labelStyle(sizes[k] ?? 17, 13.5)
      const width = s.width - (s.panel ? 30 : 16) * u
      return [s.node.path, sheet.fit(s.node.path, s.node.name, s.node.dates, style, width, Math.min(s.room - 20 * u, 104 * u))] as const
    }),
  )
  const halfOf = (path: string): { w: number; h: number } => {
    const label = fitted.get(path)
    const seat = at.get(path)
    if (!label || !seat) return { w: 15 * u, h: 15 * u }
    const pad = seat.panel ? 15 * u : 8 * u
    return { w: label.width / 2 + pad, h: label.height / 2 + (seat.panel ? 11 : 6) * u }
  }
  const blocks = seats.map((s) => {
    const h = halfOf(s.node.path)
    return { x0: s.x - h.w, x1: s.x + h.w, y0: s.y - h.h, y1: s.y + h.h }
  })
  const heart = { w: 128 * u, h: 232 * u }
  blocks.push({ x0: cx - heart.w, x1: cx + heart.w, y0: middle - heart.h, y1: middle + heart.h })
  const clear = (points: readonly Pt[]): boolean =>
    points.every(([x, y]) =>
      y > top - 26 * u && y < bottom + 26 * u && Math.abs(x - cx) < wing - 2 * u &&
      blocks.every((b) => x < b.x0 - 3 * u || x > b.x1 + 3 * u || y < b.y0 - 3 * u || y > b.y1 + 3 * u),
    )

  const vines: Pt[] = []

  // --- Vines -------------------------------------------------------------
  seats.forEach((seat, i) => {
    const k = seat.node.generation
    sheet.step = k
    const parentSeat = at.get(seat.node.path.slice(0, -1))
    const childX = parentSeat ? parentSeat.x : cx
    const childY = parentSeat ? parentSeat.y : middle
    const own = halfOf(seat.node.path)
    const end: Pt = [seat.x - seat.side * own.w, seat.y]
    const weight = [0, 4.4, 3.6, 2.7, 2.1][k]! * u
    let points: Pt[]
    if (!parentSeat) {
      // Both parents spring from the foot of the shield.
      points = [[cx + seat.side * 6 * u, middle - 24 * u], [lerp(cx, end[0], 0.45), middle - 6 * u], end]
    } else {
      const child = halfOf(parentSeat.node.path)
      const up = seat.y < childY ? -1 : 1
      const gap = Math.abs(seat.y - childY)
      if (gap > child.h + own.h * 0.2 + 26 * u) {
        // Leave from the top or foot of the child and sweep outwards.
        const start: Pt = [childX + seat.side * child.w * 0.3, childY + up * child.h]
        const turn: Pt = [lerp(start[0], end[0], 0.16), lerp(start[1], end[1], 0.62)]
        points = [start, turn, [lerp(start[0], end[0], 0.5), lerp(start[1], end[1], 0.955)], end]
      } else {
        const start: Pt = [childX + seat.side * child.w, childY]
        points = [start, [lerp(start[0], end[0], 0.42), lerp(start[1], end[1], 0.3)], [lerp(start[0], end[0], 0.72), lerp(start[1], end[1], 0.86)], end]
      }
    }
    vines.push(...sampleSpline(points, 7))
    tendrilBranch(sheet, points, g, colours.tints, weight, (k <= 2 ? 19 : 14) * u, clear, i)
  })

  flourish(c, g, blocks, vines, { top, bottom, wing })

  // --- People ------------------------------------------------------------
  for (const seat of seats) {
    const k = seat.node.generation
    sheet.step = k + 1
    const label = fitted.get(seat.node.path)
    const own = halfOf(seat.node.path)
    const edge = seat.x - seat.side * own.w
    if (!label) {
      blossom(sheet, seat.x - seat.side * 2 * u, seat.y, 15 * u, 5, colours.tints[(k + seat.node.path.length) % colours.tints.length]!, g.light, g, 0.3)
      continue
    }
    if (seat.panel) plaque(c, g, seat.x, seat.y, own.w, own.h, k === 1 ? colours.ground : colours.tints[seat.side < 0 ? 1 : 2]!)
    else bezant(sheet, edge, seat.y, 4.6 * u, g, false)
    c.labels.push({ path: seat.node.path, box: sheet.label(label, seat.x, seat.y) })
  }

  const beside = seats.filter((s) => s.node.generation === 1).map((s) => Math.abs(s.x - cx) - halfOf(s.node.path).w)
  heartPiece(c, g, middle, sizes[0] ?? 36, Math.min(300 * u, 2 * Math.min(...beside, 190 * u) - 16 * u))
}

/**
 * Fill the open parchment with mirrored scrollwork, as an illuminator would.
 * Each scroll takes the largest circle that stays clear of names and vines.
 */
function flourish(
  c: Canvas,
  g: Gilding,
  blocks: ReadonlyArray<{ x0: number; x1: number; y0: number; y1: number }>,
  vines: readonly Pt[],
  area: { top: number; bottom: number; wing: number },
): void {
  const { sheet, colours, unit: u } = c
  const cx = c.width / 2
  const taken: Array<[number, number, number]> = []
  const open = (x: number, y: number, r: number): boolean =>
    y - r > area.top - 34 * u && y + r < area.bottom + 20 * u && Math.abs(x - cx) + r < area.wing - 4 * u &&
    vines.every((v) => Math.hypot(v[0] - x, v[1] - y) > r + 9 * u) &&
    taken.every(([a, b, q]) => Math.hypot(a - x, b - y) > r + q - 2 * u) &&
    blocks.every((b) => {
      const nx = Math.min(b.x1, Math.max(b.x0, x))
      const ny = Math.min(b.y1, Math.max(b.y0, y))
      return Math.hypot(nx - x, ny - y) > r + 4 * u
    })
  const pen = mix(colours.paper, colours.accent, 0.8)
  const middle = (area.top + area.bottom) / 2
  sheet.step = 1
  let count = 0
  for (const r of [92, 78, 66, 55, 46, 38].map((v) => v * u)) {
    for (let dx = r * 1.01; dx < area.wing && count < 26; dx += 9 * u) {
      for (let dy = 0; dy < (area.bottom - area.top) / 2 + 30 * u && count < 26; dy += 9 * u) {
        for (const way of dy === 0 ? [1] : [-1, 1]) {
          const y = middle + way * dy
          if (!open(cx + dx, y, r) || !open(cx - dx, y, r)) continue
          taken.push([cx + dx, y, r], [cx - dx, y, r])
          const from = way > 0 ? Math.PI * 0.75 : Math.PI * 1.25
          const spin = way > 0 ? 1 : -1
          const start = polar(0, 0, 1, from)
          rinceau(sheet, cx + dx, y, r, from, spin, g, colours.tints, pen, count)
          rinceau(sheet, cx - dx, y, r, Math.atan2(start[1], -start[0]), spin === 1 ? -1 : 1, g, colours.tints, pen, count)
          count += 1
        }
      }
    }
  }
  // Stray gold bosses twinkle in whatever gaps are left.
  for (let i = 0; i < 260; i += 1) {
    const a = (i * 0.618034) % 1
    const b = (i * 0.754878) % 1
    const x = a * area.wing
    const y = lerp(area.top, area.bottom, b)
    const r = 15 * u
    if (!open(cx + x, y, r) || !open(cx - x, y, r)) continue
    taken.push([cx + x, y, r], [cx - x, y, r])
    for (const s of x < 2 * u ? [1] : [-1, 1]) bezant(sheet, cx + s * x, y, 3 * u, g)
  }
}

/** A gold-edged nameplate with turned-in corners. */
function plaque(c: Canvas, g: Gilding, x: number, y: number, w: number, h: number, fill: string): void {
  const { sheet, unit: u } = c
  const outline = (grow: number): Ink => {
    const [hw, hh] = [w + grow, h + grow]
    const n = 8 * u
    return new Ink()
      .move(x - hw + n, y - hh).line(x + hw - n, y - hh)
      .curve(x + hw - n, y - hh + n * 0.6, x + hw - n * 0.6, y - hh + n, x + hw, y - hh + n)
      .line(x + hw, y + hh - n)
      .curve(x + hw - n * 0.6, y + hh - n, x + hw - n, y + hh - n * 0.6, x + hw - n, y + hh)
      .line(x - hw + n, y + hh)
      .curve(x - hw + n, y + hh - n * 0.6, x - hw + n * 0.6, y + hh - n, x - hw, y + hh - n)
      .line(x - hw, y - hh + n)
      .curve(x - hw + n * 0.6, y - hh + n, x - hw + n, y - hh + n * 0.6, x - hw + n, y - hh)
      .close()
  }
  sheet.path(outline(0), { fill: g.gold, stroke: g.edge, width: 0.8 * u })
  sheet.path(outline(-3.2 * u), { fill, stroke: g.edge, width: 0.6 * u })
  sheet.path(outline(-5.6 * u), { stroke: g.gold, width: 0.55 * u })
}

/** Decorative shield with an initial. Deliberately not a coat of arms. */
function heartPiece(c: Canvas, g: Gilding, y: number, size: number, room: number): void {
  const { sheet, colours, tree, unit: u } = c
  const cx = c.width / 2
  const root = tree.root
  sheet.step = 1
  const shieldY = y - 108 * u
  const s = 176 * u

  // Mantling: paired leaves falling either side of the shield.
  for (const side of [-1, 1] as const) {
    const scroll = new Ink()
    for (const [from, to, turn] of [[-0.44, 0.1, 1], [-0.1, 0.36, 1]] as const) {
      const x0 = cx + side * 70 * u
      scroll.move(x0, shieldY + from * s * 0.9)
        .curve(x0 + side * 46 * u, shieldY + from * s, x0 + side * 52 * u * turn, shieldY + to * s * 0.9, x0 + side * 16 * u, shieldY + to * s)
    }
    sheet.path(scroll, { stroke: g.edge, width: 3.4 * u })
    sheet.path(scroll, { stroke: g.gold, width: 2.4 * u })
    vineLeaf(sheet, cx + side * 112 * u, shieldY - 44 * u, side > 0 ? -0.5 : Math.PI + 0.5, 21 * u, colours.tints[1]!, g.edge)
    vineLeaf(sheet, cx + side * 112 * u, shieldY + 14 * u, side > 0 ? 0.4 : Math.PI - 0.4, 18 * u, colours.tints[2]!, g.edge)
    bezant(sheet, cx + side * 86 * u, shieldY - 74 * u, 5 * u, g)
  }
  sheet.path(shield(place(cx, shieldY, 0, s)), { fill: g.gold, stroke: g.edge, width: 1.2 * u })
  sheet.path(shield(place(cx, shieldY, 0, s * 0.93)), { fill: colours.ground, stroke: g.edge, width: 0.8 * u })
  sheet.path(shield(place(cx, shieldY, 0, s * 0.87)), { stroke: g.gold, width: 0.8 * u })
  // A diaper of small lozenges, as painted behind initials.
  const diaper = new Ink(undefined, true)
  for (let i = -4; i <= 4; i += 1) {
    for (let j = -4; j <= 4; j += 1) {
      const x = cx + (i + (j % 2 ? 0.5 : 0)) * 15 * u
      const yy = shieldY + j * 14 * u
      const nx = Math.abs(x - cx) / (s * 0.37)
      const ny = (yy - shieldY) / (s * 0.43)
      if (nx > (ny > 0 ? 1 - ny * 0.78 : 0.96) || ny < -0.82 || ny > 0.9) continue
      diaper.move(x, yy - 2.6 * u).line(x + 2.2 * u, yy).line(x, yy + 2.6 * u).line(x - 2.2 * u, yy).close()
    }
  }
  sheet.path(diaper, { fill: mix(colours.ground, colours.accent, 0.42) })
  // Without a surname to hand, or when it is hidden, take the letter from the title.
  const initial = [...(root.name.surname || c.title.replace(/^(the|our)\s+/i, ''))][0]?.toLocaleUpperCase() ?? 'A'
  const style = c.style(c.type.focal, 100 * u, colours.accent2)
  const cap = sheet.type.capHeight(style.face, style.size)
  sheet.text(initial, style, cx, shieldY + cap / 2 - 5 * u, 'middle', 'R')
  // A plain circlet above the shield.
  const crown = new Ink()
  const cy = shieldY - s * 0.5 - 15 * u
  crown.move(cx - 38 * u, cy + 7 * u).curve(cx - 20 * u, cy + 12 * u, cx + 20 * u, cy + 12 * u, cx + 38 * u, cy + 7 * u)
    .line(cx + 38 * u, cy).curve(cx + 20 * u, cy + 5 * u, cx - 20 * u, cy + 5 * u, cx - 38 * u, cy).close()
  sheet.path(crown, { fill: g.gold, stroke: g.edge, width: 0.9 * u })
  for (let i = -2; i <= 2; i += 1) {
    vineLeaf(sheet, cx + i * 17 * u, cy + (2 - Math.abs(i) * 1.2) * u, -Math.PI / 2 + i * 0.1, (i % 2 ? 11 : 16) * u, i % 2 ? colours.tints[0]! : g.gold, g.edge)
  }

  const label = sheet.fit('R', root.name, root.dates, c.labelStyle(size, 15, { focal: true }), room, 128 * u)
  const box = sheet.label(label, cx, y + 64 * u)
  c.labels.push({ path: 'R', box })
  const below = box.y + box.height + 26 * u
  const rule = new Ink(undefined, true).swell([[cx - 88 * u, below], [cx, below + 0.5], [cx + 88 * u, below]], 2 * u)
  sheet.path(rule, { fill: g.gold })
  blossom(sheet, cx, below, 11 * u, 5, colours.ground, g.light, g, -Math.PI / 2)
  for (const side of [-1, 1]) vineLeaf(sheet, cx + side * 15 * u, below, side > 0 ? 0 : Math.PI, 14 * u, colours.tints[1]!, g.edge)
}

function title(c: Canvas, g: Gilding, inner: number): void {
  const { sheet, colours, unit: u } = c
  const cx = c.width / 2
  sheet.step = 0
  const heading = sheet.heading(c.title, c.style(c.type.title, 58 * u, colours.ground), c.width * 0.56, 1)
  const y = inner + 74 * u
  sheet.text(heading.lines[0] ?? '', heading.style, cx, y)
  for (const side of [-1, 1] as const) {
    const x = cx + side * (heading.width / 2 + 36 * u)
    const line = y - 16 * u
    const stem = new Ink().move(x, line).curve(x + side * 40 * u, line - 15 * u, x + side * 74 * u, line + 15 * u, x + side * 122 * u, line)
    sheet.path(stem, { stroke: g.edge, width: 3 * u })
    sheet.path(stem, { stroke: g.gold, width: 2.1 * u })
    blossom(sheet, x, line, 13 * u, 5, colours.ground, g.light, g, 0.3)
    vineLeaf(sheet, x + side * 34 * u, line - 6 * u, side > 0 ? -0.95 : Math.PI + 0.95, 17 * u, colours.tints[1]!, g.edge)
    vineLeaf(sheet, x + side * 66 * u, line + 1 * u, side > 0 ? 0.95 : Math.PI - 0.95, 17 * u, colours.tints[2]!, g.edge)
    vineLeaf(sheet, x + side * 118 * u, line, side > 0 ? 0 : Math.PI, 20 * u, g.gold, g.edge)
  }
  if (c.dedication) {
    const note = sheet.heading(c.dedication, c.style(c.type.note, 21 * u, colours.soft), c.width * 0.6, 1)
    sheet.text(note.lines[0] ?? '', note.style, cx, c.height - inner - 16 * u)
  }
}

function frame(c: Canvas, g: Gilding): void {
  const { sheet, colours, unit: u } = c
  const W = c.width
  const H = c.height
  const e = c.edge
  const b = BAND * u
  const ring = (d: number): Ink => new Ink().rect(e + d, e + d, W - 2 * (e + d), H - 2 * (e + d))
  sheet.path(ring(0), { fill: g.gold, stroke: g.edge, width: 1 * u })
  sheet.path(ring(5 * u), { fill: colours.ground, stroke: g.edge, width: 0.7 * u })
  sheet.path(ring(b - 9 * u), { fill: colours.tints[1]!, stroke: g.edge, width: 0.7 * u })
  sheet.path(ring(b - 4.5 * u), { fill: g.gold, stroke: g.edge, width: 0.7 * u })
  sheet.path(ring(b), { fill: colours.paper, stroke: g.edge, width: 0.9 * u })
  sheet.path(ring(b + 6 * u), { stroke: g.gold, width: 0.8 * u })

  const mid = e + 5 * u + (b - 14 * u) / 2
  const half = (b - 14 * u) / 2 - 2 * u
  const corner = e + b
  const bright = [colours.accent2, mix(colours.tints[1]!, colours.paper, 0.42), mix(colours.tints[3]!, colours.paper, 0.22)]
  const gild: Gilding = { ...g, edge: mix(colours.ground, '#000000', 0.35) }
  const across = W - 2 * corner
  const down = H - 2 * corner
  runningVine(sheet, place(corner, mid), across, half, gild, bright, 2.1 * u)
  runningVine(sheet, place(W - corner, H - mid, Math.PI), across, half, gild, bright, 2.1 * u)
  runningVine(sheet, place(W - mid, corner, Math.PI / 2), down, half, gild, bright, 2.1 * u)
  runningVine(sheet, place(mid, H - corner, -Math.PI / 2), down, half, gild, bright, 2.1 * u)

  for (const [x, y] of [[mid, mid], [W - mid, mid], [W - mid, H - mid], [mid, H - mid]] as const) {
    const r = b / 2 + 3 * u
    sheet.path(new Ink().rect(x - r, y - r, r * 2, r * 2), { fill: g.gold, stroke: g.edge, width: 0.9 * u })
    sheet.path(new Ink().rect(x - r + 4 * u, y - r + 4 * u, r * 2 - 8 * u, r * 2 - 8 * u), { fill: colours.tints[2]!, stroke: g.edge, width: 0.6 * u })
    for (let i = 0; i < 4; i += 1) {
      vineLeaf(sheet, x + Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * 9 * u, y + Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * 9 * u, Math.PI / 4 + (i * Math.PI) / 2, 18 * u, g.gold, g.edge)
    }
    blossom(sheet, x, y, 14 * u, 6, mix(colours.ground, colours.paper, 0.12), g.light, g, 0)
  }
}
