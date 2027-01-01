import type { Graph, PedigreeWarning, Person } from './model.ts'
import { generationOf, parentPaths, walkPedigree, type PedigreeResult } from './pedigree.ts'
import { displayPerson, type PrivacyMode } from './privacy.ts'
import type { NameParts } from './sheet.ts'

export type DateMode = 'full' | 'years' | 'none'

/** One place in the tree, ready to be lettered. */
export type TreeNode = {
  path: string
  generation: number
  personId: string | null
  known: boolean
  name: NameParts
  dates: string
  /** Father's line and mother's line, or null at the edge of the poster. */
  parents: [TreeNode, TreeNode] | null
}

export type FamilyTree = {
  root: TreeNode
  nodes: TreeNode[]
  generations: number
  pedigree: PedigreeResult
  warnings: PedigreeWarning[]
}

/** Keep the record's own surname when it has one; otherwise use the last word. */
export function nameParts(label: string, surname?: string): NameParts {
  const text = label.trim().replace(/\s+/g, ' ')
  if (surname) {
    const clean = surname.trim().replace(/\s+/g, ' ')
    if (clean && text.toLocaleLowerCase().endsWith(clean.toLocaleLowerCase())) {
      const at = text.length - clean.length
      if (at === 0) return { given: '', surname: text }
      if (text[at - 1] === ' ') return { given: text.slice(0, at - 1), surname: text.slice(at) }
    }
    if (surname.trim()) return { given: text, surname: '' }
  }
  const words = text.split(' ')
  if (words.length < 2) return { given: text, surname: '' }
  return { given: words.slice(0, -1).join(' '), surname: words.at(-1) as string }
}

const MONTHS: Record<string, string> = {
  JAN: 'Jan', FEB: 'Feb', MAR: 'Mar', APR: 'Apr', MAY: 'May', JUN: 'Jun',
  JUL: 'Jul', AUG: 'Aug', SEP: 'Sep', OCT: 'Oct', NOV: 'Nov', DEC: 'Dec',
}

const QUALIFIERS: Array<[RegExp, string]> = [
  [/^(ABT|EST|CAL)\.?\s+/i, 'c. '],
  [/^(BEF|TO)\.?\s+/i, 'before '],
  [/^(AFT|FROM)\.?\s+/i, 'after '],
  [/^INT\s+/i, ''],
]

/** Turn a genealogical date into words, without changing what it claims. */
export function readableDate(raw: string | undefined, mode: DateMode): string {
  if (!raw || mode === 'none') return ''
  let text = raw.trim().replace(/^@#D[A-Z ]+@\s*/i, '').replace(/^(GREGORIAN|JULIAN)\s+/i, '')
  const range = /^(?:BET\.?\s+(.+?)\s+AND\s+(.+)|FROM\s+(.+?)\s+TO\s+(.+))$/i.exec(text)
  if (range) {
    const from = readableDate(range[1] ?? range[3], mode)
    const to = readableDate(range[2] ?? range[4], mode)
    return from === to ? from : `${from}/${to}`
  }
  let prefix = ''
  for (const [pattern, words] of QUALIFIERS) {
    if (pattern.test(text)) {
      text = text.replace(pattern, '')
      prefix = words
      break
    }
  }
  text = text.replace(/\s*\(.*\)\s*$/, '')
  if (mode === 'years') {
    const year = /\b(\d{3,4})(?:\/\d{2})?(?:\s*(BCE|B\.C\.))?\s*$/.exec(text)
    if (year) return `${prefix}${year[1]}${year[2] ? ' BCE' : ''}`
  }
  return prefix + text.replace(/[A-Z]{3}\b/gi, (word) => MONTHS[word.toUpperCase()] ?? word)
}

export function lifeDates(birth: string | undefined, death: string | undefined, mode: DateMode): string {
  const from = readableDate(birth, mode)
  const to = readableDate(death, mode)
  if (from && to) return `${from} – ${to}`
  if (from) return `b. ${from}`
  if (to) return `d. ${to}`
  return ''
}

export type TreeOptions = {
  graph: Graph
  focalId: string
  generations: number
  privacy: PrivacyMode
  dates: DateMode
  nameOverrides?: Record<string, string>
  familyChoices?: Record<string, string>
  /** People without a recorded death whose details the user chose to print. */
  revealed?: Record<string, boolean>
}

export function buildTree(options: TreeOptions): FamilyTree {
  const { graph, focalId, generations, privacy, dates } = options
  const overrides = options.nameOverrides ?? {}
  const pedigree = walkPedigree(graph, focalId, generations, options.familyChoices)
  const slots = new Map(pedigree.slots.map((slot) => [slot.path, slot]))
  const nodes: TreeNode[] = []

  const visit = (path: string): TreeNode => {
    const personId = slots.get(path)?.personId ?? null
    const person: Person | undefined = personId ? graph.people.get(personId) : undefined
    const display = person ? displayPerson(person, privacy, overrides, options.revealed) : null
    const node: TreeNode = {
      path,
      generation: generationOf(path),
      personId,
      known: display !== null,
      name: display
        ? display.masked
          ? { given: display.label, surname: '' }
          : nameParts(display.label, overrides[display.id] ? undefined : person?.surname)
        : { given: '', surname: '' },
      dates: display ? lifeDates(display.birth, display.death, dates) : '',
      parents: null,
    }
    nodes.push(node)
    if (node.generation < generations - 1) {
      const [father, mother] = parentPaths(path)
      node.parents = [visit(father), visit(mother)]
    }
    return node
  }

  return { root: visit('R'), nodes, generations, pedigree, warnings: pedigree.warnings }
}

/** How many generations back the records reach, up to a limit. */
export function knownDepth(
  graph: Graph,
  focalId: string,
  limit: number,
  familyChoices: Record<string, string> = {},
): number {
  const { slots } = walkPedigree(graph, focalId, limit, familyChoices)
  return Math.max(1, ...slots.filter((s) => s.personId).map((s) => generationOf(s.path) + 1))
}

export type Span = { from: number; to: number; mid: number }

/**
 * Share out space between lines of the family. Known ancestors get full room,
 * an unknown parent keeps a smaller place, so sparse trees stay balanced
 * without moving anyone to the wrong side.
 */
export function shareSpace(root: TreeNode, generations: number, unknownWeight = generations <= 3 ? 1 : 0.6): Map<string, Span> {
  const weight = (node: TreeNode): number => {
    if (!node.known) return unknownWeight
    if (!node.parents || node.parents.every((p) => !p.known)) {
      return Math.max(1, 2 ** (generations - 1 - node.generation) * 0.34)
    }
    return weight(node.parents[0]) + weight(node.parents[1])
  }
  const spans = new Map<string, Span>()
  const assign = (node: TreeNode, from: number, to: number): Span => {
    let mid = (from + to) / 2
    if (node.parents && node.known && node.parents.some((p) => p.known)) {
      const [a, b] = node.parents
      let share = weight(a) / (weight(a) + weight(b))
      // The two parents of the central person always keep a fair share of the
      // sheet, so a one-sided family still makes a balanced picture.
      if (node === root) share = Math.min(0.64, Math.max(0.36, share))
      const cut = from + (to - from) * share
      const left = assign(a, from, cut)
      const right = assign(b, cut, to)
      mid = (left.mid + right.mid) / 2
    }
    const span = { from, to, mid }
    spans.set(node.path, span)
    return span
  }
  assign(root, 0, 1)
  return spans
}

/** Everyone who should appear, plus unknown parents of someone known. */
export function visibleNodes(tree: FamilyTree): TreeNode[] {
  return tree.nodes.filter((node) => node.known)
}
