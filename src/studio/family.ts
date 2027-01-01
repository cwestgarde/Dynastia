import type { Graph, PedigreeWarning, Person } from '../engine/model.ts'
import { isPotentiallyLiving } from '../engine/privacy.ts'
import { knownDepth, nameParts } from '../engine/tree.ts'
import { newDesign, type Design } from './design.ts'

export type Family = { graph: Graph; sample: boolean; /** Broken links found while reading the file. */ gaps: number }

const surnameOf = (person: Person): string => person.surname?.trim() || nameParts(person.label).surname

export function designFor(graph: Graph, focalId: string, from?: Design): Design {
  const person = graph.people.get(focalId)
  const surname = person ? surnameOf(person) : ''
  const generations = Math.min(5, Math.max(3, knownDepth(graph, focalId, 5)))
  const fresh = newDesign(focalId, surname ? `The ${surname} Family` : 'Our Family', generations)
  if (!from) return fresh
  // Keep the look when only the person changes. Path-based choices no longer apply.
  return { ...from, focalId, title: fresh.title, dedication: '', generations, familyChoices: {} }
}

const COUNT: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five' }

/** A suggested line of small text. It never names someone who may be living. */
export function suggestedDedication(graph: Graph, design: Design): string {
  const person = graph.people.get(design.focalId)
  const hidden = !person || (isPotentiallyLiving(person) && !design.revealed[person.id])
  const count = COUNT[design.generations] ?? String(design.generations)
  if (hidden) return `${count[0]!.toUpperCase()}${count.slice(1)} generations`
  return `The ancestors of ${design.nameOverrides[person.id] ?? person.label}, through ${count} generations`
}

const LINES = ['The heart of the tree', 'Parents', 'Grandparents', 'Great-grandparents', 'Great-great-grandparents']
export const lineName = (generation: number): string => LINES[generation] ?? 'Earlier ancestors'

/** Where someone sits, in ordinary words: “her father’s mother” as “father’s mother”. */
export function relation(path: string): string {
  if (path === 'R') return 'The heart of the tree'
  const words = [...path.slice(1)].map((step) => (step === '0' ? 'father' : 'mother'))
  const text = words.join('’s ')
  return text[0]!.toUpperCase() + text.slice(1)
}

export type ParentChoice = { path: string; name: string; chosen: string | null; options: Array<{ id: string; kind: string; parents: string }> }

const KINDS: Record<string, string> = { birth: 'Birth parents', adopted: 'Adoptive parents', foster: 'Foster parents', sealing: 'Sealed parents' }

export function parentChoices(graph: Graph, design: Design, labels: ReadonlyArray<{ path: string; personId: string | null }>): ParentChoice[] {
  return labels.flatMap(({ path, personId }) => {
    const person = personId ? graph.people.get(personId) : undefined
    if (!person || person.families.length < 2 || path.length >= design.generations) return []
    return [{
      path,
      name: design.nameOverrides[person.id] ?? person.label,
      chosen: design.familyChoices[path] ?? null,
      options: person.families.map((link) => ({
        id: link.id,
        kind: KINDS[link.pedigree?.toLowerCase() ?? ''] ?? 'Parents',
        parents: (graph.families.get(link.id)?.parents ?? [])
          .flatMap((id) => (id ? [graph.people.get(id)?.label ?? 'Name not recorded'] : []))
          .join(' and ') || 'Names not recorded',
      })),
    }]
  })
}

/** Turn layout notes into sentences for the person looking at the poster. */
export function plainWarnings(warnings: readonly PedigreeWarning[], nameAt: (path: string) => string): string[] {
  const said = warnings.map((warning) => {
    switch (warning.code) {
      case 'cycle':
        return `${nameAt(warning.path)} is recorded as their own ancestor, so that branch stops there. The family file may need correcting.`
      case 'missing-person':
      case 'missing-family':
        return 'The file mentions an ancestor whose record is missing. Their place has been left open.'
      case 'multiple-families':
        return `${nameAt(warning.path)} has more than one set of parents recorded. Choose which to show under Family.`
      default:
        return warning.message
    }
  })
  return [...new Set(said)]
}
