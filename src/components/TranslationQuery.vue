<template>
  <div class="translation-query">
    <h1 class="sr-only">{{ isBedrock ? $t('bedrock.title') : $t('query.title') }}</h1>
    <div class="page-band">
      <div class="page-frame">
        <SectionNav
          class="query-section-nav"
          :label="$t('query.sections.label')"
          :links="[
            { to: '/', label: $t('query.sections.java') },
            { to: '/bedrock', label: $t('query.sections.bedrock') },
          ]"
        />
      </div>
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
            <div class="input-group input-group--scope">
              <label id="query-scope-label" for="queryScope">
                <i-material-symbols-settings-outline class="label-icon" aria-hidden="true" />
                {{ $t('query.scope') }}
              </label>
              <ScopeSelector id="queryScope" v-model="scopes" labelledby="query-scope-label" />
            </div>
            <div v-show="scopes.includes('translation')" class="input-group input-group--language">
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
                v-if="isBedrock"
                class="inline-flex min-h-[var(--control-height)] items-center gap-2 text-[0.9rem] text-content-secondary"
              >
                <input
                  v-model="showJava"
                  class="size-[1.1rem] shrink-0 accent-accent"
                  type="checkbox"
                />
                <span>{{ $t('bedrock.show_java') }}</span>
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
          <p class="subtitle">{{ selectedTranslation.key }}</p>
          <table :class="'table-' + (selectedTranslation?.category || 'block')">
            <caption class="sr-only">
              <i18n-t :keypath="captionKey">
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
                  {{ isBedrock ? $t('bedrock.translation') : $t('query.table.translation') }}
                </th>
                <th v-if="showJava" scope="col">{{ $t('bedrock.java_translation') }}</th>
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
                <td class="string">{{ lang.text || '—' }}</td>
                <td v-if="showJava" class="string string--reference">
                  <template v-if="!lang.javaVariants.length">{{ '—' }}</template>
                  <div v-for="variant in lang.javaVariants" :key="variant.text">
                    {{ variant.text }}
                    <code v-if="lang.javaVariants.length > 1" class="variant-keys" dir="ltr">{{
                      summarizeKeys(variant.keys)
                    }}</code>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-if="isBedrock" class="reference-note">
            <template v-if="showJava">
              <p v-if="javaKeys.length">
                {{ $t('bedrock.java_keys') }} <code>{{ summarizeKeys(javaKeys) }}</code>
              </p>
              <p v-else>{{ $t('bedrock.missing_java') }}</p>
            </template>
            <p>{{ $t('bedrock.note') }}</p>
          </div>
          <p v-if="isBedrock" class="minecraft-title">
            {{ $t('bedrock.title') }}<br />
            {{ $t('bedrock.edition') }}{{ bedrockVersion }}
            <template v-if="showJava">
              <br />{{ $t('query.java_edition') }}{{ minecraftVersion }}
            </template>
          </p>
          <p v-else class="minecraft-title">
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
import mcbeVersion from '@/assets/mcbe_lang/version.txt?raw'
import { useDarkMode } from '@/composables/useDarkMode'
import { useTranslationData } from '@/composables/useTranslationData'
import { type LanguageCode, languageByCode, languageRegistry } from '@/data/languages'
import { createTextMatcher, type SearchOptions } from '@/domain/text-matcher'
import {
  keysWithSource,
  type SearchScope,
  searchScopes,
  searchStrings,
  textVariants,
} from '@/features/query/search'
import { type Edition, isInBedrock } from '@/services/translation-data'
import {
  readBooleanPreference,
  readLanguageList,
  readStoredValue,
  readStringPreference,
  writeStoredValue,
  writeStringPreference,
} from '@/utils/storage'
import { textWidth } from '@/utils/text'

import LanguageSelector from './Query/LanguageSelector.vue'
import ScopeSelector from './Query/ScopeSelector.vue'
import SearchField from './SearchField.vue'
import SectionNav from './SectionNav.vue'
import SelectMenu from './SelectMenu.vue'
import FullLanguageFilesOption from './FullLanguageFilesOption.vue'

const { edition = 'java' } = defineProps<{ edition?: Edition }>()
// Each edition has its own route, and the shell mounts a new page for every route.
const isBedrock = edition === 'bedrock'
const showJavaPreference = 'verdigloss:bedrock:showJava:v1'
const showJava = ref(isBedrock && readBooleanPreference(showJavaPreference, true))

const { t } = useI18n()
const minecraftVersion = mcVersion.trim()
const bedrockVersion = mcbeVersion.trim()

const languages = languageRegistry.filter(
  (language) => language.availableInQuery && (!isBedrock || isInBedrock(language.code)),
)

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
const scopesPreference = 'verdigloss:query:scopes:v1'
const scopes = ref<SearchScope[]>(
  readStoredValue({
    key: scopesPreference,
    fallback: ['source'],
    // The single scope of earlier versions, stored as plain text.
    legacyKeys: ['queryMode'],
    parse(raw) {
      const stored: unknown = raw.startsWith('[') ? JSON.parse(raw) : [raw]
      const known = searchScopes.filter((scope) => Array.isArray(stored) && stored.includes(scope))
      return known.length ? known : undefined
    },
  }),
)
// The pages share what is searched for, but not the languages that only one edition has.
const storedQueryLang = readStringPreference('queryLang', 'zh_cn')
const queryLang = ref<LanguageCode>(
  languages.find(({ code }) => code === storedQueryLang)?.code ?? 'zh_cn',
)
const queryContent = ref(readStringPreference('queryContent', 'The End'))
const localeKeyPreference = isBedrock ? 'verdigloss:bedrock:localeKey:v1' : 'localeKey'
const localeKey = ref(
  readStringPreference(
    localeKeyPreference,
    isBedrock ? 'biome.the_end.name' : 'advancements.end.respawn_dragon.title',
  ),
)
const selectedLanguagesPreference = isBedrock
  ? 'verdigloss:bedrock:selectedLanguages:v1'
  : 'verdigloss:query:selectedLanguages:v1'
const selectedLanguages = ref<LanguageCode[]>(
  readLanguageList(
    selectedLanguagesPreference,
    languages.map(({ code }) => code),
    isBedrock ? ['zh_cn', 'zh_tw'] : ['zh_cn', 'zh_hk', 'zh_tw', 'lzh'],
    isBedrock ? [] : ['query:selectedLanguages'],
  ),
)
const regexPreferenceKey = 'verdigloss:query:regex:v1'
const searchOptions = ref<SearchOptions>({
  caseSensitive: readBooleanPreference('verdigloss:query:caseSensitive:v1', false),
  wholeWord: readBooleanPreference('verdigloss:query:wholeWord:v1', false),
  regex: readBooleanPreference(regexPreferenceKey, false),
})
const error = ref('')
const selectedKey = ref('')
const { isDarkMode } = useDarkMode()

onMounted(() => {
  document.body.classList.toggle('dark-mode', isDarkMode.value)
})

const { files: langFiles, useFullLanguageFiles, ensureLanguages } = useTranslationData(edition)
const { files: javaFiles, ensureLanguages: ensureJavaLanguages } = useTranslationData()
let searchRevision = 0

const matcher = computed(() => createTextMatcher(queryContent.value, searchOptions.value))
const hasInvalidPattern = computed(() => Boolean(error.value) && !matcher.value.ok)

const matches = computed(() => {
  const matchesText = matcher.value
  const english = langFiles.value.en_us
  if (!queryContent.value.trim() || !matchesText.ok || !english) return []
  const translation = langFiles.value[queryLang.value]
  return searchStrings(english, translation, scopes.value, matchesText.value).map(
    ({ key, scope }) => {
      // Shows the text that was found, or what a key stands for.
      const found = scope === 'translation' ? translation : english
      const language = languageByCode[scope === 'translation' ? queryLang.value : 'en_us']
      return {
        key,
        label: found?.[key],
        htmlLang: language.htmlLang,
        dir: language.dir,
        typographyClass: language.typographyClass,
      }
    },
  )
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
  return t('query.results.matching', { count }, count)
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
  if ((event.target as HTMLInputElement).value === selectedKey.value) void revealResult()
}

async function selectKey(key: string) {
  // A search still pending from typing would replace this choice with the first match.
  onQueryInput.cancel()
  localeKey.value = key
  await search()
  if (revealResultAfterSearch) void revealResult()
}

const selectedTranslation = computed(() => {
  const key = selectedKey.value
  if (!key) return null
  return { key, source: langFiles.value.en_us?.[key] ?? '', category: getCategoryFromKey(key) }
})

const captionKey = computed(() => {
  if (!isBedrock) return 'query.results.caption'
  return showJava.value ? 'bedrock.caption_with_java' : 'bedrock.caption'
})

/** The Java Edition keys to compare with, which have the same English text. */
const javaKeys = computed(() =>
  showJava.value && selectedTranslation.value
    ? keysWithSource(javaFiles.value.en_us ?? {}, selectedTranslation.value.source)
    : [],
)

const displayLanguages = computed(() =>
  languages
    .filter((lang) => selectedLanguages.value.includes(lang.code))
    .map((lang) => ({
      ...lang,
      text: langFiles.value[lang.code]?.[selectedKey.value] ?? '',
      javaVariants: textVariants(javaFiles.value[lang.code], javaKeys.value),
    })),
)

/** Interface text can share its English with dozens of keys, so only the first few are listed. */
function summarizeKeys(keys: readonly string[]) {
  const listed = keys.slice(0, 4).join(', ')
  return keys.length > 4 ? `${listed} ${t('bedrock.more', { count: keys.length })}` : listed
}

/** Names stay within these widths in nearly every language; wider text is a sentence or more. */
const isLongResult = computed(() => {
  const result = selectedTranslation.value
  if (!result) return false
  return (
    textWidth(result.source) > 40 ||
    displayLanguages.value.some(({ text, javaVariants }) =>
      [text, ...javaVariants.map((variant) => variant.text)].some((shown) => textWidth(shown) > 50),
    )
  )
})

const filteredLanguages = computed(() => languages.filter((language) => language.code !== 'en_us'))

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
}

const getCategoryFromKey = (key: string): string => {
  if (key.includes('advancement') || key.includes('achievement')) return 'advancements'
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
  const shown: LanguageCode[] = ['en_us', ...selectedLanguages.value]
  await Promise.all([
    ensureLanguages(scopes.value.includes('translation') ? [...shown, queryLang.value] : shown),
    showJava.value ? ensureJavaLanguages(shown) : undefined,
  ])
  if (revision !== searchRevision) return
  error.value = ''

  const match = matches.value.find(({ key }) => key === localeKey.value) ?? matches.value[0]
  // The expression has run without hanging the page, so a reload can restore it.
  writeStoredValue(regexPreferenceKey, searchOptions.value.regex)
  if (match) {
    localeKey.value = match.key
    selectedKey.value = match.key
    return
  }
  selectedKey.value = ''
  if (!queryContent.value.trim()) error.value = t('query.error.missing_query_content')
  else if (!scopes.value.length) error.value = t('query.error.missing_scope')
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
  selectedKey.value = ''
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
    selectedKey.value = ''
    error.value = ''
    localeKey.value = ''
    void search()
  },
  { flush: 'sync' },
)

watch([scopes, searchOptions], () => onQueryInput())
watch(showJava, (value) => {
  writeStoredValue(showJavaPreference, value)
  void search()
})
// Saved only when chosen, so that a language that Bedrock Edition lacks stays saved.
watch(queryLang, (lang) => writeStringPreference('queryLang', lang))

watch(
  [scopes, queryContent, localeKey, selectedLanguages, searchOptions],
  ([searched, content, key, langs, options]) => {
    writeStoredValue(scopesPreference, searched)
    writeStringPreference('queryContent', content)
    writeStringPreference(localeKeyPreference, key)
    writeStoredValue(selectedLanguagesPreference, langs)
    writeStoredValue('verdigloss:query:caseSensitive:v1', options.caseSensitive)
    writeStoredValue('verdigloss:query:wholeWord:v1', options.wholeWord)
  },
)

/**
 * A runaway expression hangs the page. If it were stored right away, every reload would hang too,
 * so whatever changes the searched text turns the stored option off until `search` has finished.
 */
watch(
  [scopes, queryLang, queryContent, searchOptions, useFullLanguageFiles],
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

.query-section-nav {
  padding-top: var(--space-2);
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

.input-group--scope {
  flex: 0 1 17rem;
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

.string--reference {
  color: var(--text-secondary);
}

.string > div + div {
  margin-top: var(--space-3);
}

.variant-keys {
  display: block;
  color: var(--muted);
  font: 0.75rem/1.45 var(--monospace-font);
}

.reference-note {
  display: grid;
  gap: var(--space-1);
  margin-top: var(--space-4);
  color: var(--text-secondary);
  font-size: 0.875rem;
  text-align: center;
}

.reference-note p {
  margin: 0;
}

.reference-note code {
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
  margin: var(--space-8) 0 0;
  color: var(--text);
  font: 900 clamp(1.45rem, 2.6vw, 2.25rem)/1.25 var(--title-font);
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

  .input-group--scope,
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

/* The three columns of the Bedrock Edition page fit without breaking words. */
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
