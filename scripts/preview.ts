/** Render designs to artifacts/ for inspection: tsx scripts/preview.ts [theme…] [--sparse] [--gens=4] [--pdf] [--a2] */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { renderPoster } from '../src/engine/render.ts'
import { THEME_ORDER, type ThemeId } from '../src/engine/themes.ts'
import { inventedFamily, inventedFocalId } from '../src/fixtures/invented-family.ts'
import { sparseFamily, sparseFocalId } from '../src/fixtures/sparse-family.ts'
import { stressFamily, stressFocalId } from '../src/fixtures/edge-families.ts'
import { testFonts, textFont } from '../tests/helpers/fonts.ts'

const args = process.argv.slice(2)
const flag = (name: string) => args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`))
const value = (name: string) => flag(name)?.split('=')[1]
const named = args.filter((a) => !a.startsWith('--')) as ThemeId[]
const themes = named.length > 0 ? named : THEME_ORDER
const kind = flag('sparse') ? 'sparse' : flag('stress') ? 'stress' : 'full'
const data = {
  full: { graph: inventedFamily, focalId: inventedFocalId, title: 'The Ellison Family' },
  sparse: { graph: sparseFamily, focalId: sparseFocalId, title: 'The Walsh Family' },
  stress: { graph: stressFamily, focalId: stressFocalId, title: 'The Featherstonehaugh-Cholmondeley Family' },
}[kind]
const generations = Number(value('gens') ?? (kind === 'sparse' ? 3 : 5))
const scale = Number(value('scale') ?? 1)
const colourway = value('colour')
const clipName = value('clip') ? 'detail' : ''
mkdirSync('artifacts', { recursive: true })
const browser = await chromium.launch()
for (const theme of themes) {
  const started = performance.now()
  const poster = await renderPoster({
    ...data,
    generations,
    theme,
    ...(colourway ? { colourway } : {}),
    paper: flag('a2') ? 'A2' : '24x18',
    dedication: 'The ancestors of Margaret Ellison, through five generations',
    privacy: 'reveal',
    nameScale: Number(value('names') ?? 1),
    fonts: testFonts(),
    textFont: textFont(),
  })
  const ms = Math.round(performance.now() - started)
  const name = `artifacts/${theme}-${kind}${generations}${colourway ? `-${colourway}` : ''}${flag('a2') ? '-a2' : ''}`
  writeFileSync(`${name}.svg`, poster.svg)
  writeFileSync(`${name}.pdf`, poster.pdf)
  const { width, height } = poster.scene
  const page = await browser.newPage({
    viewport: { width: Math.ceil(width), height: Math.ceil(height) },
    deviceScaleFactor: scale,
  })
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${poster.svg}`)
  const clip = value('clip')?.split(',').map(Number)
  await page.screenshot({
    path: clipName ? `${name}-${clipName}.png` : `${name}.png`,
    ...(clip ? { clip: { x: clip[0]!, y: clip[1]!, width: clip[2]!, height: clip[3]! } } : {}),
  })
  await page.close()
  console.log(theme, `${ms} ms`, `svg ${Math.round(poster.svg.length / 1024)} KB`, `pdf ${Math.round(poster.pdf.length / 1024)} KB`, poster.scene.commands.length, 'commands', poster.scene.warnings.map((w) => w.message))
}
await browser.close()
