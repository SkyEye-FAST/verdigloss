// Also used by scripts/generate-fonts.js, so this file must not import through the `@` alias.

/** Turns a Bedrock Edition language name such as `zh_CN` into the Java Edition one. */
export const javaLanguageCode = (bedrockName: string) =>
  bedrockName === 'nb_NO' ? 'no_no' : bedrockName.toLowerCase()
