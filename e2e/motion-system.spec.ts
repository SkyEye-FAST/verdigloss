import { expect, type Page, test } from '@playwright/test'

import { deterministicQuizCode, resetBrowserState, setQueryScopes } from './helpers'

declare global {
  interface Window {
    viewTransitions: string[][]
    motions: string[]
  }
}

/** Collects the names of the parts that each view transition moves. */
async function countViewTransitions(page: Page) {
  await page.addInitScript(() => {
    window.viewTransitions = []
    const start = Document.prototype.startViewTransition
    Document.prototype.startViewTransition = function (this: Document, ...args) {
      const names: string[] = []
      window.viewTransitions.push(names)
      const transition = start.apply(this, args)
      void transition.ready.then(() => {
        for (const { effect } of document.getAnimations()) {
          const pseudo = (effect as KeyframeEffect).pseudoElement
          const name = pseudo?.match(/^::view-transition-(?:group|old|new)\((.+)\)$/)?.[1]
          if (name && !names.includes(name)) names.push(name)
        }
      })
      return transition
    }
  })
}

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page)
})

test('keeps the query sidebar and popover usable with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await countViewTransitions(page)
  await page.goto('/')

  const toggle = page.locator('.toggle-button')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#query-settings')).toHaveCount(0)
  await toggle.click()
  await expect(page.locator('#query-settings')).toBeVisible()

  const selector = page.locator('.language-selector').first()
  const trigger = selector.locator('.language-selector__trigger')
  await trigger.click()
  await expect(selector.locator('.language-selector__popover')).toBeVisible()
  await trigger.click()
  await expect(selector.locator('.language-selector__popover')).toHaveCount(0)

  await page.getByRole('link', { name: /table/i }).first().click()
  await expect(page.getByTestId('translation-row').first()).toBeVisible()
  expect(await page.evaluate(() => window.viewTransitions)).toEqual([])
})

test('moves the shared parts of the page when it changes', async ({ page }) => {
  await countViewTransitions(page)
  await page.goto('/')
  await expect(page.locator('.result-section')).toBeVisible()
  const lastTransition = () => page.evaluate(() => window.viewTransitions.at(-1))

  await page.locator('.toggle-button').click()
  await expect(page.locator('#query-settings')).toHaveCount(0)
  await expect.poll(lastTransition).toEqual(expect.arrayContaining(['page-band', 'result']))

  await page.locator('.toggle-button').click()
  await page.getByRole('link', { name: 'Bedrock Edition' }).click()
  await expect(page).toHaveURL(/\/bedrock$/)
  await expect(page.locator('#main-content')).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.viewTransitions.length)).toBe(3)
  await expect.poll(lastTransition).toEqual(expect.arrayContaining(['app-bar', 'page-band']))

  const javaColumn = page.getByRole('columnheader', { name: 'Java Edition (standard)' })
  await expect(javaColumn).toBeVisible()
  await page.getByRole('checkbox', { name: 'Show Java Edition translations' }).click()
  await expect(javaColumn).toHaveCount(0)
  await expect.poll(lastTransition).toContain('result')
})

test('changes pages and layout in browsers without view transitions', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(Document.prototype, 'startViewTransition')
  })
  await page.goto('/')
  await page.locator('.toggle-button').click()
  await expect(page.locator('#query-settings')).toHaveCount(0)
  await page.getByRole('link', { name: 'Bedrock Edition' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bedrock')
  await expect(page.locator('.result-section')).toBeVisible()
})

test('opens every menu with the same movement', async ({ page }) => {
  await page.addInitScript(() => {
    window.motions = []
    const record = (event: TransitionEvent | AnimationEvent) => {
      const { target, animation } = event as Event & { target: Element; animation?: Animation }
      const effect = animation?.effect as KeyframeEffect | undefined
      if (!target.matches('[role="group"], .language-selector__popover, .export-menu__popover'))
        return
      for (const property of ['opacity', 'transform'])
        if (effect?.getKeyframes().some((frame) => property in frame)) window.motions.push(property)
    }
    document.addEventListener('transitionrun', record)
    document.addEventListener('animationstart', record)
  })
  for (const [path, trigger] of [
    ['/', '#queryScope'],
    ['/', '#selectedLanguages'],
    ['/table', '.export-menu summary'],
  ] as const) {
    await page.goto(path)
    await page.locator(trigger).click()
    await expect
      .poll(() => page.evaluate(() => window.motions.toSorted()), trigger)
      .toEqual(['opacity', 'transform'])
  }
})

test('keeps a result on the page while the search still finds it', async ({ page }) => {
  await page.goto('/')
  const result = page.locator('.result-section')
  await expect(result).toBeVisible()
  await setQueryScopes(page, 'source')
  await page.locator('#queryContent').fill('The End?')
  await expect(result.locator('.title')).toHaveText('The End?')
  await result.evaluate((element) => element.setAttribute('data-kept', ''))

  await page.locator('#queryContent').fill('the end?')
  await expect(page.locator('.match-option input:checked')).toHaveCount(1)
  await page.waitForTimeout(400)
  await expect(result).toHaveAttribute('data-kept', '')

  // Another result takes its place at once, without a blank page in between.
  await page.locator('#queryContent').fill('zzzz')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(result).toHaveCount(0)
  await page.locator('#queryContent').fill('stone')
  await expect(result).toBeVisible()
  await expect(page.getByRole('alert')).toBeHidden()
})

test('announces every search without results', async ({ page }) => {
  await page.goto('/')
  await page.locator('#queryContent').fill('zzzz')
  const message = page.getByRole('alert').locator('span')
  await expect(message).toBeVisible()
  await message.evaluate((element) => element.setAttribute('data-first', ''))
  await page.locator('#queryContent').fill('zzzzz')
  await expect(message).not.toHaveAttribute('data-first')
  await expect(message).toBeVisible()
})

test('dismisses dropdown menus when focus moves away', async ({ page }) => {
  await page.goto('/table')

  const exportMenu = page.locator('.export-menu')
  await exportMenu.locator('summary').click()
  await expect(exportMenu).toHaveAttribute('open', '')
  await page.locator('.table-header__title').click()
  await expect(exportMenu).not.toHaveAttribute('open', '')

  await exportMenu.locator('summary').click()
  await exportMenu.locator('summary').press('Escape')
  await expect(exportMenu).not.toHaveAttribute('open', '')
  await expect(exportMenu.locator('summary')).toBeFocused()

  await page.goto('/')
  const languageTrigger = page.getByRole('button', {
    name: /Selected languages/i,
  })
  await languageTrigger.click()
  await expect(page.locator('.language-selector__popover')).toBeVisible()
  // The popover can cover the result, so click the empty corner of the application bar.
  await page.mouse.click(2, 2)
  await expect(page.locator('.language-selector__popover')).toHaveCount(0)
})

test('advances a question without replacing the answer input and uses transform timer progress', async ({
  page,
}) => {
  await page.goto(`/quiz/${deterministicQuizCode}?l=zh_cn&t=1`)
  const input = page.locator('.quiz-input')
  await expect(input).toBeVisible()
  await expect(page.locator('.progress-fill')).toHaveAttribute('style', /scaleX\(/)

  while (await page.locator('.quiz-hint-btn').isEnabled()) {
    await page.locator('.quiz-hint-btn').click()
  }
  await page.locator('.quiz-skip-btn').click()
  await expect(page.locator('.quiz-progress')).toHaveText('2 / 10')
  await expect(input).toBeFocused()
})
