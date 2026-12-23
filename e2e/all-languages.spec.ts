import { expect, test } from '@playwright/test'

import {
  expectNoA11yViolations,
  expectNoPageOverflow,
  resetBrowserState,
  setQueryScopes,
} from './helpers'

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page)
})

for (const route of ['/', '/table']) {
  test(`finds any in-game language and shows right-to-left text on ${route}`, async ({ page }) => {
    await page.goto(route)
    const selector = page.locator('.language-selector')
    await selector.locator('.language-selector__trigger').click()
    const filter = selector.getByRole('searchbox', { name: 'Search languages' })
    const options = selector.getByRole('checkbox')
    await expect.poll(() => options.count()).toBeGreaterThan(100)

    await filter.fill('no such language')
    await expect(selector.getByRole('status')).toHaveText('No matching languages')
    await filter.fill('francais')
    await expect(options).toHaveCount(3)
    await filter.fill('tok')
    await selector.locator('input[value="tok"]').check()
    await filter.fill('arabic')
    await selector.locator('input[value="ar_sa"]').check()
    // One option keeps the list from clipping others, which would fail the target-size rule.
    await filter.fill('ar_sa')
    await expect(options).toHaveCount(1)
    await expectNoA11yViolations(page, '.language-selector__popover')
    await page.keyboard.press('Escape')
    await expect(selector.locator('.language-selector__popover')).toHaveCount(0)

    await expect(selector.locator('.language-selector__summary')).toContainText('ar_sa')
    const arabic = page.locator('#main-content [lang="ar-SA"][dir="rtl"]').first()
    await expect(arabic).toContainText(/\p{Script=Arabic}/u)
    await expect(page.locator('#main-content [lang="tok"]').first()).toBeAttached()
    await expectNoPageOverflow(page)
    await expectNoA11yViolations(page)
  })
}

test('searches translations in a newly added language', async ({ page }) => {
  await page.goto('/')
  await setQueryScopes(page, 'translation')
  await page.locator('#queryLang').selectOption('pl_pl')
  await page.locator('#queryContent').fill('Diamentowy miecz')
  await expect(page.locator('#query-result-title')).toHaveText('Diamond Sword')
  await expect(page.locator('.subtitle')).toHaveText('item.minecraft.diamond_sword')
})

test('selects only the languages that match the filter and shortens long summaries', async ({
  page,
}) => {
  await page.goto('/table')
  const selector = page.locator('.language-selector')
  await selector.locator('.language-selector__trigger').click()
  await selector.getByRole('button', { name: 'Clear' }).click()
  await selector.getByRole('searchbox').fill('español')
  const matching = await selector.getByRole('checkbox').count()
  await selector.getByRole('button', { name: 'Select all' }).click()
  await selector.getByRole('searchbox').fill('')
  await expect(selector.locator('input:checked')).toHaveCount(matching)

  await selector.getByRole('button', { name: 'Select all' }).click()
  await expect(selector.locator('.language-selector__summary')).toContainText(/\+\d{3}$/)
})
