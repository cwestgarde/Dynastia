import { clamp, type Pt } from '../geometry.ts'
import { overlaps, type Box, type FittedLabel, type LabelStyle } from '../sheet.ts'
import type { TreeNode } from '../tree.ts'
import type { Canvas } from './context.ts'

/** Something lettering must not touch: a point with a radius. */
export type Obstacle = readonly [x: number, y: number, radius: number]

export type Seat = { centre: Pt; box: Box; fitted: FittedLabel }

type SeekOptions = {
  from: Pt
  /** Preferred direction from the anchor to the name. */
  out: Pt
  style: LabelStyle
  maxWidth: number
  maxHeight: number
  maxLines?: number
  /** Clear space between the name and any drawn line. */
  gap: number
  /** Furthest the name may drift from its anchor. */
  reach: number
  slides: readonly number[]
  bounds: Box
  /** Extra test for shapes a rectangle cannot describe. */
  within?: (box: Box) => boolean
}

/**
 * Finds the nearest clear space for a name. When nothing is free it gives up a
 * little size and looks again, so a long name shrinks before it ever collides.
 */
export class Seats {
  readonly boxes: Box[] = []
  readonly obstacles: Obstacle[]
  private c: Canvas

  constructor(c: Canvas, obstacles: Obstacle[] = []) {
    this.c = c
    this.obstacles = obstacles
  }

  clear(points: readonly Pt[], gap: number): boolean {
    return points.every(([x, y]) =>
      this.boxes.every(
        (b) => x < b.x - gap || x > b.x + b.width + gap || y < b.y - gap || y > b.y + b.height + gap,
      ),
    )
  }

  seek(node: TreeNode, o: SeekOptions): Seat {
    const { sheet, unit: u } = this.c
    const boxAt = (centre: Pt, fitted: FittedLabel): Box => ({
      x: centre[0] - fitted.width / 2,
      y: centre[1] - fitted.height / 2,
      width: fitted.width,
      height: fitted.height,
    })
    let best: (Seat & { cost: number }) | null = null
    for (let squeeze = 1; squeeze > 0.28 && !best; squeeze *= 0.93) {
      const fitted = sheet.fit(node.path, node.name, node.dates, o.style, o.maxWidth * squeeze, o.maxHeight * squeeze, o.maxLines)
      const half = Math.abs(o.out[0]) * (fitted.width / 2) + Math.abs(o.out[1]) * (fitted.height / 2)
      for (let d = 0; d <= o.reach; d += 4 * u) {
        for (const slide of o.slides) {
          const cost = d + Math.abs(slide) * u * 0.8
          if (best && cost >= best.cost) continue
          const centre: Pt = [
            o.from[0] + o.out[0] * (half + d) - o.out[1] * slide * u,
            o.from[1] + o.out[1] * (half + d) + o.out[0] * slide * u,
          ]
          const box = boxAt(centre, fitted)
          const b = o.bounds
          if (box.x < b.x || box.y < b.y || box.x + box.width > b.x + b.width || box.y + box.height > b.y + b.height) continue
          if (o.within && !o.within(box)) continue
          if (this.boxes.some((other) => overlaps(other, box, 9 * u))) continue
          const blocked = this.obstacles.some(([x, y, r]) => {
            const nx = clamp(x, box.x, box.x + box.width)
            const ny = clamp(y, box.y, box.y + box.height)
            return Math.hypot(x - nx, y - ny) < r + o.gap
          })
          if (!blocked) best = { centre, box, fitted, cost }
        }
      }
    }
    if (!best) {
      sheet.warn(node.path, 'overflow', `“${[node.name.given, node.name.surname].join(' ').trim()}” could not be given enough room in this design.`)
      const fitted = sheet.fit(node.path, node.name, node.dates, o.style, 64 * u, 46 * u, o.maxLines)
      const centre: Pt = [o.from[0] + o.out[0] * 40 * u, o.from[1] + o.out[1] * 40 * u]
      best = { centre, fitted, box: boxAt(centre, fitted), cost: 0 }
    }
    this.boxes.push(best.box)
    return best
  }
}
