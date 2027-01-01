import {
  clamp,
  Ink,
  lerp,
  multiply,
  normals,
  pathLength,
  place,
  type Matrix,
  type Pt,
  type Random,
} from '../geometry.ts'
import type { Sheet } from '../sheet.ts'

export type OakPalette = {
  /** Outline and bark lines. */
  ink: string
  /** Lit side of the wood. */
  wood: string
  leafInk: string
  leaves: readonly string[]
  acorn: string
}

/** One half of a leaf margin: distance along the midrib, distance from it. */
const MARGIN: readonly Pt[] = [
  [0.0, 0.012], [0.05, 0.03], [0.1, 0.07], [0.135, 0.062], [0.16, 0.045],
  [0.2, 0.09], [0.265, 0.175], [0.315, 0.168], [0.325, 0.11], [0.345, 0.075],
  [0.4, 0.15], [0.48, 0.262], [0.545, 0.262], [0.56, 0.18], [0.565, 0.1],
  [0.615, 0.165], [0.695, 0.262], [0.76, 0.252], [0.765, 0.17], [0.765, 0.105],
  [0.81, 0.145], [0.87, 0.178], [0.92, 0.158], [0.925, 0.1], [0.945, 0.075],
  [0.985, 0.058], [1.01, 0.022],
]

/** Where side veins leave the midrib and where they end, one per lobe. */
const VEINS: readonly [number, number, number][] = [
  [0.05, 0.1, 0.05], [0.13, 0.29, 0.155], [0.28, 0.51, 0.24],
  [0.48, 0.725, 0.238], [0.68, 0.89, 0.155], [0.84, 0.97, 0.045],
]

/**
 * An oak leaf as an engraver would cut it: lobed margin, swelling midrib, and
 * fine parallel lines on the shaded half only.
 */
export function oakLeaf(
  sheet: Sheet,
  rng: Random,
  x: number,
  y: number,
  angle: number,
  length: number,
  palette: OakPalette,
  detail: 0 | 1 | 2 = 2,
): void {
  const bend = rng.between(-0.75, 0.75)
  const flip = rng.sign()
  const breadth = rng.between(0.86, 1.14)
  const swellA = rng.between(0.9, 1.12)
  const swellB = rng.between(0.82, 1.05)
  // Curl the flat leaf along an arc so no two lie the same way.
  const warp = (t: number, u: number): Pt => {
    const a = bend * t
    const along = Math.abs(bend) < 0.02 ? t : Math.sin(a) / bend
    const across = Math.abs(bend) < 0.02 ? 0 : (1 - Math.cos(a)) / bend
    return [(along - Math.sin(a) * u) * length, (across + Math.cos(a) * u) * length]
  }
  const m = place(x, y, angle, 1, flip)
  const jitter = (v: number): number => v * (1 + (rng() - 0.5) * 0.12)
  const upper = MARGIN.map(([t, u]) => warp(t, jitter(u) * breadth * swellA))
  const lower = MARGIN.map(([t, u]) => warp(t, -jitter(u) * breadth * swellB))
  const stalk = length * 0.13

  const tint = rng.pick(palette.leaves)
  const outline = new Ink(m).smooth([...upper, ...lower.reverse()], true)
  const weight = clamp(length / 62, 0.35, 0.85)
  sheet.path(outline, { fill: tint, stroke: palette.leafInk, width: weight })
  if (detail === 0) return

  const fine = new Ink(m)
  const veins = new Ink(m)
  const rib = Array.from({ length: 5 }, (_, i) => warp(-0.13 + (i / 4) * 1.1, 0))
  rib[0] = [-stalk, rng.between(-0.03, 0.03) * length]
  fine.swell(rib, weight * 2.3, 0.18, 0.15)
  for (const side of [1, -1] as const) {
    for (const [from, to, out] of VEINS) {
      const k = breadth * (side > 0 ? swellA : swellB)
      const a = warp(from, 0)
      const b = warp(lerp(from, to, 0.55), side * out * k * 0.42)
      const e = warp(to, side * out * k)
      veins.move(a[0], a[1]).quad(b[0], b[1], e[0], e[1])
    }
  }
  sheet.path(veins, { stroke: palette.leafInk, width: weight * 0.72 })
  sheet.path(fine, { fill: palette.leafInk })
  if (detail < 2) return

  const halfWidth = (t: number): number => {
    for (let i = 1; i < MARGIN.length; i += 1) {
      const a = MARGIN[i - 1] as Pt
      const b = MARGIN[i] as Pt
      if (t <= b[0]) return lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1))
    }
    return 0.02
  }
  const hatch = new Ink(m)
  const gap = clamp(1.9 / length, 0.02, 0.06)
  for (let t = 0.1; t < 0.95; t += gap) {
    const reach = halfWidth(t + 0.05) * breadth * swellA * rng.between(0.62, 0.88)
    if (reach < 0.03) continue
    const p = warp(t, 0.012)
    const q = warp(t + reach * 0.75, reach)
    hatch.seg(p[0], p[1], q[0], q[1])
  }
  sheet.path(hatch, { stroke: palette.leafInk, width: weight * 0.42 })
}

export function acorn(
  sheet: Sheet,
  x: number,
  y: number,
  angle: number,
  size: number,
  palette: OakPalette,
): void {
  const m = place(x, y, angle, size)
  const line = clamp(size / 30, 0.35, 0.8)
  const nut = new Ink(m)
    .move(0.3, -0.25)
    .curve(0.62, -0.3, 0.98, -0.2, 1.08, -0.03)
    .line(1.17, 0)
    .line(1.08, 0.03)
    .curve(0.98, 0.2, 0.62, 0.3, 0.3, 0.25)
    .close()
  sheet.path(nut, { fill: palette.acorn, stroke: palette.ink, width: line })
  const shade = new Ink(m, true)
  for (let i = 0; i < 6; i += 1) {
    const v = 0.03 + i * 0.037
    shade.move(0.36, v).curve(0.62, v * 1.16, 0.85, v * 1.02, 1.02 - i * 0.035, v * 0.55)
  }
  sheet.path(shade, { stroke: palette.ink, width: line * 0.5 })
  const cup = new Ink(m)
    .move(0.38, -0.3)
    .curve(0.2, -0.36, 0.02, -0.22, 0, -0.05)
    .line(-0.24, -0.02)
    .line(-0.24, 0.025)
    .line(0, 0.05)
    .curve(0.02, 0.22, 0.2, 0.36, 0.38, 0.3)
    .curve(0.44, 0.12, 0.44, -0.12, 0.38, -0.3)
    .close()
  sheet.path(cup, { fill: palette.wood, stroke: palette.ink, width: line })
  const scales = new Ink(m, true)
  for (let i = 0; i < 5; i += 1) {
    const u = 0.07 + i * 0.066
    const w = 0.13 + Math.sin((i / 4) * 1.5) * 0.15
    const points = 4 + i
    for (let j = 0; j < points; j += 1) {
      const a = lerp(-w, w, j / points)
      const b = lerp(-w, w, (j + 1) / points)
      scales.move(u, a).quad(u + 0.075, (a + b) / 2, u, b)
    }
  }
  sheet.path(scales, { stroke: palette.ink, width: line * 0.6 })
}

export type Limb = {
  points: Pt[]
  widths: number[]
  step: number
  knot?: boolean
  /** How far each end is rounded, as a share of half its width. */
  caps?: readonly [number, number]
}

/** Give a limb the slight unevenness of old wood. */
export function weather(points: Pt[], widths: number[], rng: Random, amount = 1): Limb {
  const normal = normals(points)
  const phase = rng.between(0, 6)
  const length = pathLength(points)
  const waves = length / 85
  return {
    step: 0,
    points: points.map((p, i) => {
      const t = i / (points.length - 1)
      const n = normal[i] as Pt
      const w = widths[i] ?? 0
      const ease = Math.sin(Math.PI * t)
      const off = Math.sin(phase + t * waves * 6.28) * ease * Math.min(w * 0.14, 4, 128 / Math.max(w, 1)) * amount
      return [p[0] + n[0] * off, p[1] + n[1] * off]
    }),
    widths: widths.map((w, i) => {
      const t = i / (widths.length - 1)
      const ease = Math.sin(Math.PI * t)
      return w * (1 + Math.sin(phase * 2 + t * waves * 9) * 0.055 * ease * amount)
    }),
  }
}

/**
 * Draw limbs as one continuous plant. Outlines go down first and the wood is
 * laid over them, so joints close up and no seam shows where a branch leaves.
 */
export function drawLimbs(sheet: Sheet, limbs: readonly Limb[], rng: Random, palette: OakPalette): void {
  for (const limb of limbs) {
    sheet.step = limb.step
    const widest = Math.max(...limb.widths)
    sheet.path(new Ink().limb(limb.points, limb.widths, limb.caps), {
      fill: palette.ink,
      stroke: palette.ink,
      width: clamp(widest / 18, 0.9, 2.5),
    })
  }
  for (const limb of limbs) {
    sheet.step = limb.step
    sheet.path(new Ink().limb(limb.points, limb.widths, limb.caps), { fill: palette.wood })
  }
  for (const limb of limbs) {
    sheet.step = limb.step
    bark(sheet, limb, rng, palette)
  }
}

function bark(sheet: Sheet, limb: Limb, rng: Random, palette: OakPalette): void {
  const { points, widths } = limb
  const normal = normals(points)
  const n = points.length
  const at = (i: number, u: number): Pt => {
    const p = points[i] as Pt
    const q = normal[i] as Pt
    const w = (widths[i] ?? 0) / 2
    return [p[0] + q[0] * w * u, p[1] + q[1] * w * u]
  }
  // Light falls from the upper left, so shade whichever edge faces away.
  const middle = normal[Math.floor(n / 2)] as Pt
  const shade = middle[0] * 0.75 + middle[1] * 0.65 > 0 ? 1 : -1
  const widest = Math.max(...widths)
  const length = pathLength(points)
  const perStep = length / (n - 1)

  const grain = new Ink()
  const lines = Math.round(clamp(widest / 2.5, 1, 34))
  for (let k = 0; k < lines; k += 1) {
    const u = ((k + 0.5) / lines) * 2 - 1
    const dark = (u * shade + 1) / 2
    let i = Math.floor(rng.between(0, 5))
    while (i < n - 2) {
      const run = Math.max(2, Math.round(rng.between(14, 62) / perStep))
      const end = Math.min(n - 1, i + run)
      const local = widths[i] ?? 0
      // Fewer lines survive as the limb narrows, so they never clog together.
      const crowd = (local / lines) * 1.0
      if (rng() < clamp(crowd / 2.1, 0.16, 1) * lerp(0.45, 1, dark)) {
        const wobble = rng.between(-0.045, 0.045)
        const stroke: Pt[] = []
        const pieces = Math.min(5, end - i)
        for (let s = 0; s <= pieces; s += 1) {
          const index = Math.round(lerp(i, end, s / pieces))
          stroke.push(at(index, clamp(u + Math.sin(s * 1.9 + k) * wobble, -0.94, 0.94)))
        }
        grain.swell(stroke, lerp(0.45, 1.25, dark) * clamp(local / 26, 0.6, 1.35), 0.45)
      }
      i = end + Math.max(1, Math.round(rng.between(2, 16) / perStep))
    }
  }
  sheet.path(grain, { fill: palette.ink })

  // Short curved cuts wrap around the shaded edge and give the limb its weight.
  const contour = new Ink()
  const spacing = clamp(widest / 15, 1.5, 2.6)
  const steps = Math.floor(length / spacing)
  for (let s = 1; s < steps; s += 1) {
    const f = (s / steps) * (n - 1)
    const i = Math.min(n - 2, Math.floor(f))
    const width = lerp(widths[i] ?? 0, widths[i + 1] ?? 0, f - i)
    if (width < 2.2) continue
    const p = points[i] as Pt
    const next = points[i + 1] as Pt
    const q = normal[i] as Pt
    const tx = q[1]
    const ty = -q[0]
    const x = lerp(p[0], next[0], f - i)
    const y = lerp(p[1], next[1], f - i)
    const h = width / 2
    const inner = rng.between(0.18, 0.62)
    const edge = (u: number, slide: number): Pt => [
      x + q[0] * h * u * shade + tx * slide,
      y + q[1] * h * u * shade + ty * slide,
    ]
    const a = edge(0.98, 0)
    const b = edge(lerp(0.98, inner, 0.45), width * 0.075)
    const c = edge(inner, width * 0.07)
    contour.move(a[0], a[1]).quad(b[0], b[1], c[0], c[1])
  }
  sheet.path(contour, { stroke: palette.ink, width: clamp(widest / 70, 0.32, 0.6) })

  if (limb.knot) knots(sheet, limb, rng, palette, at)
}

function knots(
  sheet: Sheet,
  limb: Limb,
  rng: Random,
  palette: OakPalette,
  at: (i: number, u: number) => Pt,
): void {
  const n = limb.points.length
  const i = Math.round(n * 0.52)
  const centre = at(i, rng.between(-0.34, -0.1))
  const size = (limb.widths[i] ?? 0) * 0.085
  const ink = new Ink(place(centre[0], centre[1], 1.45, size * 1.7, size), true)
  const cover = new Ink(place(centre[0], centre[1], 1.45, size * 1.9, size * 1.2)).circle(0, 0, 1)
  sheet.path(cover, { fill: palette.wood })
  for (const r of [1, 0.74, 0.48]) ink.circle(0, 0, r)
  sheet.path(ink, { stroke: palette.ink, width: 0.6 })
  sheet.path(new Ink(place(centre[0], centre[1], 1.45, size * 0.5, size * 0.26)).circle(0, 0, 1), {
    fill: palette.ink,
  })
}

/** A leafy spray growing from a point. `clear` rejects leaves that would touch lettering. */
export function spray(
  sheet: Sheet,
  rng: Random,
  from: Pt,
  angle: number,
  length: number,
  leafSize: number,
  palette: OakPalette,
  clear: (points: readonly Pt[]) => boolean,
  options: { acorns?: number; detail?: 0 | 1 | 2; leaves?: number } = {},
): boolean {
  const curve = rng.between(-0.5, 0.5)
  const steps = 6
  const twig: Pt[] = [from]
  let a = angle
  for (let i = 0; i < steps; i += 1) {
    const last = twig[i] as Pt
    a += curve / steps
    twig.push([last[0] + (Math.cos(a) * length) / steps, last[1] + (Math.sin(a) * length) / steps])
  }
  const count = options.leaves ?? Math.max(3, Math.round(length / (leafSize * 0.4)))
  const leaves: Array<[Pt, number, number]> = []
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 1 : lerp(0.3, 1, i / (count - 1))
    const index = Math.min(steps, Math.round(t * steps))
    const at = twig[index] as Pt
    const last = i === count - 1
    const spread = last ? rng.between(-0.2, 0.2) : (i % 2 === 0 ? 1 : -1) * rng.between(0.65, 1.15)
    const size = leafSize * rng.between(0.78, 1.1) * (last ? 1.05 : 1)
    const direction = a + spread
    const reach = (k: number, side: number): Pt => [
      at[0] + Math.cos(direction) * size * k - Math.sin(direction) * size * side,
      at[1] + Math.sin(direction) * size * k + Math.cos(direction) * size * side,
    ]
    const probes = [reach(0.35, 0.24), reach(0.35, -0.24), reach(0.75, 0.28), reach(0.75, -0.28), reach(1.12, 0), reach(0.6, 0)]
    if (clear(probes)) leaves.push([at, direction, size])
  }
  if (leaves.length < 2) return false
  // The stem stops at its last leaf, and never runs beneath a name.
  const end = Math.max(...leaves.map(([at]) => twig.indexOf(at)))
  const stalk = twig.slice(0, Math.max(2, end + 1))
  if (!clear(stalk.slice(1))) return false
  sheet.path(new Ink().swell(stalk, clamp(leafSize / 15, 1, 2.6), 0.1, 0.35), { fill: palette.ink })
  // Draw outside leaves first so the spray overlaps towards its tip.
  for (const [at, direction, size] of leaves) {
    oakLeaf(sheet, rng, at[0], at[1], direction, size, palette, options.detail ?? 2)
  }
  for (let i = 0; i < (options.acorns ?? 0); i += 1) {
    const at = twig[2 + i] as Pt
    const direction = a + (i % 2 === 0 ? -1 : 1) * rng.between(1.2, 1.7)
    const size = leafSize * 0.46
    const tip: Pt = [at[0] + Math.cos(direction) * size * 1.5, at[1] + Math.sin(direction) * size * 1.5]
    if (clear([tip, at])) {
      acorn(
        sheet,
        at[0] + Math.cos(direction) * size * 0.25,
        at[1] + Math.sin(direction) * size * 0.25,
        direction,
        size,
        palette,
      )
    }
  }
  return true
}

/** Compose a transform onto an existing placement. Used by corner ornaments. */
export function within(outer: Matrix, x: number, y: number, angle: number, scale = 1): Matrix {
  return multiply(outer, place(x, y, angle, scale))
}
