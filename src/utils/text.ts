export const getSegmentedText = (text: string): string[] => {
  const input = text || ''

  if (typeof Intl.Segmenter !== 'function') {
    return Array.from(input)
  }
  const segmenter = new Intl.Segmenter()
  return [...segmenter.segment(input)].map((segment) => segment.segment)
}

/** Drops case and diacritics so that "francais" finds "Français". */
export const foldText = (value: string) =>
  value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase()

/** Names a language in the interface language; `Intl` rejects private-use subtags. */
export const languageDisplayName = (htmlLang: string, locale: string) =>
  new Intl.DisplayNames([locale], { type: 'language' }).of(htmlLang.replace(/-x-.*/, '')) ?? ''
