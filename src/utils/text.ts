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

/** Counts columns: a CJK character is as wide as two Latin letters, a combining mark takes none. */
export const textWidth = (value: string) => {
  const visible = value.replace(/\p{M}/gu, '')
  const wide = visible.match(
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff01-\uff60]/gu,
  )
  return [...visible].length + (wide?.length ?? 0)
}

/** Names a language in the interface language; `Intl` rejects private-use subtags. */
export const languageDisplayName = (htmlLang: string, locale: string) =>
  new Intl.DisplayNames([locale], { type: 'language' }).of(htmlLang.replace(/-x-.*/, '')) ?? ''
