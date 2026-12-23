import type { TextMatcher } from '@/domain/text-matcher'
import type { LanguageFile } from '@/services/translation-data'

/** Where a query looks. A string found in several scopes counts for the first of them. */
export const searchScopes = ['source', 'key', 'translation'] as const
export type SearchScope = (typeof searchScopes)[number]

/** Lists the strings that match in one of the scopes, in file order, with that scope. */
export function searchStrings(
  english: LanguageFile,
  translation: LanguageFile | undefined,
  scopes: readonly SearchScope[],
  matches: TextMatcher,
  limit = 100,
): { key: string; scope: SearchScope }[] {
  const found: { key: string; scope: SearchScope }[] = []
  const ordered = searchScopes.filter((scope) => scopes.includes(scope))
  for (const [key, source] of Object.entries(english)) {
    if (found.length === limit) break
    const texts = { source, key, translation: translation?.[key] }
    const scope = ordered.find((name) => {
      const text = texts[name]
      return text !== undefined && matches(text)
    })
    if (scope) found.push({ key, scope })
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
