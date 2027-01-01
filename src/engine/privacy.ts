import type { Person } from './model.ts'

export type PrivacyMode = 'mask' | 'reveal'

export type DisplayPerson = {
  id: string
  label: string
  birth?: string
  death?: string
  living: boolean
  masked: boolean
}

export function isPotentiallyLiving(person: Person): boolean {
  return !person.deathRecorded
}

export function displayPerson(
  person: Person,
  mode: PrivacyMode,
  nameOverrides: Record<string, string> = {},
  revealed: Record<string, boolean> = {},
): DisplayPerson {
  const living = isPotentiallyLiving(person)
  const override = nameOverrides[person.id]
  const sourceLabel = override ?? person.label

  if (living && mode === 'mask' && !revealed[person.id]) {
    return {
      id: person.id,
      label: 'Living',
      living: true,
      masked: true,
    }
  }

  const display: DisplayPerson = {
    id: person.id,
    label: sourceLabel,
    living,
    masked: false,
  }
  if (person.birth) display.birth = person.birth
  if (person.death) display.death = person.death
  return display
}
