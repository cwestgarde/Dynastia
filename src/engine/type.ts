import fontkit from '@cantoo/fontkit'
import type { Font } from '@cantoo/fontkit'
import { Ink, multiply, place, type Matrix } from './geometry.ts'

/** Every typeface the artwork can use. File names live in `public/fonts`. */
export const FACES = {
  cormorant: 'CormorantGaramond-Medium',
  cormorantBold: 'CormorantGaramond-SemiBold',
  cormorantItalic: 'CormorantGaramond-MediumItalic',
  garamond: 'EBGaramond-Regular',
  garamondBold: 'EBGaramond-SemiBold',
  garamondItalic: 'EBGaramond-Italic',
  uncial: 'UncialAntiqua-Regular',
  cinzel: 'Cinzel-Medium',
  fell: 'IMFellEnglish-Regular',
  fellItalic: 'IMFellEnglish-Italic',
  caslon: 'LibreCaslonText-Regular',
  caslonItalic: 'LibreCaslonText-Italic',
  caslonDisplay: 'LibreCaslonDisplay-Regular',
  marcellus: 'Marcellus-Regular',
  jostLight: 'Jost-Light',
  jost: 'Jost-Regular',
} as const

export type FaceId = keyof typeof FACES

/** Covers Latin, Greek and Cyrillic; used when a display face lacks a letter. */
export const FALLBACK_FACE: FaceId = 'garamond'

export type FontLibrary = ReadonlyMap<FaceId, Font>

export type TextStyle = {
  face: FaceId
  size: number
  fill: string
  /** Extra letter spacing as a fraction of the type size. */
  tracking?: number
  smallCaps?: boolean
  caps?: boolean
}

export function parseFont(bytes: Uint8Array): Font {
  const font = fontkit.create(bytes)
  if ('fonts' in font) throw new Error('Font collections are not supported')
  return font
}

const UNVERIFIED_SCRIPT =
  /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0FFF\u1000-\u109F\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/

export function hasUnverifiedShaping(text: string): boolean {
  return UNVERIFIED_SCRIPT.test(text)
}

export function missingGlyphs(font: Font, text: string): string[] {
  const missing = new Set<string>()
  for (const char of text) {
    if (/\s/.test(char)) continue
    if (!font.hasGlyphForCodePoint(char.codePointAt(0) as number)) missing.add(char)
  }
  return [...missing]
}

export type ShapedGlyph = {
  commands: Array<{ command: string; args: number[] }>
  x: number
  y: number
  advance: number
}

export type ShapedLine = {
  text: string
  width: number
  size: number
  scale: number
  glyphs: ShapedGlyph[]
  missing: string[]
}

export class Typesetter {
  private library: FontLibrary
  private cache = new Map<string, ShapedLine>()

  constructor(library: FontLibrary) {
    this.library = library
  }

  private font(face: FaceId): Font {
    const font = this.library.get(face) ?? this.library.get(FALLBACK_FACE)
    if (!font) throw new Error(`Typeface ${face} has not been loaded`)
    return font
  }

  /** The face that will really be used, after checking the letters exist. */
  faceFor(face: FaceId, text: string): { font: Font; face: FaceId; missing: string[] } {
    const font = this.font(face)
    const missing = missingGlyphs(font, text)
    if (missing.length === 0) return { font, face, missing }
    const fallback = this.font(FALLBACK_FACE)
    const stillMissing = missingGlyphs(fallback, text)
    return stillMissing.length < missing.length
      ? { font: fallback, face: FALLBACK_FACE, missing: stillMissing }
      : { font, face, missing }
  }

  /** x-height is not reliable across faces, so capitals drive optical centring. */
  capHeight(face: FaceId, size: number): number {
    const font = this.font(face)
    return (font.capHeight / font.unitsPerEm) * size
  }

  shape(raw: string, style: Omit<TextStyle, 'fill'>): ShapedLine {
    const text = style.caps ? raw.toLocaleUpperCase() : raw
    const key = `${style.face}|${style.size}|${style.tracking ?? 0}|${style.smallCaps ? 1 : 0}|${text}`
    const hit = this.cache.get(key)
    if (hit) return hit

    const { font, missing } = this.faceFor(style.face, text)
    const scale = style.size / font.unitsPerEm
    const tracking = (style.tracking ?? 0) * font.unitsPerEm
    const run = font.layout(text, style.smallCaps ? ['smcp'] : undefined)
    const glyphs: ShapedGlyph[] = []
    let cursor = 0
    run.glyphs.forEach((glyph, i) => {
      const position = run.positions?.[i]
      if (!position) return
      const advance = position.xAdvance + tracking
      glyphs.push({
        commands: glyph.path.commands as ShapedGlyph['commands'],
        x: cursor + position.xOffset,
        y: position.yOffset,
        advance,
      })
      cursor += advance
    })
    const line: ShapedLine = {
      text,
      width: Math.max(0, cursor - tracking) * scale,
      size: style.size,
      scale,
      glyphs,
      missing,
    }
    if (this.cache.size > 6000) this.cache.clear()
    this.cache.set(key, line)
    return line
  }
}

export function drawGlyph(ink: Ink, glyph: ShapedGlyph, scale: number, at: Matrix): void {
  const keep = ink.m
  ink.m = multiply(at, [scale, 0, 0, -scale, 0, 0])
  for (const { command, args } of glyph.commands) {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = args
    if (command === 'moveTo') ink.move(a, b)
    else if (command === 'lineTo') ink.line(a, b)
    else if (command === 'quadraticCurveTo') ink.quad(a, b, c, d)
    else if (command === 'bezierCurveTo') ink.curve(a, b, c, d, e, f)
    else if (command === 'closePath') ink.close()
  }
  ink.m = keep
}

/** Outline a shaped line with its left edge on the baseline at x, y. */
export function outlineLine(line: ShapedLine, x: number, y: number, angle = 0): Ink {
  const ink = new Ink(undefined, true)
  const base = place(x, y, angle)
  for (const glyph of line.glyphs) {
    drawGlyph(
      ink,
      glyph,
      line.scale,
      multiply(base, place(glyph.x * line.scale, -glyph.y * line.scale)),
    )
  }
  return ink
}
