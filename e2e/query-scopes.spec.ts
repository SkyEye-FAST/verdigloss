import { expect, type Page, test } from '@playwright/test'

import {
  expectNoA11yViolations,
  expectNoPageOverflow,
  resetBrowserState,
  setQueryScopes,
} from './helpers'

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page)
})

const matches = (page: Page) => page.getByTestId('query-matches').getByRole('radio')
const labels = (page: Page) => page.locator('.match-option__label')

test('finds strings in any of the chosen scopes', async ({ page }) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Query scope' })
  await expect(trigger).toHaveText('Source string')
  await expect(page.locator('#queryLang')).toBeHidden()
  await page.locator('#queryContent').fill('elytra')
  await expect.poll(() => matches(page).count()).toBeGreaterThan(0)
  const bySource = await matches(page).count()

  // Keys such as `item.minecraft.elytra` match as well, and each string is listed once.
  await setQueryScopes(page, 'source', 'key', 'translation')
  await expect(page.locator('#queryLang')).toBeVisible()
  await expect.poll(() => matches(page).count()).toBeGreaterThanOrEqual(bySource)
  await expect(page.locator('input[value="item.minecraft.elytra"]')).toHaveCount(1)

  await page.locator('#queryContent').fill('鞘翅')
  await expect(page.locator('#query-result-title')).toHaveText('Elytra')
  await expect(labels(page).first()).toContainText('鞘翅')
  await page.locator('#queryContent').fill('item.minecraft.elytra')
  await expect(page.locator('#query-result-title')).toHaveText('Elytra')
  await expect(labels(page).first()).toHaveText('Elytra')
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)

  await page.reload()
  await expect(trigger).toHaveText('All')
  await setQueryScopes(page)
  await expect(trigger).toHaveText('Choose scopes')
  await expect(page.getByRole('alert')).toHaveText('Choose at least one query scope.')
  await setQueryScopes(page, 'key')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.subtitle')).toHaveText('item.minecraft.elytra')
})

test('keeps the scope that an earlier version saved', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('verdigloss:query:scopes:v1'))
      localStorage.setItem('queryMode', 'key')
  })
  await page.goto('/')
  await expect(page.locator('#queryScope')).toHaveText('Translation key')
})

test('opens the scope menu with the keyboard and closes it again', async ({ page }) => {
  await page.goto('/')
  const trigger = page.locator('#queryScope')
  const menu = page.getByRole('group', { name: 'Query scope' })
  await trigger.focus()
  await trigger.press('ArrowDown')
  await expect(menu.getByRole('checkbox', { name: 'Source string' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await expect(trigger).toHaveText('Source string, Translation key')
  await expect(menu).toBeVisible()
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await trigger.click()
  await page.locator('#main-content').click({ position: { x: 1, y: 1 } })
  await expect(menu).toHaveCount(0)
})
