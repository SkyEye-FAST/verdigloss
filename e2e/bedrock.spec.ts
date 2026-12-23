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

test('keeps Bedrock Edition off the standard translation page', async ({ page }) => {
  const bedrockRequests: string[] = []
  page.on('request', (request) => {
    if (/\/[a-z]{2}_[A-Z]{2}-[^/]+\.js$/.test(request.url())) bedrockRequests.push(request.url())
  })
  await page.goto('/')
  await page.locator('#queryContent').fill('tile.stone.stone.name')
  await setQueryScopes(page, 'key')
  await expect(page.getByRole('alert')).toHaveText('No matching translations found')
  await page.locator('#queryContent').fill('block.minecraft.stone')
  const result = page.locator('.result-section')
  await expect(result.locator('thead th')).toHaveText(['Language name', 'Translation'])
  await expect(result).not.toContainText('Bedrock')
  expect(bedrockRequests).toEqual([])

  await page.getByRole('link', { name: 'Bedrock Edition', exact: true }).click()
  await expect(page).toHaveURL(/\/bedrock$/)
  await expect.poll(() => bedrockRequests.length).toBeGreaterThan(0)
})

test('compares Bedrock Edition translations with the Java Edition ones', async ({ page }) => {
  await page.goto('/bedrock')
  await expect(page).toHaveTitle('Minecraft Bedrock Edition Translations - Verdigloss')
  const result = page.locator('.result-section')
  await expect(page.locator('#query-result-title')).toHaveText('The End')
  await expect(result.locator('thead th')).toHaveText([
    'Language name',
    'Bedrock Edition',
    'Java Edition (standard)',
  ])
  await expect(result.locator('tr.zh-cn td')).toHaveText(['末地', '末地'])
  await expect(result.locator('.reference-note')).toContainText('biome.minecraft.the_end')
  await expect(result.locator('.reference-note')).toContainText('not standard translations')
  await expect(result.locator('.reference-note')).not.toContainText(/\d/)
  await expect(result.locator('.reference-note')).toHaveCSS('text-align', 'center')
  await expect(result.locator('.minecraft-title')).toHaveText(
    /Minecraft Bedrock Edition Translations\s*Bedrock Edition [\d.]+\s*Java Edition [\d.]+$/,
  )
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)

  // Only its own keys are searched, and only its own languages are offered.
  await setQueryScopes(page, 'key')
  await page.locator('#queryContent').fill('block.minecraft.stone')
  await expect(page.getByRole('alert')).toHaveText('No matching translations found')
  await setQueryScopes(page, 'translation')
  await expect(page.locator('#queryLang option')).toHaveCount(28)
  await page.locator('#queryContent').fill('鞘翅')
  await expect(page.locator('.subtitle')).toHaveText('item.elytra.name')

  await page.reload()
  await expect(page.locator('.subtitle')).toHaveText('item.elytra.name')
})

test('shows Java Edition translations only while the option is on', async ({ page }) => {
  await page.goto('/bedrock')
  const option = page.getByRole('checkbox', { name: 'Show Java Edition translations' })
  const result = page.locator('.result-section')
  await expect(option).toBeChecked()
  await expect(result.locator('thead th')).toHaveCount(3)
  await option.uncheck()
  await expect(result.locator('thead th')).toHaveText(['Language name', 'Bedrock Edition'])
  await expect(result).not.toContainText('Java')
  await expect(result.locator('.reference-note')).toHaveText(
    'Bedrock Edition translations are not standard translations.',
  )
  await expectNoA11yViolations(page)

  await page.reload()
  await expect(option).not.toBeChecked()
  await expect(result.locator('thead th')).toHaveCount(2)
  await option.check()
  await expect(result.locator('tr.zh-cn td')).toHaveText(['末地', '末地'])
  await page.goto('/')
  await expect(page.locator('.result-section')).toBeVisible()
  await expect(option).toHaveCount(0)
})

test('keeps the search but not the languages when switching editions', async ({ page }) => {
  await page.goto('/')
  await setQueryScopes(page, 'translation')
  await page.locator('#queryLang').selectOption('lzh')
  await setQueryScopes(page, 'source')
  await page.locator('#queryContent').fill('Diamond Sword')
  await expect(page.locator('.subtitle')).toHaveText('item.minecraft.diamond_sword')
  await expect(page.locator('.result-section tbody tr')).toHaveCount(4)

  const editions = page.getByRole('navigation', { name: 'Editions' })
  const link = editions.getByRole('link', { name: 'Bedrock Edition' })
  await link.click()
  await expect(link).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('#queryContent')).toHaveValue('Diamond Sword')
  await expect(page.locator('.subtitle')).toHaveText('item.diamond_sword.name')
  await expect(page.locator('.result-section tbody tr')).toHaveCount(2)
  await expect(
    page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', {
      name: 'Query',
    }),
  ).toHaveAttribute('aria-current', 'page')

  await editions.getByRole('link', { name: 'Java Edition (standard)' }).click()
  await expect(page.locator('.subtitle')).toHaveText('item.minecraft.diamond_sword')
  await expect(page.locator('.result-section tbody tr')).toHaveCount(4)
  await setQueryScopes(page, 'translation')
  await expect(page.locator('#queryLang')).toHaveValue('lzh')
})
