import { describe, expect, test } from 'vitest'
import { livingFamily, multiFamily } from '../src/fixtures/edge-families.ts'
import { SAMPLE } from '../src/fixtures/sample.ts'
import { history, newDesign, openHistory } from '../src/studio/design.ts'
import { designFor, parentChoices, plainWarnings, suggestedDedication } from '../src/studio/family.ts'
import { openProject, possiblyLiving, saveProject } from '../src/studio/project.ts'

const design = newDesign('I-R', 'Title', 5)

describe('undo and redo', () => {
  test('typing in one field is a single step', () => {
    let state = openHistory(design)
    for (const [i, title] of ['A', 'Ab', 'Abc'].entries()) state = history(state, { type: 'change', patch: { title }, field: 'title', at: i * 100 })
    state = history(state, { type: 'change', patch: { theme: 'celestial' }, at: 500 })
    expect(state.past).toHaveLength(2)
    state = history(state, { type: 'undo' })
    expect(state.present).toMatchObject({ title: 'Abc', theme: 'botanical' })
    state = history(state, { type: 'undo' })
    expect(state.present.title).toBe('Title')
    state = history(history(state, { type: 'redo' }), { type: 'redo' })
    expect(state.present).toMatchObject({ title: 'Abc', theme: 'celestial' })
  })
  test('changing design keeps every other choice', () => {
    const start = openHistory({ ...design, colourways: { botanical: 'autumn' }, nameOverrides: { x: 'Y' } })
    const { present } = history(start, { type: 'change', patch: { theme: 'imperial' }, at: 1 })
    expect(present).toEqual({ ...start.present, theme: 'imperial' })
  })
})

describe('saved posters', () => {
  test('open again exactly, holding only the people on the poster', () => {
    const mine = { ...designFor(SAMPLE.graph, SAMPLE.focalId), theme: 'victorian' as const, dedication: 'For Nan' }
    const text = saveProject(SAMPLE.graph, mine)
    expect(text).not.toContain('Arthur Lang')
    const opened = openProject(text)
    expect(opened.design).toEqual(mine)
    expect(opened.graph.people.size).toBe(31)
  })
  test('refuse anything damaged or tampered with', () => {
    const good = JSON.parse(saveProject(SAMPLE.graph, designFor(SAMPLE.graph, SAMPLE.focalId))) as Record<string, unknown>
    const bad: unknown[] = [
      '', 'null', '[]', '{}',
      { ...good, version: 99 }, { ...good, people: 'x' },
      { ...good, design: { ...(good.design as object), theme: '__proto__' } },
      { ...good, design: { ...(good.design as object), nameScale: 1e9 } },
      { ...good, design: { ...(good.design as object), focalId: 'nobody' } },
    ]
    for (const source of bad) {
      expect(() => openProject(typeof source === 'string' ? source : JSON.stringify(source))).toThrow('could not be opened')
    }
  })
})

describe('family details', () => {
  test('a new design never names someone who may be living in its suggestions', () => {
    const fresh = designFor(livingFamily, 'L-R')
    expect(suggestedDedication(livingFamily, fresh)).toBe('Three generations')
    expect(possiblyLiving(livingFamily, fresh).map((p) => p.id)).toEqual(['L-R', 'L-R0'])
  })
  test('offers each recorded set of parents by its relationship', () => {
    const [choice] = parentChoices(multiFamily, designFor(multiFamily, 'M-R'), [{ path: 'R', personId: 'M-R' }])
    expect(choice?.chosen).toBeNull()
    expect(choice?.options.map((o) => o.kind)).toEqual(['Birth parents', 'Adoptive parents'])
  })
  test('warnings never show internal references', () => {
    const text = plainWarnings([{ path: 'R00', code: 'cycle', message: 'Cycle detected at R00 for X' }], () => 'Ada').join()
    expect(text).toContain('Ada')
    expect(text).not.toContain('R00')
  })
})
