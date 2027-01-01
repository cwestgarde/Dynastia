import type { Family, Graph, GraphIssue, Person } from './model.ts'

export function createGraph(people: Person[], families: Family[]): {
  graph: Graph
  issues: GraphIssue[]
} {
  const issues: GraphIssue[] = []
  const personMap = new Map<string, Person>()
  const familyMap = new Map<string, Family>()

  for (const person of people) {
    if (personMap.has(person.id)) {
      issues.push({
        code: 'duplicate-id',
        message: `Duplicate person id ${person.id}`,
      })
      continue
    }
    personMap.set(person.id, person)
  }

  for (const family of families) {
    if (familyMap.has(family.id)) {
      issues.push({
        code: 'duplicate-id',
        message: `Duplicate family id ${family.id}`,
      })
      continue
    }
    familyMap.set(family.id, family)
  }

  for (const person of personMap.values()) {
    for (const link of person.families) {
      const family = familyMap.get(link.id)
      if (!family) {
        issues.push({
          code: 'missing-family',
          message: `Person ${person.id} references missing family ${link.id}`,
        })
        continue
      }
      if (!family.children.includes(person.id)) {
        issues.push({
          code: 'inconsistent-link',
          message: `Person ${person.id} lists family ${family.id}, but the family does not list that child`,
        })
      }
    }
  }

  for (const family of familyMap.values()) {
    for (const parentId of family.parents) {
      if (parentId && !personMap.has(parentId)) {
        issues.push({
          code: 'missing-person',
          message: `Family ${family.id} references missing parent ${parentId}`,
        })
      }
    }
    for (const childId of family.children) {
      const child = personMap.get(childId)
      if (!child) {
        issues.push({
          code: 'missing-person',
          message: `Family ${family.id} references missing child ${childId}`,
        })
        continue
      }
      if (!child.families.some((link) => link.id === family.id)) {
        issues.push({
          code: 'inconsistent-link',
          message: `Family ${family.id} lists child ${childId}, but the person does not list that family`,
        })
      }
    }
  }

  return {
    graph: { people: personMap, families: familyMap },
    issues,
  }
}

export function requireGraph(people: Person[], families: Family[]): Graph {
  const { graph, issues } = createGraph(people, families)
  const fatal = issues.filter((issue) => issue.code === 'duplicate-id')
  if (fatal.length > 0) {
    throw new Error(fatal.map((issue) => issue.message).join('; '))
  }
  return graph
}
