import { Ink, lerp, normals, place, polar, sampleSpline, type Pt, type Random } from '../geometry.ts'
import type { Sheet } from '../sheet.ts'

/** Gilt line-work of pine boughs and cones, as tooled into a book cover. */

export type Gilt = { line: string; bright: string; ground: string }

/** A bough with needled side shoots. */
export function pineBough(
  sheet: Sheet, rng: Random, spine: readonly Pt[], needle: number, gilt: Gilt, shoots = 9,
): void {
  const points = sampleSpline(spine, 12)
  const normal = normals(points)
  const n = points.length - 1
  const needles = new Ink()
  const stems = new Ink()
  const brush = (path: readonly Pt[], size: number, density: number): void => {
    const nn = normals(path)
    const last = path.length - 1
    for (let i = 0; i < path.length; i += 1) {
      const p = path[i] as Pt
      const q = nn[i] as Pt
      const heading = Math.atan2(-q[0], q[1])
      const t = i / last
      const reach = size * (1 - 0.3 * t) * (0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, t + 0.25)))
      for (let d = 0; d < density; d += 1) {
        for (const side of [-1, 1] as const) {
          const a = heading + side * rng.between(0.34, 0.92) * (1 - 0.45 * t)
          const length = reach * rng.between(0.8, 1.12)
          const e = polar(p[0], p[1], length, a)
          const mid = polar(p[0], p[1], length * 0.5, a + side * 0.1)
          needles.move(p[0], p[1]).quad(mid[0], mid[1], e[0], e[1])
        }
      }
    }
  }
  for (let k = 0; k < shoots; k += 1) {
    const t = lerp(0.12, 0.94, k / (shoots - 1))
    const i = Math.min(n - 1, Math.round(t * n))
    const p = points[i] as Pt
    const q = normal[i] as Pt
    const heading = Math.atan2(-q[0], q[1])
    const side = k % 2 ? 1 : -1
    const length = needle * lerp(4.1, 1.9, t) * rng.between(0.88, 1.08)
    const a = heading + side * lerp(0.92, 0.5, t)
    const shoot = sampleSpline(
      [p, polar(p[0], p[1], length * 0.5, a), polar(p[0], p[1], length, a - side * 0.28)], 7,
    )
    stems.smooth([p, shoot[7] as Pt, shoot[14] as Pt])
    brush(shoot.slice(2), needle, 1)
  }
  brush(points.slice(Math.floor(n * 0.08)), needle * 0.92, 1)
  sheet.path(needles, { stroke: gilt.line, width: 0.75 })
  sheet.path(stems, { stroke: gilt.bright, width: 1.2 })
  sheet.path(new Ink().swell(points, 3.4, 0.06, 0.3), { fill: gilt.bright })
}

/** A cone with overlapping scales, drawn in outline over the ground colour. */
export function pineCone(sheet: Sheet, x: number, y: number, angle: number, size: number, gilt: Gilt): void {
  const m = place(x, y, angle, size)
  const width = (t: number): number => 0.3 * Math.sin(Math.PI * (0.12 + t * 0.84)) ** 0.7
  const rows = 9
  const stalk = new Ink(m).seg(-0.22, 0, 0.05, 0)
  sheet.path(stalk, { stroke: gilt.bright, width: size * 0.045 })
  for (let r = rows - 1; r >= 0; r -= 1) {
    const t = r / (rows - 1)
    const w = width(t)
    const count = Math.max(1, Math.round(w * 15))
    const offset = r % 2 ? 0.5 : 0
    const scales = new Ink(m)
    const ridges = new Ink(m, true)
    for (let i = 0; i <= count; i += 1) {
      const v = lerp(-w, w, (i + offset) / (count + 0.5))
      const s = 0.082
      const u = t * 0.9
      scales.move(u - s * 0.5, v - s)
        .curve(u + s * 0.3, v - s * 1.1, u + s * 1.5, v - s * 0.55, u + s * 1.7, v)
        .curve(u + s * 1.5, v + s * 0.55, u + s * 0.3, v + s * 1.1, u - s * 0.5, v + s)
        .close()
      ridges.seg(u + s * 0.7, v, u + s * 1.5, v)
    }
    sheet.path(scales, { fill: gilt.ground, stroke: gilt.line, width: Math.max(0.6, size * 0.011) })
    sheet.path(ridges, { stroke: gilt.bright, width: Math.max(0.5, size * 0.011) })
  }
}

/** A single frond stamped as an ornament where no ancestor is recorded. */
export function giltFrond(sheet: Sheet, x: number, y: number, angle: number, size: number, colour: string, weight = 0.9): void {
  const ink = new Ink(place(x, y, angle, size))
  ink.seg(-0.5, 0, 0.5, 0)
  for (let i = 0; i < 7; i += 1) {
    const u = -0.36 + i * 0.125
    const r = 0.3 * Math.sin(Math.PI * (0.2 + (i / 7) * 0.72))
    for (const s of [-1, 1]) ink.move(u, 0).quad(u + r * 0.3, s * r * 0.75, u + r * 0.95, s * r)
  }
  sheet.path(ink, { stroke: colour, width: weight })
}
