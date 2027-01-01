import { requireGraph } from '../engine/graph.ts'
import type { Graph } from '../engine/model.ts'

export const cycleFamily: Graph = requireGraph(
  [
    {
      id: 'C-A',
      label: 'Ada Cycle',
      deathRecorded: true,
      death: '1900',
      families: [{ id: 'CF-A' }],
    },
    {
      id: 'C-B',
      label: 'Ben Cycle',
      deathRecorded: true,
      death: '1870',
      families: [{ id: 'CF-B' }],
    },
  ],
  [
    { id: 'CF-A', parents: ['C-B', null], children: ['C-A'] },
    { id: 'CF-B', parents: ['C-A', null], children: ['C-B'] },
  ],
)

export const repeatedAncestorFamily: Graph = requireGraph(
  [
    {
      id: 'P-R',
      label: 'Focal Child',
      deathRecorded: true,
      death: '1990',
      families: [{ id: 'PF-R' }],
    },
    {
      id: 'P-R0',
      label: 'Parent Zero',
      deathRecorded: true,
      death: '1960',
      families: [{ id: 'PF-R0' }],
    },
    {
      id: 'P-R1',
      label: 'Parent One',
      deathRecorded: true,
      death: '1962',
      families: [{ id: 'PF-R1' }],
    },
    {
      id: 'P-SHARED',
      label: 'Shared Ancestor',
      deathRecorded: true,
      death: '1920',
      families: [],
    },
    {
      id: 'P-OTHER',
      label: 'Other Grandparent',
      deathRecorded: true,
      death: '1922',
      families: [],
    },
  ],
  [
    { id: 'PF-R', parents: ['P-R0', 'P-R1'], children: ['P-R'] },
    { id: 'PF-R0', parents: ['P-SHARED', 'P-OTHER'], children: ['P-R0'] },
    { id: 'PF-R1', parents: ['P-SHARED', null], children: ['P-R1'] },
  ],
)

export const multiFamily: Graph = requireGraph(
  [
    {
      id: 'M-R',
      label: 'Chosen Child',
      deathRecorded: true,
      death: '2001',
      families: [
        { id: 'MF-BIRTH', pedigree: 'birth' },
        { id: 'MF-ADOPT', pedigree: 'adopted' },
      ],
    },
    {
      id: 'M-B0',
      label: 'Birth Parent A',
      deathRecorded: true,
      death: '1980',
      families: [],
    },
    {
      id: 'M-B1',
      label: 'Birth Parent B',
      deathRecorded: true,
      death: '1984',
      families: [],
    },
    {
      id: 'M-A0',
      label: 'Adoptive Parent A',
      deathRecorded: true,
      death: '1978',
      families: [],
    },
    {
      id: 'M-A1',
      label: 'Adoptive Parent B',
      deathRecorded: true,
      death: '1988',
      families: [],
    },
  ],
  [
    { id: 'MF-BIRTH', parents: ['M-B0', 'M-B1'], children: ['M-R'] },
    { id: 'MF-ADOPT', parents: ['M-A0', 'M-A1'], children: ['M-R'] },
  ],
)

export const livingFamily: Graph = requireGraph(
  [
    {
      id: 'L-R',
      label: 'Casey Hart',
      birth: '12 JUN 1994',
      deathRecorded: false,
      families: [{ id: 'LF-R' }],
    },
    {
      id: 'L-R0',
      label: 'Morgan Hart',
      birth: 'ABT 1968',
      deathRecorded: false,
      families: [],
    },
    {
      id: 'L-R1',
      label: 'Riley Chen',
      birth: '1970',
      death: '2019',
      deathRecorded: true,
      families: [],
    },
  ],
  [{ id: 'LF-R', parents: ['L-R0', 'L-R1'], children: ['L-R'] }],
)

/** Long, hyphenated and accented names in every position. Invented. */
const STRESS_NAMES: Array<[string, string]> = [
  ['Alexandria Catherine', 'Featherstonehaugh-Cholmondeley'],
  ['Maximilian Ferdinand', 'Wolfeschlegelsteinhausen'],
  ['Þórdís Guðrún', 'Sigurðardóttir'],
  ['Jean-Baptiste', 'de La Rochefoucauld'],
  ['Małgorzata', 'Brzęczyszczykiewicz'],
  ['Bartholomew', 'Montgomery-Ellison'],
  ['Ngọc Ánh', 'Nguyễn'],
  ['Jo', 'Li'],
]

const stressPaths = (() => {
  const all = ['R']
  for (let i = 0; i < 15; i += 1) all.push(`${all[i]}0`, `${all[i]}1`)
  return all
})()

export const stressFocalId = 'X-R'
export const stressFamily: Graph = requireGraph(
  stressPaths.map((path, i) => {
    const [given, surname] = STRESS_NAMES[i % STRESS_NAMES.length] as [string, string]
    return {
      id: `X-${path}`,
      label: `${given} ${surname}`,
      surname,
      birth: i % 3 === 0 ? 'BET 1781 AND 1784' : 'ABT 1790',
      death: 'BEF 1860',
      deathRecorded: true,
      families: path.length < 5 ? [{ id: `XF-${path}` }] : [],
    }
  }),
  stressPaths
    .filter((path) => path.length < 5)
    .map((path) => ({
      id: `XF-${path}`,
      parents: [`X-${path}0`, `X-${path}1`] as [string, string],
      children: [`X-${path}`],
    })),
)
