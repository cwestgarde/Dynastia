import { Ink, place, polar, TAU, type Pt } from '../geometry.ts'
import type { Sheet } from '../sheet.ts'

/** Ornament after engraved star atlases. */

export function star(x: number, y: number, r: number, points = 8, inner = 0.36, turn = -Math.PI / 2): Ink {
  const ink = new Ink(undefined, true)
  const all: Pt[] = []
  for (let i = 0; i < points * 2; i += 1) {
    const long = points === 8 && i % 4 === 2 ? 0.62 : 1
    all.push(polar(x, y, i % 2 ? r * inner : r * long, turn + (i / (points * 2)) * TAU))
  }
  return ink.poly(all, true)
}

/** A radiant sun: straight rays split by a ridge, alternating with flames. */
export function sunburst(
  sheet: Sheet, x: number, y: number, inner: number, outer: number, gold: string, ground: string, line: string,
): void {
  const rays = 16
  const light = new Ink()
  const dark = new Ink()
  const flames = new Ink()
  for (let i = 0; i < rays; i += 1) {
    const a = (i / rays) * TAU
    const half = (TAU / rays) * 0.27
    if (i % 2 === 0) {
      const tip = polar(x, y, outer, a)
      const l = polar(x, y, inner, a - half)
      const r = polar(x, y, inner, a + half)
      const mid = polar(x, y, inner, a)
      light.poly([l, tip, mid], true)
      dark.poly([mid, tip, r], true)
    } else {
      const m = place(x, y, a)
      const w = inner * half * 1.15
      const d = outer * 0.9 - inner
      flames.m = m
      flames.move(inner, -w)
        .curve(inner + d * 0.3, -w * 1.7, inner + d * 0.45, w * 0.9, inner + d, 0)
        .curve(inner + d * 0.62, w * 2.1, inner + d * 0.26, w * 0.5, inner, w)
        .close()
    }
  }
  sheet.path(light, { fill: gold, stroke: gold, width: 0.8 })
  sheet.path(dark, { fill: ground, stroke: gold, width: 0.8 })
  sheet.path(flames, { fill: ground, stroke: gold, width: 0.9 })
  sheet.path(new Ink().circle(x, y, inner), { fill: ground, stroke: gold, width: 1.6 })
  sheet.path(new Ink().circle(x, y, inner * 0.94), { stroke: line, width: 0.5 })
}

/** A moon at a phase from 0 (new) through 0.5 (full) to 1, shaded by engraving. */
export function moon(sheet: Sheet, x: number, y: number, r: number, phase: number, gold: string, ground: string): void {
  sheet.path(new Ink().circle(x, y, r), { fill: ground, stroke: gold, width: 0.8 })
  const lit = Math.abs(phase - 0.5) * 2
  if (lit > 0.96) return
  const side = phase <= 0.5 ? 1 : -1
  const bulge = r * (1 - 2 * (1 - lit))
  const k = 0.5522847498
  const face = new Ink(place(x, y, 0, side, 1))
    .move(0, -r).curve(r * k, -r, r, -r * k, r, 0).curve(r, r * k, r * k, r, 0, r)
    .curve(bulge * k, r, bulge, r * k, bulge, 0).curve(bulge, -r * k, bulge * k, -r, 0, -r).close()
  sheet.path(face, { fill: gold })
}

/** Graduated ring, like the scale on an astrolabe. */
export function graduation(x: number, y: number, r: number, divisions: number, short: number, long: number, every: number): Ink {
  const ink = new Ink(undefined, true)
  for (let i = 0; i < divisions; i += 1) {
    const a = (i / divisions) * TAU
    const p = polar(x, y, r, a)
    const q = polar(x, y, r - (i % every === 0 ? long : short), a)
    ink.seg(p[0], p[1], q[0], q[1])
  }
  return ink
}
