import type { PaperSize } from '../engine/model.ts'
import type { LetteringId, ThemeId } from '../engine/themes.ts'
import type { DateMode } from '../engine/tree.ts'

/** Everything the user can change about a poster. The family itself is separate. */
export type Design = {
  focalId: string
  generations: number
  theme: ThemeId
  /** Remembered per design, so trying another one never loses a choice. */
  colourways: Partial<Record<ThemeId, string>>
  lettering: LetteringId
  nameScale: number
  paper: PaperSize
  title: string
  dedication: string
  dates: DateMode
  nameOverrides: Record<string, string>
  familyChoices: Record<string, string>
  revealed: Record<string, boolean>
}

export function newDesign(focalId: string, title: string, generations: number): Design {
  return {
    focalId, title, generations,
    theme: 'botanical', colourways: {}, lettering: 'original', nameScale: 1,
    paper: '24x18', dedication: '', dates: 'years',
    nameOverrides: {}, familyChoices: {}, revealed: {},
  }
}

export type History = {
  past: Design[]
  present: Design
  future: Design[]
  /** Successive edits to one field count as a single step. */
  field: string | null
  at: number
}

export type HistoryAction =
  | { type: 'change'; patch: Partial<Design>; field?: string; at: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'load'; design: Design }

export const openHistory = (design: Design): History => ({ past: [], present: design, future: [], field: null, at: 0 })

export function history(state: History, action: HistoryAction): History {
  switch (action.type) {
    case 'load':
      return openHistory(action.design)
    case 'change': {
      const present = { ...state.present, ...action.patch }
      const joined = action.field !== undefined && action.field === state.field && action.at - state.at < 1200
      return {
        past: joined ? state.past : [...state.past.slice(-99), state.present],
        present,
        future: [],
        field: action.field ?? null,
        at: action.at,
      }
    }
    case 'undo': {
      const previous = state.past.at(-1)
      if (!previous) return state
      return { past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future], field: null, at: 0 }
    }
    case 'redo': {
      const [next, ...future] = state.future
      if (!next) return state
      return { past: [...state.past, state.present], present: next, future, field: null, at: 0 }
    }
  }
}
