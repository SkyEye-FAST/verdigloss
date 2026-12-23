# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users — Minecraft translators, wiki editors, and mod/resource-pack localisers:** Looking up canonical Minecraft Java Edition strings, exact translation keys, and cross-language equivalents while translating, editing wiki pages, or localising mods and resource packs.
- **Primary users — Content creators, researchers, and linguists:** Comparing CJK and multilingual game terminology across languages, including Classical Chinese (`lzh`), Korean mixed script, and Vietnamese Chữ Nôm variants.

## Product Purpose

Verdigloss is a single-page reference desk for searching, comparing, exporting, and practising standard Minecraft Java Edition translations. It exists so translators, editors, and language researchers can verify official game strings and translation keys across every in-game language (145 as of 26.4.1) immediately without digging through raw game JSON files, Crowdin, or scattered wiki pages. Bedrock Edition translations can be searched as well, on a page of their own. Success means locating an authoritative translation, comparing or exporting a filtered language set, or running a practice quiz accurately and without friction.

## Positioning

- **Instant, zero-friction reference desk:** Purpose-built for fast search, side-by-side multi-language comparison, and structured export of both curated standard (`valid/`) and complete (`full/`) Minecraft Java Edition language datasets.
- **Always-current official data with zero overhead:** Automatically synced with the official language files of Java Edition (`src/assets/mc_lang`) and Bedrock Edition (`src/assets/mcbe_lang`), both submodules on an `all-languages` branch, with scheduled CI validation — requiring no login, no backend, and no dashboard clutter.
- **East Asian and multilingual depth:** Covers every Minecraft language with specialised support for Classical Chinese (`lzh`), Korean mixed-script (Hanja), and Vietnamese Chữ Nôm colour terminology.

## Operating Context

- Used alongside Minecraft Wiki editing, Crowdin, mod/resource-pack localisation workflows, and linguistic or content-creation research on desktop, tablet, and mobile browsers (down to 320px CSS viewport width).
- Deployed as a static SPA on Vercel (`https://verdigloss.vercel.app/`, `https://mcst.teahouse.team/`, `https://mcst.skyeyefast.top/`) with direct-URL routing for `/`, `/bedrock`, `/table`, `/table/color`, `/quiz`, and `/quiz/:code`.
- User preferences (the last search with its scopes and options, selected languages, filtered vs. full language files, the Java Edition column of the Bedrock Edition page, theme, and translation font) are stored locally in the browser; no accounts or server-side storage exist.

## Capabilities and Constraints

- **Confirmed capabilities:**
  - **Query (`/`):** Search English source strings, translation keys, and target-language translations, in any combination, across every in-game language (listed in `src/assets/mc_lang/languages.json`; 17 featured languages come first), with a shared saved preference to switch between filtered `valid/` and complete `full/` language files.
  - **Search options (`/`, `/bedrock` and `/table`):** Match case, match whole word (in any script), and regular expressions, with an explanation when an expression is invalid.
  - **Bedrock Edition (`/bedrock`):** The same query for Bedrock Edition translations, on a page of its own. An option, on by default, shows the Java Edition standard translations with identical English text next to them. Bedrock Edition translations are never presented as standard, and no other page shows them.
  - **Table (`/table`):** Multi-language column comparison, filtering, pagination or full-table display, and client-side export (current page or all filtered rows) in CSV, TSV, JSON, XML, and lazily loaded XLSX.
  - **Colour Table (`/table/color`):** Minecraft dye and colour translation reference with current and legacy dye icons, plus toggles for Korean mixed script and Vietnamese Chữ Nôm variants.
  - **Quiz (`/quiz`, `/quiz/:code`):** Target-language mastery practice in the featured languages (using `valid/` entries that are non-empty and differ from English; minimum 10 eligible questions) with hints, character-level feedback, difficulty ratings, timer mode, summaries, and deterministic shareable `v1.<id>...` quiz codes.
  - **Interface localisation:** UI available in `en`, `zh-CN`, and `zh-TW` (resolved from browser language).
- **Confirmed constraints:**
  - Must remain a reference desk, not a dashboard.
  - 100% client-side static SPA: no backend, no user accounts, and no service worker or offline mode.
  - Preserve backward compatibility with legacy 30-character quiz codes alongside versioned `v1.` codes.
  - Honour CI-enforced bundle and font budgets in `scripts/check-bundle-budget.js` (initial JS <= 350 KiB, largest JS chunk <= 700 KiB, valid language chunk <= 300 KiB, full language chunk <= 1200 KiB, full Bedrock Edition language chunk <= 2800 KiB, XLSX chunk <= 550 KiB, CSS <= 120 KiB; language JSON and XLSX must remain lazily loaded outside initial route JS; web fonts are self-hosted subsets, at most 300 KiB each and 6 MiB together, with no remote font URLs).
  - Automated language-data updates regenerate and validate `src/assets/data/quiz-id-map.json` and `src/assets/fonts/` via `pnpm generate-data` and `pnpm validate-data`.

## Brand Commitments

- **Name & attribution:** Verdigloss (`Minecraft Standard Translations - Verdigloss`), compiled by `SkyEye_FAST`, released under the Apache License 2.0, frontend successor to `minecraft_translation_flask`.
- **Existing brand assets:** `src/assets/images/icon.png`, `public/favicon.ico`, `public/apple-touch-icon.png`, `public/site.webmanifest`.
- **Canonical links:** `https://github.com/SkyEye-FAST/verdigloss`, `https://mcst.teahouse.team/`, `https://mcst.skyeyefast.top/`, `https://verdigloss.vercel.app/`.
- **Copy conventions:** Existing interface copy in `src/locales/en.json` (uses British spelling such as "Colour" and "practise"), `src/locales/zh-cn.json`, and `src/locales/zh-tw.json`.

## Evidence on Hand

- Official Minecraft Java Edition language files (`valid/` and `full/`) in `src/assets/mc_lang/` (tracked via `src/assets/mc_lang/version.txt` and `src/assets/mc_lang/summary.json`; currently synced to `26.4.1`).
- Bedrock Edition language files (`valid/` and `full/`, 29 languages) in `src/assets/mcbe_lang/` (tracked via `src/assets/mcbe_lang/version.txt`; currently `26.71`).
- Deterministic quiz ID mapping and difficulty ratings in `src/assets/data/quiz-id-map.json`, `src/assets/data/id.json`, and `src/assets/data/rating.json`.
- Colour reference data and dye icon definitions in `src/components/Extra/ColorTable/` and `src/features/colors/color-data.ts`.
- Interface architecture specification in `docs/phase-three-interface-spec.md`.
- Unit and Playwright/axe end-to-end test suites in `src/**/__tests__/` and `e2e/`.
- **Absences not to fabricate:** No user metrics, testimonials, case studies, press coverage, or third-party benchmarks exist in this repository; do not invent them.

## Product Principles

1. **Reference desk over dashboard:** Keep every route focused on immediate lookup, dense comparison, export, or practice rather than decorative chrome or promotional fluff.
2. **Authoritative, current source truth:** Keep displayed strings faithful to the official language files and exact translation keys, with clear distinction between filtered standard subsets and full files, and between the Java Edition standard and Bedrock Edition.
3. **Zero-friction client-side utility:** Require no accounts or backend, preserve direct-linkable routes, and maintain backward compatibility for shared quiz codes.
4. **Linguistic and script accuracy:** Respect proper language metadata and East Asian script variants (`lzh`, Korean mixed script, Vietnamese Chữ Nôm) without losing fidelity in display or export.
5. **Strict performance and accessibility floor:** Never trade away lazy loading, bundle/font budgets, keyboard operability, screen-reader semantics, or 320px reflow.

## Accessibility & Inclusion

- Automated Playwright + `@axe-core/playwright` zero-violation checks run in CI across core routes (`/`, `/bedrock`, `/table`, `/table/color`, `/quiz`, `/not-a-route`), including 320px CSS viewport reflow with zero page-level horizontal overflow (`e2e/accessibility.spec.ts`).
- Motion only shows that an action worked or where something went, within 240ms. With `prefers-reduced-motion` nothing moves; short fades stay. Every page works in browsers without view transitions.
- Must maintain skip-to-main navigation, focus restoration on route transitions and dismissible popovers, visible `:focus-visible` outlines, semantic landmarks and tables (`caption`, `scope`), `prefers-reduced-motion` compliance, polite live announcements for query counts/exports/copy/validation, and colour-independent quiz character state indicators.
- Interface localised in `en`, `zh-CN`, and `zh-TW`, with accurate `htmlLang` attributes and text direction across all Minecraft translation languages (`src/data/languages.ts`).
