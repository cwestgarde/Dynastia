import { Ink, seeded, type Random } from '../geometry.ts'
import { SAFE_MARGIN_PT, type Paper } from '../paper.ts'
import type { Box, LabelStyle, Sheet } from '../sheet.ts'
import type { Colourway, Setting, TypeSystem } from '../themes.ts'
import type { FamilyTree, TreeNode } from '../tree.ts'
import type { TextStyle } from '../type.ts'

export type PlacedLabel = {
  path: string
  box: Box
  /** Lettering on a curve has an outline that a plain box would overstate. */
  curved?: boolean
}

export class Canvas {
  readonly sheet: Sheet
  readonly tree: FamilyTree
  readonly paper: Paper
  readonly colours: Colourway
  readonly type: TypeSystem
  readonly title: string
  readonly dedication: string
  readonly nameScale: number
  readonly rng: Random = seeded(20260417)
  readonly labels: PlacedLabel[] = []
  /** Everything is designed at 24 × 18 in and scaled to other papers. */
  readonly unit: number

  constructor(input: {
    sheet: Sheet
    tree: FamilyTree
    paper: Paper
    colours: Colourway
    type: TypeSystem
    title: string
    dedication: string
    nameScale: number
  }) {
    this.sheet = input.sheet
    this.tree = input.tree
    this.paper = input.paper
    this.colours = input.colours
    this.type = input.type
    this.title = input.title
    this.dedication = input.dedication
    this.nameScale = input.nameScale
    this.unit = Math.min(input.paper.width / 1728, input.paper.height / 1296)
  }

  get width(): number {
    return this.paper.width
  }

  get height(): number {
    return this.paper.height
  }

  /** Outer edge for anything that must survive trimming and the frame. */
  get edge(): number {
    return SAFE_MARGIN_PT + 10
  }

  style(setting: Setting, size: number, fill: string): TextStyle {
    return {
      face: setting.face,
      size: size * (setting.scale ?? 1),
      fill,
      ...(setting.tracking !== undefined ? { tracking: setting.tracking } : {}),
      ...(setting.caps ? { caps: true } : {}),
      ...(setting.smallCaps ? { smallCaps: true } : {}),
    }
  }

  labelStyle(
    size: number,
    dateSize: number,
    options: {
      focal?: boolean
      prefer?: LabelStyle['prefer']
      ink?: string
      surnameInk?: string
      soft?: string
    } = {},
  ): LabelStyle {
    const s = this.unit * this.nameScale
    const ink = options.ink ?? this.colours.ink
    const given = options.focal ? this.type.focal : this.type.given
    const surname = options.focal ? this.type.focal : this.type.surname
    return {
      given: this.style(given, size * s, ink),
      surname: this.style(surname, size * s, options.surnameInk ?? ink),
      dates: this.style(this.type.dates, Math.max(9.5, dateSize * s), options.soft ?? this.colours.soft),
      prefer: options.prefer ?? 'stack',
    }
  }

  /** Fit and draw a person in one call. */
  person(
    node: TreeNode,
    style: LabelStyle,
    x: number,
    y: number,
    maxWidth: number,
    maxHeight: number,
    align: 'start' | 'middle' | 'end' = 'middle',
  ): Box {
    this.sheet.step = node.generation + 1
    const fitted = this.sheet.fit(node.path, node.name, node.dates, style, maxWidth, maxHeight)
    const box = this.sheet.label(fitted, x, y, align)
    this.labels.push({ path: node.path, box })
    return box
  }
}

/** Lay the paper, then any panel the design sits on. */
export function ground(c: Canvas, fill = c.colours.paper): void {
  c.sheet.step = 0
  c.sheet.path(new Ink().rect(0, 0, c.width, c.height), { fill })
}
