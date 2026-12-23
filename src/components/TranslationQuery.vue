<template>
  <div class="translation-query">
    <h1 class="sr-only">{{ $t('query.title') }}</h1>
    <div class="page-band">
      <div class="query-tools page-frame" :class="{ 'is-collapsed': !isSidebarOpen }">
        <Transition
          @before-enter="beforeSettingsEnter"
          @enter="enterSettings"
          @after-enter="afterSettingsEnter"
          @before-leave="beforeSettingsLeave"
          @leave="leaveSettings"
          @after-leave="afterSettingsLeave"
        >
          <div
            v-if="isSidebarOpen"
            id="query-settings"
            class="settings"
            role="search"
            aria-labelledby="query-settings-title"
          >
            <h2 id="query-settings-title" class="sr-only">{{ $t('query.controls.title') }}</h2>
            <div class="input-group input-group--mode">
              <label for="queryMode">
                <i-material-symbols-settings-outline class="label-icon" aria-hidden="true" />
                {{ $t('query.query_mode') }}
              </label>
              <SelectMenu
                id="queryMode"
                v-model="queryMode"
                :options="[
                  { value: 'source', label: $t('query.query_modes.source') },
                  { value: 'key', label: $t('query.query_modes.key') },
                  {
                    value: 'translation',
                    label: $t('query.query_modes.translation'),
                  },
                ]"
                @change="onQueryInput"
              />
            </div>
            <div class="input-group input-group--language" v-show="queryMode === 'translation'">
              <label for="queryLang">
                <i-material-symbols-language class="label-icon" aria-hidden="true" />
                {{ $t('query.query_lang') }}
              </label>
              <SelectMenu
                id="queryLang"
                class="font-mono"
                v-model="queryLang"
                :options="
                  filteredLanguages.map((lang) => ({
                    value: lang.code,
                    label: lang.gameName,
                    htmlLang: lang.htmlLang,
                    dir: lang.dir,
                    typographyClass: lang.typographyClass,
                  }))
                "
                @change="onQueryInput"
              />
            </div>
            <div class="input-group input-group--content">
              <label for="queryContent">
                <i-material-symbols-search class="label-icon" aria-hidden="true" />
                {{ $t('query.query_content') }}
              </label>
              <SearchField
                id="queryContent"
                v-model="queryContent"
                v-model:options="searchOptions"
                :invalid="hasInvalidPattern"
                :aria-describedby="hasInvalidPattern ? 'query-error' : 'query-result-count'"
                @input="onQueryInput"
                @keydown.enter="focusSelectedMatch"
              />
            </div>
            <div class="input-group input-group--display">
              <label for="selectedLanguages">
                <i-material-symbols-language class="label-icon" aria-hidden="true" />
                {{ $t('query.select_languages') }}
              </label>
              <LanguageSelector
                id="selectedLanguages"
                class="font-mono"
                v-model="selectedLanguages"
                summary-mode="codes"
                :options="
                  languages
                    .filter((lang) => lang.code !== 'en_us')
                    .map((lang) => ({
                      value: lang.code,
                      label: lang.gameName,
                      htmlLang: lang.htmlLang,
                    }))
                "
                @change="search"
              />
            </div>
            <div class="flex flex-wrap items-center gap-x-[var(--space-5)]">
              <FullLanguageFilesOption v-model="useFullLanguageFiles" />
              <label
                class="inline-flex min-h-[var(--control-height)] items-center gap-2 text-[0.9rem] text-content-secondary"
              >
                <input
                  v-model="compareBedrock"
                  class="size-[1.1rem] shrink-0 accent-accent"
                  type="checkbox"
                />
                <span>{{ $t('query.compare_bedrock') }}</span>
              </label>
            </div>
          </div>
        </Transition>
        <button
          class="toggle-button control control--quiet interactive-control"
          type="button"
          :class="{ 'is-collapsed': !isSidebarOpen }"
          :aria-expanded="isSidebarOpen"
          :aria-controls="isSidebarOpen ? 'query-settings' : undefined"
          :aria-label="isSidebarOpen ? $t('query.controls.collapse') : $t('query.controls.expand')"
          @click="toggleSidebar"
        >
          <span class="toggle-button__label" aria-hidden="true">{{
            $t('query.controls.title')
          }}</span>
          <i-material-symbols-expand-less class="toggle-button__icon" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div
      class="query-body page-frame"
      :class="{ 'query-body--single': !isSidebarOpen || !matches.length }"
    >
      <div v-show="isSidebarOpen && matches.length" class="input-group match-group">
        <div class="match-group__header">
          <span id="query-matches-label" class="match-group__label">
            <i-material-symbols-key class="label-icon" aria-hidden="true" />
            {{ $t('query.locale_key') }}
          </span>
          <p
            v-if="resultAnnouncement"
            id="query-result-count"
            class="result-count"
            role="status"
            aria-live="polite"
          >
            {{ resultAnnouncement }}
          </p>
        </div>
        <div
          ref="matchList"
          class="match-list"
          role="radiogroup"
          aria-labelledby="query-matches-label"
          data-testid="query-matches"
        >
          <label v-for="match in matches" :key="match.id" class="match-option">
            <input
              v-model="localeKey"
              type="radio"
              name="query-match"
              :value="match.id"
              @click="onMatchClick"
              @change="selectMatch(match.id)"
            />
            <span class="match-option__text">
              <span
                v-if="match.label"
                class="match-option__label"
                :class="[match.typographyClass, 'sans']"
                :lang="match.htmlLang"
                :dir="match.dir"
                >{{ match.label }}</span
              >
              <span class="match-option__key">
                <span v-if="match.edition === 'bedrock'" class="edition-badge">{{
                  $t('query.editions.bedrock')
                }}</span>
                <code>{{ match.key }}</code>
              </span>
            </span>
          </label>
        </div>
      </div>
      <div class="main-content">
        <Transition name="motion-status">
          <div v-if="error" id="query-error" class="error page-state" role="alert">
            <i-material-symbols-search-off aria-hidden="true" />
            {{ error }}
          </div>
        </Transition>
        <p v-if="!queryContent.trim() && !selectedTranslation" class="query-empty page-state">
          <i-material-symbols-manage-search aria-hidden="true" />
          {{ $t('query.results.enter_query') }}
        </p>
        <section
          v-if="selectedTranslation"
          ref="resultSection"
          class="result-section"
          :class="{ 'result-section--long': isLongResult }"
          aria-labelledby="query-result-title"
        >
          <h2 id="query-result-title" class="title en-us" lang="en-US">
            {{ selectedTranslation.source }}
          </h2>
          <p class="subtitle">
            <span v-if="selectedTranslation.edition === 'bedrock'" class="edition-badge">{{
              $t('query.editions.bedrock')
            }}</span>
            {{ selectedTranslation.key }}
          </p>
          <table :class="'table-' + (selectedTranslation?.category || 'block')">
            <caption class="sr-only">
              <i18n-t keypath="query.results.caption">
                <template #source>
                  <span class="en-us" lang="en-US">{{ selectedTranslation.source }}</span>
                </template>
              </i18n-t>
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  {{ $t('query.table.langName') }}
                </th>
                <th v-if="!compareBedrock" scope="col">
                  {{ $t('query.table.translation') }}
                </th>
                <template v-else>
                  <th scope="col">{{ $t('query.editions.java') }}</th>
                  <th scope="col">{{ $t('query.editions.bedrock') }}</th>
                </template>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="lang in displayLanguages"
                :key="lang.code"
                :lang="lang.htmlLang"
                :dir="lang.dir"
                :class="lang.typographyClass"
              >
                <th scope="row" class="lang-name">{{ lang.gameName }}</th>
                <td v-for="cell in lang.cells" :key="cell.edition" class="string">
                  <span v-if="!cell.available" class="cell-note" :lang="locale" dir="auto">{{
                    $t('query.counterpart.unsupported')
                  }}</span>
                  <template v-else-if="!cell.variants.length">{{ '—' }}</template>
                  <div v-for="variant in cell.variants" :key="variant.text">
                    {{ variant.text }}
                    <code v-if="cell.variants.length > 1" class="variant-keys" dir="ltr">{{
                      summarizeKeys(variant.keys)
                    }}</code>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-if="compareBedrock" class="counterpart">
            <p v-if="counterpartKeys.length">
              {{
                $t(
                  selectedTranslation.edition === 'java'
                    ? 'query.counterpart.keys'
                    : 'query.counterpart.java_keys',
                )
              }}
              <code>{{ summarizeKeys(counterpartKeys) }}</code>
            </p>
            <p v-else>
              {{
                $t(
                  selectedTranslation.edition === 'java'
                    ? 'query.counterpart.missing_bedrock'
                    : 'query.counterpart.missing_java',
                )
              }}
            </p>
            <p>{{ $t('query.counterpart.note') }}</p>
          </div>
          <p class="minecraft-title">
            {{ $t('query.title') }}<br />
            {{ $t('query.editions.java') }} {{ minecraftVersion }}
            <template v-if="compareBedrock">
              <br />{{ $t('query.editions.bedrock') }} {{ bedrockVersion }}
            </template>
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import { useI18n } from 'vue-i18n'

import mcVersion from '@/assets/mc_lang/version.txt?raw'
import mcbeVersion from '@/assets/mcbe_lang/version.txt?raw'
import { useDarkMode } from '@/composables/useDarkMode'
import { useTranslationData } from '@/composables/useTranslationData'
import {
  isLanguageCode,
  type LanguageCode,
  languageByCode,
  languageList,
  languageRegistry,
} from '@/data/languages'
import { createTextMatcher, type SearchOptions } from '@/domain/text-matcher'
import {
  keysWithSource,
  type QueryMode,
  searchLanguageFile,
  textVariants,
} from '@/features/query/search'
import { type Edition, isInBedrock } from '@/services/translation-data'
import {
  readBooleanPreference,
  readLanguageList,
  readStringPreference,
  writeStoredValue,
  writeStringPreference,
} from '@/utils/storage'
import { textWidth } from '@/utils/text'

import LanguageSelector from './Query/LanguageSelector.vue'
import SearchField from './SearchField.vue'
import SelectMenu from './SelectMenu.vue'
import FullLanguageFilesOption from './FullLanguageFilesOption.vue'

const { t, locale } = useI18n()
const minecraftVersion = mcVersion.trim()
const bedrockVersion = mcbeVersion.trim()

const languages = languageRegistry.filter((language) => language.availableInQuery)

const isSidebarOpen = ref(true)
let settingsTimer: number | undefined

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const clearSettingsTimer = () => {
  if (settingsTimer !== undefined) window.clearTimeout(settingsTimer)
  settingsTimer = undefined
}

const beforeSettingsEnter = (element: Element) => {
  const panel = element as HTMLElement
  clearSettingsTimer()
  panel.style.height = '0'
  panel.style.transform = 'translateY(-4px)'
  panel.style.overflow = 'hidden'
}

const enterSettings = (element: Element, done: () => void) => {
  const panel = element as HTMLElement
  if (prefersReducedMotion()) {
    panel.style.height = 'auto'
    panel.style.transform = 'none'
    done()
    return
  }
  const height = panel.scrollHeight
  panel.style.transition =
    'height var(--motion-slow) var(--ease-enter), transform var(--motion-base) var(--ease-enter)'
  window.requestAnimationFrame(() => {
    panel.style.height = `${height}px`
    panel.style.transform = 'translateY(0)'
  })
  settingsTimer = window.setTimeout(done, 240)
}

const afterSettingsEnter = (element: Element) => {
  const panel = element as HTMLElement
  clearSettingsTimer()
  panel.style.height = 'auto'
  panel.style.overflow = ''
  panel.style.transition = ''
  panel.style.transform = ''
}

const beforeSettingsLeave = (element: Element) => {
  const panel = element as HTMLElement
  clearSettingsTimer()
  panel.style.height = `${panel.scrollHeight}px`
  panel.style.transform = 'translateY(0)'
  panel.style.overflow = 'hidden'
}

const leaveSettings = (element: Element, done: () => void) => {
  const panel = element as HTMLElement
  if (prefersReducedMotion()) {
    done()
    return
  }
  panel.style.transition =
    'height var(--motion-base) var(--ease-exit), transform var(--motion-fast) var(--ease-exit)'
  window.requestAnimationFrame(() => {
    panel.style.height = '0'
    panel.style.transform = 'translateY(-2px)'
  })
  settingsTimer = window.setTimeout(done, 200)
}

const afterSettingsLeave = (element: Element) => {
  const panel = element as HTMLElement
  clearSettingsTimer()
  panel.style.height = ''
  panel.style.transform = ''
  panel.style.overflow = ''
  panel.style.transition = ''
}
const queryMode = ref<QueryMode>(readStringPreference('queryMode', 'source') as QueryMode)
const queryLang = ref(readStringPreference('queryLang', 'zh_cn'))
const queryLanguage = computed(() => (isLanguageCode(queryLang.value) ? queryLang.value : 'zh_cn'))
const queryContent = ref(readStringPreference('queryContent', 'The End'))
const localeKey = ref(readStringPreference('localeKey', 'advancements.end.respawn_dragon.title'))
const selectedLanguages = ref<LanguageCode[]>(
  readLanguageList(
    'verdigloss:query:selectedLanguages:v1',
    languageList,
    ['zh_cn', 'zh_hk', 'zh_tw', 'lzh'],
    ['query:selectedLanguages'],
  ),
)
/** Names a key together with its edition, because some keys exist in both. */
const matchId = (edition: Edition, key: string) => (edition === 'java' ? key : `bedrock:${key}`)

const regexPreferenceKey = 'verdigloss:query:regex:v1'
const searchOptions = ref<SearchOptions>({
  caseSensitive: readBooleanPreference('verdigloss:query:caseSensitive:v1', false),
  wholeWord: readBooleanPreference('verdigloss:query:wholeWord:v1', false),
  regex: readBooleanPreference(regexPreferenceKey, false),
})
const compareBedrock = ref(readBooleanPreference('verdigloss:query:compareBedrock:v1', false))
const error = ref('')
const selected = ref<{ edition: Edition; key: string } | null>(null)
const { isDarkMode } = useDarkMode()

onMounted(() => {
  document.body.classList.toggle('dark-mode', isDarkMode.value)
})

const { files: javaFiles, useFullLanguageFiles, ensureLanguages } = useTranslationData()
const { files: bedrockFiles, ensureLanguages: ensureBedrockLanguages } =
  useTranslationData('bedrock')
const editions = computed(() => [
  { edition: 'java' as const, files: javaFiles.value },
  ...(compareBedrock.value ? [{ edition: 'bedrock' as const, files: bedrockFiles.value }] : []),
])
let searchRevision = 0

const matcher = computed(() => createTextMatcher(queryContent.value, searchOptions.value))
const hasInvalidPattern = computed(() => Boolean(error.value) && !matcher.value.ok)

const matches = computed(() => {
  const matchesText = matcher.value
  if (!queryContent.value.trim() || !matchesText.ok) return []
  const target = languageByCode[queryMode.value === 'translation' ? queryLanguage.value : 'en_us']
  return editions.value.flatMap(({ edition, files }) => {
    const labels = files[target.code]
    if (!labels) return []
    return searchLanguageFile(labels, queryMode.value, matchesText.value).map((key) => ({
      id: matchId(edition, key),
      edition,
      key,
      label: labels[key],
      htmlLang: target.htmlLang,
      dir: target.dir,
      typographyClass: target.typographyClass,
    }))
  })
})
const matchList = ref<HTMLElement | null>(null)

function checkedMatch() {
  return matchList.value?.querySelector<HTMLInputElement>('input:checked') ?? null
}

/** Enter in the query field moves keyboard focus into the matches, where arrow keys pick a key. */
function focusSelectedMatch(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return
  const target = checkedMatch() ?? matchList.value?.querySelector<HTMLInputElement>('input')
  if (!target) return
  event.preventDefault()
  target.focus()
}

/** Keeps a programmatically selected match visible without scrolling the page itself. */
function revealCheckedMatch() {
  const list = matchList.value
  const option = checkedMatch()?.closest('label')
  if (!list || !option) return
  const top = option.offsetTop
  const bottom = top + option.offsetHeight
  if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = Math.max(0, top - (list.clientHeight - option.offsetHeight) / 2)
  }
}

const resultAnnouncement = computed(() => {
  if (error.value) return ''
  if (!queryContent.value.trim()) return ''
  const count = matches.value.length
  if (!compareBedrock.value) return t('query.results.matching', { count }, count)
  const bedrock = matches.value.filter((match) => match.edition === 'bedrock').length
  return t('query.results.matching_editions', { count, bedrock }, count)
})

const isCompactLayout = useMediaQuery('(max-width: 800px)')
const resultSection = ref<HTMLElement | null>(null)
let revealResultAfterSearch = false

async function revealResult() {
  revealResultAfterSearch = false
  await nextTick()
  resultSection.value?.scrollIntoView({ block: 'start' })
}

/** On phones the result sits below the controls, so tapping a match goes to its translations. */
function onMatchClick(event: MouseEvent) {
  // Keyboard selection (arrow keys, Space) reports detail 0 and keeps focus in the list.
  if (event.detail === 0 || !isCompactLayout.value) return
  revealResultAfterSearch = true
  // Re-tapping the current match fires no change event.
  const current = selected.value
  if (current && (event.target as HTMLInputElement).value === matchId(current.edition, current.key))
    void revealResult()
}

async function selectMatch(id: string) {
  // A search still pending from typing would replace this choice with the first match.
  onQueryInput.cancel()
  localeKey.value = id
  await search()
  if (revealResultAfterSearch) void revealResult()
}

const selectedTranslation = computed(() => {
  if (!selected.value) return null
  const { edition, key } = selected.value
  const files = edition === 'java' ? javaFiles.value : bedrockFiles.value
  return {
    edition,
    key,
    source: files.en_us?.[key] ?? '',
    category: getCategoryFromKey(key),
  }
})

/** The keys of the same English text in the edition that the selected key is not from. */
const counterpartKeys = computed(() => {
  const translation = selectedTranslation.value
  if (!translation || !compareBedrock.value) return []
  const files = translation.edition === 'java' ? bedrockFiles.value : javaFiles.value
  return keysWithSource(files.en_us ?? {}, translation.source)
})

const displayLanguages = computed(() => {
  const current = selected.value
  return languages
    .filter((lang) => selectedLanguages.value.includes(lang.code))
    .map((lang) => ({
      ...lang,
      cells: editions.value.map(({ edition, files }) => ({
        edition,
        available: edition === 'java' || isInBedrock(lang.code),
        variants: textVariants(
          files[lang.code],
          !current ? [] : current.edition === edition ? [current.key] : counterpartKeys.value,
        ),
      })),
    }))
})

/** Interface text can share its English with dozens of keys, so only the first few are listed. */
function summarizeKeys(keys: readonly string[]) {
  const listed = keys.slice(0, 4).join(', ')
  return keys.length > 4
    ? `${listed} ${t('query.counterpart.more', { count: keys.length })}`
    : listed
}

/** Names stay within these widths in nearly every language; wider text is a sentence or more. */
const isLongResult = computed(() => {
  const result = selectedTranslation.value
  if (!result) return false
  return (
    textWidth(result.source) > 40 ||
    displayLanguages.value.some(({ cells }) =>
      cells.some(({ variants }) => variants.some(({ text }) => textWidth(text) > 50)),
    )
  )
})

const filteredLanguages = computed(() => languages.filter((language) => language.code !== 'en_us'))

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
}

const getCategoryFromKey = (key: string): string => {
  if (key.includes('advancement')) return 'advancements'
  if (key.includes('biome')) return 'biome'
  if (key.includes('block')) return 'block'
  if (key.includes('effect')) return 'effect'
  if (key.includes('enchantment')) return 'enchantment'
  if (key.includes('entity')) return 'entity'
  if (key.includes('item')) return 'item'
  return 'block'
}

const search = async () => {
  const revision = ++searchRevision
  const needed: LanguageCode[] = [
    'en_us',
    ...selectedLanguages.value,
    ...(queryMode.value === 'translation' ? [queryLanguage.value] : []),
  ]
  await Promise.all([
    ensureLanguages(needed),
    compareBedrock.value ? ensureBedrockLanguages(needed) : undefined,
  ])
  if (revision !== searchRevision) return
  error.value = ''

  const match = matches.value.find(({ id }) => id === localeKey.value) ?? matches.value[0]
  // The expression has run without hanging the page, so a reload can restore it.
  writeStoredValue(regexPreferenceKey, searchOptions.value.regex)
  if (match) {
    localeKey.value = match.id
    selected.value = { edition: match.edition, key: match.key }
    return
  }
  selected.value = null
  if (!queryContent.value.trim()) error.value = t('query.error.missing_query_content')
  else if (!matcher.value.ok)
    error.value = t('search_options.invalid_regex', { reason: matcher.value.error })
  else error.value = t('query.error.no-matching-translations')
}

type DebouncedFunction<T extends (...args: unknown[]) => unknown> = {
  (...args: Parameters<T>): void
  cancel: () => void
}

function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number,
): DebouncedFunction<T> {
  const timers = new Map<string, number>()
  const key = 'timer'

  const debounced = function (this: ThisParameterType<T>, ...args: Parameters<T>) {
    if (timers.has(key)) {
      window.clearTimeout(timers.get(key))
    }

    const timer = window.setTimeout(() => {
      fn.apply(this, args)
      timers.delete(key)
    }, delay)

    timers.set(key, timer)
  } as DebouncedFunction<T>

  debounced.cancel = () => {
    if (timers.has(key)) {
      window.clearTimeout(timers.get(key))
      timers.delete(key)
    }
  }

  return debounced
}

const onQueryInput = debounce(() => {
  selected.value = null
  error.value = ''
  localeKey.value = ''

  if (!queryContent.value.trim()) {
    return
  }

  void search()
}, 300)

watch(
  useFullLanguageFiles,
  () => {
    onQueryInput.cancel()
    selected.value = null
    error.value = ''
    localeKey.value = ''
    void search()
  },
  { flush: 'sync' },
)

watch(searchOptions, () => onQueryInput())
watch(compareBedrock, (value) => {
  writeStoredValue('verdigloss:query:compareBedrock:v1', value)
  void search()
})

watch(
  [queryMode, queryLang, queryContent, localeKey, selectedLanguages, searchOptions],
  ([mode, lang, content, key, langs, options]) => {
    writeStringPreference('queryMode', mode)
    writeStringPreference('queryLang', lang)
    writeStringPreference('queryContent', content)
    writeStringPreference('localeKey', key)
    writeStoredValue('verdigloss:query:selectedLanguages:v1', langs)
    writeStoredValue('verdigloss:query:caseSensitive:v1', options.caseSensitive)
    writeStoredValue('verdigloss:query:wholeWord:v1', options.wholeWord)
  },
)

/**
 * A runaway expression hangs the page. If it were stored right away, every reload would hang too,
 * so whatever changes the searched text turns the stored option off until `search` has finished.
 */
watch(
  [queryMode, queryLang, queryContent, searchOptions, useFullLanguageFiles, compareBedrock],
  () => writeStoredValue(regexPreferenceKey, false),
  { flush: 'sync' },
)

watch([localeKey, matches], () => void nextTick(revealCheckedMatch), { flush: 'post' })

onMounted(async () => {
  if (localeKey.value) {
    void search()
  } else if (queryContent.value) {
    onQueryInput()
  }
})
</script>

<style scoped>
.query-tools {
  display: flex;
  align-items: flex-end;
  gap: var(--space-2);
  padding-block: var(--space-4) var(--space-5);
}

.query-tools.is-collapsed {
  justify-content: flex-end;
  padding-block: var(--space-1);
}

.settings {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-3) var(--space-5);
  min-width: 0;
}

.input-group {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-1);
  min-width: 0;
}

.input-group--mode {
  flex: 0 1 15.5rem;
}

.input-group--language {
  flex: 0 1 16rem;
}

.input-group--content {
  flex: 3 1 18rem;
}

.input-group--display {
  flex: 2 1 18rem;
}

.input-group > label,
.match-group__label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--text-secondary);
  font-size: 0.875rem;
  font-weight: 600;
}

.label-icon {
  flex: none;
  color: var(--accent);
  font-size: 1.1rem;
}

.toggle-button {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-width: var(--control-height);
  color: var(--text-secondary);
}

.toggle-button.is-collapsed {
  padding-inline: var(--space-3);
}

.toggle-button:not(.is-collapsed) .toggle-button__label {
  display: none;
}

.toggle-button__icon {
  font-size: 1.5rem;
  transition: transform var(--motion-base) var(--ease-standard);
}

.is-collapsed .toggle-button__icon {
  transform: rotate(180deg);
}

.query-body {
  display: grid;
  grid-template-columns: minmax(17rem, 25rem) minmax(0, 1fr);
  align-items: start;
  gap: clamp(var(--space-6), 4vw, 4.5rem);
  padding-block: var(--space-8) var(--space-12);
}

.query-body--single {
  grid-template-columns: minmax(0, 1fr);
}

/* The list keeps its own scroll, so the selected translation never leaves the screen. */
.match-group {
  position: sticky;
  top: calc(var(--app-bar-height) + var(--space-5));
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - var(--app-bar-height) - 2 * var(--space-5));
}

.match-group__header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-1) var(--space-3);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--border-strong);
}

.match-group .match-group__label {
  align-self: center;
  color: var(--text);
  font: 700 1.1rem/1.4 var(--title-font);
}

.result-count {
  margin: 0;
  color: var(--muted);
  font-size: 0.85rem;
}

.match-list {
  position: relative;
  flex: 0 1 auto;
  min-height: 0;
  padding-block: var(--space-1);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.match-option {
  display: grid;
  grid-template-columns: 1.125rem minmax(0, 1fr);
  align-items: start;
  gap: 0.75rem;
  min-height: var(--control-height);
  padding: 0.5rem 0.75rem;
  cursor: pointer;
}

.match-option:hover {
  background: var(--surface-subtle);
}

.match-option:has(input:checked) {
  background: var(--accent-soft);
}

.match-option:has(input:focus-visible) {
  outline: 2px solid var(--focus);
  outline-offset: -2px;
}

.match-option input {
  width: 1.125rem;
  height: 1.125rem;
  margin: 0.15rem 0 0;
  outline: none;
  accent-color: var(--accent);
}

.match-option__text {
  display: grid;
  gap: 0.1rem;
  min-width: 0;
}

.match-option__label {
  color: var(--text);
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.match-option:has(input:checked) .match-option__label {
  color: var(--accent-strong);
  font-weight: 700;
}

.match-option__key {
  color: var(--text-secondary);
  font: 0.75rem/1.4 var(--monospace-font);
  overflow-wrap: anywhere;
}

.edition-badge {
  display: inline-block;
  margin-inline-end: 0.35rem;
  padding: 0.05rem 0.35rem;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  color: var(--text-secondary);
  font: 600 0.75rem/1.4 var(--font-ui);
}

.main-content {
  min-width: 0;
}

.result-section {
  scroll-margin-top: calc(var(--app-bar-height) + var(--space-3));
}

.title {
  width: fit-content;
  max-width: 100%;
  margin: 0 auto;
  color: var(--text);
  font: 700 clamp(2.25rem, 3.6vw, 4.5rem)/1.1 var(--serif-font);
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
  text-align: center;
}

.subtitle {
  margin: var(--space-3) 0 var(--space-6);
  color: var(--muted);
  font: 1.05rem/1.45 var(--monospace-font);
  overflow-wrap: anywhere;
  text-align: center;
}

.result-section table {
  width: 100%;
  margin: 0;
  border-collapse: collapse;
  table-layout: fixed;
}

.result-section th,
.result-section td {
  padding: clamp(0.85rem, 1.7dvh, 1.4rem) 1.25rem;
  border: 1px solid var(--result-accent, var(--accent));
  text-align: center;
  overflow-wrap: anywhere;
}

.result-section thead th {
  padding-block: 0.6rem;
  background: color-mix(in srgb, var(--result-accent, var(--accent)) 24%, var(--surface));
  color: var(--text);
  font: 700 1.25rem/1.4 var(--title-font);
}

.result-section tbody tr:nth-child(even) {
  background: color-mix(in srgb, var(--result-accent, var(--accent)) 10%, var(--surface));
}

.lang-name {
  font-size: 1.3rem;
  font-weight: 750;
}

.string {
  font-size: 1.6rem;
  line-height: 1.35;
}

.string > div + div {
  margin-top: var(--space-3);
}

.variant-keys,
.cell-note {
  display: block;
  color: var(--muted);
  font: 0.75rem/1.45 var(--monospace-font);
}

.cell-note {
  font: 0.85rem/1.45 var(--font-ui);
}

.counterpart {
  display: grid;
  gap: var(--space-1);
  margin-top: var(--space-4);
  color: var(--text-secondary);
  font-size: 0.875rem;
}

.counterpart p {
  margin: 0;
}

.counterpart code {
  font-family: var(--monospace-font);
  overflow-wrap: anywhere;
}

/* Sentences read better from a common edge, at a size that suits several lines. */
.result-section--long .title {
  width: auto;
  margin-inline: 0;
  font-size: clamp(1.4rem, 2vw, 2.25rem);
  line-height: 1.35;
  letter-spacing: -0.01em;
}

.result-section--long :is(.title, .subtitle, .string) {
  text-align: start;
}

.result-section--long th {
  width: 32%;
}

.result-section--long th + th {
  width: auto;
}

.result-section--long .string {
  font-size: 1.3rem;
  line-height: 1.55;
}

.table-advancements {
  --result-accent: #9b3f91;
}

.table-block,
.table-biome {
  --result-accent: #3978aa;
}

.table-effect {
  --result-accent: #a36b00;
}

.table-enchantment {
  --result-accent: #59667a;
}

.table-entity {
  --result-accent: #b65f28;
}

.table-item {
  --result-accent: #4e8035;
}

.minecraft-title {
  margin: var(--space-6) 0 0;
  color: var(--text);
  font: 900 1.35rem/1.3 var(--title-font);
  text-align: center;
}

@media (max-width: 800px) {
  .query-tools {
    position: relative;
    display: block;
    padding-block: var(--space-3) var(--space-2);
  }

  .query-tools.is-collapsed {
    padding-block: 0;
  }

  .input-group--mode,
  .input-group--language {
    flex: 1 1 14rem;
  }

  .input-group--content,
  .input-group--display {
    flex-basis: 100%;
  }

  /* The open state shares the last row with the full-files option. */
  .toggle-button:not(.is-collapsed) {
    position: absolute;
    right: 0;
    bottom: var(--space-2);
  }

  .toggle-button.is-collapsed {
    width: 100%;
    justify-content: space-between;
    padding-inline: 0;
    font-weight: 600;
  }

  .query-body {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-6);
    padding-block: var(--space-4) var(--space-8);
  }

  .match-group {
    position: static;
    max-height: none;
  }

  .match-list {
    max-height: min(13rem, 34dvh);
    border-bottom: 1px solid var(--border);
  }

  .title {
    font-size: clamp(1.75rem, 9vw, 2.5rem);
  }

  .subtitle {
    margin-block: var(--space-2) var(--space-4);
    font-size: 0.9rem;
  }

  .result-section th,
  .result-section td {
    padding: 0.65rem 0.75rem;
  }

  .result-section thead th,
  .lang-name {
    font-size: 1rem;
  }

  .string {
    font-size: 1.3rem;
  }

  .result-section--long .string {
    font-size: 1.1rem;
  }
}

/* Three columns fit without breaking words. */
@media (max-width: 480px) {
  .result-section th,
  .result-section td {
    padding-inline: 0.4rem;
  }
}

@media (max-height: 500px) and (orientation: landscape) {
  .match-group {
    position: static;
    max-height: 70dvh;
  }
}
</style>
