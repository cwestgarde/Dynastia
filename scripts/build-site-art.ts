/**
 * Renders every picture on the website from the real poster engine, so what
 * visitors see is exactly what the studio prints.
 *
 *   npm run build:art
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import { acorn, drawLimbs, oakLeaf, spray, weather, type Limb, type OakPalette } from '../src/engine/art/oak.ts'
import { lerp, sampleSpline, seeded, type Pt } from '../src/engine/geometry.ts'
import { buildScene } from '../src/engine/scene.ts'
import { Sheet } from '../src/engine/sheet.ts'
import { renderSvg } from '../src/engine/svg.ts'
import { THEME_ORDER } from '../src/engine/themes.ts'
import { Typesetter } from '../src/engine/type.ts'
import { SAMPLE } from '../src/fixtures/sample.ts'
import { testFonts } from '../tests/helpers/fonts.ts'

const fonts = testFonts()
mkdirSync('public/art', { recursive: true })
mkdirSync('src/assets', { recursive: true })

const browser = await chromium.launch()

async function save(page: Page, svg: string, out: string, width: number, height: number, quality: number, crop?: [number, number, number, number]): Promise<void> {
  const [x, y, w, h] = crop ?? [0, 0, 1728, 1296]
  const data = await page.evaluate(
    async ({ svg, width, height, quality, x, y, w, h }) => {
      const image = new Image()
      const k = width / w
      const sized = svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${1728 * k}" height="${1296 * k}"`)
      image.src = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')!
      context.drawImage(image, -x * k, -y * k, 1728 * k, 1296 * k)
      void h
      return canvas.toDataURL('image/webp', quality)
    },
    { svg, width, height, quality, x, y, w, h },
  )
  const bytes = Buffer.from(data.split(',')[1]!, 'base64')
  writeFileSync(`public/art/${out}.webp`, bytes)
  console.log(`${out}.webp`, Math.round(bytes.length / 1024), 'KB')
}

const page = await browser.newPage()
const svgs = new Map<string, string>()
for (const theme of THEME_ORDER) {
  const svg = renderSvg(buildScene({ ...SAMPLE, theme, generations: 5, paper: '24x18', privacy: 'reveal', fonts }))
  svgs.set(theme, svg)
  await save(page, svg, `${theme}-1800`, 1800, 1350, 0.84)
  await save(page, svg, `${theme}-900`, 900, 675, 0.84)
}
// Close-ups at roughly twice print-viewing size.
const details: Array<[string, string, [number, number, number, number], number]> = [
  ['detail-oak', 'botanical', [596, 620, 560, 420], 1400],
  ['detail-leaves', 'botanical', [180, 380, 300, 300], 900],
  ['detail-imperial', 'imperial', [30, 30, 312, 390], 900],
  ['detail-evergreen', 'evergreen', [690, 200, 420, 280], 1100],
  ['detail-victorian', 'victorian', [590, 520, 420, 280], 1100],
  ['detail-celestial', 'celestial', [860, 440, 420, 420], 900],
]
for (const [name, theme, crop, width] of details) {
  await save(page, svgs.get(theme)!, name, width, Math.round((width * crop[3]) / crop[2]), 0.84, crop)
}

// --- Free-standing illustrations for the pages -------------------------------
const palette: OakPalette = {
  ink: '#2f2c21', wood: '#e4d8bd', leafInk: '#23402f',
  leaves: ['#b9c29d', '#a3b087', '#8d9f76', '#c6cba8'], acorn: '#c6ab77',
}
const night: OakPalette = {
  ink: '#c9b489', wood: '#1f4638', leafInk: '#c9b489', leaves: ['#1d4335', '#23503f', '#2a5a48'], acorn: '#2c5a48',
}
const always = (): boolean => true

function draw(width: number, height: number, paint: (sheet: Sheet) => void): string {
  const sheet = new Sheet(new Typesetter(fonts))
  paint(sheet)
  return renderSvg({
    width, height, paper: '24x18', theme: 'botanical', title: '', commands: sheet.commands,
    warnings: [], labels: [], populated: 0, capacity: 0, generations: 0,
  })
    .replace(' role="img" aria-label=""', ' aria-hidden="true"')
    .replace(/ width="[\d.]+" height="[\d.]+"/, '')
}

function branch(sheet: Sheet, spine: Pt[], girth: [number, number], colours: OakPalette, seed: number, leaf: number, every: number, sides: Pt[][] = []): void {
  const rng = seeded(seed)
  const make = (points: Pt[], from: number, to: number): Limb => {
    const path = sampleSpline(points, 12)
    return weather(path, path.map((_, i) => lerp(from, to, (i / (path.length - 1)) ** 0.85)), rng, 1.5)
  }
  const limbs = [make(spine, girth[0], girth[1]), ...sides.map((s) => make(s, girth[0] * 0.42, 1.4))]
  drawLimbs(sheet, limbs, rng, colours)
  for (const limb of limbs) {
    for (let i = 6; i < limb.points.length - 1; i += every) {
      const p = limb.points[i]!
      const q = limb.points[i + 1]!
      const heading = Math.atan2(q[1] - p[1], q[0] - p[0])
      for (const side of [-1, 1]) {
        if (rng() < 0.2) continue
        spray(sheet, rng, p, heading + side * rng.between(0.5, 1.15), leaf * rng.between(0.9, 1.9), leaf * rng.between(0.85, 1.1), colours, always, {
          acorns: rng() < 0.3 ? 2 : 0, leaves: rng.pick([3, 4, 5]),
        })
      }
    }
    const end = limb.points.at(-1)!
    const before = limb.points.at(-3)!
    spray(sheet, rng, end, Math.atan2(end[1] - before[1], end[0] - before[0]), leaf * 1.6, leaf, colours, always, { leaves: 5 })
  }
}

// A bough that reaches in from the edge of the page.
writeFileSync('public/art/bough.svg', draw(900, 590, (s) => branch(
  s, [[-30, 220], [150, 260], [330, 238], [520, 284], [690, 266]], [34, 5], palette, 41, 56, 6,
  [[[170, 260], [280, 332], [400, 400], [480, 480]], [[360, 242], [450, 182], [560, 154]]],
)))

// Roots for the dark sections.
writeFileSync('public/art/roots.svg', draw(1440, 360, (sheet) => {
  const rng = seeded(9)
  const limbs: Limb[] = []
  const root = (points: Pt[], from: number): void => {
    const path = sampleSpline(points, 12)
    limbs.push(weather(path, path.map((_, i) => lerp(from, 1, (i / (path.length - 1)) ** 0.7)), rng, 1.3))
  }
  for (const side of [-1, 1]) {
    const x = (v: number): number => 720 + side * v
    root([[x(30), -40], [x(70), 40], [x(190), 92], [x(360), 112], [x(560), 158], [x(720), 168]], 62)
    root([[x(24), -40], [x(50), 60], [x(130), 150], [x(250), 212], [x(400), 250], [x(520), 318]], 46)
    root([[x(12), -40], [x(20), 80], [x(60), 190], [x(120), 262], [x(170), 352]], 38)
    root([[x(260), 100], [x(330), 158], [x(450), 192], [x(560), 236]], 14)
    root([[x(180), 180], [x(200), 240], [x(260), 300], [x(290), 352]], 12)
    root([[x(430), 122], [x(520), 104], [x(640), 92], [x(740), 110]], 11)
  }
  root([[720, -40], [712, 80], [728, 200], [716, 300], [722, 356]], 34)
  drawLimbs(sheet, limbs, rng, night)
}))

// The small divider draws itself: a stem, then leaves in order.
const sprig = draw(384, 64, (sheet) => {
  const rng = seeded(5)
  sheet.step = 0
  const limb = sampleSpline([[14, 34], [90, 27], [180, 34], [270, 27], [346, 32]], 10)
  const soft: OakPalette = { ...palette, ink: '#4b4a37' }
  drawLimbs(sheet, [weather(limb, limb.map((_, i) => lerp(3.4, 1.1, i / (limb.length - 1))), rng, 0.4)], rng, soft)
  let step = 1
  for (let x = 46; x < 346; x += 32) {
    sheet.step = step
    const i = Math.round(((x - 14) / 332) * (limb.length - 1))
    const p = limb[i]!
    const up = step % 2 ? -1 : 1
    oakLeaf(sheet, rng, p[0], p[1], up * rng.between(0.6, 0.85), 30, soft)
    if (step % 3 === 0) acorn(sheet, p[0] - 7, p[1], -up * 1.1, 14, soft)
    step += 1
  }
  sheet.step = step
  oakLeaf(sheet, rng, 340, 32, 0.05, 30, soft)
})
writeFileSync('src/assets/sprig.svg', sprig)

const mark = draw(64, 64, (sheet) => {
  const rng = seeded(12)
  const bold: OakPalette = { ink: '#183c30', wood: '#e9dfc7', leafInk: '#183c30', leaves: ['#9fae88'], acorn: '#c3a46a' }
  oakLeaf(sheet, rng, 30, 20, Math.PI * 0.82, 34, bold, 1)
  oakLeaf(sheet, rng, 33, 20, Math.PI * 0.16, 34, bold, 1)
  acorn(sheet, 32, 24, Math.PI / 2, 30, bold)
})
writeFileSync('public/art/mark.svg', mark)
writeFileSync('public/favicon.svg', mark)
for (const [name, text] of [['sprig', sprig], ['mark', mark]] as const) console.log(name, Math.round(text.length / 1024), 'KB')

await browser.close()
