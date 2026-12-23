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
              <input
                id="queryContent"
                v-model="queryContent"
                class="control w-full min-w-0 px-3"
                type="search"
                autocomplete="off"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                enterkeyhint="search"
                aria-describedby="query-result-count"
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
            <FullLanguageFilesOption v-model="useFullLanguageFiles" />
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
          <label v-for="match in matches" :key="match.key" class="match-option">
            <input
              v-model="localeKey"
              type="radio"
              name="query-match"
              :value="match.key"
              @click="onMatchClick"
              @change="selectKey(match.key)"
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
              <code class="match-option__key">{{ match.key }}</code>
            </span>
          </label>
        </div>
      </div>
      <div class="main-content">
        <Transition name="motion-status">
          <div v-if="error" class="error page-state" role="alert">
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
          <p class="subtitle">{{ selectedTranslation.key }}</p>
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
                <th scope="col">
                  {{ $t('query.table.translation') }}
                </th>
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
                <td class="string">
                  {{
                    selectedTranslation?.translations.find((t) => t.code === lang.code)?.text || '—'
                  }}
                </td>
              </tr>
            </tbody>
          </table>
          <p class="minecraft-title">
            {{ $t('query.title') }}<br />
            {{ $t('query.java_edition') }}{{ minecraftVersion }}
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
import { useDarkMode } from '@/composables/useDarkMode'
import { useTranslationData } from '@/composables/useTranslationData'
import { type LanguageCode, languageByCode, languageList, languageRegistry } from '@/data/languages'
import { getSearchIndex, type QueryMode } from '@/features/query/search-index'
import {
  readLanguageList,
  readStringPreference,
  writeStoredValue,
  writeStringPreference,
} from '@/utils/storage'
import { textWidth } from '@/utils/text'

import LanguageSelector from './Query/LanguageSelector.vue'
import SelectMenu from './SelectMenu.vue'
import FullLanguageFilesOption from './FullLanguageFilesOption.vue'

const { t } = useI18n()
const minecraftVersion = ref(mcVersion)

interface Translation {
  language: string
  name: string
  key?: string
}

interface SelectedTranslation {
  source: string
  key: string
  category: string
  translations: {
    code: string
    name: string
    text: string
  }[]
}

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
const translations = ref<Translation[]>([])
const error = ref('')
const selectedTranslation = ref<SelectedTranslation | null>(null)
const { isDarkMode } = useDarkMode()

onMounted(() => {
  document.body.classList.toggle('dark-mode', isDarkMode.value)
})

const { files: langFiles, useFullLanguageFiles, ensureLanguages } = useTranslationData()
let searchRevision = 0

const availableKeys = computed(() => {
  if (!queryContent.value) return []
  const language = queryMode.value === 'translation' ? getLanguageCode(queryLang.value) : 'en_us'
  const data = language ? langFiles.value[language] : undefined
  if (!language || !data) return []
  const mode = queryMode.value === 'source' ? 'source' : queryMode.value
  return getSearchIndex(language, data)
    .search(mode, queryContent.value, 100)
    .map((result) => result.key)
})
const matches = computed(() => {
  const target =
    queryMode.value === 'translation'
      ? languageByCode[getLanguageCode(queryLang.value) ?? 'en_us']
      : languageByCode.en_us
  const labels = langFiles.value[target.code] ?? {}
  return availableKeys.value.map((key) => ({
    key,
    label: labels[key] ?? '',
    htmlLang: target.htmlLang,
    dir: target.dir,
    typographyClass: target.typographyClass,
  }))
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
  return t(
    'query.results.matching',
    { count: availableKeys.value.length },
    availableKeys.value.length,
  )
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
  if ((event.target as HTMLInputElement).value === selectedTranslation.value?.key)
    void revealResult()
}

async function selectKey(key: string) {
  if (!key) return
  // A search still pending from typing would replace this choice with the first match.
  onQueryInput.cancel()
  localeKey.value = key
  await search()
  if (revealResultAfterSearch) void revealResult()
}

const displayLanguages = computed(() => {
  return languages.filter((lang) => selectedLanguages.value.includes(lang.code))
})

/** Names stay within these widths in nearly every language; wider text is a sentence or more. */
const isLongResult = computed(() => {
  const result = selectedTranslation.value
  if (!result) return false
  const shown = new Set<string>(displayLanguages.value.map((language) => language.code))
  return (
    textWidth(result.source) > 40 ||
    result.translations.some(({ code, text }) => shown.has(code) && textWidth(text) > 50)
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
  const target = queryMode.value === 'translation' ? getLanguageCode(queryLang.value) : undefined
  await ensureLanguages(['en_us', ...selectedLanguages.value, ...(target ? [target] : [])])
  if (revision !== searchRevision) return
  error.value = ''
  translations.value = []

  if (!queryContent.value.trim() && !localeKey.value) {
    error.value = t('query.error.missing_query_content')
    return
  }

  switch (queryMode.value) {
    case 'key':
      searchByKey(queryContent.value || localeKey.value)
      break
    case 'source':
      searchBySourceText(queryContent.value)
      break
    case 'translation':
      searchByTranslation(queryContent.value)
      break
  }

  if (translations.value.length === 0) {
    error.value = t('query.error.no-matching-translations')
    selectedTranslation.value = null
    return
  }

  if (translations.value.length === 1 || localeKey.value) {
    const keyToUse = localeKey.value || translations.value[0]?.key
    if (keyToUse) {
      localeKey.value = keyToUse
      updateSelectedTranslation(keyToUse)
    }
  } else {
    const tx = translations.value
    const firstKey = tx[0]?.key
    if (firstKey) {
      localeKey.value = firstKey
      updateSelectedTranslation(firstKey)
    }
  }
}

const searchByKey = (key: string) => {
  const searchText = key.trim().toLowerCase()
  if (!searchText) return
  const english = langFiles.value.en_us
  if (!english) return
  getSearchIndex('en_us', english)
    .search('key', searchText)
    .forEach((result) => collectTranslationsForKey(result.key))
}

const searchBySourceText = (text: string) => {
  const searchText = text.trim().toLowerCase()
  if (!searchText) return
  const english = langFiles.value.en_us
  if (!english) return
  getSearchIndex('en_us', english)
    .search('source', searchText)
    .forEach((result) => collectTranslationsForKey(result.key))
}

const searchByTranslation = (text: string) => {
  const searchText = text.trim().toLowerCase()
  if (!searchText) return

  const langCode = getLanguageCode(queryLang.value)
  const data = langCode ? langFiles.value[langCode] : undefined
  if (!langCode || !data) return
  getSearchIndex(langCode, data)
    .search('translation', searchText)
    .forEach((result) => collectTranslationsForKey(result.key))
}

const collectTranslationsForKey = (key: string) => {
  const en = langFiles.value.en_us || {}
  translations.value.push({
    language: 'en_us',
    name: en[key] || key,
    key: key,
  })
}

const getLanguageCode = (lang: string): LanguageCode | undefined => {
  return languageList.includes(lang as LanguageCode) ? (lang as LanguageCode) : undefined
}

const updateSelectedTranslation = (key: string) => {
  const source = (langFiles.value.en_us || {})[key] || ''
  const category = getCategoryFromKey(key)

  const filteredTranslations = languages
    .filter((lang) => lang.code !== 'en_us')
    .map((lang) => ({
      code: lang.code,
      name: lang.gameName,
      text: (langFiles.value[lang.code] || {})[key] || '',
    }))

  selectedTranslation.value = {
    source,
    key,
    category,
    translations: filteredTranslations,
  }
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
  selectedTranslation.value = null
  error.value = ''
  translations.value = []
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
    selectedTranslation.value = null
    translations.value = []
    error.value = ''
    localeKey.value = ''
    void search()
  },
  { flush: 'sync' },
)

watch(
  [queryMode, queryLang, queryContent, localeKey, selectedLanguages],
  ([mode, lang, content, key, langs]) => {
    writeStringPreference('queryMode', mode)
    writeStringPreference('queryLang', lang)
    writeStringPreference('queryContent', content)
    writeStringPreference('localeKey', key)
    writeStoredValue('verdigloss:query:selectedLanguages:v1', langs)
  },
)

watch([localeKey, matches], () => void nextTick(revealCheckedMatch), { flush: 'post' })

onMounted(async () => {
  await ensureLanguages(['en_us', ...selectedLanguages.value, queryLang.value as LanguageCode])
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

@media (max-height: 500px) and (orientation: landscape) {
  .match-group {
    position: static;
    max-height: 70dvh;
  }
}
</style>
