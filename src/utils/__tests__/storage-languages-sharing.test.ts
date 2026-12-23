import fs from 'node:fs'

import { describe, expect, it } from 'vitest'

import { featuredLanguages, languageList, languageRegistry, toHtmlLang } from '@/data/languages'
import { loadLanguages } from '@/services/translation-data'
import { copyText, shareContent } from '../sharing'
import { foldText, languageDisplayName, textWidth } from '../text'
import {
  readBooleanPreference,
  readLanguageList,
  readStoredValue,
  writeStoredValue,
  type StorageLike,
} from '../storage'

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
  removeItem(key: string): void {
    this.values.delete(key)
  }
}

describe('safe persistence and language registry', () => {
  it('falls back and repairs malformed or wrong-shaped stored data', () => {
    const storage = new MemoryStorage()
    storage.setItem('languages', '{bad json')
    expect(readLanguageList('languages', languageList, ['zh_cn'], [], storage)).toEqual(['zh_cn'])
    storage.setItem('languages', '["zh_cn", "unknown"]')
    expect(readLanguageList('languages', languageList, ['zh_cn'], [], storage)).toEqual(['zh_cn'])
    storage.setItem('boolean', '"true"')
    expect(readBooleanPreference('boolean', false, storage)).toBe(false)
    storage.setItem('font', 'false')
    expect(readBooleanPreference('font', true, storage)).toBe(false)
  })

  it('migrates a current key to a versioned key', () => {
    const storage = new MemoryStorage()
    storage.setItem('table:selectedLanguages', '["en_us", "zh_cn"]')
    const value = readStoredValue({
      key: 'verdigloss:table:selectedLanguages:v1',
      legacyKeys: ['table:selectedLanguages'],
      fallback: [] as string[],
      storage,
      parse: (raw) => {
        try {
          const parsed: unknown = JSON.parse(raw)
          return Array.isArray(parsed) ? (parsed as string[]) : undefined
        } catch {
          return undefined
        }
      },
    })
    expect(value).toEqual(['en_us', 'zh_cn'])
    expect(storage.getItem('table:selectedLanguages')).toBeNull()
    expect(storage.getItem('verdigloss:table:selectedLanguages:v1')).toBe('["en_us","zh_cn"]')
    expect(writeStoredValue('verdigloss:table:selectedLanguages:v1', value, storage)).toBe(true)
  })

  it('has complete, unique language metadata and data files', { timeout: 30_000 }, async () => {
    expect(new Set(languageRegistry.map((language) => language.code)).size).toBe(
      languageRegistry.length,
    )
    expect(new Set(languageRegistry.map((language) => language.gameName)).size).toBe(
      languageRegistry.length,
    )
    expect(languageRegistry.find((language) => language.code === 'zh_cn')?.gameName).toBe(
      '简体中文 (中国大陆)',
    )
    expect(languageRegistry.find((language) => language.code === 'zh_hk')?.gameName).toBe(
      '繁體中文 (香港特別行政區)',
    )
    expect(new Set(languageRegistry.map((language) => language.htmlLang)).size).toBe(
      languageRegistry.length,
    )
    expect(
      languageRegistry.every((language) =>
        /^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(language.htmlLang),
      ),
    ).toBe(true)
    for (const source of ['valid', 'full'] as const) {
      const dataFiles = fs.readdirSync(`src/assets/mc_lang/${source}`)
      expect(dataFiles.sort()).toEqual(languageList.map((code) => `${code}.json`).sort())
      const files = await loadLanguages(featuredLanguages, source)
      expect(featuredLanguages.every((code) => files[code] !== undefined)).toBe(true)
    }
    expect(new Set(languageRegistry.map((language) => language.code)).size).toBe(
      languageList.length,
    )
  })

  it('derives language tags, text direction, and quiz support from the game metadata', () => {
    const find = (code: string) => languageRegistry.find((language) => language.code === code)
    expect(languageList.slice(0, featuredLanguages.length)).toEqual(featuredLanguages)
    expect(find('zh_tw')?.htmlLang).toBe('zh-Hant-TW')
    expect(find('ba_ru')?.htmlLang).toBe('ba-RU')
    expect(find('sr_cs')?.htmlLang).toBe('sr-Latn-RS')
    expect(find('ar_sa')).toMatchObject({ htmlLang: 'ar-SA', dir: 'rtl', quiz: { enabled: false } })
    expect(find('de_de')).toMatchObject({ dir: 'ltr', quiz: { enabled: true } })
    expect(languageRegistry.filter((language) => language.htmlLang.startsWith('und'))).toEqual([])
    expect(toHtmlLang('new_xx', 'qaz')).toBe('und-x-new-xx')
    expect(toHtmlLang('new_xx', '')).toBe('und-x-new-xx')
  })

  it('names every language in each interface language', () => {
    for (const { htmlLang } of languageRegistry) {
      expect(languageDisplayName(htmlLang, 'en')).not.toBe('')
    }
    expect(languageDisplayName('ar-SA', 'zh-CN')).toContain('阿拉伯语')
    expect(foldText('Français ČEŠTINA')).toBe('francais cestina')
  })

  it('measures text in columns across scripts', () => {
    expect(textWidth('The End')).toBe(7)
    expect(textWidth('附魔金苹果')).toBe(10)
    expect(textWidth('終界。')).toBe(6)
    expect(textWidth('e\u0301')).toBe(1)
  })

  it('returns explicit clipboard and share failures instead of rejecting', async () => {
    await expect(
      copyText('code', {
        writeText: async () => {
          throw new Error('blocked')
        },
      }),
    ).resolves.toMatchObject({ ok: false, error: { kind: 'rejected' } })
    await expect(
      shareContent({ title: 'Quiz' }, async () => {
        throw new Error('blocked')
      }),
    ).resolves.toMatchObject({ ok: false, error: { kind: 'rejected' } })
  })
})
