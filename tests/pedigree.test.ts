import { describe, expect, test } from 'vitest'
import { createGraph } from '../src/engine/graph.ts'
import { parentLinks, slotCount, walkPedigree } from '../src/engine/pedigree.ts'
import {
  cycleFamily,
  multiFamily,
  repeatedAncestorFamily,
} from '../src/fixtures/edge-families.ts'
import {
  inventedExpectedLinks,
  inventedFamily,
  inventedFocalId,
} from '../src/fixtures/invented-family.ts'
import { sparseFamily, sparseFocalId } from '../src/fixtures/sparse-family.ts'

describe('pedigree walk', () => {
  test('five-generation sample fills 31 direct-ancestor positions', () => {
    const result = walkPedigree(inventedFamily, inventedFocalId, 5)
    expect(slotCount(5)).toBe(31)
    expect(result.capacity).toBe(31)
    expect(result.slots).toHaveLength(31)
    expect(result.populated).toBe(31)
    expect(result.slots.map((slot) => slot.path)).toEqual([
      'R',
      'R0',
      'R00',
      'R000',
      'R0000',
      'R0001',
      'R001',
      'R0010',
      'R0011',
      'R01',
      'R010',
      'R0100',
      'R0101',
      'R011',
      'R0110',
      'R0111',
      'R1',
      'R10',
      'R100',
      'R1000',
      'R1001',
      'R101',
      'R1010',
      'R1011',
      'R11',
      'R110',
      'R1100',
      'R1101',
      'R111',
      'R1110',
      'R1111',
    ])
  })

  test('records exact parent links and excludes siblings, spouses, and unrelated people', () => {
    const result = walkPedigree(inventedFamily, inventedFocalId, 5)
    const sortLinks = (links: Array<{ from: string; to: string }>) =>
      [...links].sort((a, b) => `${a.from}:${a.to}`.localeCompare(`${b.from}:${b.to}`))
    expect(sortLinks(parentLinks(result.slots))).toEqual(sortLinks(inventedExpectedLinks))
    const ids = result.slots.map((slot) => slot.personId)
    expect(ids).not.toContain('I-SPOUSE')
    expect(ids).not.toContain('I-SIBLING')
    expect(ids).not.toContain('I-UNRELATED')
  })

  test('keeps missing slots in place on a sparse tree', () => {
    const result = walkPedigree(sparseFamily, sparseFocalId, 5)
    expect(result.slots).toHaveLength(31)
    expect(result.populated).toBe(3)
    expect(result.slots.find((slot) => slot.path === 'R1')?.personId).toBeNull()
    expect(result.slots.find((slot) => slot.path === 'R01')?.personId).toBeNull()
  })

  test('detects cycles on the current path only', () => {
    const result = walkPedigree(cycleFamily, 'C-A', 4)
    expect(result.warnings.some((warning) => warning.code === 'cycle')).toBe(true)
    expect(result.slots.find((slot) => slot.path === 'R00')?.warning).toMatch(/Cycle/)
  })

  test('allows a repeated ancestor on different branches', () => {
    const result = walkPedigree(repeatedAncestorFamily, 'P-R', 3)
    expect(result.warnings.filter((warning) => warning.code === 'cycle')).toHaveLength(0)
    expect(result.slots.find((slot) => slot.path === 'R00')?.personId).toBe('P-SHARED')
    expect(result.slots.find((slot) => slot.path === 'R10')?.personId).toBe('P-SHARED')
  })

  test('does not choose among multiple parent families without an explicit choice', () => {
    const undecided = walkPedigree(multiFamily, 'M-R', 2)
    expect(undecided.warnings.some((warning) => warning.code === 'multiple-families')).toBe(true)
    expect(undecided.slots.find((slot) => slot.path === 'R0')?.personId).toBeNull()

    const chosen = walkPedigree(multiFamily, 'M-R', 2, { R: 'MF-ADOPT' })
    expect(chosen.slots.find((slot) => slot.path === 'R0')?.personId).toBe('M-A0')
    expect(chosen.slots.find((slot) => slot.path === 'R1')?.personId).toBe('M-A1')
  })

  test('rejects duplicate person ids', () => {
    const { issues } = createGraph(
      [
        {
          id: 'DUP',
          label: 'One',
          deathRecorded: true,
          families: [],
        },
        {
          id: 'DUP',
          label: 'Two',
          deathRecorded: true,
          families: [],
        },
      ],
      [],
    )
    expect(issues.some((issue) => issue.code === 'duplicate-id')).toBe(true)
  })
})
