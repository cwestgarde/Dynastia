/** Photograph a page at several widths: npx tsx scripts/shoot.ts /path name [widths] */
import { chromium } from '@playwright/test'

const [path = '/', name = 'page', widths = '1440,1280,768,390'] = process.argv.slice(2)
const browser = await chromium.launch()
for (const width of widths.split(',').map(Number)) {
  const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 900 } })
  page.on('console', (message) => { if (message.type() === 'error') console.log(width, message.text()) })
  page.on('pageerror', (error) => console.log(width, error.message))
  await page.goto(`http://127.0.0.1:5173${path}`, { waitUntil: 'networkidle' })
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(120)
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(1800)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  console.log(width, 'height', height, 'overflow', overflow)
  await page.screenshot({ path: `artifacts/${name}-${width}-top.png` })
  await page.screenshot({ path: `artifacts/${name}-${width}.png`, fullPage: true })
  await page.close()
}
await browser.close()
