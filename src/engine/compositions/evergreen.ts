import { giltFrond, pineBough, pineCone, type Gilt } from '../art/conifer.ts'
import { Ink, lerp, place, polar, type Pt } from '../geometry.ts'
import type { FittedLabel } from '../sheet.ts'
import { shareSpace, type TreeNode } from '../tree.ts'
import { ground, type Canvas } from './context.ts'

const SIZES: Record<number, readonly number[]> = {
  1: [34],
  2: [31, 34],
  3: [36, 34, 30],
  4: [34, 31, 26, 22],
  5: [32, 29, 24.5, 21, 18],
}

/** Radius of the outer edge of each ring, as a share of the fan. */
const RINGS: Record<number, readonly number[]> = {
  1: [0.3],
  2: [0.34, 1],
  3: [0.28, 0.63, 1],
  4: [0.235, 0.48, 0.74, 1],
  5: [0.205, 0.4, 0.595, 0.795, 1],
}

export function evergreen(c: Canvas): void {
  const { sheet, tree, colours, unit: u, rng } = c
  const W = c.width
  const H = c.height
  const G = tree.generations
  const cx = W / 2
  const gilt: Gilt = { line: colours.line, bright: colours.accent, ground: colours.paper }
  ground(c)
  binding(c, gilt)

  const R = Math.min(W / 2 - 132 * u, 732 * u)
  const cy = H - 300 * u
  // The fan dips a little below level, like an open book cover.
  const dip = 0.1
  const from = Math.PI - dip
  const sweep = Math.PI + dip * 2
  const rings = (RINGS[G] ?? RINGS[5]!).map((r) => r * R)
  const sizes = SIZES[G] ?? SIZES[5]!
  const spans = shareSpace(tree.root, G)
  const angle = (t: number): number => from + sweep * t

  // --- Boughs beneath the fan ---------------------------------------------
  sheet.step = 1
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): Pt => [cx + side * x * u, cy + y * u]
    pineBough(sheet, rng, [at(30, 184), at(210, 184), at(400, 156), at(592, 166)], 27 * u, gilt, 15)
    pineBough(sheet, rng, [at(128, 160), at(290, 116), at(450, 110)], 22 * u, gilt, 9)
    pineCone(sheet, cx + side * 20 * u, cy + 166 * u, side > 0 ? 0.9 : Math.PI - 0.9, 46 * u, gilt)
    pineCone(sheet, cx + side * 262 * u, cy + 150 * u, side > 0 ? 1.12 : Math.PI - 1.12, 62 * u, gilt)
  }

  // --- Cells --------------------------------------------------------------
  const cells: TreeNode[] = []
  const visit = (node: TreeNode): void => {
    cells.push(node)
    if (node.known && node.parents?.some((p) => p.known)) node.parents.forEach(visit)
  }
  visit(tree.root)
  // Where a line ends early its panel runs to the rim, so the fan is always whole.
  const ends = (node: TreeNode): boolean => !cells.some((m) => m.path.length === node.path.length + 1 && m.path.startsWith(node.path))
  const reach = (node: TreeNode): number => (ends(node) ? R : (rings[node.generation] ?? R))
  const inset = 3.2 * u

  for (const node of cells) {
    if (node.generation === 0) continue
    const span = spans.get(node.path)!
    sheet.step = node.generation + 1
    const r0 = rings[node.generation - 1]!
    const r1 = reach(node)
    const a0 = angle(span.from)
    const a1 = angle(span.to)
    const cell = (d: number): Ink => {
      const lo = r0 + d
      const hi = r1 - d
      return new Ink()
        .arc(cx, cy, hi, a0 + d / hi, a1 - d / hi)
        .arc(cx, cy, lo, a1 - d / lo, a0 + d / lo, true)
        .close()
    }
    const tint = colours.tints[(node.generation + 1) % colours.tints.length]!
    sheet.path(cell(inset * 0.55), { fill: node.known ? tint : colours.paper, stroke: colours.line, width: 1.5 * u })
    sheet.path(cell(inset * 2), { stroke: colours.accent2, width: 0.6 * u })
    // Small corner tools, set the way a finisher would mitre a panel.
    const dots = new Ink(undefined, true)
    for (const [r, a, s] of [[r1, a0, 1], [r1, a1, -1]] as const) {
      const rr = r - 13 * u
      const p = polar(cx, cy, rr, a + (s * 13 * u) / rr)
      dots.circle(p[0], p[1], 1.9 * u)
    }
    sheet.path(dots, { fill: colours.accent })
    const mid = angle((span.from + span.to) / 2)
    const centre = (r0 + r1) / 2
    if (!node.known) {
      const p = polar(cx, cy, centre, mid)
      giltFrond(sheet, p[0], p[1], mid, Math.min((r1 - r0) * 0.62, 190 * u), colours.accent2, 1 * u)
      continue
    }
    const arc = (a1 - a0) * lerp(r0, r1, 0.42) - 24 * u
    const label = sheet.fit(
      node.path, node.name, node.dates,
      c.labelStyle(sizes[node.generation] ?? 15, 13.5),
      Math.min(arc, 430 * u), r1 - r0 - 26 * u,
    )
    setOnArc(c, node, label, cx, cy, centre, mid)
  }

  rim(c, cells.filter((n) => n.generation > 0 && ends(n)), spans, angle, reach, cx, cy)

  // --- Medallion ------------------------------------------------------------
  sheet.step = 1
  const r = rings[0]! - 4 * u
  sheet.path(new Ink().circle(cx, cy, r), { fill: colours.ground, stroke: colours.accent, width: 2.4 * u })
  sheet.path(new Ink().circle(cx, cy, r - 7 * u), { stroke: colours.line, width: 0.8 * u })
  sheet.path(new Ink().circle(cx, cy, r - 24 * u), { stroke: colours.line, width: 0.8 * u })
  const beads = new Ink(undefined, true)
  const leaves = new Ink(undefined, true)
  const count = 36
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2
    const p = polar(cx, cy, r - 15.5 * u, a)
    if (i % 2) beads.circle(p[0], p[1], 2 * u)
    else {
      leaves.m = place(p[0], p[1], a + Math.PI / 2, 7.5 * u)
      leaves.move(-1, 0).quad(0, -0.72, 1, 0).quad(0, 0.72, -1, 0).close()
    }
  }
  sheet.path(beads, { fill: colours.line })
  sheet.path(leaves, { fill: colours.accent })
  const root = tree.root
  const inside = r - 32 * u
  const label = sheet.fit('R', root.name, root.dates, c.labelStyle(sizes[0] ?? 29, 14.5, { focal: true }), inside * 1.62, inside * 1.12)
  sheet.step = 1
  c.labels.push({ path: 'R', box: sheet.label(label, cx, cy) })

  // --- Title ----------------------------------------------------------------
  sheet.step = 0
  const heading = sheet.heading(c.title, c.style(c.type.title, 47 * u, colours.ink), W * 0.62, 1)
  const ty = (c.dedication ? 138 : 156) * u
  sheet.text(heading.lines[0] ?? '', heading.style, cx, ty)
  for (const side of [-1, 1] as const) {
    const x = cx + side * (heading.width / 2 + 68 * u)
    giltFrond(sheet, x, ty - 16 * u, side > 0 ? 0 : Math.PI, 62 * u, colours.accent, 1.1 * u)
  }
  if (c.dedication) {
    const note = sheet.heading(c.dedication, c.style(c.type.note, 22 * u, colours.soft), W * 0.5, 1)
    sheet.text(note.lines[0] ?? '', note.style, cx, ty + 42 * u)
  }
}

/** Curve each line of a label around the fan, outermost line first. */
function setOnArc(c: Canvas, node: TreeNode, label: FittedLabel, cx: number, cy: number, centre: number, mid: number): void {
  const { sheet } = c
  let r = centre + label.height / 2
  for (const line of label.lines) {
    const baseline = r - line.size * 0.84
    let cursor = -line.width / 2
    for (const run of line.runs) {
      const a = mid + (cursor + run.line.width / 2) / baseline
      sheet.arcText(run.line.text, { ...run.style, caps: false }, cx, cy, baseline, a, false, node.path)
      cursor += run.line.width
    }
    r -= line.size * 1.08
  }
  for (const date of label.dates) {
    const baseline = r - date.style.size * 0.98
    sheet.arcText(date.line.text, date.style, cx, cy, baseline, mid, false, node.path)
    r -= date.style.size * 1.22
  }
  const p = polar(cx, cy, centre, mid)
  const turn = Math.abs(Math.cos(mid))
  const w = lerp(label.width, label.height, turn)
  const h = lerp(label.height, label.width, turn)
  c.labels.push({ path: node.path, curved: true, box: { x: p[0] - w / 2, y: p[1] - h / 2, width: w, height: h } })
}

/** Scalloped outer edge with a small frond in every shell. */
function rim(
  c: Canvas,
  edges: TreeNode[],
  spans: Map<string, { from: number; to: number }>,
  angle: (t: number) => number,
  reach: (node: TreeNode) => number,
  cx: number,
  cy: number,
): void {
  const { sheet, colours, unit: u } = c
  sheet.step = c.tree.generations + 1
  const lines = new Ink()
  const dots = new Ink(undefined, true)
  for (const node of edges) {
    const span = spans.get(node.path)!
    const r = reach(node)
    const a0 = angle(span.from)
    const a1 = angle(span.to)
    const shells = Math.max(1, Math.round(((a1 - a0) * r) / (46 * u)))
    for (let i = 0; i < shells; i += 1) {
      const a = lerp(a0, a1, i / shells)
      const b = lerp(a0, a1, (i + 1) / shells)
      const mid = (a + b) / 2
      const p = polar(cx, cy, r + 1 * u, a)
      const q = polar(cx, cy, r + 1 * u, b)
      const bulge = 25 * u
      const k1 = polar(cx, cy, r + bulge, lerp(a, b, 0.08))
      const k2 = polar(cx, cy, r + bulge, lerp(a, b, 0.92))
      lines.move(p[0], p[1]).curve(k1[0], k1[1], k2[0], k2[1], q[0], q[1])
      for (const f of [-0.3, -0.15, 0, 0.15, 0.3]) {
        const foot = polar(cx, cy, r + 3 * u, mid)
        const tip = polar(cx, cy, r + (15.5 - Math.abs(f) * 17) * u, mid + f * (b - a))
        lines.seg(foot[0], foot[1], tip[0], tip[1])
      }
      const bead = polar(cx, cy, r + 25 * u, mid)
      dots.circle(bead[0], bead[1], 2 * u)
    }
  }
  sheet.path(lines, { stroke: colours.line, width: 0.9 * u })
  sheet.path(dots, { fill: colours.accent })
}

/** Panelled border with corner tools, after a gilt cloth binding. */
function binding(c: Canvas, gilt: Gilt): void {
  const { sheet, colours, unit: u } = c
  const W = c.width
  const H = c.height
  const e = c.edge
  const ring = (d: number): Ink => new Ink().rect(e + d, e + d, W - 2 * (e + d), H - 2 * (e + d))
  sheet.path(ring(0), { stroke: colours.accent, width: 3 * u })
  sheet.path(ring(7 * u), { stroke: colours.line, width: 0.9 * u })
  sheet.path(ring(31 * u), { stroke: colours.line, width: 0.9 * u })
  sheet.path(ring(36 * u), { stroke: colours.accent, width: 1.9 * u })

  // A roll of paired leaves runs between the rules.
  const roll = new Ink(undefined, true)
  const dots = new Ink(undefined, true)
  const mid = e + 19 * u
  const side = (x: number, y: number, a: number, length: number): void => {
    const pitch = 27 * u
    const n = Math.round(length / pitch)
    for (let i = 0; i < n; i += 1) {
      const t = ((i + 0.5) / n) * length
      const px = x + Math.cos(a) * t
      const py = y + Math.sin(a) * t
      const away = t < length / 2 ? 0 : Math.PI
      for (const s of [-1, 1]) {
        roll.m = place(px, py, a + away + s * 0.62, 11.5 * u)
        roll.move(0, 0).curve(0.3, -0.34, 0.75, -0.26, 1, 0).curve(0.75, 0.26, 0.3, 0.34, 0, 0).close()
      }
      dots.circle(px - Math.cos(a + away) * 6 * u, py - Math.sin(a + away) * 6 * u, 1.5 * u)
    }
  }
  const inset = 46 * u
  side(e + inset, mid, 0, W - 2 * (e + inset))
  side(e + inset, H - mid, 0, W - 2 * (e + inset))
  side(mid, e + inset, Math.PI / 2, H - 2 * (e + inset))
  side(W - mid, e + inset, Math.PI / 2, H - 2 * (e + inset))
  sheet.path(roll, { fill: colours.line })
  sheet.path(dots, { fill: colours.accent })

  const d = e + 36 * u
  for (const [x, y, a] of [[d, d, 0], [W - d, d, Math.PI / 2], [W - d, H - d, Math.PI], [d, H - d, -Math.PI / 2]] as const) {
    cornerTool(sheet, x, y, a, (y < H / 2 ? 168 : 112) * u, gilt, u)
    const bx = x - (x < W / 2 ? 1 : -1) * 17 * u
    const by = y - (y < H / 2 ? 1 : -1) * 17 * u
    sheet.path(new Ink().rect(bx - 15 * u, by - 15 * u, 30 * u, 30 * u), { fill: colours.ground, stroke: colours.accent, width: 1.3 * u })
    const quatrefoil = new Ink()
    for (let i = 0; i < 4; i += 1) {
      const p = polar(bx, by, 5 * u, (i * Math.PI) / 2)
      quatrefoil.circle(p[0], p[1], 4.4 * u)
    }
    sheet.path(quatrefoil, { stroke: colours.accent, width: 1 * u })
  }
}

function cornerTool(sheet: Canvas['sheet'], x: number, y: number, a: number, size: number, gilt: Gilt, u: number): void {
  const m = place(x, y, a, size)
  const fine = new Ink(m)
  const solid = new Ink(m, true)
  for (const flip of [false, true]) {
    const p = (px: number, py: number): Pt => (flip ? [py, px] : [px, py])
    const curve = (q: readonly (readonly [number, number])[]): void => {
      const [s, c1, c2, e] = q.map(([px, py]) => p(px, py)) as [Pt, Pt, Pt, Pt]
      fine.move(s[0], s[1]).curve(c1[0], c1[1], c2[0], c2[1], e[0], e[1])
    }
    curve([[0.06, 0.06], [0.4, 0.06], [0.72, 0.24], [0.98, 0.08]])
    curve([[0.3, 0.1], [0.44, 0.24], [0.5, 0.34], [0.36, 0.38]])
    curve([[0.36, 0.38], [0.27, 0.38], [0.27, 0.27], [0.35, 0.28]])
    curve([[0.62, 0.17], [0.7, 0.3], [0.64, 0.4], [0.56, 0.36]])
    for (const [lx, ly, la, ls] of [[0.98, 0.08, -0.4, 0.14], [0.8, 0.15, 0.62, 0.15], [0.52, 0.12, -0.5, 0.11], [0.46, 0.2, 0.9, 0.13]] as const) {
      const [bx, by] = p(lx, ly)
      const t = flip ? Math.PI / 2 - la : la
      const tip: Pt = [bx + Math.cos(t) * ls, by + Math.sin(t) * ls]
      const n: Pt = [-Math.sin(t) * ls * 0.3, Math.cos(t) * ls * 0.3]
      solid.move(bx, by)
        .curve(bx + (tip[0] - bx) * 0.3 + n[0], by + (tip[1] - by) * 0.3 + n[1], bx + (tip[0] - bx) * 0.7 + n[0], by + (tip[1] - by) * 0.7 + n[1], tip[0], tip[1])
        .curve(bx + (tip[0] - bx) * 0.7 - n[0], by + (tip[1] - by) * 0.7 - n[1], bx + (tip[0] - bx) * 0.3 - n[0], by + (tip[1] - by) * 0.3 - n[1], bx, by)
        .close()
    }
  }
  solid.circle(0.2, 0.2, 0.034).circle(0.48, 0.48, 0.026).circle(0.57, 0.57, 0.017)
  sheet.path(fine, { stroke: gilt.line, width: 1.5 * u })
  sheet.path(solid, { fill: gilt.bright })
}
