import gameLanguages from '@/assets/mc_lang/languages.json'

export type LanguageCode = keyof typeof gameLanguages

export interface LanguageMetadata {
  code: LanguageCode
  gameName: string
  htmlLang: string
  dir: 'ltr' | 'rtl'
  typographyClass: string
  availableInQuery: boolean
  availableInTable: boolean
  quiz: { enabled: boolean; minimumQuestions: number }
}

/** Listed before the other languages, which keep their in-game order, and offered in the quiz. */
export const featuredLanguages: readonly LanguageCode[] = [
  'en_us',
  'zh_cn',
  'zh_hk',
  'zh_tw',
  'lzh',
  'ja_jp',
  'ko_kr',
  'vi_vn',
  'de_de',
  'es_es',
  'fr_fr',
  'it_it',
  'nl_nl',
  'pt_br',
  'ru_ru',
  'th_th',
  'uk_ua',
]

/** Languages whose game code is private, ambiguous, or shared, mapped to a meaningful BCP 47 tag. */
const htmlLangOverrides: Partial<Record<LanguageCode, string>> = {
  brb: 'nl-x-brabant',
  en_pt: 'en-x-pirate',
  enp: 'en-x-anglish',
  enws: 'en-emodeng',
  esan: 'es-x-andaluz',
  go_fr: 'fr-gallo',
  hal_ua: 'uk-x-halych',
  hn_no: 'nn-hognorsk',
  isv: 'isv',
  lol_us: 'en-x-lolcat',
  qcb_es: 'ast-x-cantabri',
  qid: 'id-x-edjaan',
  rpr: 'ru-petr1708',
  tl_ph: 'tl-PH',
  val_es: 'ca-valencia',
  vp_vl: 'art-x-viossa',
}

/** Converts a game language code such as `deu_DE` or `bak_RU-BA` to a BCP 47 tag. */
export function toHtmlLang(code: string, gameCode: string): string {
  const unknown = `und-x-${code.replaceAll('_', '-')}`
  // ISO 639 reserves qaa–qtz for private use, so those codes mean nothing outside the game.
  if (/^q[a-t][a-z](?![a-z])/.test(gameCode)) return unknown
  try {
    const tag = gameCode.replace(/_([A-Z]{2})-[A-Z]+$/, '_$1').replaceAll('_', '-')
    return Intl.getCanonicalLocales(tag)[0] ?? unknown
  } catch {
    return unknown
  }
}

export const languageList: readonly LanguageCode[] = [
  ...new Set([...featuredLanguages, ...(Object.keys(gameLanguages) as LanguageCode[])]),
]
export const languageRegistry: readonly LanguageMetadata[] = languageList.map((code) => {
  const { name, region, code: gameCode, bidirectional } = gameLanguages[code]
  return {
    code,
    gameName: `${name} (${region})`,
    htmlLang: htmlLangOverrides[code] ?? toHtmlLang(code, gameCode),
    dir: bidirectional ? 'rtl' : 'ltr',
    typographyClass: `lang-text ${code.replace('_', '-')}`,
    availableInQuery: true,
    availableInTable: true,
    quiz: {
      enabled: code !== 'en_us' && featuredLanguages.includes(code),
      minimumQuestions: 10,
    },
  }
})
export const languageByCode = Object.fromEntries(
  languageRegistry.map((language) => [language.code, language]),
) as Record<LanguageCode, LanguageMetadata>
export const isLanguageCode = (value: string): value is LanguageCode =>
  languageList.includes(value as LanguageCode)
