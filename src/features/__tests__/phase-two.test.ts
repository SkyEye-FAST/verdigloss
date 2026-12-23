import { describe, expect, it } from 'vitest'
import { i18n, resolveInterfaceLocale } from '@/app/i18n'
import { documentTitleFor } from '@/app/document-title'
import { router } from '@/app/router'
import { languageList } from '@/data/languages'
import { splitTrailingAnnotation } from '@/features/colors/color-data'
import { createTextMatcher, type SearchOptions } from '@/domain/text-matcher'
import {
  keysWithSource,
  type SearchScope,
  searchStrings,
  textVariants,
} from '@/features/query/search'
import { clampPage, filterTranslationKeys, pageKeys } from '@/features/table/table-data'
import { getPageWindow } from '@/features/table/pagination'
import { isInBedrock, loadLanguage, TranslationDataError } from '@/services/translation-data'
import {
  exportFilename,
  serializeCsv,
  serializeTsv,
  serializeXml,
  spreadsheetRows,
  type ExportRow,
} from '@/services/exports'

const matcherFor = (query: string, options: Partial<SearchOptions> = {}) => {
  const matcher = createTextMatcher(query, {
    caseSensitive: false,
    wholeWord: false,
    regex: false,
    ...options,
  })
  if (!matcher.ok) throw new Error(matcher.error)
  return matcher.value
}

describe('phase-two data boundaries', () => {
  it('caches language loading and exposes a clear failure', async () => {
    const first = loadLanguage('en_us')
    expect(loadLanguage('en_us')).toBe(first)
    await expect(first).resolves.toHaveProperty('block.minecraft.stone')
    await expect(loadLanguage('missing' as never)).rejects.toBeInstanceOf(TranslationDataError)
    expect(languageList).toContain('en_us')
  })

  it('searches the chosen scopes in file order up to a limit', () => {
    const english = { 'item.apple': 'Apple', 'block.apple': 'Apple block', stone: 'Stone' }
    const chinese = { 'item.apple': '苹果', stone: '石头 (stone)' }
    const search = (scopes: SearchScope[], query: string, limit?: number) =>
      searchStrings(english, chinese, scopes, matcherFor(query, { regex: true }), limit).map(
        ({ key, scope }) => `${scope}: ${key}`,
      )
    expect(search(['key'], 'apple')).toEqual(['key: item.apple', 'key: block.apple'])
    expect(search(['source'], 'APPLE', 1)).toEqual(['source: item.apple'])
    expect(search(['translation'], 'stone')).toEqual(['translation: stone'])
    expect(search(['translation', 'key', 'source'], '^apple$|stone|^block|苹')).toEqual([
      'source: item.apple',
      'key: block.apple',
      'source: stone',
    ])
    // An untranslated string is not an empty one.
    expect(search(['translation'], '^$')).toEqual([])
    expect(search([], 'apple')).toEqual([])
  })

  it('connects the editions through their English text', () => {
    const english = { a: 'Mode', b: 'mode', c: ' Mode ', d: 'Model', e: '' }
    expect(keysWithSource(english, 'Mode')).toEqual(['a', 'c'])
    expect(keysWithSource(english, 'MODE')).toEqual(['a', 'b', 'c'])
    expect(keysWithSource(english, '')).toEqual([])
    expect(textVariants({ a: '模式', b: '方式', c: '模式' }, ['a', 'b', 'c', 'd'])).toEqual([
      { text: '模式', keys: ['a', 'c'] },
      { text: '方式', keys: ['b'] },
    ])
  })

  it('loads Bedrock Edition separately, under the Java Edition language codes', async () => {
    const java = await loadLanguage('zh_cn')
    const bedrock = await loadLanguage('zh_cn', 'valid', 'bedrock')
    expect(java['block.minecraft.stone']).toBe('石头')
    expect(bedrock['tile.stone.stone.name']).toBe('石头')
    expect(bedrock['block.minecraft.stone']).toBeUndefined()
    expect(isInBedrock('no_no')).toBe(true)
    expect(isInBedrock('lzh')).toBe(false)
    await expect(loadLanguage('lzh', 'valid', 'bedrock')).rejects.toBeInstanceOf(
      TranslationDataError,
    )
  })

  it('keeps filtered and full language data separate', async () => {
    const valid = await loadLanguage('en_us', 'valid')
    const full = await loadLanguage('en_us', 'full')
    expect(full['gui.done']).toBe('Done')
    expect(valid['gui.done']).toBeUndefined()
    expect(loadLanguage('en_us', 'full')).toBe(loadLanguage('en_us', 'full'))
    expect(full).not.toBe(valid)
  })

  it('filters only selected loaded columns and clamps pagination without page zero', () => {
    const dictionaries = {
      en_us: { apple: 'Apple', stone: 'Stone' },
      zh_cn: { apple: '苹果', stone: '石头' },
    }
    expect(
      filterTranslationKeys(['apple', 'stone'], dictionaries, ['zh_cn'], matcherFor('stone')),
    ).toEqual(['stone'])
    expect(
      filterTranslationKeys(['apple', 'stone'], dictionaries, ['zh_cn'], matcherFor('苹果')),
    ).toEqual(['apple'])
    expect(clampPage(4, 0, 50)).toBe(0)
    expect(clampPage(4, 51, 50)).toBe(2)
    expect(pageKeys(['apple'], 0)).toEqual([])
  })

  it('creates compact page windows without hiding useful neighbours', () => {
    expect(getPageWindow(0, 1)).toEqual([])
    expect(getPageWindow(1, 1)).toEqual([1])
    expect(getPageWindow(6, 3)).toEqual([1, 2, 3, 4, 5, 6])
    expect(getPageWindow(47, 1)).toEqual([1, 2, 3, 4, 'ellipsis', 47])
    expect(getPageWindow(47, 2)).toEqual([1, 2, 3, 4, 'ellipsis', 47])
    expect(getPageWindow(47, 23)).toEqual([1, 'ellipsis', 22, 23, 24, 'ellipsis', 47])
    expect(getPageWindow(47, 46)).toEqual([1, 'ellipsis', 44, 45, 46, 47])
    expect(getPageWindow(47, 47)).toEqual([1, 'ellipsis', 44, 45, 46, 47])
  })

  it('serializes spreadsheet-safe exports and escapes structured formats', () => {
    const rows: ExportRow[] = [{ key: '=SUM(A1)', values: { en_us: 'A,"B"\nC', zh_cn: '<tag>&' } }]
    expect(serializeCsv(rows, ['en_us'])).toBe('\uFEFF"key","en_us"\r\n"=SUM(A1)","A,""B""\nC"\r\n')
    expect(serializeTsv(rows, ['en_us'])).toContain('A,"B" C')
    expect(serializeXml(rows, ['zh_cn'])).toContain('&lt;tag&gt;&amp;')
    expect(spreadsheetRows(rows, ['en_us'])[1]).toEqual(["'=SUM(A1)", 'A,"B"\nC'])
    expect(exportFilename('1.21.6', 'filtered', 'csv')).toBe('verdigloss-1.21.6-filtered.csv')
  })

  it('only removes a trailing parenthetical annotation from color labels', () => {
    expect(splitTrailingAnnotation('두 단어 이름 (漢字)')).toEqual({
      label: '두 단어 이름',
      annotation: '(漢字)',
    })
    expect(splitTrailingAnnotation('plain (parenthesis) text')).toEqual({
      label: 'plain (parenthesis) text',
      annotation: '',
    })
  })

  it('gives every route a fallback title and updates the document title for locale changes', async () => {
    expect(router.getRoutes().every((route) => typeof route.meta.fallbackTitle === 'string')).toBe(
      true,
    )
    const table = router.resolve('/table')
    expect(documentTitleFor(table.meta)).toContain('Translation')
    i18n.global.locale.value = 'zh-CN'
    expect(documentTitleFor(table.meta)).toContain('标准翻译表')
    expect(documentTitleFor(router.resolve('/bedrock').meta)).toBe(
      'Minecraft 基岩版翻译 - Verdigloss',
    )
    expect(documentTitleFor(router.resolve('/does-not-exist').meta)).toBe('找不到页面 - Verdigloss')
    i18n.global.locale.value = 'en'
    expect(documentTitleFor(router.resolve('/does-not-exist').meta)).toBe(
      'Page not found - Verdigloss',
    )
  })

  it('resolves Chinese script and region variants to the correct interface locale', () => {
    expect(resolveInterfaceLocale('zh-CN')).toBe('zh-CN')
    expect(resolveInterfaceLocale('zh-Hans-SG')).toBe('zh-CN')
    expect(resolveInterfaceLocale('zh-TW')).toBe('zh-TW')
    expect(resolveInterfaceLocale('zh-Hant-TW')).toBe('zh-TW')
    expect(resolveInterfaceLocale('zh-HK')).toBe('zh-TW')
    expect(resolveInterfaceLocale('zh-MO')).toBe('zh-TW')
    expect(resolveInterfaceLocale('zh-Hant-HK')).toBe('zh-TW')
    expect(resolveInterfaceLocale('en-US')).toBe('en')
  })
})
