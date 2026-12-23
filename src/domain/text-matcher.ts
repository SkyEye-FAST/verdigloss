import { err, ok, type Result } from './result'

export interface SearchOptions {
  caseSensitive: boolean
  wholeWord: boolean
  regex: boolean
}
export type TextMatcher = (text: string) => boolean

export const defaultSearchOptions: Readonly<SearchOptions> = {
  caseSensitive: false,
  wholeWord: false,
  regex: false,
}

/** `\b` only knows ASCII letters, so words are told apart by the neighbouring characters. */
const wordCharacter = String.raw`[\p{L}\p{M}\p{N}_]`

/** Turns a query into a test for text, or returns why its regular expression is invalid. */
export function createTextMatcher(
  query: string,
  { caseSensitive, wholeWord, regex }: SearchOptions = defaultSearchOptions,
): Result<TextMatcher, string> {
  const literal = query.trim()
  if (!regex && !wholeWord) {
    if (caseSensitive) return ok((text) => text.includes(literal))
    const folded = literal.toLocaleLowerCase()
    return ok((text) => text.toLocaleLowerCase().includes(folded))
  }

  const pattern = regex ? query : literal.replace(/[\\^$.*+?()[\]{}|/]/g, String.raw`\$&`)
  const flags = caseSensitive ? 'u' : 'iu'
  try {
    // Compiled on its own first: a stray `)` must not pair up with the group added below.
    let expression = new RegExp(pattern, flags)
    if (wholeWord) {
      expression = new RegExp(`(?<!${wordCharacter})(?:${pattern})(?!${wordCharacter})`, flags)
    }
    return ok((text) => expression.test(text))
  } catch (error) {
    // Browsers repeat the expression before the reason, as in "…: /(/u: Unterminated group".
    return err((error as SyntaxError).message.split(': ').at(-1) ?? '')
  }
}
