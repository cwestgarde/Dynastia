import type { FaceId } from './type.ts'

/** Design data only. How each design is drawn lives in `compositions/`. */

export type ThemeId =
  | 'botanical'
  | 'imperial'
  | 'evergreen'
  | 'victorian'
  | 'celestial'
  | 'contemporary'

export type Colourway = {
  id: string
  name: string
  paper: string
  /** A second ground for panels and bands. */
  ground: string
  /** Main lettering. */
  ink: string
  /** Dates and quiet lettering. */
  soft: string
  /** Connectors and drawn lines. */
  line: string
  accent: string
  accent2: string
  tints: readonly string[]
}

export type Setting = {
  face: FaceId
  tracking?: number
  caps?: boolean
  smallCaps?: boolean
  /** Evens out faces that look smaller or larger at the same point size. */
  scale?: number
}

export type TypeSystem = {
  title: Setting
  note: Setting
  /** The person at the heart of the tree. */
  focal: Setting
  given: Setting
  surname: Setting
  dates: Setting
}

export type Theme = {
  id: ThemeId
  name: string
  mood: string
  description: string
  arrangement: string
  dark: boolean
  type: TypeSystem
  colourways: readonly [Colourway, ...Colourway[]]
}

export const THEMES: Record<ThemeId, Theme> = {
  botanical: {
    id: 'botanical',
    name: 'Botanical Heritage',
    mood: 'An engraved oak on warm ivory',
    description:
      'Drawn in the manner of a natural history plate. Your family grows through the limbs of a single oak, each name resting where a branch divides.',
    arrangement: 'A living oak, rising from root to crown',
    dark: false,
    type: {
      title: { face: 'cormorant', tracking: 0.005 },
      note: { face: 'cormorantItalic', scale: 1.06 },
      focal: { face: 'cormorantBold' },
      given: { face: 'cormorantBold', scale: 1.1 },
      surname: { face: 'cormorantBold', scale: 1.1 },
      dates: { face: 'garamondItalic' },
    },
    colourways: [
      {
        id: 'sage', name: 'Sage and oak', paper: '#fbf8ef', ground: '#f1ead9',
        ink: '#1f3329', soft: '#5d6552', line: '#2f2c21', accent: '#a07f45', accent2: '#eadfc6',
        tints: ['#c3caa8', '#aab68f', '#93a47b', '#b7bd93', '#d0d1b0'],
      },
      {
        id: 'autumn', name: 'Autumn oak', paper: '#fbf6ea', ground: '#f2e6d0',
        ink: '#3b2618', soft: '#76604a', line: '#33241a', accent: '#a5632d', accent2: '#eddcc0',
        tints: ['#dcb277', '#c98f52', '#b97845', '#d9bf8b', '#c7a465'],
      },
      {
        id: 'winter', name: 'Ink and linen', paper: '#faf8f3', ground: '#eeebe3',
        ink: '#23282b', soft: '#62676a', line: '#292c2e', accent: '#7d7a70', accent2: '#eceae3',
        tints: ['#e4e3dc', '#d7d8d2', '#c8cbc6', '#eeede7', '#dcdcd4'],
      },
    ],
  },
  imperial: {
    id: 'imperial',
    name: 'Imperial Dynasty',
    mood: 'An illuminated page in burgundy and gold',
    description:
      'A manuscript leaf with a gilded border and painted vine. Your parents’ lines open like two wings from a central shield of honour.',
    arrangement: 'Two wings around a central shield',
    dark: false,
    type: {
      title: { face: 'uncial' },
      note: { face: 'garamondItalic' },
      focal: { face: 'uncial' },
      given: { face: 'garamondBold' },
      surname: { face: 'garamondBold' },
      dates: { face: 'garamondItalic' },
    },
    colourways: [
      {
        id: 'burgundy', name: 'Burgundy and gold', paper: '#f8f0dc', ground: '#6d1a2a',
        ink: '#3a1418', soft: '#77553f', line: '#8a6424', accent: '#c29a45', accent2: '#e8cf8e',
        tints: ['#6d1a2a', '#234a3c', '#1f3a5c', '#a8442f'],
      },
      {
        id: 'lapis', name: 'Lapis and gold', paper: '#f7f1e0', ground: '#1d3560',
        ink: '#16233d', soft: '#5c5a52', line: '#8a6424', accent: '#c09a48', accent2: '#e7d197',
        tints: ['#1d3560', '#7c2231', '#2c5646', '#8f6a2b'],
      },
      {
        id: 'verdigris', name: 'Verdigris and gold', paper: '#f7f2e1', ground: '#1e4a40',
        ink: '#15302a', soft: '#5a5f4e', line: '#84642a', accent: '#bd9747', accent2: '#e6d296',
        tints: ['#1e4a40', '#7a2a2c', '#2b4668', '#946c2c'],
      },
    ],
  },
  evergreen: {
    id: 'evergreen',
    name: 'Evergreen',
    mood: 'Gilt tooling on deep forest green',
    description:
      'Borrowed from the covers of fine cloth-bound books. Generations open outwards as a gilded fan, framed by pine boughs and lettered along the curve.',
    arrangement: 'A gilded fan, opening outwards',
    dark: true,
    type: {
      title: { face: 'cinzel', tracking: 0.08, caps: true },
      note: { face: 'garamondItalic' },
      focal: { face: 'marcellus' },
      given: { face: 'marcellus' },
      surname: { face: 'marcellus' },
      dates: { face: 'garamondItalic' },
    },
    colourways: [
      {
        id: 'forest', name: 'Forest and brass', paper: '#15342a', ground: '#0f2920',
        ink: '#f0e2b9', soft: '#cdb987', line: '#c6a65f', accent: '#dcc07c', accent2: '#8d7a47',
        tints: ['#1b4034', '#244c3e', '#2d5948'],
      },
      {
        id: 'oxblood', name: 'Oxblood and gold', paper: '#47171c', ground: '#391115',
        ink: '#f5e3bd', soft: '#dabd8c', line: '#cba35c', accent: '#e0c07c', accent2: '#94703f',
        tints: ['#541f24', '#61282c', '#6d3034'],
      },
      {
        id: 'navy', name: 'Navy and silver gilt', paper: '#1a2b42', ground: '#132236',
        ink: '#eeeadb', soft: '#c3c1b0', line: '#b9b294', accent: '#d8d0ae', accent2: '#7b7a69',
        tints: ['#21354f', '#2a405c', '#334a68'],
      },
    ],
  },
  victorian: {
    id: 'victorian',
    name: 'Victorian',
    mood: 'Sepia engraving with a wreath of ivy',
    description:
      'After the family records once bound into the front of a Bible. A wreathed centrepiece, with your father’s people rising above and your mother’s below.',
    arrangement: 'A wreath, with a family above and below',
    dark: false,
    type: {
      title: { face: 'fell', tracking: 0.01 },
      note: { face: 'fellItalic' },
      focal: { face: 'fell' },
      given: { face: 'caslon', scale: 0.86 },
      surname: { face: 'caslon', scale: 0.86 },
      dates: { face: 'caslonItalic', scale: 0.86 },
    },
    colourways: [
      {
        id: 'sepia', name: 'Sepia', paper: '#f5ecd8', ground: '#ebdcbf',
        ink: '#3c2617', soft: '#775a40', line: '#5a3c25', accent: '#8a5f38', accent2: '#e3cfab',
        tints: ['#dcc49b', '#cfb385', '#e6d4b2'],
      },
      {
        id: 'rose', name: 'Pressed rose', paper: '#f8ede4', ground: '#efdace',
        ink: '#472226', soft: '#84595a', line: '#693a3c', accent: '#9c5a58', accent2: '#ead0c4',
        tints: ['#e2bdb0', '#d4a69b', '#ecd3c8'],
      },
      {
        id: 'ivy', name: 'Ivy', paper: '#f4f0dd', ground: '#e3e2c6',
        ink: '#27341f', soft: '#626b4b', line: '#3f4f30', accent: '#74803f', accent2: '#d5d9b5',
        tints: ['#c3cb9f', '#aebb88', '#d6dabb'],
      },
    ],
  },
  celestial: {
    id: 'celestial',
    name: 'Celestial',
    mood: 'A star chart in midnight blue',
    description:
      'An engraved chart of the heavens with your name at its centre. Each generation travels its own orbit, joined as constellations.',
    arrangement: 'Orbits around a radiant sun',
    dark: true,
    type: {
      title: { face: 'caslonDisplay', tracking: 0.1, caps: true },
      note: { face: 'cormorantItalic', scale: 1.1 },
      focal: { face: 'caslonDisplay', tracking: 0.02 },
      given: { face: 'cormorantBold', scale: 1.1 },
      surname: { face: 'cormorantBold', scale: 1.1 },
      dates: { face: 'garamondItalic' },
    },
    colourways: [
      {
        id: 'midnight', name: 'Midnight', paper: '#101c36', ground: '#0b1529',
        ink: '#f3ecd6', soft: '#bdbfc0', line: '#8f9bb5', accent: '#dcc48a', accent2: '#4a5b7e',
        tints: ['#182747', '#213257', '#2b3e67'],
      },
      {
        id: 'dusk', name: 'Violet dusk', paper: '#2a1f33', ground: '#211828',
        ink: '#f5eadb', soft: '#c9bac0', line: '#a08fa5', accent: '#e0bd92', accent2: '#5f4e69',
        tints: ['#35283f', '#41324c', '#4e3d59'],
      },
      {
        id: 'day', name: 'Chart paper', paper: '#f5f1e4', ground: '#e9e3d0',
        ink: '#1b2a49', soft: '#5a6378', line: '#5d6c8c', accent: '#a67f3c', accent2: '#c3c7cc',
        tints: ['#e6e5dc', '#dadcd9', '#cdd2d5'],
      },
    ],
  },
  contemporary: {
    id: 'contemporary',
    name: 'Contemporary',
    mood: 'Quiet geometry and open space',
    description:
      'A modern print with nothing to spare. Half-circles join each couple, widening with every generation across an open page.',
    arrangement: 'Nested arcs, reading left to right',
    dark: false,
    type: {
      title: { face: 'jostLight', tracking: -0.01 },
      note: { face: 'jost', scale: 0.84 },
      focal: { face: 'jost' },
      given: { face: 'jost', scale: 0.94 },
      surname: { face: 'jost', scale: 0.94 },
      dates: { face: 'jost', scale: 0.9 },
    },
    colourways: [
      {
        id: 'clay', name: 'Clay', paper: '#f4f0ea', ground: '#e6ddd1',
        ink: '#2b2a28', soft: '#726b62', line: '#2b2a28', accent: '#b4674a', accent2: '#d9cdbf',
        tints: ['#ebe4da', '#e2d7ca', '#d8c9b9'],
      },
      {
        id: 'moss', name: 'Moss', paper: '#f2f1ea', ground: '#dfe0d3',
        ink: '#272b26', soft: '#676c60', line: '#272b26', accent: '#62754f', accent2: '#cfd2c0',
        tints: ['#e6e7db', '#d9dccb', '#cbd0ba'],
      },
      {
        id: 'slate', name: 'Slate', paper: '#1f2426', ground: '#282e30',
        ink: '#f0ece3', soft: '#aaa9a2', line: '#d9d4c8', accent: '#d09a6c', accent2: '#4a5052',
        tints: ['#272d2f', '#2f3638', '#384042'],
      },
    ],
  },
}

export const THEME_ORDER: readonly ThemeId[] = [
  'botanical',
  'imperial',
  'evergreen',
  'victorian',
  'celestial',
  'contemporary',
]

export type LetteringId = 'original' | 'bookish' | 'graceful' | 'clean'

const same = (face: FaceId, bold: FaceId, italic: FaceId, scale = 1): TypeSystem => ({
  title: { face },
  note: { face: italic, scale },
  focal: { face: bold },
  given: { face: bold, scale },
  surname: { face: bold, scale },
  dates: { face: italic, scale },
})

export const LETTERING: Record<LetteringId, { name: string; sample: FaceId | null; type: TypeSystem | null }> = {
  original: { name: 'As designed', sample: null, type: null },
  bookish: { name: 'Bookish', sample: 'garamondBold', type: same('garamond', 'garamondBold', 'garamondItalic') },
  graceful: { name: 'Graceful', sample: 'cormorantBold', type: same('cormorant', 'cormorantBold', 'cormorantItalic', 1.1) },
  clean: { name: 'Clean', sample: 'jost', type: same('jostLight', 'jost', 'jost', 0.92) },
}

export function colourwayOf(theme: Theme, id: string | undefined): Colourway {
  return theme.colourways.find((c) => c.id === id) ?? theme.colourways[0]
}

export function typeSystemOf(theme: Theme, lettering: LetteringId): TypeSystem {
  return LETTERING[lettering].type ?? theme.type
}

export function facesFor(theme: Theme, lettering: LetteringId): FaceId[] {
  const faces = Object.values(typeSystemOf(theme, lettering)).map((setting) => setting.face)
  return [...new Set<FaceId>([...faces, 'garamond'])]
}
