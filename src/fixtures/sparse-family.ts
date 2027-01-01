import { requireGraph } from '../engine/graph.ts'
import type { Graph } from '../engine/model.ts'

export const sparseFocalId = 'S-R'

export const sparseFamily: Graph = requireGraph(
  [
    {
      id: 'S-R',
      label: 'Irene Walsh',
      birth: '1952',
      deathRecorded: false,
      families: [{ id: 'SF-R' }],
    },
    {
      id: 'S-R0',
      label: 'Owen Walsh',
      birth: '1920',
      death: '1991',
      deathRecorded: true,
      families: [{ id: 'SF-R0' }],
    },
    {
      id: 'S-R00',
      label: 'Hugh Walsh',
      birth: '1891',
      death: '1960',
      deathRecorded: true,
      families: [],
    },
  ],
  [
    {
      id: 'SF-R',
      parents: ['S-R0', null],
      children: ['S-R'],
    },
    {
      id: 'SF-R0',
      parents: ['S-R00', null],
      children: ['S-R0'],
    },
  ],
)
