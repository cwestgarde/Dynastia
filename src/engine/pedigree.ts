import type { Graph, PedigreeWarning, Slot } from './model.ts'

export type PedigreeResult = {
  slots: Slot[]
  warnings: PedigreeWarning[]
  populated: number
  capacity: number
}

export function slotCount(generations: number): number {
  return 2 ** generations - 1
}

export function generationOf(path: string): number {
  return path.length - 1
}

export function childPath(path: string): string | null {
  if (path === 'R') return null
  return path.slice(0, -1)
}

export function parentPaths(path: string): [string, string] {
  return [`${path}0`, `${path}1`]
}

function chooseFamilyId(
  graph: Graph,
  personId: string,
  path: string,
  familyChoices: Record<string, string>,
  warnings: PedigreeWarning[],
): string | null {
  const person = graph.people.get(personId)
  if (!person) return null
  if (person.families.length === 0) return null
  if (person.families.length === 1) {
    return person.families[0]?.id ?? null
  }

  const chosen = familyChoices[path]
  if (chosen && person.families.some((link) => link.id === chosen)) {
    return chosen
  }

  warnings.push({
    path,
    code: 'multiple-families',
    message: `Choose a parent family for ${person.label} before rendering this branch`,
  })
  return null
}

export function walkPedigree(
  graph: Graph,
  focalId: string,
  generations: number,
  familyChoices: Record<string, string> = {},
): PedigreeResult {
  if (generations < 1) {
    throw new Error('Pedigree must include at least one generation')
  }

  const warnings: PedigreeWarning[] = []
  const slots: Slot[] = []
  const capacity = slotCount(generations)

  const visit = (
    path: string,
    personId: string | null,
    ancestorIds: Set<string>,
  ): void => {
    const generation = generationOf(path)
    if (generation >= generations) return

    if (!personId) {
      slots.push({ path, personId: null })
      if (generation < generations - 1) {
        const [left, right] = parentPaths(path)
        visit(left, null, ancestorIds)
        visit(right, null, ancestorIds)
      }
      return
    }

    const person = graph.people.get(personId)
    if (!person) {
      warnings.push({
        path,
        code: 'missing-person',
        message: `Missing person ${personId} at ${path}`,
      })
      slots.push({
        path,
        personId: null,
        warning: `Missing person ${personId}`,
      })
      if (generation < generations - 1) {
        const [left, right] = parentPaths(path)
        visit(left, null, ancestorIds)
        visit(right, null, ancestorIds)
      }
      return
    }

    if (ancestorIds.has(personId)) {
      warnings.push({
        path,
        code: 'cycle',
        message: `Cycle detected at ${path} for ${person.label}`,
      })
      slots.push({
        path,
        personId,
        warning: 'Cycle detected on this branch',
      })
      if (generation < generations - 1) {
        const [left, right] = parentPaths(path)
        visit(left, null, ancestorIds)
        visit(right, null, ancestorIds)
      }
      return
    }

    slots.push({ path, personId })

    if (generation >= generations - 1) return

    const nextAncestors = new Set(ancestorIds)
    nextAncestors.add(personId)
    const familyId = chooseFamilyId(graph, personId, path, familyChoices, warnings)
    const family = familyId ? graph.families.get(familyId) : undefined

    if (familyId && !family) {
      warnings.push({
        path,
        code: 'missing-family',
        message: `Missing family ${familyId} at ${path}`,
      })
    }

    const [left, right] = parentPaths(path)
    visit(left, family?.parents[0] ?? null, nextAncestors)
    visit(right, family?.parents[1] ?? null, nextAncestors)
  }

  visit('R', focalId, new Set())

  return {
    slots,
    warnings,
    populated: slots.filter((slot) => slot.personId !== null).length,
    capacity,
  }
}

export function parentLinks(slots: Slot[]): Array<{ from: string; to: string }> {
  const occupied = new Set(
    slots.filter((slot) => slot.personId !== null).map((slot) => slot.path),
  )
  const links: Array<{ from: string; to: string }> = []
  for (const slot of slots) {
    if (!slot.personId) continue
    const [left, right] = parentPaths(slot.path)
    if (occupied.has(left)) links.push({ from: slot.path, to: left })
    if (occupied.has(right)) links.push({ from: slot.path, to: right })
  }
  return links
}
