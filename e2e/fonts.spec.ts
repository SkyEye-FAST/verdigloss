import fs from 'node:fs'
import path from 'node:path'

import { expect, test } from '@playwright/test'

import { resetBrowserState } from './helpers'

const root = path.resolve(import.meta.dirname, '..')
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')

test.beforeEach(async ({ page }) => {
  await resetBrowserState(page)
})

/** One language for each script, and each region that has its own Han forms. */
const languages =
  'en_us vi_vn ru_ru el_gr zh_cn zh_hk zh_tw lzh ja_jp ko_kr ar_sa he_il hi_in ta_in kn_in th_th lo_la ka_ge hy_am got_de'.split(
    ' ',
  )

test('provides a serif and a sans-serif font for every script', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop')
  const characters: Record<string, string> = JSON.parse(read('src/assets/fonts/characters.json'))
  const filesByFamily: Record<string, string[]> = {}
  for (const [, family, file] of read('src/assets/fonts/fonts.css').matchAll(
    /font-family: '([^']+)';[^}]*?url\('\.\/([^']+)\.woff2'\)/g,
  )) {
    ;(filesByFamily[family!] ??= []).push(file!)
  }

  await page.goto('/')
  const failed = await page.evaluate(async () => {
    const faces = [...document.fonts]
    await Promise.allSettled(faces.map((face) => face.load()))
    return faces.filter((face) => face.status !== 'loaded').map((face) => face.family)
  })
  expect(failed).toEqual([])

  for (const code of languages) {
    const letters = [
      ...new Set(
        Object.values<string>(JSON.parse(read(`src/assets/mc_lang/full/${code}.json`))).join(''),
      ),
    ].filter((char) => /\p{L}/u.test(char))
    for (const style of ['', 'sans']) {
      const stack = await page.evaluate(
        (className) => {
          const element = document.body.appendChild(document.createElement('span'))
          element.className = className
          const { fontFamily } = getComputedStyle(element)
          element.remove()
          return fontFamily
        },
        `lang-text ${code.replace('_', '-')} ${style}`,
      )
      const families = stack.split(', ').map((family) => family.replaceAll('"', ''))
      const available = new Set(
        families
          .flatMap((family) => filesByFamily[family] ?? [])
          .flatMap((id) => [...characters[id]!]),
      )
      const covered = letters.filter((letter) => available.has(letter)).length
      // Some files hold a few strings in another script.
      expect(covered / letters.length, `${code} ${style}: ${stack}`).toBeGreaterThan(0.8)
      expect(families.at(-1)).toBe(style ? 'sans-serif' : 'serif')
    }
  }
})

test('loads fonts from this site and only for the languages on the page', async ({ page }) => {
  const requests: URL[] = []
  page.on('request', (request) => requests.push(new URL(request.url())))
  await page.goto('/')
  await expect(page.locator('.result-section tbody tr')).toHaveCount(4)
  await page.locator('.language-selector__trigger').click()
  await expect(page.getByRole('checkbox', { name: /ไทย/ })).toBeAttached()
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)

  const { origin } = new URL(page.url())
  expect(requests.filter((url) => url.protocol !== 'data:' && url.origin !== origin)).toEqual([])
  const fonts = requests.map((url) => url.pathname).filter((name) => name.endsWith('.woff2'))
  expect(fonts.filter((name) => !/-(?:sc|tc|hk|latin|latin-ext)-|shanggu-/.test(name))).toEqual([])
  expect(fonts.filter((name) => name.includes('-extra-'))).toEqual([])
})
