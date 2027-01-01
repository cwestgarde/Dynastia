import { requireGraph } from '../engine/graph.ts'
import type { Family, Graph, Person } from '../engine/model.ts'

type AncestorSeed = {
  path: string
  label: string
  birth: string
  death: string
}

const seeds: AncestorSeed[] = [
  { path: 'R', label: 'Margaret Ellison', birth: '12 MAR 1921', death: '4 JAN 2004' },
  { path: 'R0', label: 'Thomas Ellison', birth: 'ABT 1894', death: '18 NOV 1971' },
  { path: 'R1', label: 'Helen Ward', birth: '2 FEB 1898', death: '9 SEP 1982' },
  { path: 'R00', label: 'James Ellison', birth: '1868', death: '1940' },
  { path: 'R01', label: 'Clara Brennan', birth: '1871', death: '1953' },
  { path: 'R10', label: 'Samuel Ward', birth: '1865', death: '1938' },
  { path: 'R11', label: 'Ruth Keene', birth: '1874', death: '1961' },
  { path: 'R000', label: 'William Ellison', birth: '1840', death: '1912' },
  { path: 'R001', label: 'Anne Porter', birth: '1844', death: '1919' },
  { path: 'R010', label: 'Patrick Brennan', birth: '1842', death: '1908' },
  { path: 'R011', label: 'Mary Keating', birth: '1848', death: '1922' },
  { path: 'R100', label: 'Henry Ward', birth: '1836', death: '1901' },
  { path: 'R101', label: 'Eliza Shore', birth: '1841', death: '1915' },
  { path: 'R110', label: 'George Keene', birth: '1839', death: '1906' },
  { path: 'R111', label: 'Lydia Marsh', birth: '1846', death: '1928' },
  { path: 'R0000', label: 'John Ellison', birth: '1812', death: '1880' },
  { path: 'R0001', label: 'Sarah Dunn', birth: '1816', death: '1889' },
  { path: 'R0010', label: 'Edward Porter', birth: '1810', death: '1874' },
  { path: 'R0011', label: 'Hannah Cole', birth: '1818', death: '1891' },
  { path: 'R0100', label: 'Séamus Brennan', birth: '1814', death: '1883' },
  { path: 'R0101', label: 'Bridget Byrne', birth: '1820', death: '1896' },
  { path: 'R0110', label: 'Michael Keating', birth: '1811', death: '1877' },
  { path: 'R0111', label: 'Catherine Walsh', birth: '1822', death: '1900' },
  { path: 'R1000', label: 'Robert Ward', birth: '1808', death: '1869' },
  { path: 'R1001', label: 'Jane Holloway', birth: '1813', death: '1884' },
  { path: 'R1010', label: 'Charles Shore', birth: '1809', death: '1872' },
  { path: 'R1011', label: 'Martha Phelps', birth: '1817', death: '1890' },
  { path: 'R1100', label: 'Josiah Keene', birth: '1806', death: '1864' },
  { path: 'R1101', label: 'Abigail Frost', birth: '1815', death: '1888' },
  { path: 'R1110', label: 'Daniel Marsh', birth: '1819', death: '1893' },
  { path: 'R1111', label: 'Joséphine Lefèvre', birth: 'BEF 1824', death: '1897' },
]

function personId(path: string): string {
  return `I-${path}`
}

function familyId(path: string): string {
  return `F-${path}`
}

export const inventedFocalId = personId('R')

export const inventedPeople: Person[] = [
  ...seeds.map((seed) => {
    const person: Person = {
      id: personId(seed.path),
      label: seed.label,
      birth: seed.birth,
      death: seed.death,
      deathRecorded: true,
      families: seed.path.length < 5 ? [{ id: familyId(seed.path) }] : [],
    }
    return person
  }),
  {
    id: 'I-SPOUSE',
    label: 'Arthur Lang',
    birth: '1918',
    death: '1999',
    deathRecorded: true,
    families: [],
  },
  {
    id: 'I-SIBLING',
    label: 'Peter Ellison',
    birth: '1924',
    death: '2010',
    deathRecorded: true,
    families: [{ id: familyId('R') }],
  },
  {
    id: 'I-UNRELATED',
    label: 'Nora Bell',
    birth: '1930',
    death: '2018',
    deathRecorded: true,
    families: [],
  },
]

export const inventedFamilies: Family[] = seeds
  .filter((seed) => seed.path.length < 5)
  .map((seed) => {
    const children = [personId(seed.path)]
    if (seed.path === 'R') children.push('I-SIBLING')
    return {
      id: familyId(seed.path),
      parents: [personId(`${seed.path}0`), personId(`${seed.path}1`)],
      children,
    }
  })

export const inventedFamily: Graph = requireGraph(inventedPeople, inventedFamilies)

export const inventedExpectedLinks: Array<{ from: string; to: string }> = seeds
  .filter((seed) => seed.path.length < 5)
  .flatMap((seed) => [
    { from: seed.path, to: `${seed.path}0` },
    { from: seed.path, to: `${seed.path}1` },
  ])
