import type { Graph, Person } from '../engine/model.ts'
import { lifeDates } from '../engine/tree.ts'

export type PersonCard = {
  id: string
  name: string
  dates: string
  parents: string
  /** Direct ancestors recorded within five generations, including this person. */
  reach: number
}

const fold = (value: string): string =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
    .replaceAll('ł', 'l').replaceAll('ø', 'o').replaceAll('đ', 'd').replaceAll('ß', 'ss').replaceAll('æ', 'ae').replaceAll('þ', 'th').replaceAll('ð', 'd')

/** Search and suggestions over an imported file, kept in memory only. */
export class PeopleIndex {
  private graph: Graph
  private keys: Array<{ person: Person; key: string }>
  private counts = new Map<string, number>()

  constructor(graph: Graph) {
    this.graph = graph
    this.keys = [...graph.people.values()].map((person) => ({ person, key: fold(person.label) }))
  }

  get size(): number {
    return this.keys.length
  }

  parentsOf(person: Person): string[] {
    const family = person.families[0] ? this.graph.families.get(person.families[0].id) : undefined
    return (family?.parents ?? []).flatMap((id) => {
      const parent = id ? this.graph.people.get(id) : undefined
      return parent ? [parent.label] : []
    })
  }

  reach(id: string, depth = 5): number {
    if (depth === 0) return 0
    const key = `${depth}:${id}`
    const hit = this.counts.get(key)
    if (hit !== undefined) return hit
    const person = this.graph.people.get(id)
    if (!person) return 0
    let best = 0
    for (const link of person.families) {
      const parents = this.graph.families.get(link.id)?.parents ?? []
      best = Math.max(best, parents.reduce((sum, parent) => sum + (parent ? this.reach(parent, depth - 1) : 0), 0))
    }
    this.counts.set(key, best + 1)
    return best + 1
  }

  card(person: Person): PersonCard {
    const parents = this.parentsOf(person)
    return {
      id: person.id,
      name: person.label,
      dates: lifeDates(person.birth, person.death, 'years'),
      parents: parents.length > 0 ? `Child of ${parents.join(' and ')}` : 'Parents not recorded',
      reach: this.reach(person.id),
    }
  }

  search(query: string, limit = 40): PersonCard[] {
    const words = fold(query).split(/\s+/).filter(Boolean)
    if (words.length === 0) return this.suggest(6)
    return this.keys
      .filter(({ key }) => words.every((word) => key.includes(word)))
      .map(({ person, key }) => ({ person, rank: (key.startsWith(words[0]!) ? 1000 : 0) + this.reach(person.id) }))
      .sort((a, b) => b.rank - a.rank || a.person.label.localeCompare(b.person.label))
      .slice(0, limit)
      .map(({ person }) => this.card(person))
  }

  /** The people whose posters would be fullest, youngest line first. */
  suggest(limit: number): PersonCard[] {
    const year = (person: Person): number => Number(/(\d{3,4})\b(?!.*\d{3,4})/.exec(person.birth ?? '')?.[1] ?? 0)
    return this.keys
      .map(({ person }) => ({ person, reach: this.reach(person.id), year: year(person) }))
      .sort((a, b) => b.reach - a.reach || b.year - a.year)
      .slice(0, limit)
      .map(({ person }) => this.card(person))
  }
}
