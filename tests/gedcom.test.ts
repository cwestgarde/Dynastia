import { describe, expect, test } from 'vitest'
import { createGraph } from '../src/engine/graph.ts'
import { walkPedigree } from '../src/engine/pedigree.ts'
import { ImportError, LIMITS, parseGedcom, type ImportProblem } from '../src/import/gedcom.ts'
import { PeopleIndex } from '../src/import/people.ts'

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text)
const head = (version = '5.5.1'): string => `0 HEAD\n1 GEDC\n2 VERS ${version}\n`
const BODY = `0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I3@
1 CHIL @I1@
0 @I1@ INDI
1 NAME Zoë /Łukasz-Brontë/
1 BIRT
2 DATE 4 MAY 1990
1 FAMC @F1@
0 @I2@ INDI
1 NAME Søren /Łukasz/
1 DEAT Y
0 @I3@ INDI
1 NAME
2 GIVN Anne
2 SURN Brontë
1 DEAT
2 DATE 3 JAN 2001
0 TRLR
`
const problem = (input: Uint8Array): ImportProblem => {
  try {
    parseGedcom(input)
  } catch (cause) {
    if (cause instanceof ImportError) return cause.problem
    throw cause
  }
  throw new Error('It should not have opened')
}

describe('reading family files', () => {
  test.each(['5.5.1', '5.5', '7.0', '7.0.14'])('opens version %s, with families listed first', (version) => {
    const result = parseGedcom(bytes(head(version) + BODY))
    const [child, father, mother] = ['I1', 'I2', 'I3'].map((id) => result.people.find((p) => p.id === id)!)
    expect(child).toMatchObject({ label: 'Zoë Łukasz-Brontë', surname: 'Łukasz-Brontë', birth: '4 MAY 1990', deathRecorded: false })
    expect(father).toMatchObject({ label: 'Søren Łukasz', deathRecorded: true })
    expect(mother).toMatchObject({ label: 'Anne Brontë', death: '3 JAN 2001', deathRecorded: true })
    const { graph } = createGraph(result.people, result.families)
    expect(walkPedigree(graph, 'I1', 3).populated).toBe(3)
    expect(result.issues).toEqual([])
  })

  test('accepts a byte order mark, Windows line endings and old Mac line endings', () => {
    const plain = parseGedcom(bytes(head() + BODY))
    expect(parseGedcom(bytes(`\ufeff${(head() + BODY).replaceAll('\n', '\r\n')}`))).toEqual(plain)
    expect(parseGedcom(bytes((head() + BODY).replaceAll('\n', '\r')))).toEqual(plain)
  })

  test('keeps birth and adoptive parents apart and never picks one', () => {
    const text = `${head()}0 @C@ INDI
1 NAME Child /One/
1 FAMC @B@
2 PEDI birth
1 FAMC @A@
2 PEDI ADOPTED
0 @P@ INDI
1 NAME Birth /Parent/
0 @Q@ INDI
1 NAME Adoptive /Parent/
0 @B@ FAM
1 HUSB @P@
1 CHIL @C@
0 @A@ FAM
1 WIFE @Q@
1 CHIL @C@
`
    const result = parseGedcom(bytes(text))
    expect(result.people[0]!.families).toEqual([{ id: 'B', pedigree: 'birth' }, { id: 'A', pedigree: 'adopted' }])
    const { graph } = createGraph(result.people, result.families)
    expect(walkPedigree(graph, 'C', 2).populated).toBe(1)
    expect(walkPedigree(graph, 'C', 2, { R: 'A' }).slots.find((s) => s.path === 'R1')?.personId).toBe('Q')
  })

  test('notes missing people and one-sided links without guessing', () => {
    const result = parseGedcom(bytes(`${head()}0 @I1@ INDI
1 NAME Only /Child/
1 FAMC @F9@
0 @F1@ FAM
1 HUSB @GONE@
1 CHIL @I1@
`))
    expect(result.people[0]!.families).toEqual([{ id: 'F1' }])
    expect(result.families[0]!.parents).toEqual([null, null])
    expect(new Set(result.issues.map((i) => i.code))).toEqual(new Set(['missing-person', 'missing-family', 'inconsistent-link']))
  })

  test('explains each kind of file it cannot open', () => {
    expect(problem(new Uint8Array())).toBe('empty')
    expect(problem(bytes('hello there'))).toBe('not-gedcom')
    expect(problem(bytes('<html></html>'))).toBe('not-gedcom')
    expect(problem(new Uint8Array([0x50, 0x4b, 3, 4]))).toBe('archive')
    expect(problem(new Uint8Array([0xff, 0xfe, 0x30, 0]))).toBe('encoding')
    expect(problem(new Uint8Array([...bytes(`${head()}1 CHAR ANSEL\n0 @I@ INDI\n1 NAME Jos`), 0xe2, 0x65, 0x0a]))).toBe('encoding')
    expect(problem(bytes(head('4.0') + BODY))).toBe('version')
    expect(problem(bytes(`0 HEAD\n${BODY}`))).toBe('version')
    expect(problem(bytes(`${head()}0 TRLR\n`))).toBe('no-people')
    expect(problem(bytes(`${head()}0 @A@ INDI\n1 NAME A\n0 @A@ INDI\n1 NAME B\n`))).toBe('duplicate')
    expect(problem(new Uint8Array(LIMITS.bytes + 1))).toBe('too-large')
    expect(problem(bytes(`${head()}0 @A@ INDI\n1 NAME ${'x'.repeat(LIMITS.lineLength)}\n`))).toBe('malformed')
    expect(problem(bytes(`${head()}0 @A@ INDI\n${'nonsense\n'.repeat(60)}`))).toBe('malformed')
  })

  test('reads a large file quickly', () => {
    let text = head()
    for (let i = 0; i < 20_000; i += 1) text += `0 @I${i}@ INDI\n1 NAME Person${i} /Family${i % 90}/\n1 BIRT\n2 DATE ${1700 + (i % 300)}\n`
    const began = performance.now()
    expect(parseGedcom(bytes(text)).people).toHaveLength(20_000)
    expect(performance.now() - began).toBeLessThan(3000)
  })
})

describe('finding people', () => {
  const { people, families } = parseGedcom(bytes(head() + BODY))
  const index = new PeopleIndex(createGraph(people, families).graph)
  test('ignores accents and capitals', () => {
    expect(index.search('zoe bronte').map((p) => p.id)).toEqual(['I1'])
    expect(index.search('SOREN').map((p) => p.id)).toEqual(['I2'])
  })
  test('suggests the fullest tree first', () => {
    expect(index.suggest(3)[0]).toMatchObject({ id: 'I1', reach: 3, parents: 'Child of Søren Łukasz and Anne Brontë' })
  })
})
