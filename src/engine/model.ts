export type FamilyLink = {
  id: string
  pedigree?: string
}

export type Person = {
  id: string
  label: string
  /** The family name exactly as recorded, when the record marks one. */
  surname?: string
  birth?: string
  death?: string
  deathRecorded: boolean
  families: FamilyLink[]
}

export type Family = {
  id: string
  parents: [string | null, string | null]
  children: string[]
}

export type Slot = {
  path: string
  personId: string | null
  warning?: string
}

export type Graph = {
  people: Map<string, Person>
  families: Map<string, Family>
}

export type GraphIssue = {
  code:
    | 'duplicate-id'
    | 'missing-person'
    | 'missing-family'
    | 'inconsistent-link'
  message: string
}

export type PedigreeWarning = {
  path: string
  code:
    | 'cycle'
    | 'missing-person'
    | 'missing-family'
    | 'multiple-families'
    | 'overflow'
    | 'missing-glyph'
    | 'unverified-shaping'
  message: string
}

export type PaperSize = '24x18' | 'A2'
