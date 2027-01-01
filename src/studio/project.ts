import { createGraph } from '../engine/graph.ts'
import type { Family, Graph, Person } from '../engine/model.ts'
import { walkPedigree } from '../engine/pedigree.ts'
import { LETTERING, THEMES } from '../engine/themes.ts'
import { newDesign, type Design } from './design.ts'
import { download } from './export.ts'

/** A saved poster: only the people on it, plus the choices made. */

const FORMAT = 'dynastia-family-tree'
const VERSION = 1
export const PROJECT_LIMIT = 2 * 1024 * 1024

export function saveProject(graph: Graph, design: Design): string {
  const people = new Map<string, Person>()
  const families = new Map<string, Family>()
  // Keep every recorded parent family for people on the poster, so a choice
  // between birth and adoptive parents can still be changed later.
  const keep = (id: string | null, depth: number): void => {
    if (!id || depth === 0) return
    const person = graph.people.get(id)
    if (!person) return
    people.set(id, person)
    for (const link of depth > 1 ? person.families : []) {
      const family = graph.families.get(link.id)
      if (!family) continue
      const known = families.get(family.id)
      families.set(family.id, { ...family, children: [...new Set([...(known?.children ?? []), id])] })
      if (known?.children.includes(id)) continue
      family.parents.forEach((parent) => keep(parent, depth - 1))
    }
  }
  keep(design.focalId, 5)
  const slim = [...people.values()].map((person) => ({
    ...person, families: person.families.filter((link) => families.has(link.id)),
  }))
  const only = (record: Record<string, unknown>, ids: ReadonlyMap<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(record).filter(([id]) => ids.has(id)))
  return JSON.stringify({
    format: FORMAT,
    version: VERSION,
    people: slim,
    families: [...families.values()],
    design: {
      ...design,
      nameOverrides: only(design.nameOverrides, people),
      revealed: only(design.revealed, people),
    },
  })
}

export function saveCopy(graph: Graph, design: Design): void {
  download(saveProject(graph, design), 'application/json', 'family-tree-poster.json')
}

class ProjectError extends Error {}
const fail = (): never => {
  throw new ProjectError('This saved poster could not be opened. It may be damaged, or from a newer version.')
}
const object = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : fail()
const text = (value: unknown, limit = 400): string =>
  typeof value === 'string' && value.length <= limit ? value : fail()
const list = (value: unknown, limit: number): unknown[] =>
  Array.isArray(value) && value.length <= limit ? value : fail()
const pick = <T extends string | number>(value: unknown, allowed: readonly T[]): T =>
  allowed.includes(value as T) ? (value as T) : fail()

function record<T>(value: unknown, read: (v: unknown) => T): Record<string, T> {
  const entries = Object.entries(object(value))
  if (entries.length > 500) fail()
  return Object.fromEntries(entries.map(([key, v]) => [text(key), read(v)]))
}

/** Read a saved poster. Every field is checked, and unknown fields are dropped. */
export function openProject(source: string): { graph: Graph; design: Design } {
  let raw: unknown
  try {
    raw = JSON.parse(source)
  } catch {
    return fail()
  }
  const root = object(raw)
  if (root.format !== FORMAT || root.version !== VERSION) fail()
  const people = list(root.people, 500).map((value): Person => {
    const p = object(value)
    return {
      id: text(p.id),
      label: text(p.label, 2000),
      deathRecorded: typeof p.deathRecorded === 'boolean' ? p.deathRecorded : fail(),
      families: list(p.families, 20).map((entry) => {
        const link = object(entry)
        return { id: text(link.id), ...(link.pedigree === undefined ? {} : { pedigree: text(link.pedigree) }) }
      }),
      ...(p.surname === undefined ? {} : { surname: text(p.surname, 1000) }),
      ...(p.birth === undefined ? {} : { birth: text(p.birth) }),
      ...(p.death === undefined ? {} : { death: text(p.death) }),
    }
  })
  const families = list(root.families, 500).map((value): Family => {
    const f = object(value)
    const parents = list(f.parents, 2).map((id) => (id === null ? null : text(id)))
    if (parents.length !== 2) fail()
    return { id: text(f.id), parents: [parents[0]!, parents[1]!], children: list(f.children, 100).map((id) => text(id)) }
  })
  const { graph, issues } = createGraph(people, families)
  if (issues.some((issue) => issue.code === 'duplicate-id')) fail()

  const d = object(root.design)
  const focalId = text(d.focalId)
  if (!graph.people.has(focalId)) fail()
  const theme = pick(d.theme, Object.keys(THEMES) as Array<keyof typeof THEMES>)
  const scale = typeof d.nameScale === 'number' && d.nameScale >= 0.7 && d.nameScale <= 1.5 ? d.nameScale : fail()
  const yes = (v: unknown): boolean => (typeof v === 'boolean' ? v : fail())
  return {
    graph,
    design: {
      ...newDesign(focalId, text(d.title), pick(d.generations, [2, 3, 4, 5])),
      theme,
      colourways: record(d.colourways, (v) => text(v)) as Design['colourways'],
      lettering: pick(d.lettering, Object.keys(LETTERING) as Array<keyof typeof LETTERING>),
      nameScale: scale,
      paper: pick(d.paper, ['24x18', 'A2']),
      dedication: text(d.dedication),
      dates: pick(d.dates, ['full', 'years', 'none']),
      nameOverrides: record(d.nameOverrides, (v) => text(v, 2000)),
      familyChoices: record(d.familyChoices, (v) => text(v)),
      revealed: record(d.revealed, yes),
    },
  }
}

export type LivingPerson = { id: string; name: string }

/** People on this poster whose records do not mention a death. */
export function possiblyLiving(graph: Graph, design: Design): LivingPerson[] {
  const { slots } = walkPedigree(graph, design.focalId, design.generations, design.familyChoices)
  const seen = new Map<string, LivingPerson>()
  for (const slot of slots) {
    const person = slot.personId ? graph.people.get(slot.personId) : undefined
    if (person && !person.deathRecorded) seen.set(person.id, { id: person.id, name: design.nameOverrides[person.id] ?? person.label })
  }
  return [...seen.values()]
}
