import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, test } from 'vitest'
import { renderPoster } from '../src/engine/render.ts'
import { THEME_ORDER } from '../src/engine/themes.ts'
import { livingFamily } from '../src/fixtures/edge-families.ts'
import { SAMPLE } from '../src/fixtures/sample.ts'
import { testFonts, textFont } from './helpers/fonts.ts'

async function inspect(bytes: Uint8Array) {
  const pdf = await getDocument({ data: bytes.slice(), useSystemFonts: true }).promise
  const page = await pdf.getPage(1)
  const { width, height } = page.getViewport({ scale: 1 })
  const content = await page.getTextContent()
  const { fnArray } = await page.getOperatorList()
  const images: number[] = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject]
  return {
    pages: pdf.numPages, width, height,
    text: content.items.map((item) => ('str' in item ? item.str : '')).join(' '),
    pictures: fnArray.filter((op) => images.includes(op)).length,
    info: JSON.stringify((await pdf.getMetadata()).info),
  }
}

describe('print files', () => {
  test.each(THEME_ORDER)('%s is one page of pure vector artwork at true size', async (theme) => {
    const poster = await renderPoster({ ...SAMPLE, theme, generations: 5, paper: '24x18', privacy: 'mask', fonts: testFonts(), textFont: textFont() })
    const found = await inspect(poster.pdf)
    expect(found).toMatchObject({ pages: 1, width: 1728, height: 1296, pictures: 0 })
    expect(found.text).toContain('Margaret')
    expect(found.text).toContain('Séamus')
    expect(found.text).toContain('Lefèvre')
    expect(found.text).not.toContain('Arthur')
    expect(found.info).not.toContain('Ellison')
    expect(poster.pdf.length).toBeLessThan(6_000_000)
  })

  test('hidden details of living people are nowhere in the files', async () => {
    const options = { graph: livingFamily, focalId: 'L-R', generations: 3, paper: 'A2', title: 'Our Family', privacy: 'mask', fonts: testFonts(), textFont: textFont() } as const
    for (const theme of THEME_ORDER) {
      const poster = await renderPoster({ ...options, theme })
      const found = await inspect(poster.pdf)
      expect(found.width).toBeCloseTo((594 * 72) / 25.4, 1)
      expect(found.text).toContain('Living')
      expect(found.text).toContain('Riley')
      for (const secret of ['Casey', 'Morgan', '1994', '1968']) {
        expect(found.text).not.toContain(secret)
        expect(poster.svg).not.toContain(secret === '1994' || secret === '1968' ? `>${secret}<` : secret)
      }
    }
    const shown = await renderPoster({ ...options, revealed: { 'L-R': true } })
    expect((await inspect(shown.pdf)).text).toContain('Casey')
  })
})
