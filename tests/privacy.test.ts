import { describe, expect, test } from 'vitest'
import { displayPerson } from '../src/engine/privacy.ts'
import { buildScene, sceneText } from '../src/engine/scene.ts'
import { livingFamily } from '../src/fixtures/edge-families.ts'
import { testFonts } from './helpers/fonts.ts'

describe('privacy redaction', () => {
  test('treats records without confirmed death as living and masks them by default', () => {
    const living = livingFamily.people.get('L-R')
    const deceased = livingFamily.people.get('L-R1')
    expect(living).toBeDefined()
    expect(deceased).toBeDefined()
    if (!living || !deceased) return

    expect(displayPerson(living, 'mask')).toEqual({
      id: 'L-R',
      label: 'Living',
      living: true,
      masked: true,
    })
    expect(displayPerson(deceased, 'mask').label).toBe('Riley Chen')
    expect(displayPerson(deceased, 'mask').death).toBe('2019')
  })

  test('redacts living names and dates before drawing commands', () => {
    const scene = buildScene({
      graph: livingFamily,
      focalId: 'L-R',
      generations: 2,
      paper: '24x18',
      title: 'Privacy proof',
      privacy: 'mask',
      fonts: testFonts(),
    })
    const text = sceneText(scene).join(' ')
    expect(text).toContain('Living')
    expect(text).toContain('Riley Chen')
    expect(text).not.toContain('Casey Hart')
    expect(text).not.toContain('Morgan Hart')
    expect(text).not.toContain('12 JUN 1994')
    expect(text).not.toContain('ABT 1968')
  })
})
