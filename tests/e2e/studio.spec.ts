import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const FILE = 'tests/fixtures/harbour.ged'
const PRIVATE = ['Zephyrine', 'Harbour', 'Lindqvist', 'Pemberton']

/** Every address and body the page sends, so we can prove the family is never among them. */
function watch(page: Page) {
  const sent: string[] = []
  const errors: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith('blob:')) sent.push(`${request.method()} ${request.url()} ${request.postData() ?? ''}`)
  })
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  return { sent, errors }
}

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Poster settings' }).getByRole('button', { name })
const poster = (page: Page) => page.getByRole('img', { name: /^Your poster/ })

async function openFamily(page: Page, name = 'Nora Zephyrine Harbour') {
  await page.goto('/studio')
  await page.getByLabel('Family file').setInputFiles(FILE)
  await page.getByRole('button', { name }).click()
  await expect(poster(page)).toBeVisible({ timeout: 20_000 })
}

test('the landing page leads into the sample', async ({ page }) => {
  const { errors } = watch(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Every family has a story. Give yours a place on the wall.')
  await page.getByRole('radio', { name: /Victorian/ }).click()
  await expect(page.getByRole('img', { name: /Framed sample of Victorian/ })).toBeVisible()
  await page.getByRole('link', { name: 'Try it in the studio' }).click()
  await expect(page.getByRole('radio', { name: 'Victorian' })).toBeChecked()
  await expect(poster(page)).toBeVisible({ timeout: 20_000 })
  expect(errors).toEqual([])
})

test('a family file becomes a print without leaving the device', async ({ page }) => {
  const { sent, errors } = watch(page)
  await openFamily(page)

  // Two people may be living, and one has two sets of parents.
  await expect(page.getByText('has more than one set of parents')).toBeVisible()
  await page.getByRole('button', { name: 'Review family' }).click()
  await page.getByText('Adoptive parents').click()
  await expect(page.getByLabel('Father’s mother')).toHaveValue('Ivy Pemberton')
  await expect(page.getByText('2 people who may be living are shown')).toBeVisible()
  await expect(page.getByLabel('The heart of the tree', { exact: true })).toHaveValue('Living')
  await page.getByRole('checkbox', { name: 'Nora Zephyrine Harbour' }).check()
  await expect(page.getByLabel('The heart of the tree', { exact: true })).toHaveValue('Nora Zephyrine Harbour')

  await tab(page, 'Title').click()
  await page.getByRole('textbox', { name: 'Title' }).fill('Harbour and Pemberton')
  await tab(page, 'Design').click()
  await page.locator('.thumbs').getByText('Celestial').click()
  await expect(page.getByRole('img', { name: 'Your poster: Harbour and Pemberton' })).toBeVisible()

  await page.getByRole('button', { name: 'Download' }).click()
  const pdf = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  const file = await pdf
  expect(file.suggestedFilename()).toBe('family-tree.pdf')
  const bytes = await readFile(await file.path())
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(bytes.toString('latin1')).not.toContain('Harbour')

  const copy = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save a copy' }).click()
  const saved = await (await copy).path()
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  const stored = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, (await indexedDB.databases()).length, (await caches.keys()).length]))
  expect(stored).toBe('[{},{},"",0,0]')
  for (const word of PRIVATE) expect(sent.join('\n')).not.toContain(word)
  expect(sent.every((line) => line.startsWith('GET http://127.0.0.1'))).toBe(true)

  // Close the family, then pick up again from the saved copy.
  await page.getByRole('button', { name: 'Close this family' }).click()
  await page.getByRole('button', { name: 'Close family' }).click()
  await expect(page.getByRole('heading', { name: 'Let’s begin with your family.' })).toBeVisible()
  expect(await page.content()).not.toContain('Harbour')
  await page.getByLabel('Family file').setInputFiles({ name: 'family-tree-poster.json', mimeType: 'application/json', buffer: await readFile(saved) })
  await expect(page.getByRole('img', { name: 'Your poster: Harbour and Pemberton' })).toBeVisible({ timeout: 20_000 })
  expect(errors).toEqual([])
})

test('undo, redo and every choice survive a change of design', async ({ page }) => {
  await page.goto('/studio/sample')
  await expect(poster(page)).toBeVisible({ timeout: 20_000 })
  await tab(page, 'Style').click()
  await page.getByText('Autumn oak').click()
  await tab(page, 'Design').click()
  await page.locator('.thumbs').getByText('Imperial Dynasty').click()
  await page.locator('.thumbs').getByText('Botanical Heritage').click()
  await tab(page, 'Style').click()
  await expect(page.getByRole('radio', { name: 'Autumn oak' })).toBeChecked()
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('radio', { name: 'Sage and oak' })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(page.getByRole('radio', { name: 'Autumn oak' })).toBeChecked()
})

test('a name on the poster opens its own field', async ({ page }) => {
  await page.goto('/studio/sample')
  await expect(poster(page)).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Edit Helen Ward' }).click()
  const field = page.getByLabel('Mother', { exact: true })
  await expect(field).toBeFocused()
  await field.fill('Nell Ward')
  await expect(page.getByRole('button', { name: 'Edit Nell Ward' })).toBeVisible()
  await page.getByRole('button', { name: 'Use the original, Helen Ward' }).click()
  await expect(field).toHaveValue('Helen Ward')
})

test('zoom, full screen and returning from the home page', async ({ page }) => {
  await openFamily(page)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByRole('button', { name: 'Show the whole picture' })).toBeEnabled()
  await page.getByRole('button', { name: 'Show the whole picture' }).click()
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled()
  await page.getByRole('button', { name: 'Full screen' }).click()
  await page.getByRole('button', { name: 'Close full screen' }).click()
  await page.getByRole('link', { name: 'Dynastia' }).click()
  await page.getByRole('link', { name: 'Create your family tree' }).first().click()
  await expect(poster(page)).toBeVisible({ timeout: 20_000 })
})

test('files that cannot be opened are explained', async ({ page }) => {
  await page.goto('/studio')
  const give = (name: string, text: string) =>
    page.getByLabel('Family file').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) })
  await give('notes.ged', 'Dear diary')
  await expect(page.getByRole('alert')).toContainText('does not look like a family tree file')
  await give('family.zip', 'PK')
  await expect(page.getByRole('alert')).toContainText('compressed folder')
  await give('poster.json', '{}')
  await expect(page.getByRole('alert')).toContainText('could not be opened')
  await give('empty.ged', '')
  await expect(page.getByRole('alert')).toContainText('empty')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  for (const path of ['/', '/studio', '/studio/sample']) {
    test(`${path} fits the screen`, async ({ page }) => {
      await page.goto(path)
      await page.waitForTimeout(500)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    })
  }
})
