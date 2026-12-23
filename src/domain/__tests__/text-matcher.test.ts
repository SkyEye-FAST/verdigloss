import { describe, expect, it } from 'vitest'

import { createTextMatcher, type SearchOptions } from '../text-matcher'

function matches(query: string, text: string, options: Partial<SearchOptions> = {}) {
  const matcher = createTextMatcher(query, {
    caseSensitive: false,
    wholeWord: false,
    regex: false,
    ...options,
  })
  if (!matcher.ok) throw new Error(matcher.error)
  return matcher.value(text)
}

describe('text matcher', () => {
  it('ignores case and surrounding spaces by default', () => {
    expect(matches(' the END ', 'The End?')).toBe(true)
    expect(matches('.', 'Stone')).toBe(false)
  })

  it('distinguishes case on request, in every kind of search', () => {
    for (const options of [{}, { wholeWord: true }, { regex: true }]) {
      expect(matches('stone', 'Stone', options)).toBe(true)
      expect(matches('stone', 'Stone', { ...options, caseSensitive: true })).toBe(false)
      expect(matches('Stone', 'Stone', { ...options, caseSensitive: true })).toBe(true)
    }
  })

  it('matches whole words in any script', () => {
    const word = { wholeWord: true }
    expect(matches('stone', 'Stone Bricks', word)).toBe(true)
    expect(matches('stone', 'Sandstone', word)).toBe(false)
    expect(matches('stone', 'block.minecraft.stone', word)).toBe(true)
    expect(matches('stone', 'block.minecraft.stone_bricks', word)).toBe(false)
    expect(matches('石头', '石头', word)).toBe(true)
    expect(matches('石', '石头', word)).toBe(false)
    expect(matches('pie', 'pié', word)).toBe(false)
    expect(matches('камень', 'Камень!', word)).toBe(true)
  })

  it('treats special characters literally outside regular expressions', () => {
    expect(matches('%s (x)', 'Give %s (x) now', { wholeWord: true })).toBe(true)
    expect(matches('a.c', 'abc', { wholeWord: true })).toBe(false)
  })

  it('supports regular expressions, alone and with whole words', () => {
    expect(matches('^(iron|gold) \\w+$', 'Iron Door', { regex: true })).toBe(true)
    expect(matches('^.$', '𠮷', { regex: true })).toBe(true)
    expect(matches('oak|birch', 'Oaken', { regex: true, wholeWord: true })).toBe(false)
    expect(matches('oak|birch', 'Birch Door', { regex: true, wholeWord: true })).toBe(true)
  })

  it('reports an invalid expression instead of throwing', () => {
    const options = { caseSensitive: false, wholeWord: false, regex: true }
    const invalid = createTextMatcher('(', options)
    expect(invalid).toEqual({ ok: false, error: 'Unterminated group' })
    expect(createTextMatcher('a)(b', { ...options, wholeWord: true }).ok).toBe(false)
  })
})
