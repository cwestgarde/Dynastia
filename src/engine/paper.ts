import type { PaperSize } from './model.ts'

export const MM_TO_PT = 72 / 25.4
export const SAFE_MARGIN_PT = 12 * MM_TO_PT

export type Paper = {
  id: PaperSize
  width: number
  height: number
  label: string
}

export const PAPERS: Record<PaperSize, Paper> = {
  '24x18': {
    id: '24x18',
    width: 24 * 72,
    height: 18 * 72,
    label: '24 × 18 in',
  },
  A2: {
    id: 'A2',
    width: 594 * MM_TO_PT,
    height: 420 * MM_TO_PT,
    label: 'A2',
  },
}

export function paperSize(id: PaperSize): Paper {
  return PAPERS[id]
}
