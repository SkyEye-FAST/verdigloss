<div align="center">
<img src="https://raw.githubusercontent.com/SkyEye-FAST/verdigloss/master/src/assets/images/icon.png" width="128" alt="Verdigloss icon">

---

# Verdigloss

![GitHub License](https://img.shields.io/github/license/SkyEye-FAST/verdigloss)
[![GitHub stars](https://img.shields.io/github/stars/SkyEye-FAST/verdigloss)](https://github.com/SkyEye-FAST/verdigloss/stargazers)
[![GitHub issues](https://img.shields.io/github/issues/SkyEye-FAST/verdigloss)](https://github.com/SkyEye-FAST/verdigloss/issues)
</div>

Verdigloss is a Vue 3 single-page application for searching, comparing, exporting, and practising the standard Minecraft Java Edition translations. It is the frontend successor to [minecraft_translation_flask](https://github.com/SkyEye-FAST/minecraft_translation_flask).

## Demonstration

You can use Verdigloss at the following links:

- <https://mcst.teahouse.team/>
- <https://mcst.skyeyefast.top/>
- <https://verdigloss.vercel.app/>

## Features

- [x] Search English source text, translation keys, and any language available in the game, separately or together
- [x] Match case, match whole words, or use regular expressions on the query and table pages
- [x] Search Bedrock Edition translations on a page of their own, optionally compared with the Java Edition standard translations
- [x] Switch query and table pages between filtered and full language files with a shared, saved preference
- [x] Compare selected language columns, filter results, paginate, and export CSV, TSV, JSON, XML, or XLSX
- [x] Shareable, versioned quiz codes with legacy-code compatibility
- [x] Quiz hints, timer mode, summaries, and resilient browser preference storage
- [x] Colour translation reference with Korean mixed-script and Vietnamese Chữ Nôm variants
- [x] Responsive navigation, dark mode, semantic tables, keyboard-friendly controls, and automated accessibility checks
- [x] Scheduled language-data updates that validate and commit directly to `master`

## Development

Verdigloss supports Node.js 24.15 or later in the Node.js 24 release line and uses pnpm 11.10.0 through Corepack. Git with submodule support is required for the Minecraft language data.

1. Clone this repository and its language-data submodules:

   ```shell
   git clone --recurse-submodules https://github.com/SkyEye-FAST/verdigloss.git
   ```

2. Enable Corepack and install dependencies:

   ```shell
   cd verdigloss
   corepack enable
   pnpm install --frozen-lockfile
   ```

3. Start the development server:

   ```shell
   pnpm dev
   ```

4. Open your browser and go to `http://localhost:5173/`.

If the repository was cloned without the data submodules, run:

```shell
git submodule update --init --recursive
```

The main commands are:

```shell
pnpm dev               # start Vite
pnpm format:check      # verify Prettier formatting without writing
pnpm lint              # run ESLint
pnpm type-check        # run Vue and TypeScript checks
pnpm test              # run the Vitest unit suite
pnpm build             # type-check and create a production build
pnpm bundle:check      # enforce production bundle and font budgets
pnpm test:e2e          # run the Playwright end-to-end suite
pnpm generate-data     # regenerate the quiz ID mapping and the web fonts
pnpm validate-data     # validate language data and generated mappings
```

`pnpm format` and `pnpm lint:fix` modify files. The non-mutating `format:check`, `lint`, and `validate-data` commands are appropriate for CI.

Install Playwright's local Chromium browser once before the first end-to-end run:

```shell
pnpm exec playwright install chromium
```

### Architecture

- `src/app/` configures application bootstrap, route titles, router, and interface i18n.
- `src/components/` contains the query, table, quiz, colour reference, and shared shell.
- `src/domain/` contains quiz-code, scoring, matching, text-search, and timing logic.
- `src/features/` holds the query search, table pagination, and colour data.
- `src/services/` lazily imports language JSON and manages browser exports.
- `scripts/` owns deterministic generated-data validation, web-font generation, and bundle budgets.

Language JSON is loaded only when a page needs it. XLSX is dynamically imported only for an XLSX export, so it is outside the initial query-route bundle.

### Fonts

Every translation is shown in a serif or sans-serif font made for its script: Noto, or Shanggu for Classical Chinese. Installed copies are used first. Otherwise the browser downloads the fonts of the languages on the page from `src/assets/fonts`, which holds only the characters that the game text uses. Characters that only Bedrock Edition uses are in separate `-bedrock` files.

`pnpm generate-data` adds characters that new language files bring. It downloads the original fonts only when it finds such characters, and needs [7-Zip](https://www.7-zip.org/) (`7z`) on the `PATH` for the ones that come in archives. To change a font, edit `scripts/generate-fonts.js` and the font rules in `src/assets/styles/main.css`, then run `pnpm generate-fonts --force`.

### Translation data and quiz codes

The `src/assets/mc_lang` submodule tracks the `all-languages` branch of [mc_lang](https://github.com/SkyEye-FAST/mc_lang), which holds every in-game language. Its `languages.json` drives the language list, so languages added to the game appear without code changes. Query and table pages use filtered `valid/` files by default; enable **Use full language files** on either page to search, compare, and export all entries from `full/`. The preference is shared between both pages and saved in the browser. The quiz uses `valid/` and offers only the featured languages in `src/data/languages.ts`. `src/assets/data/quiz-id-map.json` maps every filtered English translation key to a deterministic, collision-checked seven-character base-62 ID.

The `src/assets/mcbe_lang` submodule tracks the `all-languages` branch of [mcbe-chinese-patch](https://github.com/SkyEye-FAST/mcbe-chinese-patch), which holds the original text of the latest Bedrock Edition release in its 29 languages, laid out in `valid/` and `full/` in the same way. Only the Bedrock Edition page, `/bedrock`, uses them; the other pages hold Java Edition translations alone. The editions name their keys differently, so that page finds the Java Edition translations to compare with by identical English text. `src/data/bedrock-languages.ts` maps the Bedrock Edition language names to the Java Edition codes.

New links use `v1.<id>.<id>...`. They can be decoded without random state; legacy 30-character links continue to use the preserved legacy map where available. A quiz question is eligible only when its target-language value is non-empty and differs from English.

After updating language data, run:

```shell
pnpm generate-data
pnpm validate-data
pnpm format:generated
pnpm lint
pnpm type-check
pnpm test
pnpm build
pnpm bundle:check
pnpm test:e2e
```

### CI, updates, and deployment

`CI` runs for every push and pull request with read-only permissions. It checks the submodule checkout, frozen install, generated data, formatting, lint, types, unit tests, production bundle, bundle budgets, and Playwright tests. Failed browser tests retain their trace, screenshot, video, and HTML report.

The scheduled **Update language data** workflow can also be run manually. It updates both submodules, regenerates the fonts and the quiz map, runs the complete validation sequence, then commits and pushes the changed language data directly to `master`. If the language data is already current, it exits without creating a commit.

Vercel serves the Vite SPA via `vercel.json`; application routes such as `/bedrock`, `/table`, `/table/color`, `/quiz`, and `/quiz/:code` are safe to open directly or refresh. No service worker is installed because offline behavior is not implemented or tested.

### Accessibility and contribution checks

Playwright runs axe checks on core routes and verifies responsive page overflow. Before a release, also manually check complete keyboard navigation, focus return from language popovers, visible focus, screen-reader labels and live messages, reduced-motion behavior, and colour-independent quiz states.

Keep generated changes focused. Pull requests should include tests for behavioural changes and must not weaken TypeScript, lint, or validation rules simply to make CI pass.

## License

The project is released under the [Apache License 2.0](LICENSE).

```text
    Verdigloss
    Copyright (c) 2025-2026 SkyEye_FAST

    Licensed under the Apache License, Version 2.0 (the "License");
    you may not use this file except in compliance with the License.
    You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0
```

## Feedback

Please feel free to raise issues for any problems encountered or feature suggestions.

Pull requests are welcome.
