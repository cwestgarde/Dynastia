/** Vector drawing primitives. Coordinates are PDF points, y grows downwards. */

export type Pt = readonly [number, number]
export type Matrix = readonly [number, number, number, number, number, number]

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

/** Place a local coordinate system: scale, then rotate, then move. */
export function place(x: number, y: number, angle = 0, sx = 1, sy = sx): Matrix {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [cos * sx, sin * sx, -sin * sy, cos * sy, x, y]
}

export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

export function apply(m: Matrix, x: number, y: number): Pt {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}

/** Deterministic noise, so the same family always yields the same artwork. */
export type Random = {
  (): number
  between: (low: number, high: number) => number
  sign: () => 1 | -1
  pick: <T>(items: readonly T[]) => T
}

export function seeded(seed: number): Random {
  let state = seed >>> 0
  const next = (() => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }) as Random
  next.between = (low, high) => low + (high - low) * next()
  next.sign = () => (next() < 0.5 ? -1 : 1)
  next.pick = <T,>(items: readonly T[]) => items[Math.floor(next() * items.length)] as T
  return next
}

export const TAU = Math.PI * 2
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value))
export const polar = (cx: number, cy: number, r: number, angle: number, ry = r): Pt => [
  cx + Math.cos(angle) * r,
  cy + Math.sin(angle) * ry,
]

export function bezier(a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt {
  const u = 1 - t
  const w0 = u * u * u
  const w1 = 3 * u * u * t
  const w2 = 3 * u * t * t
  const w3 = t * t * t
  return [
    a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3,
    a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3,
  ]
}

export function sampleBezier(a: Pt, b: Pt, c: Pt, d: Pt, steps: number): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i) => bezier(a, b, c, d, i / steps))
}

/** Evaluate a Catmull-Rom curve through the points at even parameter steps. */
export function sampleSpline(points: readonly Pt[], stepsPerSpan: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const p1 = points[i] as Pt
    const p2 = points[i + 1] as Pt
    const p0 = points[i - 1] ?? p1
    const p3 = points[i + 2] ?? p2
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    for (let s = i === 0 ? 0 : 1; s <= stepsPerSpan; s += 1) {
      out.push(bezier(p1, c1, c2, p2, s / stepsPerSpan))
    }
  }
  return out
}

export function normals(points: readonly Pt[]): Pt[] {
  return points.map((_, i) => {
    const a = points[Math.max(0, i - 1)] as Pt
    const b = points[Math.min(points.length - 1, i + 1)] as Pt
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const length = Math.hypot(dx, dy) || 1
    return [-dy / length, dx / length]
  })
}

export function pathLength(points: readonly Pt[]): number {
  let total = 0
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1] as Pt
    const b = points[i] as Pt
    total += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return total
}

export function mix(from: string, to: string, t: number): string {
  const channel = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16)
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(lerp(channel(from, at), channel(to, at), t))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

const MOVE = 0
const LINE = 1
const CURVE = 2
const CLOSE = 3

const trim = (value: number): string => {
  const text = String(value)
  if (text.startsWith('0.')) return text.slice(1)
  if (text.startsWith('-0.')) return `-${text.slice(2)}`
  return text
}

/**
 * Accumulates an outline in sheet coordinates, applying a transform as it
 * goes. Kept as numbers so each renderer can write its own compact form.
 */
export class Ink {
  private codes: number[] = []
  private values: number[] = []
  private x = 0
  private y = 0
  m: Matrix
  /** Lettering and hairlines keep two decimals; large shapes need only one. */
  private grain: number

  constructor(m: Matrix = IDENTITY, fine = false) {
    this.m = m
    this.grain = fine ? 100 : 10
  }

  get empty(): boolean {
    return this.codes.length === 0
  }

  private put(x: number, y: number): void {
    const [px, py] = apply(this.m, x, y)
    this.values.push(px, py)
  }

  move(x: number, y: number): this {
    this.codes.push(MOVE)
    this.put(x, y)
    this.x = x
    this.y = y
    return this
  }

  line(x: number, y: number): this {
    this.codes.push(LINE)
    this.put(x, y)
    this.x = x
    this.y = y
    return this
  }

  curve(x1: number, y1: number, x2: number, y2: number, x: number, y: number): this {
    this.codes.push(CURVE)
    this.put(x1, y1)
    this.put(x2, y2)
    this.put(x, y)
    this.x = x
    this.y = y
    return this
  }

  quad(x1: number, y1: number, x: number, y: number): this {
    return this.curve(
      lerp(this.x, x1, 2 / 3), lerp(this.y, y1, 2 / 3),
      lerp(x, x1, 2 / 3), lerp(y, y1, 2 / 3),
      x, y,
    )
  }

  close(): this {
    this.codes.push(CLOSE)
    return this
  }

  /** Relative SVG path data. Rounding is carried forward so it never drifts. */
  toSvg(): string {
    const g = this.grain
    const out: string[] = []
    let at = 0
    let cx = 0
    let cy = 0
    let sx = 0
    let sy = 0
    const snap = (i: number): number => Math.round((this.values[i] as number) * g)
    const pair = (i: number): string => {
      const dx = trim((snap(i) - cx) / g)
      const dy = trim((snap(i + 1) - cy) / g)
      return dy.startsWith('-') ? `${dx}${dy}` : `${dx} ${dy}`
    }
    const join = (a: string, b: string): string => (b.startsWith('-') ? a + b : `${a} ${b}`)
    for (const code of this.codes) {
      if (code === CLOSE) {
        out.push('z')
        cx = sx
        cy = sy
        continue
      }
      if (code === CURVE) {
        out.push(`c${join(join(pair(at), pair(at + 2)), pair(at + 4))}`)
        at += 4
      } else {
        out.push(`${code === MOVE ? (out.length === 0 ? 'M' : 'm') : 'l'}${pair(at)}`)
      }
      cx = snap(at)
      cy = snap(at + 1)
      at += 2
      if (code === MOVE) {
        sx = cx
        sy = cy
      }
    }
    return out.join('')
  }

  /** PDF path operators, with the y axis turned the right way up. */
  toPdf(height: number): string {
    const g = this.grain
    const out: string[] = []
    let at = 0
    const pair = (i: number): string =>
      `${Math.round((this.values[i] as number) * g) / g} ${Math.round((height - (this.values[i + 1] as number)) * g) / g}`
    for (const code of this.codes) {
      if (code === CLOSE) out.push('h')
      else if (code === CURVE) {
        out.push(`${pair(at)} ${pair(at + 2)} ${pair(at + 4)} c`)
        at += 6
      } else {
        out.push(`${pair(at)} ${code === MOVE ? 'm' : 'l'}`)
        at += 2
      }
    }
    return out.join('\n')
  }

  /** Largest extent of the control points. Used to prove nothing is clipped. */
  bounds(): { x: number; y: number; width: number; height: number } {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < this.values.length; i += 2) {
      const x = this.values[i] as number
      const y = this.values[i + 1] as number
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
  }

  seg(x1: number, y1: number, x2: number, y2: number): this {
    return this.move(x1, y1).line(x2, y2)
  }

  rect(x: number, y: number, w: number, h: number): this {
    return this.move(x, y).line(x + w, y).line(x + w, y + h).line(x, y + h).close()
  }

  poly(points: readonly Pt[], closed = false): this {
    points.forEach((p, i) => (i === 0 ? this.move(p[0], p[1]) : this.line(p[0], p[1])))
    return closed ? this.close() : this
  }

  /** Smooth curve through every point. */
  smooth(points: readonly Pt[], closed = false): this {
    const n = points.length
    if (n < 2) return this
    const get = (i: number): Pt =>
      (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]) as Pt
    const first = get(0)
    this.move(first[0], first[1])
    const spans = closed ? n : n - 1
    for (let i = 0; i < spans; i += 1) {
      const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)]
      this.curve(
        p1[0] + (p2[0] - p0[0]) / 6,
        p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6,
        p2[1] - (p3[1] - p1[1]) / 6,
        p2[0],
        p2[1],
      )
    }
    return closed ? this.close() : this
  }

  circle(cx: number, cy: number, r: number, ry = r): this {
    const k = 0.5522847498
    return this.move(cx + r, cy)
      .curve(cx + r, cy + ry * k, cx + r * k, cy + ry, cx, cy + ry)
      .curve(cx - r * k, cy + ry, cx - r, cy + ry * k, cx - r, cy)
      .curve(cx - r, cy - ry * k, cx - r * k, cy - ry, cx, cy - ry)
      .curve(cx + r * k, cy - ry, cx + r, cy - ry * k, cx + r, cy)
      .close()
  }

  /** Circular arc drawn as Bézier segments, so it survives every renderer. */
  arc(cx: number, cy: number, r: number, from: number, to: number, join = false): this {
    const pieces = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 4)))
    const step = (to - from) / pieces
    const k = (4 / 3) * Math.tan(step / 4)
    const start = polar(cx, cy, r, from)
    if (join) this.line(start[0], start[1])
    else this.move(start[0], start[1])
    for (let i = 0; i < pieces; i += 1) {
      const a = from + step * i
      const b = a + step
      this.curve(
        cx + r * (Math.cos(a) - k * Math.sin(a)),
        cy + r * (Math.sin(a) + k * Math.cos(a)),
        cx + r * (Math.cos(b) + k * Math.sin(b)),
        cy + r * (Math.sin(b) - k * Math.cos(b)),
        cx + r * Math.cos(b),
        cy + r * Math.sin(b),
      )
    }
    return this
  }

  /**
   * An engraver's stroke: a filled sliver that swells in the middle and dies
   * away at the ends. `bias` moves the widest point along the stroke.
   */
  swell(points: readonly Pt[], width: number, bias = 0.5, blunt = 0): this {
    const normal = normals(points)
    const last = points.length - 1
    const half = (i: number): number => {
      const t = i / last
      const s = t < bias ? t / bias : (1 - t) / (1 - bias)
      return (width / 2) * (blunt + (1 - blunt) * Math.sin((clamp(s, 0, 1) * Math.PI) / 2))
    }
    const side = (sign: 1 | -1): Pt[] =>
      points.map((p, i) => {
        const n = normal[i] as Pt
        return [p[0] + n[0] * half(i) * sign, p[1] + n[1] * half(i) * sign]
      })
    return this.smooth([...side(1), ...side(-1).reverse()], true)
  }

  /** A tapering limb outline following the points. */
  limb(points: readonly Pt[], widths: readonly number[], caps: readonly [number, number] = [1, 1]): this {
    const normal = normals(points)
    const side = (sign: 1 | -1): Pt[] =>
      points.map((p, i) => {
        const n = normal[i] as Pt
        const w = (widths[i] ?? 0) / 2
        return [p[0] + n[0] * w * sign, p[1] + n[1] * w * sign]
      })
    // Rounded ends. Square ones would leave gaps where limbs meet.
    const cap = (index: number, sign: 1 | -1): Pt[] => {
      const p = points[index] as Pt
      const n = normal[index] as Pt
      const r = (widths[index] ?? 0) / 2
      const depth = caps[index === 0 ? 0 : 1]
      if (r < 1.5 || depth === 0) return []
      return [0.25, 0.5, 0.75].map((t): Pt => {
        const a = Math.PI * t
        const across = Math.cos(a) * sign
        const along = Math.sin(a) * sign * depth
        return [p[0] + (n[0] * across + n[1] * along) * r, p[1] + (n[1] * across - n[0] * along) * r]
      })
    }
    return this.smooth([...side(1), ...cap(points.length - 1, 1), ...side(-1).reverse(), ...cap(0, -1)], true)
  }
}
