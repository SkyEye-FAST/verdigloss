/**
 * Cuts the web fonts in src/assets/fonts down to the characters that the game text uses.
 *
 *   node scripts/generate-fonts.js          regenerate only fonts that lack a character
 *   node scripts/generate-fonts.js --force  regenerate every font
 *   node scripts/generate-fonts.js --check  fail if a font lacks a character; write nothing
 *
 * Extracting the Shanggu and Jigmo fonts needs `7z` on the PATH.
 */
import { execFile } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import subsetFont from 'subset-font'

import colorTranslations from '../src/components/Extra/ColorTable/colorTranslations.ts'
import { javaLanguageCode } from '../src/data/bedrock-languages.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outputDirectory = path.join(root, 'src/assets/fonts')
const cacheDirectory = path.join(root, 'node_modules/.cache/verdigloss-fonts')
const charactersPath = path.join(outputDirectory, 'characters.json')
const stylesheetPath = path.join(outputDirectory, 'fonts.css')

const google = (file) => ({
  file: path.basename(file),
  url: `https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/${encodeURI(file)}`,
})
const shanggu = (style, sha256) => ({
  file: `Shanggu${style}-VF.ttf`,
  url: `https://github.com/GuiWonder/Shanggu/releases/download/1.028/Shanggu${style}VF_TTFs.7z`,
  sha256,
})

/** One entry per language: these fonts are large, so they are split by how often text needs them. */
const cjkFonts = [
  ['Noto Serif SC', 'zh_cn', google('notoserifsc/NotoSerifSC[wght].ttf'), 'zh-cn'],
  ['Noto Sans SC', 'zh_cn', google('notosanssc/NotoSansSC[wght].ttf')],
  ['Noto Serif TC', 'zh_tw', google('notoseriftc/NotoSerifTC[wght].ttf'), 'zh-tw'],
  ['Noto Sans TC', 'zh_tw', google('notosanstc/NotoSansTC[wght].ttf')],
  ['Noto Serif HK', 'zh_hk', google('notoserifhk/NotoSerifHK[wght].ttf')],
  ['Noto Sans HK', 'zh_hk', google('notosanshk/NotoSansHK[wght].ttf')],
  ['Noto Serif JP', 'ja_jp', google('notoserifjp/NotoSerifJP[wght].ttf')],
  ['Noto Sans JP', 'ja_jp', google('notosansjp/NotoSansJP[wght].ttf')],
  ['Noto Serif KR', 'ko_kr', google('notoserifkr/NotoSerifKR[wght].ttf')],
  ['Noto Sans KR', 'ko_kr', google('notosanskr/NotoSansKR[wght].ttf')],
  [
    'Shanggu Serif',
    'lzh',
    shanggu('Serif', '36c26a19f159d4e388de115e222fd663dd7d0629d0dba48b289f85a7cd85c399'),
  ],
  [
    'Shanggu Sans',
    'lzh',
    shanggu('Sans', '31b207a05332196ff444114d66de1c7b622d3a7244ec15a2485e8d0844cb1984'),
  ],
]

const scriptFonts = [
  [
    'Noto Naskh Arabic',
    ['ar_sa', 'fa_ir', 'zlm_arab'],
    google('notonaskharabic/NotoNaskhArabic[wght].ttf'),
  ],
  [
    'Noto Sans Arabic',
    ['ar_sa', 'fa_ir', 'zlm_arab'],
    google('notosansarabic/NotoSansArabic[wdth,wght].ttf'),
  ],
  ...[
    ['Hebrew', ['he_il', 'yi_de']],
    ['Devanagari', ['hi_in']],
    ['Tamil', ['ta_in']],
    ['Kannada', ['kn_in'], '[wght]'],
    ['Thai', ['th_th']],
    ['Lao', ['lo_la']],
    ['Georgian', ['ka_ge']],
    ['Armenian', ['hy_am']],
  ].flatMap(([script, languages, serifAxes = '[wdth,wght]']) =>
    [
      ['Serif', serifAxes],
      ['Sans', '[wdth,wght]'],
    ].map(([style, axes]) => [
      `Noto ${style} ${script}`,
      languages,
      google(`noto${style}${script}`.toLowerCase() + `/Noto${style}${script}${axes}.ttf`),
    ]),
  ),
  ['Noto Sans Gothic', ['got_de'], google('notosansgothic/NotoSansGothic-Regular.ttf')],
]

/** The alphabets that most languages share, one file each. */
const alphabets = {
  latin: 'U+0-FF, U+2000-206F, U+20AC, U+2122',
  'latin-ext': 'U+100-36F, U+1D00-1EFF, U+2070-20AB, U+2C60-2C7F, U+A700-A7FF, U+AB30-AB6F',
  cyrillic: 'U+400-52F, U+1C80-1C8F, U+2DE0-2DFF, U+A640-A69F',
  greek: 'U+370-3FF, U+1F00-1FFF',
}

const jigmo = (file) => ({
  file,
  url: 'https://kamichikoichi.github.io/jigmo/Jigmo-20250912.zip',
  sha256: '5744c7386d129475d87607ca66d043c8793c65448adeaedc921b6931890e5d0b',
})
const nomFonts = [
  [
    'Nom Na Tong',
    {
      file: 'NomNaTong-Regular.ttf',
      url: 'https://github.com/nomfoundation/font/releases/download/v5.20/NomNaTong-Regular.ttf',
      sha256: '67a1a68a85566275bbbf72b3501714bbe24628e74f1762ea812a5bd3a8d606e1',
    },
    'U+2E80-9FFF, U+20000-2FFFF',
  ],
  ['Jigmo', jigmo('Jigmo.ttf'), 'U+2E80-9FFF'],
  ['Jigmo2', jigmo('Jigmo2.ttf'), 'U+20000-2FFFF'],
]

const readJson = async (file) => JSON.parse(await fs.readFile(path.join(root, file), 'utf8'))
const gameLanguages = await readJson('src/assets/mc_lang/languages.json')
const languageText = {}
for (const code of Object.keys(gameLanguages)) {
  const [valid, full] = await Promise.all(
    ['valid', 'full'].map((source) => readJson(`src/assets/mc_lang/${source}/${code}.json`)),
  )
  languageText[code] = {
    name: gameLanguages[code].name + gameLanguages[code].region,
    valid: Object.values(valid).join(''),
    full: Object.values(full).join(''),
    bedrock: '',
    colors: Object.values(colorTranslations)
      .map((color) => color[code] ?? '')
      .join(''),
  }
}
for (const file of await fs.readdir(path.join(root, 'src/assets/mcbe_lang/full'))) {
  languageText[javaLanguageCode(path.basename(file, '.json'))].bedrock = Object.values(
    await readJson(`src/assets/mcbe_lang/full/${file}`),
  ).join('')
}

const ascii = String.fromCodePoint(...Array.from({ length: 95 }, (_, index) => index + 32))
/** Sorted unique characters. Every font has the spaces, and `—` for a missing translation. */
const charactersOf = (...texts) =>
  [...new Set(`${ascii}\u00a0—…${texts.join('')}`)].filter((char) => !/\p{Cc}/u.test(char)).sort()

function inRange(range) {
  const bounds = range.split(', ').map((part) =>
    part
      .slice(2)
      .split('-')
      .map((hex) => Number.parseInt(hex, 16)),
  )
  return (char) =>
    bounds.some(([from, to = from]) => char.codePointAt(0) >= from && char.codePointAt(0) <= to)
}

/** Layout features that change nothing here, such as vertical forms, would add unused glyphs. */
const cjkFeatures = ['ccmp', 'kern', 'liga', 'mark', 'mkmk', 'ljmo', 'vjmo', 'tjmo']
const allWeights = { min: 400, max: 900, default: 400 }
const slug = (name) => name.toLowerCase().replaceAll(' ', '-')

async function describeFonts() {
  const files = []
  const faces = []

  for (const [name, code, source, locale] of cjkFonts) {
    const text = languageText[code]
    const id = slug(name)
    const regular = charactersOf(text.name, text.valid, text.colors)
    const common = new Set(regular)
    const extra = charactersOf(text.full).filter((char) => !common.has(char))
    const java = new Set([...regular, ...extra])
    const interfaceText = locale
      ? await fs.readFile(path.join(root, `src/locales/${locale}.json`), 'utf8')
      : ''
    const shared = { source, features: cjkFeatures }
    files.push(
      { ...shared, id, weight: 400, characters: regular },
      {
        ...shared,
        id: `${id}-extra`,
        weight: 400,
        characters: extra,
      },
      // Only language names and interface titles are bold as a rule.
      {
        ...shared,
        id: `${id}-bold`,
        weight: 700,
        characters: charactersOf(text.name, interfaceText),
      },
    )
    faces.push(
      { family: `${name} Web`, weight: 400, id },
      { family: `${name} Web`, weight: 700, id: `${id}-bold` },
      // Other bold text falls through to this family, and the browser thickens it.
      { family: `${name} Web Base`, weight: 400, id },
      { family: `${name} Web Extra`, weight: 400, id: `${id}-extra` },
    )
    // Apart from the rest, because most readers never open the Bedrock Edition comparison.
    if (text.bedrock) {
      files.push({
        ...shared,
        id: `${id}-bedrock`,
        weight: 400,
        characters: charactersOf(text.bedrock).filter((char) => !java.has(char)),
      })
      faces.push({ family: `${name} Web Bedrock`, weight: 400, id: `${id}-bedrock` })
    }
  }

  for (const [name, codes, source] of scriptFonts) {
    const variable = source.file.includes('wght')
    const id = slug(name)
    files.push({
      id,
      source,
      weight: variable ? allWeights : undefined,
      characters: charactersOf(
        ...codes.flatMap((code) => [languageText[code].name, languageText[code].full]),
        ...codes.flatMap((code) => [languageText[code].valid, languageText[code].bedrock]),
      ),
    })
    faces.push({ family: `${name} Web`, weight: variable ? '400 900' : 400, id })
  }

  const everything = charactersOf(
    ...Object.values(languageText).flatMap(({ name, valid, full, bedrock, colors }) => [
      name,
      valid,
      full,
      bedrock,
      colors,
    ]),
  )
  for (const name of ['Noto Serif', 'Noto Sans']) {
    const compact = name.replace(' ', '')
    const source = google(`${compact.toLowerCase()}/${compact}[wdth,wght].ttf`)
    for (const [alphabet, range] of Object.entries(alphabets)) {
      const id = `${slug(name)}-${alphabet}`
      files.push({ id, source, weight: allWeights, characters: everything.filter(inRange(range)) })
      faces.push({ family: `${name} Web`, weight: '400 900', id, range })
    }
  }

  // The colour table annotates Vietnamese with Chữ Nôm. Jigmo has the few that Nom Na Tong lacks.
  for (const [name, source, range] of nomFonts) {
    const id = slug(name)
    files.push({
      id,
      source,
      characters: charactersOf(languageText.vi_vn.colors).filter(inRange(range)),
    })
    faces.push({ family: name.replace('2', '') + ' Web', weight: 400, id, range })
  }

  return { files, faces }
}

const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false,
  )

/** Downloads a source font once and returns its path. */
async function fetchSource({ file, url, sha256 }) {
  const target = path.join(cacheDirectory, file)
  if (await exists(target)) return target
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} returned ${response.status}.`)
  const data = Buffer.from(await response.arrayBuffer())
  if (sha256 && crypto.createHash('sha256').update(data).digest('hex') !== sha256) {
    throw new Error(`${url} does not match its pinned SHA-256 digest.`)
  }
  await fs.mkdir(cacheDirectory, { recursive: true })
  if (/\.(?:7z|zip)$/.test(url)) {
    const archive = `${target}.archive`
    await fs.writeFile(archive, data)
    await promisify(execFile)('7z', ['e', archive, `-o${cacheDirectory}`, file, '-r', '-y'])
    await fs.rm(archive)
  } else {
    await fs.writeFile(`${target}.part`, data)
    await fs.rename(`${target}.part`, target)
  }
  return target
}

function renderStylesheet(faces) {
  const rules = faces.map(
    ({ family, weight, id, range }) => `@font-face {
  font-family: '${family}';
  font-weight: ${weight};
  font-display: swap;
  src: url('./${id}.woff2') format('woff2');${range ? `\n  unicode-range: ${range};` : ''}
}
`,
  )
  return `/* Generated by scripts/generate-fonts.js. */\n${rules.join('\n')}`
}

async function main() {
  const check = process.argv.includes('--check')
  const force = process.argv.includes('--force')
  const { files, faces } = await describeFonts()
  const recorded = (await exists(charactersPath))
    ? JSON.parse(await fs.readFile(charactersPath, 'utf8'))
    : {}
  const stylesheet = renderStylesheet(faces)

  const outdated = []
  for (const file of files) {
    const covered = new Set(recorded[file.id])
    const output = path.join(outputDirectory, `${file.id}.woff2`)
    if (
      force ||
      !(await exists(output)) ||
      file.characters.some((character) => !covered.has(character))
    ) {
      outdated.push({ ...file, output })
    }
  }

  if (check) {
    const current = (await exists(stylesheetPath)) ? await fs.readFile(stylesheetPath, 'utf8') : ''
    if (outdated.length || current.replaceAll('\r\n', '\n') !== stylesheet) {
      const names = outdated.map(({ id }) => id).join(', ') || 'fonts.css'
      throw new Error(`${names} out of date; run pnpm generate-data.`)
    }
    console.log(`Validated ${files.length} web fonts against the game text.`)
    return
  }

  await fs.mkdir(outputDirectory, { recursive: true })
  const sources = new Map(outdated.map(({ source }) => [source.file, source]))
  const sizes = Object.fromEntries(
    await Promise.all(
      [...sources].map(async ([file, source]) => [
        file,
        (await fs.stat(await fetchSource(source))).size,
      ]),
    ),
  )
  // Largest first: subset-font has a fixed amount of memory, and a large font no longer fits
  // into it after smaller ones have fragmented it.
  outdated.sort((left, right) => sizes[right.source.file] - sizes[left.source.file])
  for (const { id, source, weight, features, characters, output } of outdated) {
    const variationAxes = {
      ...(weight && { wght: weight }),
      ...(source.file.includes('wdth') && { wdth: 100 }),
    }
    const data = await subsetFont(
      await fs.readFile(path.join(cacheDirectory, source.file)),
      characters.join(''),
      {
        targetFormat: 'woff2',
        // Copyright, trademark and licence notices travel with the font.
        preserveNameIds: [0, 7, 13, 14],
        ...(features && { keepFeatures: features }),
        ...(Object.keys(variationAxes).length && { variationAxes }),
      },
    )
    await fs.writeFile(output, data)
    recorded[id] = characters.join('')
    console.log(`${id}: ${characters.length} characters, ${Math.ceil(data.length / 1024)} KiB`)
  }

  const characters = Object.fromEntries(files.map(({ id }) => [id, recorded[id]]))
  await fs.writeFile(charactersPath, `${JSON.stringify(characters, null, 2)}\n`)
  await fs.writeFile(stylesheetPath, stylesheet)
  console.log(`Regenerated ${outdated.length} of ${files.length} web fonts.`)
}

main().catch((error) => {
  console.error(`Font generation failed: ${error.message}`)
  process.exitCode = 1
})
