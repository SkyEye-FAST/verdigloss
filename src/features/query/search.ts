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
