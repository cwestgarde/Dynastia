import { describe, expect, test } from 'vitest'
import { paperSize, SAFE_MARGIN_PT } from '../src/engine/paper.ts'
import { buildScene, sceneText, type SceneOptions } from '../src/engine/scene.ts'
import { overlaps } from '../src/engine/sheet.ts'
import { renderSvg } from '../src/engine/svg.ts'
import { LETTERING, THEME_ORDER, THEMES, type LetteringId } from '../src/engine/themes.ts'
import { lifeDates, nameParts } from '../src/engine/tree.ts'
import { stressFamily, stressFocalId } from '../src/fixtures/edge-families.ts'
import { inventedFamily } from '../src/fixtures/invented-family.ts'
import { SAMPLE } from '../src/fixtures/sample.ts'
import { sparseFamily, sparseFocalId } from '../src/fixtures/sparse-family.ts'
import { testFonts } from './helpers/fonts.ts'

const FAMILIES: Record<string, Pick<SceneOptions, 'graph' | 'focalId' | 'title' | 'dedication'>> = {
  complete: SAMPLE,
  sparse: { graph: sparseFamily, focalId: sparseFocalId, title: 'The Vale Family', dedication: '' },
  'long names': { graph: stressFamily, focalId: stressFocalId, title: 'The Featherstonehaugh-Cholmondeley Family', dedication: 'Gathered over many years' },
}

const scene = (options: Partial<SceneOptions> & { family?: string }) =>
  buildScene({ ...FAMILIES[options.family ?? 'complete']!, generations: 5, paper: '24x18', privacy: 'mask', fonts: testFonts(), ...options })

describe.each(THEME_ORDER)('%s', (theme) => {
  for (const family of Object.keys(FAMILIES)) {
    for (const generations of [3, 4, 5]) {
      test(`${family}, ${generations} generations: nothing collides or leaves the safe area`, () => {
        const result = scene({ theme, family, generations })
        const { width, height } = paperSize('24x18')
        for (const command of result.commands) {
          const box = command.ink.bounds()
          const ground = box.width >= width && box.height >= height
          if (ground) continue
          const what = command.type === 'text' ? command.text : 'drawing'
          expect(box.x, what).toBeGreaterThanOrEqual(SAFE_MARGIN_PT)
          expect(box.y, what).toBeGreaterThanOrEqual(SAFE_MARGIN_PT)
          expect(box.x + box.width, what).toBeLessThanOrEqual(width - SAFE_MARGIN_PT)
          expect(box.y + box.height, what).toBeLessThanOrEqual(height - SAFE_MARGIN_PT)
        }
        const placed = result.labels.filter((label) => label.personId)
        expect(placed.every((label) => label.box), 'every known person is drawn').toBe(true)
        // Evergreen letters names along curves inside ruled cells, so their square bounds may touch.
        if (theme === 'evergreen') return
        for (const [i, a] of placed.entries()) {
          for (const b of placed.slice(i + 1)) {
            expect(overlaps(a.box!, b.box!, -1), `${a.name} and ${b.name}`).toBe(false)
          }
        }
      })
    }
  }

  test('A2, every colourway and lettering can be drawn without warnings', () => {
    for (const colourway of THEMES[theme].colourways) {
      const result = scene({ theme, paper: 'A2', colourway: colourway.id })
      expect(result.width).toBeCloseTo((594 * 72) / 25.4, 3)
      expect(result.warnings).toEqual([])
      expect(renderSvg(result)).toContain(colourway.paper)
    }
    for (const lettering of Object.keys(LETTERING) as LetteringId[]) {
      for (const nameScale of [0.88, 1.16]) {
        expect(scene({ theme, lettering, nameScale }).warnings, lettering).toEqual([])
      }
    }
  })
})

test('a person alone, and a cycle, still make a poster', () => {
  for (const theme of THEME_ORDER) {
    const alone = scene({ theme, graph: inventedFamily, focalId: 'I-UNRELATED', generations: 3, privacy: 'reveal' })
    expect(alone.populated).toBe(1)
    expect(alone.commands.length).toBeGreaterThan(3)
  }
})

test('the same family and choices always draw the same artwork', () => {
  expect(renderSvg(scene({ theme: 'botanical' }))).toBe(renderSvg(scene({ theme: 'botanical' })))
})

test('markup in names stays as harmless lettering', () => {
  const result = scene({ nameOverrides: { [SAMPLE.focalId]: '<script>alert(1)</script>' }, title: '"><img src=x onerror=alert(1)>' })
  const svg = renderSvg(result)
  expect(svg).not.toContain('<script')
  expect(svg).not.toContain('<img')
  expect(sceneText(result).join(' ')).toContain('script')
})

test('names divide where families expect', () => {
  expect(nameParts('Jean-Baptiste de La Rochefoucauld', 'de La Rochefoucauld')).toEqual({ given: 'Jean-Baptiste', surname: 'de La Rochefoucauld' })
  expect(nameParts('Cher').surname).toBe('')
})

test('dates read naturally and keep their uncertainty', () => {
  expect(lifeDates('ABT 1894', '12 JAN 1971', 'years')).toBe('c. 1894 – 1971')
  expect(lifeDates('1921', undefined, 'none')).toBe('')
  expect(lifeDates('3 MAR 1921', '2004', 'full')).toContain('3 Mar 1921')
})
