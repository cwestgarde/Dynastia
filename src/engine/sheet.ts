import { Ink, multiply, place } from './geometry.ts'
import type { PedigreeWarning } from './model.ts'
import {
  drawGlyph,
  hasUnverifiedShaping,
  outlineLine,
  type ShapedLine,
  type TextStyle,
  type Typesetter,
} from './type.ts'

export type PathCommand = {
  type: 'path'
  ink: Ink
  fill?: string
  stroke?: string
  strokeWidth?: number
  /** Which generation this belongs to, for the gradual reveal on screen. */
  step: number
}

export type TextCommand = {
  type: 'text'
  /** Outlines of the lettering. Both renderers draw exactly these. */
  ink: Ink
  fill: string
  /** The words, kept for search and screen readers. */
  text: string
  x: number
  y: number
  width: number
  size: number
  angle: number
  step: number
}

export type SceneCommand = PathCommand | TextCommand

export type Box = { x: number; y: number; width: number; height: number }

export function overlaps(a: Box, b: Box, gap = 0): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  )
}

export type NameParts = { given: string; surname: string }

/** How a person is lettered at one generation. */
export type LabelStyle = {
  given: TextStyle
  surname: TextStyle
  dates: TextStyle
  /** `stack` prefers given name above surname; `line` prefers a single line. */
  prefer: 'stack' | 'line'
}

type Run = { text: string; style: TextStyle }

export type FittedLabel = {
  lines: Array<{ runs: Array<{ line: ShapedLine; style: TextStyle; x: number }>; width: number; size: number }>
  dates: Array<{ line: ShapedLine; style: TextStyle }>
  width: number
  height: number
  nameSize: number
}

/** Smallest size considered comfortable on a wall, and the absolute limit. */
export const NAME_FLOOR = 10
export const DATE_FLOOR = 9
const HARD_FLOOR = 5
const LEADING = 1.08

function splitLines(words: string[]): string[][] {
  // Every way of breaking a short list of words across up to three lines.
  const out: string[][] = [[words.join(' ')]]
  for (let i = 1; i < words.length; i += 1) {
    out.push([words.slice(0, i).join(' '), words.slice(i).join(' ')])
    for (let j = i + 1; j < words.length; j += 1) {
      out.push([
        words.slice(0, i).join(' '),
        words.slice(i, j).join(' '),
        words.slice(j).join(' '),
      ])
    }
  }
  return out
}

function hyphenBreaks(word: string): string[][] {
  const at = word.indexOf('-')
  return at > 0 && at < word.length - 1
    ? [[word], [word.slice(0, at + 1), word.slice(at + 1)]]
    : [[word]]
}

/** Collects drawing commands and sets type. One sheet becomes one poster. */
export class Sheet {
  commands: SceneCommand[] = []
  warnings: PedigreeWarning[] = []
  step = 0
  readonly type: Typesetter

  constructor(type: Typesetter) {
    this.type = type
  }

  path(
    ink: Ink,
    paint: { fill?: string; stroke?: string; width?: number },
  ): void {
    if (ink.empty) return
    this.commands.push({
      type: 'path',
      ink,
      step: this.step,
      ...(paint.fill ? { fill: paint.fill } : {}),
      ...(paint.stroke ? { stroke: paint.stroke, strokeWidth: paint.width ?? 1 } : {}),
    })
  }

  private check(line: ShapedLine, where: string): void {
    if (line.missing.length > 0) {
      this.warn(where, 'missing-glyph', `“${line.text}” uses letters this design cannot print: ${line.missing.join(' ')}`)
    }
    if (hasUnverifiedShaping(line.text)) {
      this.warn(where, 'unverified-shaping', `“${line.text}” uses a script we have not yet proofed. Please check it closely.`)
    }
  }

  warn(path: string, code: PedigreeWarning['code'], message: string): void {
    if (!this.warnings.some((w) => w.path === path && w.code === code)) {
      this.warnings.push({ path, code, message })
    }
  }

  private put(line: ShapedLine, fill: string, x: number, y: number, angle = 0): void {
    if (!line.text.trim()) return
    this.commands.push({
      type: 'text',
      ink: outlineLine(line, x, y, angle),
      fill,
      text: line.text,
      x,
      y,
      width: line.width,
      size: line.size,
      angle,
      step: this.step,
    })
  }

  text(
    value: string,
    style: TextStyle,
    x: number,
    y: number,
    align: 'start' | 'middle' | 'end' = 'middle',
    where = 'title',
  ): number {
    const line = this.type.shape(value, style)
    this.check(line, where)
    const shift = align === 'middle' ? line.width / 2 : align === 'end' ? line.width : 0
    this.put(line, style.fill, x - shift, y)
    return line.width
  }

  /** Shrink a heading until it fits, wrapping to two lines before it gets small. */
  heading(
    value: string,
    style: TextStyle,
    maxWidth: number,
    maxLines: 1 | 2 = 2,
  ): { lines: string[]; style: TextStyle; width: number } {
    const text = value.trim().replace(/\s+/g, ' ')
    const words = text.split(' ')
    const options = splitLines(words.length > 12 ? [text] : words).filter(
      (lines) => lines.length <= maxLines,
    )
    for (let size = style.size; size > HARD_FLOOR; size *= 0.97) {
      const attempt = { ...style, size }
      let best: { lines: string[]; width: number } | null = null
      for (const lines of options) {
        // A heading stays on one line unless that would make it noticeably small.
        if (lines.length > 1 && size > style.size * 0.72) continue
        const width = Math.max(...lines.map((l) => this.type.shape(l, attempt).width))
        if (width <= maxWidth && (!best || width < best.width)) best = { lines, width }
      }
      if (best) return { ...best, style: attempt }
    }
    this.warn('title', 'overflow', 'The title is too long to print comfortably. Please shorten it.')
    const style2 = { ...style, size: HARD_FLOOR }
    return { lines: [text], style: style2, width: this.type.shape(text, style2).width }
  }

  /** Lettering set around a circle. Positive `sweep` reads clockwise. */
  arcText(
    value: string,
    style: TextStyle,
    cx: number,
    cy: number,
    radius: number,
    angle: number,
    flip = false,
    where = 'title',
  ): void {
    const line = this.type.shape(value, style)
    if (!line.text.trim()) return
    this.check(line, where)
    const direction = flip ? -1 : 1
    const start = angle - (direction * line.width) / 2 / radius
    const ink = new Ink(undefined, true)
    for (const glyph of line.glyphs) {
      // Rotate each letter about its own centre so spacing stays even.
      const half = (glyph.advance * line.scale) / 2
      const a = start + (direction * (glyph.x * line.scale + half)) / radius
      const turn = a + (direction * Math.PI) / 2
      const at = place(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, turn)
      drawGlyph(ink, glyph, line.scale, multiply(at, place(-half, -glyph.y * line.scale)))
    }
    const x = cx + Math.cos(start) * radius
    const y = cy + Math.sin(start) * radius
    this.commands.push({
      type: 'text',
      ink,
      fill: style.fill,
      text: line.text,
      x,
      y,
      width: line.width,
      size: line.size,
      angle: angle + (direction * Math.PI) / 2,
      step: this.step,
    })
  }

  /** Find the largest setting of a name and its dates that fits the space. */
  fit(
    where: string,
    name: NameParts,
    dates: string,
    style: LabelStyle,
    maxWidth: number,
    maxHeight: number,
    maxLines = 3,
  ): FittedLabel {
    const given = name.given.trim()
    const surname = name.surname.trim()
    const givenWords = given.split(/\s+/).filter(Boolean)
    const surnameWords = surname.split(/\s+/).filter(Boolean)

    const layouts: Run[][][] = []
    const single: Run[][] = [
      [
        ...(given ? [{ text: surname ? `${given} ` : given, style: style.given }] : []),
        ...(surname ? [{ text: surname, style: style.surname }] : []),
      ],
    ]
    const stacked: Run[][][] = []
    const givenOptions = given ? splitLines(givenWords.slice(0, 7)) : [[]]
    const surnameOptions = surname
      ? surnameWords.length > 1
        ? splitLines(surnameWords.slice(0, 6))
        : hyphenBreaks(surname)
      : [[]]
    if (givenWords.length > 7 && givenOptions[0]) {
      givenOptions.splice(0, givenOptions.length, [given])
    }
    for (const g of givenOptions) {
      for (const s of surnameOptions) {
        const lines = [
          ...g.map((text) => [{ text, style: style.given }]),
          ...s.map((text) => [{ text, style: style.surname }]),
        ]
        if (lines.length > 0 && lines.length <= maxLines) stacked.push(lines)
      }
    }
    stacked.sort((a, b) => a.length - b.length)
    if (style.prefer === 'line') layouts.push(single, ...stacked)
    else layouts.push(...stacked, single)

    const base = style.given.size
    let result: FittedLabel | null = null
    for (let size = base; size >= HARD_FLOOR; size -= 0.25) {
      const factor = size / base
      // Extra lines are only worth it once the preferred setting gets small.
      const allowed = layouts.filter(
        (lines) => lines.length <= 2 || factor <= 0.9 || size <= NAME_FLOOR + 1,
      )
      for (const lines of allowed.length > 0 ? allowed : layouts) {
        const fitted = this.measure(lines, dates, style, factor, maxWidth)
        if (fitted.width <= maxWidth && fitted.height <= maxHeight) {
          result = fitted
          break
        }
      }
      if (result) break
    }
    if (!result) {
      const fallback = layouts[0] ?? single
      result = this.measure(fallback, dates, style, HARD_FLOOR / base, maxWidth)
      this.warn(where, 'overflow', `“${[given, surname].join(' ').trim()}” is too long for its place. Please shorten it.`)
    } else if (result.nameSize < NAME_FLOOR) {
      this.warn(where, 'overflow', `“${[given, surname].join(' ').trim()}” will print very small. A shorter form may read better.`)
    }
    for (const line of result.lines) for (const run of line.runs) this.check(run.line, where)
    for (const date of result.dates) this.check(date.line, where)
    return result
  }

  private measure(
    lines: Run[][],
    dates: string,
    style: LabelStyle,
    factor: number,
    maxWidth: number,
  ): FittedLabel {
    let height = 0
    const set = lines.map((runs) => {
      let x = 0
      const size = Math.max(...runs.map((run) => run.style.size)) * factor
      const shaped = runs.map((run) => {
        const scaled = { ...run.style, size: run.style.size * factor }
        const line = this.type.shape(run.text, scaled)
        const placed = { line, style: scaled, x }
        x += line.width
        return placed
      })
      height += size * LEADING
      return { runs: shaped, width: x, size }
    })
    const dateLines: FittedLabel['dates'] = []
    if (dates) {
      const dateSize = Math.max(Math.min(style.dates.size, DATE_FLOOR), style.dates.size * Math.sqrt(factor))
      let scaled = { ...style.dates, size: dateSize }
      let parts = [dates]
      if (this.type.shape(dates, scaled).width > maxWidth) {
        const split = dates.split(' – ')
        if (split.length === 2) parts = [`${split[0]} –`, split[1] as string]
        while (
          scaled.size > HARD_FLOOR &&
          Math.max(...parts.map((p) => this.type.shape(p, scaled).width)) > maxWidth
        ) {
          scaled = { ...scaled, size: scaled.size - 0.25 }
        }
      }
      for (const part of parts) {
        dateLines.push({ line: this.type.shape(part, scaled), style: scaled })
        height += scaled.size * 1.22
      }
    }
    return {
      lines: set,
      dates: dateLines,
      width: Math.max(0, ...set.map((l) => l.width), ...dateLines.map((d) => d.line.width)),
      height,
      nameSize: style.given.size * factor,
    }
  }

  /** Draw a fitted label centred vertically on y. Returns the box it occupies. */
  label(
    fitted: FittedLabel,
    x: number,
    y: number,
    align: 'start' | 'middle' | 'end' = 'middle',
  ): Box {
    const left = (width: number): number =>
      align === 'middle' ? x - width / 2 : align === 'end' ? x - width : x
    let cursor = y - fitted.height / 2
    for (const line of fitted.lines) {
      const baseline = cursor + line.size * 0.82
      for (const run of line.runs) {
        this.put(run.line, run.style.fill, left(line.width) + run.x, baseline)
      }
      cursor += line.size * LEADING
    }
    for (const date of fitted.dates) {
      this.put(date.line, date.style.fill, left(date.line.width), cursor + date.style.size * 0.94)
      cursor += date.style.size * 1.22
    }
    return { x: left(fitted.width), y: y - fitted.height / 2, width: fitted.width, height: fitted.height }
  }
}
