import { expect, type Page, test } from '@playwright/test'

import { expectNoA11yViolations, expectNoPageOverflow, resetBrowserState } from './helpers'

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page)
})

const option = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const matches = (page: Page) => page.getByTestId('query-matches').getByRole('radio')
const matchKeys = (page: Page) =>
  matches(page).evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value))

test('narrows a query by case, whole words and regular expressions', async ({ page }) => {
  await page.goto('/')
  await page.locator('#queryContent').fill('stone')
  await expect.poll(() => matchKeys(page)).toContain('block.minecraft.stone')

  await option(page, 'Match case').click()
  await expect(option(page, 'Match case')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => matchKeys(page)).not.toContain('block.minecraft.stone')
  await expect(page.locator('#query-result-title')).toContainText('stone')
  await option(page, 'Match case').click()

  await option(page, 'Match whole word').click()
  await expect(page.locator('.match-option__label').filter({ hasText: 'Sandstone' })).toHaveCount(0)
  await expect(page.locator('.match-option__label').filter({ hasText: 'Stone' })).not.toHaveCount(0)
  await option(page, 'Match whole word').click()

  await option(page, 'Use regular expression').click()
  await page.locator('#queryContent').fill('^stone$')
  await expect.poll(() => matchKeys(page)).toEqual(['block.minecraft.stone'])
  await expect(page.locator('#query-result-title')).toHaveText('Stone')
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)

  await page.reload()
  await expect(option(page, 'Use regular expression')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#query-result-title')).toHaveText('Stone')
})

test('explains an invalid regular expression on both pages', async ({ page }) => {
  await page.goto('/')
  await option(page, 'Use regular expression').click()
  const query = page.locator('#queryContent')
  await query.fill('(')
  await expect(page.getByRole('alert')).toHaveText('Invalid regular expression: Unterminated group')
  await expect(query).toHaveAttribute('aria-invalid', 'true')
  await expect(query).toHaveAccessibleDescription(/Unterminated group/)
  await expectNoA11yViolations(page)
  await query.fill('(stone)')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(query).toHaveAttribute('aria-invalid', 'false')

  await page.goto('/table')
  const filter = page.getByRole('searchbox')
  await filter.fill('^stone$')
  await expect(page.getByTestId('translation-row')).toHaveCount(0)
  await option(page, 'Use regular expression').click()
  await expect(page.getByTestId('translation-row')).toHaveCount(1)
  await filter.fill('[')
  await expect(page.locator('.empty-results')).toContainText('Invalid regular expression')
  await expect(filter).toHaveAttribute('aria-invalid', 'true')
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)
})

test('does not restore a regular expression whose search never finished', async ({ page }) => {
  await page.goto('/')
  await option(page, 'Use regular expression').click()
  await expect(page.locator('#query-result-title')).toBeVisible()
  const stored = () => page.evaluate(() => localStorage.getItem('verdigloss:query:regex:v1'))
  await expect.poll(stored).toBe('true')
  // Read in the same task as the edit, which is as far as an expression that hangs would get.
  const during = await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('#queryContent')!
    input.value = 'end'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return localStorage.getItem('verdigloss:query:regex:v1')
  })
  expect(during).toBe('false')
  await expect.poll(stored).toBe('true')
})

test('labels Bedrock Edition translations next to the Java Edition ones', async ({ page }) => {
  const bedrockRequests: string[] = []
  page.on('request', (request) => {
    if (/\/[a-z]{2}_[A-Z]{2}-[^/]+\.js$/.test(request.url())) bedrockRequests.push(request.url())
  })
  await page.goto('/')
  await page.locator('#queryContent').fill('Stone')
  await option(page, 'Use regular expression').click()
  await page.locator('#queryContent').fill('^Stone$')
  const headers = page.locator('.result-section thead th')
  await expect(headers).toHaveText(['Language name', 'Translation'])
  await expect(page.locator('.minecraft-title')).not.toContainText('Bedrock')
  expect(bedrockRequests).toEqual([])

  const compare = page.getByRole('checkbox', { name: 'Compare with Bedrock Edition' })
  await compare.check()
  await expect(headers).toHaveText(['Language name', 'Java Edition', 'Bedrock Edition'])
  await expect(page.locator('.result-section tr.zh-cn td')).toHaveText(['石头', '石头'])
  await expect(page.locator('.result-section tr.lzh td').nth(1)).toHaveText(
    'Not available in Bedrock Edition',
  )
  await expect(page.locator('.counterpart')).toContainText('tile.stone.stone.name')
  await expect(page.locator('.minecraft-title')).toHaveText(
    /Java Edition \S+\s+Bedrock Edition \S+/,
  )
  await expectNoPageOverflow(page)
  await expectNoA11yViolations(page)

  await page.locator('#queryMode').selectOption('key')
  await page.locator('#queryContent').fill('^tile\\.stone\\.stone\\.name$')
  await expect(matches(page)).toHaveCount(1)
  await expect(page.locator('.match-option .edition-badge')).toHaveText('Bedrock Edition')
  await expect(page.locator('.subtitle')).toHaveText('Bedrock Edition tile.stone.stone.name')
  await expect(page.locator('.counterpart')).toContainText('block.minecraft.stone')
  await expect(page.locator('.result-section tr.zh-cn td')).toHaveText(['石头', '石头'])

  await page.reload()
  await expect(compare).toBeChecked()
  await expect(page.locator('.subtitle')).toContainText('tile.stone.stone.name')
  await compare.uncheck()
  await expect(page.getByRole('alert')).toHaveText('No matching translations found')
})
