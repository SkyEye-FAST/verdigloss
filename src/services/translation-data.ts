import { javaLanguageCode } from '@/data/bedrock-languages'
import { isLanguageCode, type LanguageCode } from '@/data/languages'

export type LanguageFile = Readonly<Record<string, string>>
export type LanguageDataSource = 'valid' | 'full'
export type Edition = 'java' | 'bedrock'
export class TranslationDataError extends Error {
  constructor(
    public readonly language: string,
    cause?: unknown,
  ) {
    super(`Unable to load translation data for ${language}`)
    this.name = 'TranslationDataError'
    this.cause = cause
  }
}

type Loader = () => Promise<LanguageFile>
const modules = import.meta.glob<LanguageFile>(
  [
    '@/assets/mc_lang/valid/*.json',
    '@/assets/mc_lang/full/*.json',
    '@/assets/mcbe_lang/valid/*.json',
    '@/assets/mcbe_lang/full/*.json',
  ],
  {
    eager: false,
    import: 'default',
  },
)
const cache = new Map<string, Promise<LanguageFile>>()

/** Bedrock Edition has fewer languages, and its files keep their own names, such as `zh_CN`. */
const bedrockNames = new Map(
  Object.keys(modules).flatMap((path) => {
    const name = /\/mcbe_lang\/valid\/(.+)\.json$/.exec(path)?.[1]
    return name ? [[javaLanguageCode(name), name] as const] : []
  }),
)
export const isInBedrock = (language: LanguageCode) => bedrockNames.has(language)

function loaderFor(language: LanguageCode, source: LanguageDataSource, edition: Edition): Loader {
  const file =
    edition === 'java'
      ? `mc_lang/${source}/${language}`
      : `mcbe_lang/${source}/${bedrockNames.get(language)}`
  const loader = modules[`/src/assets/${file}.json`]
  if (!loader) throw new TranslationDataError(language)
  return loader
}

export function loadLanguage(
  language: LanguageCode,
  source: LanguageDataSource = 'valid',
  edition: Edition = 'java',
): Promise<LanguageFile> {
  const cacheKey = `${edition}:${source}:${language}`
  const cached = cache.get(cacheKey)
  if (cached) return cached
  let loader: Loader
  try {
    loader = loaderFor(language, source, edition)
  } catch (cause) {
    return Promise.reject(cause)
  }
  const pending = loader().catch((cause) => {
    cache.delete(cacheKey)
    throw new TranslationDataError(language, cause)
  })
  cache.set(cacheKey, pending)
  return pending
}

export async function loadLanguages(
  languages: readonly LanguageCode[],
  source: LanguageDataSource = 'valid',
  edition: Edition = 'java',
): Promise<Record<LanguageCode, LanguageFile>> {
  const entries = await Promise.all(
    languages.map(
      async (language) => [language, await loadLanguage(language, source, edition)] as const,
    ),
  )
  return Object.fromEntries(entries) as Record<LanguageCode, LanguageFile>
}

export function clearTranslationDataCacheForTests() {
  cache.clear()
}
export { isLanguageCode }
