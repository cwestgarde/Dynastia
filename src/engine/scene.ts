import { COMPOSITIONS } from './compositions/index.ts'
import { Canvas } from './compositions/context.ts'
import type { Graph, PaperSize, PedigreeWarning } from './model.ts'
import { paperSize } from './paper.ts'
import type { PrivacyMode } from './privacy.ts'
import { Sheet, type Box, type SceneCommand } from './sheet.ts'
import { colourwayOf, THEMES, typeSystemOf, type LetteringId, type ThemeId } from './themes.ts'
import { buildTree, type DateMode } from './tree.ts'
import { Typesetter, type FontLibrary } from './type.ts'

export type { SceneCommand } from './sheet.ts'

export type SceneLabel = {
  path: string
  personId: string | null
  name: string
  dates: string
  /** Where the label sits on the sheet, in points. */
  box: Box | null
}

export type Scene = {
  width: number
  height: number
  paper: PaperSize
  theme: ThemeId
  title: string
  commands: SceneCommand[]
  warnings: PedigreeWarning[]
  labels: SceneLabel[]
  populated: number
  capacity: number
  generations: number
}

export type SceneOptions = {
  graph: Graph
  focalId: string
  generations: number
  paper: PaperSize
  title: string
  dedication?: string
  theme?: ThemeId
  colourway?: string
  lettering?: LetteringId
  /** Multiplies name sizes where there is room, from about 0.85 to 1.25. */
  nameScale?: number
  dates?: DateMode
  privacy: PrivacyMode
  nameOverrides?: Record<string, string>
  familyChoices?: Record<string, string>
  revealed?: Record<string, boolean>
  fonts: FontLibrary
}

export function buildScene(options: SceneOptions): Scene {
  const theme = THEMES[options.theme ?? 'botanical']
  const paper = paperSize(options.paper)
  const tree = buildTree({
    graph: options.graph,
    focalId: options.focalId,
    generations: options.generations,
    privacy: options.privacy,
    dates: options.dates ?? 'years',
    ...(options.nameOverrides ? { nameOverrides: options.nameOverrides } : {}),
    ...(options.familyChoices ? { familyChoices: options.familyChoices } : {}),
    ...(options.revealed ? { revealed: options.revealed } : {}),
  })
  const sheet = new Sheet(new Typesetter(options.fonts))
  const canvas = new Canvas({
    sheet,
    tree,
    paper,
    colours: colourwayOf(theme, options.colourway),
    type: typeSystemOf(theme, options.lettering ?? 'original'),
    title: options.title.trim() || 'Our Family',
    dedication: options.dedication?.trim() ?? '',
    nameScale: options.nameScale ?? 1,
  })
  COMPOSITIONS[theme.id](canvas)

  const placed = new Map(canvas.labels.map((label) => [label.path, label.box]))
  return {
    width: paper.width,
    height: paper.height,
    paper: options.paper,
    theme: theme.id,
    title: canvas.title,
    commands: sheet.commands,
    warnings: [...tree.warnings, ...sheet.warnings],
    labels: tree.nodes.map((node) => ({
      path: node.path,
      personId: node.personId,
      name: [node.name.given, node.name.surname].filter(Boolean).join(' '),
      dates: node.dates,
      box: placed.get(node.path) ?? null,
    })),
    populated: tree.pedigree.populated,
    capacity: tree.pedigree.capacity,
    generations: tree.generations,
  }
}

export function sceneText(scene: Scene): string[] {
  return scene.commands.flatMap((command) => (command.type === 'text' ? [command.text] : []))
}
