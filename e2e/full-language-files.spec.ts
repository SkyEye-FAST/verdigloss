import fs from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { expectNoA11yViolations, expectNoPageOverflow, resetBrowserState } from './helpers'

test('switches query and table data together, persists the choice, and exports full entries', async ({
  page,
}) => {
  await resetBrowserState(page)
  await page.goto('/')
  const option = page.getByRole('checkbox', { name: 'Use full language files' })
  await expect(option).not.toBeChecked()
  await page.locator('#queryMode').selectOption('key')
  await page.locator('#queryContent').fill('gui.done')
  await expect(page.getByRole('alert')).toBeVisible()
  await option.check()
  await expect(page.locator('.result-section .subtitle')).toHaveText('gui.done')
  await expect(page.locator('#query-result-title')).toHaveText('Done')
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)

  await page.getByRole('link', { name: 'Table', exact: true }).click()
  await expect(page.getByRole('heading', { name: /translation table/i })).toBeVisible()
  await expect(option).toBeChecked()
  await page.getByRole('searchbox').fill('gui.done')
  await expect(page.getByTestId('translation-row')).toHaveCount(1)
  await page.getByText('Export', { exact: true }).click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON', exact: true }).click()
  const download = await downloaded
  const exported = await fs.readFile((await download.path())!, 'utf8')
  expect(exported).toContain('gui.done')
  expect(exported).toContain('Done')
  // Opening the export menu can scroll the search field partly under the sticky header.
  await page.evaluate(() => window.scrollTo(0, 0))
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)

  await page.reload()
  await expect(option).toBeChecked()
  await page.getByRole('searchbox').fill('gui.done')
  await expect(page.getByTestId('translation-row')).toHaveCount(1)
  await option.uncheck()
  await expect(page.getByTestId('translation-row')).toHaveCount(0)
  await page.goto('/')
  await expect(option).not.toBeChecked()
  await expect(page.locator('.result-section')).toHaveCount(0)
})

test('centres names and aligns longer text to the start', async ({ page }) => {
  await resetBrowserState(page)
  await page.goto('/')
  const translation = page.locator('.result-section .string').first()
  await expect(translation).toHaveCSS('text-align', 'center')
  await page.getByRole('checkbox', { name: 'Use full language files' }).check()
  await page.locator('#queryMode').selectOption('key')
  await page.locator('#queryContent').fill('advancements.adventure.spyglass_at_dragon.description')
  await expect(page.locator('#query-result-title')).toHaveText(
    'Look at the Ender Dragon through a Spyglass',
  )
  await expect(page.getByTestId('query-matches').getByRole('radio')).toBeChecked()
  await expect(translation).toHaveCSS('text-align', 'start')
  await expect(page.locator('#query-result-title')).toHaveCSS('text-align', 'start')
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)
})
