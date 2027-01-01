import { Ink, lerp, normals, pathLength, place, polar, sampleSpline, TAU, type Matrix, type Pt, type Random } from '../geometry.ts'
import type { Sheet } from '../sheet.ts'

/** Nineteenth-century engraved ornament: ferns, ivy, briar roses, lathe work. */

export type Plate = { ink: string; tints: readonly string[]; paper: string }

/** A fern frond with lobed side leaves that shorten towards the tip. */
export function fern(
  sheet: Sheet, spine: readonly Pt[], breadth: number, plate: Plate, options: { pairs?: number; clear?: (p: readonly Pt[]) => boolean } = {},
): void {
  const points = sampleSpline(spine, 14)
  const normal = normals(points)
  const n = points.length - 1
  const pairs = options.pairs ?? 20
  const fill = new Ink()
  const veins = new Ink()
  for (let k = 0; k < pairs; k += 1) {
    const t = 0.1 + (k / pairs) * 0.89
    const i = Math.min(n - 1, Math.floor(t * n))
    const p = points[i] as Pt
    const q = normal[i] as Pt
    const heading = Math.atan2(-q[0], q[1])
    const envelope = Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.17)) ** 0.75
    const reach = breadth * envelope * (1 - 0.15 * t)
    if (reach < 1.5) continue
    for (const side of [-1, 1] as const) {
      const angle = heading + side * lerp(1.25, 0.72, t)
      const tip = polar(p[0], p[1], reach, angle)
      if (options.clear && !options.clear([tip, polar(p[0], p[1], reach * 0.5, angle)])) continue
      const m = place(p[0], p[1], angle, reach, reach * side)
      fill.m = m
      veins.m = m
      const lobes = Math.max(3, Math.min(8, Math.round(reach / 4.6)))
      const w = Math.min(0.24, (pathLength(points) / pairs) * 0.5 / reach)
      const edge: Pt[] = [[0, -w * 0.35]]
      for (let j = 0; j < lobes; j += 1) {
        const a = (j + 0.45) / lobes
        edge.push([a, -w * (1.1 - a * 0.85)], [(j + 0.95) / lobes, -w * (0.66 - a * 0.5)])
      }
      edge.push([1.02, 0])
      for (let j = lobes - 1; j >= 0; j -= 1) {
        const a = (j + 0.45) / lobes
        edge.push([(j + 0.95) / lobes, w * (0.66 - a * 0.5)], [a, w * (1.1 - a * 0.85)])
      }
      edge.push([0, w * 0.35])
      fill.smooth(edge, true)
      veins.seg(0, 0, 0.93, 0)
    }
  }
  sheet.path(fill, { fill: plate.tints[0] as string, stroke: plate.ink, width: 0.5 })
  sheet.path(veins, { stroke: plate.ink, width: 0.42 })
  sheet.path(new Ink().swell(points, Math.max(1.4, breadth * 0.05), 0.08, 0.25), { fill: plate.ink })
}

const IVY: readonly Pt[] = [
  [0, 0], [-0.1, 0.16], [-0.12, 0.34], [-0.02, 0.44], [0.16, 0.4], [0.24, 0.34], [0.32, 0.44],
  [0.44, 0.56], [0.56, 0.5], [0.56, 0.34], [0.6, 0.2], [0.78, 0.13], [1.02, 0],
]

export function ivyLeaf(
  sheet: Sheet, rng: Random, x: number, y: number, angle: number, size: number, plate: Plate,
): void {
  const m = place(x, y, angle, size, size * rng.between(0.86, 1.06))
  const wobble = (v: number): number => v * rng.between(0.93, 1.07)
  const top = IVY.map(([a, b]): Pt => [a, wobble(b)])
  const bottom = IVY.slice(1, -1).map(([a, b]): Pt => [a, -wobble(b)]).reverse()
  sheet.path(new Ink(m).smooth([...top, ...bottom], true), {
    fill: rng.pick(plate.tints), stroke: plate.ink, width: Math.max(0.4, size * 0.028),
  })
  const veins = new Ink(m, true)
    .move(-0.3, rng.between(-0.08, 0.08)).quad(-0.1, 0, 0, 0).line(0.9, 0)
    .move(0, 0).quad(0.2, 0.24, 0.44, 0.44).move(0, 0).quad(0.2, -0.24, 0.44, -0.44)
    .move(0, 0).quad(-0.02, 0.18, -0.03, 0.34).move(0, 0).quad(-0.02, -0.18, -0.03, -0.34)
  sheet.path(veins, { stroke: plate.ink, width: Math.max(0.35, size * 0.022) })
  const hatch = new Ink(m, true)
  for (let i = 0; i < 9; i += 1) {
    const a = 0.08 + i * 0.085
    const r = (i < 3 ? 0.26 : i < 6 ? 0.3 : 0.12) * 0.9
    hatch.seg(a, 0.03, a + r * 0.5, r)
  }
  sheet.path(hatch, { stroke: plate.ink, width: Math.max(0.25, size * 0.012) })
}

/** An open briar rose: five notched petals, hatched towards the heart. */
export function briarRose(sheet: Sheet, x: number, y: number, r: number, turn: number, plate: Plate): void {
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + turn
    const m = place(x, y, a, r)
    const petal = new Ink(m)
      .move(0.08, 0).curve(0.2, -0.34, 0.5, -0.68, 0.88, -0.5)
      .curve(1.06, -0.38, 1.04, -0.12, 0.92, 0)
      .curve(1.04, 0.12, 1.06, 0.38, 0.88, 0.5)
      .curve(0.5, 0.68, 0.2, 0.34, 0.08, 0).close()
    sheet.path(petal, { fill: plate.paper, stroke: plate.ink, width: Math.max(0.5, r * 0.035) })
    const lines = new Ink(m, true)
    for (let j = -4; j <= 4; j += 1) {
      const s = j / 4
      lines.move(0.22, s * 0.1).quad(0.42, s * 0.28, 0.56 + (1 - Math.abs(s)) * 0.12, s * 0.42)
      if (j % 2 === 0) lines.move(0.9 - Math.abs(s) * 0.03, s * 0.42).quad(0.82, s * 0.38, 0.76, s * 0.33)
    }
    sheet.path(lines, { stroke: plate.ink, width: Math.max(0.28, r * 0.014) })
  }
  const stamens = new Ink(undefined, true)
  const dots = new Ink(undefined, true)
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * TAU
    const end = polar(x, y, r * (i % 2 ? 0.34 : 0.27), a)
    const start = polar(x, y, r * 0.1, a)
    stamens.seg(start[0], start[1], end[0], end[1])
    dots.circle(end[0], end[1], r * 0.03)
  }
  sheet.path(new Ink().circle(x, y, r * 0.15), { fill: plate.tints[1] as string, stroke: plate.ink, width: 0.5 })
  sheet.path(stamens, { stroke: plate.ink, width: Math.max(0.25, r * 0.014) })
  sheet.path(dots, { fill: plate.ink })
}

/** Lathe-turned border: interlaced waves, as on old certificates. */
export function guilloche(m: Matrix, length: number, half: number, pitch: number, strands = 6): Ink {
  const ink = new Ink(m)
  const waves = Math.max(1, Math.round(length / pitch))
  const steps = waves * 10
  for (let s = 0; s < strands; s += 1) {
    const phase = (s / strands) * TAU
    ink.smooth(Array.from({ length: steps + 1 }, (_, i): Pt => {
      const t = i / steps
      const envelope = 0.62 + 0.38 * Math.cos(t * waves * TAU)
      return [t * length, Math.sin(t * waves * TAU + phase) * half * (s % 2 ? envelope : 1)]
    }))
  }
  return ink
}

/** A lathe-turned rosette. */
export function rosette(x: number, y: number, r: number, petals: number, rings = 5): Ink {
  const ink = new Ink()
  for (let k = 0; k < rings; k += 1) {
    const phase = (k / rings) * (TAU / petals)
    const steps = petals * 8
    ink.smooth(Array.from({ length: steps }, (_, i): Pt => {
      const a = (i / steps) * TAU
      return polar(x, y, r * (0.66 + 0.34 * Math.cos(petals * (a + phase))), a)
    }), true)
  }
  return ink
}
