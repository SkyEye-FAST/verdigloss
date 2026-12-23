import type { TextMatcher } from '@/domain/text-matcher'
import type { LanguageFile } from '@/services/translation-data'

export type QueryMode = 'key' | 'source' | 'translation'

/** Lists the keys whose name or text matches, in file order. */
export function searchLanguageFile(
  data: LanguageFile,
  mode: QueryMode,
  matches: TextMatcher,
  limit = 100,
): string[] {
  const found: string[] = []
  for (const [key, value] of Object.entries(data)) {
    if (found.length === limit) break
    if (matches(mode === 'key' ? key : value)) found.push(key)
  }
  return found
}

/**
 * Lists the keys with the same English text. The editions name their keys differently, so this
 * is what connects them. Capitalisation counts only if some text matches it exactly.
 */
export function keysWithSource(english: LanguageFile, source: string): string[] {
  const wanted = source.trim()
  if (!wanted) return []
  const folded = wanted.toLowerCase()
  const similar = Object.keys(english).filter(
    (key) => english[key]!.trim().toLowerCase() === folded,
  )
  const exact = similar.filter((key) => english[key]!.trim() === wanted)
  return exact.length ? exact : similar
}

export interface TextVariant {
  text: string
  keys: string[]
}

/** Groups keys by their text in one language, leaving out the untranslated ones. */
export function textVariants(
  data: LanguageFile | undefined,
  keys: readonly string[],
): TextVariant[] {
  const variants = new Map<string, string[]>()
  for (const key of keys) {
    const text = data?.[key]?.trim()
    if (text) variants.set(text, [...(variants.get(text) ?? []), key])
  }
  return [...variants].map(([text, sameText]) => ({ text, keys: sameText }))
}
