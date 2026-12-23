import { expect, type Locator, test } from '@playwright/test'

import { expectNoA11yViolations, expectNoPageOverflow, resetBrowserState } from './helpers'

const values = (options: Locator) =>
  options.evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value))

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page)
  await page.goto('/')
  await expect(page.locator('.result-section tbody tr')).toHaveCount(4)
  await page.locator('.language-selector__trigger').click()
})

test('lists selected languages first without moving rows while they are ticked', async ({
  page,
}) => {
  const popover = page.locator('.language-selector__popover')
  const options = popover.getByRole('checkbox')
  await popover.getByRole('searchbox').fill('tok')
  await popover.locator('input[value="tok"]').check()
  await expect(popover).toContainText('5 selected')
  await popover.getByRole('searchbox').fill('')
  const pinned = ['zh_cn', 'zh_hk', 'zh_tw', 'lzh', 'tok']
  await expect.poll(async () => (await values(options)).slice(0, 5)).toEqual(pinned)

  await popover.locator('input[value="tok"]').uncheck()
  await expect(popover).toContainText('4 selected')
  expect((await values(options)).slice(0, 5)).toEqual(pinned)
  await expectNoPageOverflow(page)

  const trigger = page.locator('.language-selector__trigger')
  await trigger.click()
  await trigger.click()
  expect((await values(options)).slice(0, 5)).toEqual([...pinned.slice(0, 4), 'ja_jp'])
})

test('selects and clears only the matches of a search, and undoes it', async ({ page }) => {
  const popover = page.locator('.language-selector__popover')
  const undo = popover.getByRole('button', { name: 'Undo' })
  await expect(undo).toHaveCount(0)
  await popover.getByRole('searchbox').fill('español')
  const count = await popover.getByRole('checkbox').count()
  expect(count).toBeGreaterThan(1)
  await popover.getByRole('button', { name: 'Select all matches' }).click()
  await expect(popover).toContainText(`${count + 4} selected`)
  await expectNoA11yViolations(page, '.language-selector__popover > div:first-of-type')
  await popover.getByRole('button', { name: 'Clear matches' }).click()
  await expect(popover).toContainText('4 selected')

  await popover.getByRole('searchbox').fill('')
  await popover.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(popover).toContainText('0 selected')
  await undo.click()
  await expect(popover).toContainText('4 selected')
  await expect(undo).toHaveCount(0)
  await expect(popover.getByRole('button', { name: 'Select all' })).toBeFocused()
  await expect(page.locator('.result-section tbody tr')).toHaveCount(4)
})

test('selects a range with Shift and moves with the arrow keys', async ({ page }) => {
  const popover = page.locator('.language-selector__popover')
  const search = popover.getByRole('searchbox')
  const option = (value: string) => popover.locator(`input[value="${value}"]`)
  await option('ja_jp').click()
  await popover
    .locator('label')
    .filter({ has: page.locator('input[value="es_es"]') })
    .click({ modifiers: ['Shift'] })
  await expect(popover).toContainText('9 selected')
  for (const code of ['ja_jp', 'ko_kr', 'vi_vn', 'de_de', 'es_es'])
    await expect(option(code)).toBeChecked()
  await option('ja_jp').click({ modifiers: ['Shift'] })
  await expect(popover).toContainText('4 selected')

  await search.focus()
  await search.press('ArrowDown')
  await expect(option('zh_cn')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(option('zh_hk')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(option('zh_hk')).not.toBeChecked()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(search).toBeFocused()
  await search.fill('deutsch')
  await search.press('Enter')
  await expect(popover.getByRole('checkbox').first()).toBeFocused()
})
