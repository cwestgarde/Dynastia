import type { Family, GraphIssue, Person } from '../engine/model.ts'

/**
 * Reads the parts of GEDCOM 5.5.1 and 7.x that a family tree poster needs:
 * names, birth and death, and the links between parents and children.
 * Everything else in the file is skipped and never leaves this function.
 */

export const LIMITS = {
  bytes: 10 * 1024 * 1024,
  lines: 1_500_000,
  lineLength: 32_768,
  depth: 32,
  records: 200_000,
} as const

export type ImportProblem =
  | 'too-large'
  | 'empty'
  | 'archive'
  | 'encoding'
  | 'not-gedcom'
  | 'version'
  | 'malformed'
  | 'duplicate'
  | 'no-people'

export class ImportError extends Error {
  readonly problem: ImportProblem
  constructor(problem: ImportProblem, message: string) {
    super(message)
    this.name = 'ImportError'
    this.problem = problem
  }
}

export type ImportResult = {
  version: string
  people: Person[]
  families: Family[]
  issues: GraphIssue[]
}

const startsWith = (bytes: Uint8Array, ...magic: number[]): boolean =>
  magic.every((value, i) => bytes[i] === value)

function decode(bytes: Uint8Array): string {
  if (bytes.length === 0) throw new ImportError('empty', 'This file is empty. Please export it again from your family tree program.')
  if (bytes.length > LIMITS.bytes) {
    throw new ImportError('too-large', 'This file is larger than 10 MB. Try exporting only your direct ancestors, without photographs.')
  }
  if (startsWith(bytes, 0x50, 0x4b) || startsWith(bytes, 0x1f, 0x8b) || startsWith(bytes, 0x52, 0x61, 0x72)) {
    throw new ImportError('archive', 'This is a compressed folder. Please open it first, then choose the file inside that ends in .ged.')
  }
  if (startsWith(bytes, 0xff, 0xfe) || startsWith(bytes, 0xfe, 0xff) || (bytes[0] === 0x30 && bytes[1] === 0)) {
    throw new ImportError('encoding', 'This file uses an older text format (UTF-16). Please export it again and choose UTF-8 if you are asked.')
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096))
    const named = /^\s*1\s+CHAR\s+(\S+)/m.exec(head)?.[1]
    throw new ImportError(
      'encoding',
      `This file uses an older text format${named ? ` (${named.slice(0, 20)})` : ''}, so accented names could be damaged. Please export it again and choose UTF-8.`,
    )
  }
}

type Line = { level: number; id: string | null; tag: string; value: string }

const PATTERN = /^\s*(\d{1,2})\s+(?:@([^@\s][^@]*)@\s+)?([A-Za-z0-9_]+)(?: ?(.*))?$/
const pointer = (value: string): string | null => {
  const found = /^@([^@]+)@\s*$/.exec(value.trim())?.[1]
  return found && found !== 'VOID' ? found : null
}
const clean = (value: string): string => value.replaceAll('@@', '@').replace(/\s+/g, ' ').trim()

type DraftPerson = Person & { given?: string; marked?: string; named: boolean }

export function parseGedcom(bytes: Uint8Array, onProgress?: (share: number) => void): ImportResult {
  const text = decode(bytes)
  const issues: GraphIssue[] = []
  const people = new Map<string, DraftPerson>()
  const families = new Map<string, Family>()
  let version = ''
  let lineNumber = 0
  let good = 0
  let bad = 0
  let records = 0
  let depth = 0
  const path: string[] = []
  let person: DraftPerson | null = null
  let family: Family | null = null
  let names = 0

  const handle = (line: Line): void => {
    path.length = line.level
    path[line.level] = line.tag
    if (line.level === 0) {
      person = null
      family = null
      records += 1
      if (records > LIMITS.records) throw new ImportError('too-large', 'This file has more people than we can open at once. Try exporting one branch of the family.')
      if (line.tag === 'INDI' && line.id) {
        if (people.has(line.id)) throw new ImportError('duplicate', `Two people in this file share the same reference (${line.id}). Please export the file again from your family tree program.`)
        person = { id: line.id, label: '', deathRecorded: false, families: [], named: false }
        people.set(line.id, person)
        names = 0
      } else if (line.tag === 'FAM' && line.id) {
        if (families.has(line.id)) throw new ImportError('duplicate', `Two families in this file share the same reference (${line.id}). Please export the file again from your family tree program.`)
        family = { id: line.id, parents: [null, null], children: [] }
        families.set(line.id, family)
      }
      return
    }
    if (path[0] === 'HEAD') {
      if (line.level === 2 && path[1] === 'GEDC' && line.tag === 'VERS') version = line.value.trim()
      return
    }
    if (person) readPerson(person, line)
    else if (family) readFamily(family, line)
  }

  const readPerson = (p: DraftPerson, line: Line): void => {
    if (line.level === 1) {
      if (line.tag === 'NAME') {
        names += 1
        if (names > 1) return
        const marked = /\/([^/]*)\//.exec(line.value)?.[1]
        p.label = clean(line.value.replaceAll('/', ' '))
        if (marked && clean(marked)) p.marked = clean(marked)
      } else if (line.tag === 'FAMC') {
        const id = pointer(line.value)
        if (id && !p.families.some((link) => link.id === id)) p.families.push({ id })
      } else if (line.tag === 'DEAT' && /^y/i.test(line.value.trim())) {
        p.deathRecorded = true
      }
      return
    }
    if (line.level !== 2) return
    if (path[1] === 'NAME' && names === 1) {
      if (line.tag === 'GIVN') p.given = clean(line.value)
      if (line.tag === 'SURN' && !p.marked && clean(line.value)) p.marked = clean(line.value)
    } else if (path[1] === 'BIRT' && line.tag === 'DATE') {
      if (!p.birth && clean(line.value)) p.birth = clean(line.value)
    } else if (path[1] === 'DEAT') {
      // A death with a date, place or note is a record of a death.
      p.deathRecorded = true
      if (line.tag === 'DATE' && !p.death && clean(line.value)) p.death = clean(line.value)
    } else if (path[1] === 'FAMC' && line.tag === 'PEDI') {
      const link = p.families.at(-1)
      if (link && !link.pedigree && line.value.trim()) link.pedigree = line.value.trim().toLowerCase()
    }
  }

  const readFamily = (f: Family, line: Line): void => {
    if (line.level !== 1) return
    const id = pointer(line.value)
    if (!id) return
    if (line.tag === 'CHIL') {
      if (!f.children.includes(id)) f.children.push(id)
    } else if (line.tag === 'HUSB' || line.tag === 'WIFE') {
      // The tags only decide which side a parent is drawn on.
      const side = line.tag === 'HUSB' ? 0 : 1
      const other = side === 0 ? 1 : 0
      if (!f.parents[side]) f.parents[side] = id
      else if (!f.parents[other]) f.parents[other] = id
      else issues.push({ code: 'inconsistent-link', message: `Family ${f.id} lists more than two parents. Only the first two are used.` })
    }
  }

  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0
  let first = true
  while (at < text.length) {
    let end = at
    while (end < text.length) {
      const code = text.charCodeAt(end)
      if (code === 10 || code === 13) break
      end += 1
    }
    const raw = text.slice(at, end)
    at = end + 1
    if (text.charCodeAt(end) === 13 && text.charCodeAt(at) === 10) at += 1
    lineNumber += 1
    if (lineNumber > LIMITS.lines) throw new ImportError('too-large', 'This file has too many lines to open safely. Try exporting one branch of the family.')
    if (raw.length > LIMITS.lineLength) throw new ImportError('malformed', `Line ${lineNumber} of this file is unusually long, so it may be damaged. Please export it again.`)
    if (lineNumber % 20_000 === 0) onProgress?.(at / text.length)
    if (!raw.trim()) continue

    const match = PATTERN.exec(raw)
    if (first) {
      if (!match || match[1] !== '0' || match[3]?.toUpperCase() !== 'HEAD') {
        throw new ImportError('not-gedcom', 'This does not look like a family tree file. Please choose a file that ends in .ged, exported from your family tree program.')
      }
      first = false
    }
    const level = match ? Number(match[1]) : -1
    if (!match || level > depth + 1) {
      // Some programs break long notes across lines. A few are harmless.
      bad += 1
      if (bad > 40 && bad > good * 0.05) throw new ImportError('malformed', `This file looks damaged from around line ${lineNumber}. Please export it again from your family tree program.`)
      continue
    }
    if (level > LIMITS.depth) throw new ImportError('malformed', `This file looks damaged near line ${lineNumber}. Please export it again.`)
    good += 1
    depth = level
    handle({ level, id: match[2]?.trim() ?? null, tag: match[3]!.toUpperCase(), value: match[4] ?? '' })
  }

  if (!version) throw new ImportError('version', 'This file does not say which version of the GEDCOM format it uses. Please export it again as GEDCOM 5.5.1 or 7.')
  if (!/^(5\.5(\.\d+)?|7(\.\d+)*)\b/.test(version)) {
    throw new ImportError('version', `This file uses GEDCOM version ${version.slice(0, 12)}, which we cannot read yet. Please export it as GEDCOM 5.5.1 or 7.`)
  }
  if (people.size === 0) throw new ImportError('no-people', 'This file opened correctly, but there are no people in it.')

  return { version, ...resolve(people, families, issues) }
}

/** Finish names and check links once the whole file is known. */
function resolve(
  people: Map<string, DraftPerson>,
  families: Map<string, Family>,
  issues: GraphIssue[],
): Omit<ImportResult, 'version'> {
  for (const family of families.values()) {
    for (const child of family.children) {
      const person = people.get(child)
      // A link recorded on one side only is still a record. Use it, and say so.
      if (person && !person.families.some((link) => link.id === family.id)) {
        person.families.push({ id: family.id })
        issues.push({ code: 'inconsistent-link', message: `${person.label || 'Someone'} is listed as a child in family ${family.id}, but their own record does not mention it.` })
      } else if (!person) {
        issues.push({ code: 'missing-person', message: `Family ${family.id} mentions a child who is not in this file.` })
      }
    }
    family.parents.forEach((id, side) => {
      if (id && !people.has(id)) {
        issues.push({ code: 'missing-person', message: `Family ${family.id} mentions a parent who is not in this file.` })
        family.parents[side as 0 | 1] = null
      }
    })
  }
  const finished = [...people.values()].map((draft): Person => {
    const label = draft.label || clean([draft.given, draft.marked].filter(Boolean).join(' ')) || 'Name not recorded'
    const kept = draft.families.filter((link) => {
      const family = families.get(link.id)
      if (!family) {
        issues.push({ code: 'missing-family', message: `${label} belongs to a family that is not in this file.` })
        return false
      }
      if (!family.children.includes(draft.id)) {
        issues.push({ code: 'inconsistent-link', message: `${label} names family ${link.id} as their parents, but that family does not list them.` })
      }
      return true
    })
    return {
      id: draft.id,
      label,
      deathRecorded: draft.deathRecorded,
      families: kept,
      ...(draft.marked ? { surname: draft.marked } : {}),
      ...(draft.birth ? { birth: draft.birth } : {}),
      ...(draft.death ? { death: draft.death } : {}),
    }
  })
  return { people: finished, families: [...families.values()], issues }
}
