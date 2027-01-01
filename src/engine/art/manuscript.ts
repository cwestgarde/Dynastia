import { Ink, lerp, place, polar, sampleSpline, TAU, type Matrix, type Pt } from '../geometry.ts'
import type { Sheet } from '../sheet.ts'

/** Ornament in the spirit of fifteenth-century illuminated borders. */

export type Gilding = { gold: string; light: string; edge: string }

/** A burnished gold boss with the fine ink hairs scribes drew around them. */
export function bezant(sheet: Sheet, x: number, y: number, r: number, g: Gilding, rays = true): void {
  if (rays) {
    const hairs = new Ink(undefined, true)
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU + 0.3
      const from = polar(x, y, r * 1.1, a)
      const to = polar(x, y, r * (i % 2 ? 1.75 : 2.2), a)
      hairs.seg(from[0], from[1], to[0], to[1])
    }
    sheet.path(hairs, { stroke: g.edge, width: Math.max(0.35, r * 0.1) })
  }
  sheet.path(new Ink().circle(x, y, r), { fill: g.gold, stroke: g.edge, width: Math.max(0.4, r * 0.13) })
  sheet.path(new Ink(undefined, true).circle(x - r * 0.28, y - r * 0.3, r * 0.3), { fill: g.light })
}

/** A three-lobed vine leaf. */
export function vineLeaf(
  sheet: Sheet, x: number, y: number, angle: number, size: number, fill: string, edge: string, vein = edge,
): void {
  const m = place(x, y, angle, size)
  const leaf = new Ink(m)
    .move(0, 0)
    .curve(0.02, -0.16, 0.0, -0.42, 0.22, -0.56)
    .curve(0.3, -0.46, 0.36, -0.38, 0.42, -0.24)
    .curve(0.56, -0.34, 0.84, -0.22, 1.04, 0)
    .curve(0.84, 0.22, 0.56, 0.34, 0.42, 0.24)
    .curve(0.36, 0.38, 0.3, 0.46, 0.22, 0.56)
    .curve(0.0, 0.42, 0.02, 0.16, 0, 0)
    .close()
  sheet.path(leaf, { fill, stroke: edge, width: Math.max(0.35, size * 0.035) })
  const veins = new Ink(m, true)
    .move(-0.18, 0).line(0.82, 0)
    .move(0.08, 0).quad(0.14, -0.22, 0.2, -0.4)
    .move(0.08, 0).quad(0.14, 0.22, 0.2, 0.4)
  sheet.path(veins, { stroke: vein, width: Math.max(0.3, size * 0.03) })
}

/** A painted flower with a gold eye. */
export function blossom(
  sheet: Sheet, x: number, y: number, r: number, petals: number, fill: string, inner: string, g: Gilding, turn = 0,
): void {
  const shape = new Ink()
  const marks = new Ink(undefined, true)
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * TAU + turn
    shape.m = place(x, y, a, r)
    const w = Math.tan(Math.PI / petals) * 0.96
    shape.move(0.12, 0)
      .curve(0.3, -w * 0.55, 0.62, -w * 1.1, 0.9, -w * 0.5)
      .curve(0.98, -w * 0.2, 0.92, -w * 0.05, 0.86, 0)
      .curve(0.92, w * 0.05, 0.98, w * 0.2, 0.9, w * 0.5)
      .curve(0.62, w * 1.1, 0.3, w * 0.55, 0.12, 0)
      .close()
    marks.m = shape.m
    marks.seg(0.3, 0, 0.68, 0)
  }
  sheet.path(shape, { fill, stroke: g.edge, width: Math.max(0.35, r * 0.05) })
  sheet.path(marks, { stroke: inner, width: Math.max(0.4, r * 0.08) })
  sheet.path(new Ink().circle(x, y, r * 0.24), { fill: g.gold, stroke: g.edge, width: Math.max(0.3, r * 0.04) })
}

/** Points of a curl that winds inwards from a stem. */
export function curl(x: number, y: number, r: number, from: number, turns: number, spin: 1 | -1): Pt[] {
  const steps = Math.max(8, Math.round(turns * 14))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    return polar(x, y, r * (1 - t) ** 0.72, from + spin * t * turns * TAU)
  })
}

/**
 * A running vine: a wave with a curl in every hollow, each ending in a leaf or
 * flower. Drawn along x from 0 to `length`, centred on y = 0, through `m`.
 */
export function runningVine(
  sheet: Sheet,
  m: Matrix,
  length: number,
  half: number,
  g: Gilding,
  paints: readonly string[],
  weight = 2.2,
): void {
  const waves = Math.max(1, Math.round(length / (half * 3.5)))
  const span = length / waves
  const wave = Array.from({ length: waves * 16 + 1 }, (_, i): Pt => {
    const t = i / (waves * 16)
    return [t * length, -Math.sin(t * waves * TAU) * half * 0.66]
  })
  const line = new Ink(m).smooth(wave)
  sheet.path(line, { stroke: g.gold, width: weight })
  const curls = new Ink(m)
  const ends: Array<{ x: number; y: number; angle: number; i: number }> = []
  for (let i = 0; i < waves * 2; i += 1) {
    const up = i % 2 === 0
    const s = up ? 1 : -1
    const cx = (i + 0.5) * (span / 2)
    const r = half * 0.56
    const cy = s * half * 0.17
    const points = curl(cx, cy, r, up ? -2.5 : 2.5, 1.12, up ? 1 : -1)
    curls.smooth([[cx - span * 0.24, s * -half * 0.05], ...points])
    const end = points[points.length - 1] as Pt
    ends.push({ x: end[0], y: end[1], angle: up ? 0.4 : -0.4, i })
  }
  sheet.path(curls, { stroke: g.gold, width: weight * 0.72 })
  const at = (x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
  const turn = Math.atan2(m[1], m[0])
  for (const end of ends) {
    const [x, y] = at(end.x, end.y)
    const paint = paints[end.i % paints.length] as string
    if (end.i % 3 === 0) blossom(sheet, x, y, half * 0.36, 5, paint, g.light, g, end.i)
    else vineLeaf(sheet, x, y, turn + end.angle, half * 0.44, end.i % 2 ? g.gold : paint, g.edge)
  }
  for (let i = 0; i <= waves * 2; i += 1) {
    const x = (i * span) / 2
    if (i === 0 || i === waves * 2) continue
    const [px, py] = at(x + half * 0.05, (i % 2 ? 1 : -1) * half * 0.66)
    bezant(sheet, px, py, half * 0.11, g, false)
  }
}

/** A stem that throws off short curling tendrils with leaves. Used to join people. */
export function tendrilBranch(
  sheet: Sheet,
  points: readonly Pt[],
  g: Gilding,
  paints: readonly string[],
  weight: number,
  leafSize: number,
  clear: (points: readonly Pt[]) => boolean,
  seedIndex = 0,
): void {
  const path = sampleSpline(points, 8)
  sheet.path(new Ink().smooth(path), { stroke: g.edge, width: weight + 1 })
  sheet.path(new Ink().smooth(path), { stroke: g.gold, width: weight })
  const n = path.length
  const stems = new Ink(undefined, true)
  const leaves: Array<() => void> = []
  for (let i = 3, k = seedIndex; i < n - 3; i += 4, k += 1) {
    const a = path[i] as Pt
    const b = path[i + 1] as Pt
    const heading = Math.atan2(b[1] - a[1], b[0] - a[0])
    const side = k % 2 ? 1 : -1
    const reach = leafSize * 1.15
    const centre = polar(a[0], a[1], reach, heading + side * 1.15)
    const tip = polar(centre[0], centre[1], leafSize, heading + side * 0.35)
    if (!clear([centre, tip, polar(centre[0], centre[1], leafSize * 0.55, heading + side * 1.5)])) continue
    stems.move(a[0], a[1]).quad(
      lerp(a[0], centre[0], 0.3) + Math.cos(heading) * reach * 0.4,
      lerp(a[1], centre[1], 0.3) + Math.sin(heading) * reach * 0.4,
      centre[0], centre[1],
    )
    const paint = k % 3 === 2 ? g.gold : (paints[k % paints.length] as string)
    leaves.push(() => vineLeaf(sheet, centre[0], centre[1], heading + side * 0.35, leafSize, paint, g.edge))
  }
  sheet.path(stems, { stroke: g.edge, width: Math.max(0.5, weight * 0.34) })
  for (const draw of leaves) draw()
}

/** A plain shield outline, unit height 1, centred on the origin. */
export function shield(m: Matrix): Ink {
  return new Ink(m)
    .move(-0.42, -0.5)
    .curve(-0.28, -0.43, -0.14, -0.43, 0, -0.5)
    .curve(0.14, -0.43, 0.28, -0.43, 0.42, -0.5)
    .curve(0.47, -0.3, 0.46, 0.06, 0.34, 0.24)
    .curve(0.25, 0.37, 0.1, 0.44, 0, 0.52)
    .curve(-0.1, 0.44, -0.25, 0.37, -0.34, 0.24)
    .curve(-0.46, 0.06, -0.47, -0.3, -0.42, -0.5)
    .close()
}

/** A spiral of penwork with leaves on its outer side and a flower at its heart. */
export function rinceau(
  sheet: Sheet, x: number, y: number, r: number, from: number, spin: 1 | -1, g: Gilding, paints: readonly string[], pen: string, pick = 0,
): void {
  const points = curl(x, y, r * 0.8, from, 1.45, spin)
  const weights = points.map((_, i) => lerp(r * 0.05, r * 0.026, i / (points.length - 1)))
  sheet.path(new Ink().limb(points, weights), { fill: pen })
  const twigs = new Ink(undefined, true)
  const leaves: Array<[Pt, number, number, string]> = []
  for (let i = 1, k = 0; i < points.length * 0.66; i += 3, k += 1) {
    const p = points[i] as Pt
    const radial = Math.atan2(p[1] - y, p[0] - x)
    const along = radial + spin * (Math.PI / 2)
    const outward = k % 2 === 0
    const a = along + (outward ? -spin : spin) * 0.72
    const size = r * (outward ? 0.21 : 0.16)
    const base = polar(p[0], p[1], r * 0.05, a)
    twigs.seg(p[0], p[1], base[0], base[1])
    leaves.push([base, a, size, k % 3 === 1 ? g.gold : (paints[(k + pick) % paints.length] as string)])
  }
  sheet.path(twigs, { stroke: pen, width: Math.max(0.6, r * 0.018) })
  for (const [p, a, size, fill] of leaves) vineLeaf(sheet, p[0], p[1], a, size, fill, g.edge)
  const end = points[points.length - 1] as Pt
  blossom(sheet, end[0], end[1], r * 0.25, 5, paints[pick % paints.length] as string, g.light, g, from)
}
