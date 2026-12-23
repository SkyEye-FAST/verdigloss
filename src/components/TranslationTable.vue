<template>
  <div class="translation-table" :aria-busy="loading">
    <Header
      v-model:search-query="searchQuery"
      v-model:search-options="searchOptions"
      :search-error="searchError"
      v-model:selected-languages="selectedLanguages"
      v-model:use-pagination="usePagination"
      v-model:use-full-language-files="useFullLanguageFiles"
      :minecraft-version="minecraftVersion"
      :languages="tableLanguages"
      v-model:download-all-data="downloadAllData"
      :export-feedback="exportFeedback"
      @download="handleDownload"
    />

    <div v-if="loading" class="loading-container" role="status" aria-live="polite">
      <div class="loading-spinner" aria-hidden="true"></div>
      <p>{{ $t('table.loading') }}</p>
    </div>
    <template v-if="!loading">
      <div ref="resultsBar" class="results-bar page-frame">
        <p class="results-count">
          {{ $t('table.pagination.total_rows') }}{{ filteredKeys.length }}
        </p>
        <Pagination
          v-if="usePagination"
          v-model:current-page="currentPage"
          :total-items="filteredKeys.length"
          :items-per-page="itemsPerPage"
          position="top"
        />
      </div>

      <p class="sr-only" aria-live="polite">{{ tableStatus }}</p>

      <div
        v-if="!isCompactLayout"
        ref="tableWrapper"
        class="table-wrapper page-frame"
        role="region"
        tabindex="0"
        :aria-label="$t('table.caption')"
      >
        <table
          class="data-table"
          :style="{ width: `${21 + displayLanguageMetadata.length * 13}rem` }"
        >
          <caption class="sr-only">
            {{
              $t('table.caption')
            }}
          </caption>
          <colgroup>
            <col class="key-column-track" />
            <col
              v-for="language in displayLanguageMetadata"
              :key="language.code"
              class="language-column-track"
            />
          </colgroup>
          <thead>
            <tr v-memo="[displayLanguageMetadata]">
              <th scope="col" class="key-column">{{ $t('table.keys') }}</th>
              <th
                v-for="language in displayLanguageMetadata"
                :key="language.code"
                scope="col"
                :dir="language.dir"
              >
                <code aria-hidden="true">{{ language.code }}</code>
                <span class="sr-only" :lang="language.htmlLang">{{ language.gameName }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in displayData"
              :key="row.key"
              v-memo="[row, displayLanguages]"
              data-testid="translation-row"
            >
              <th scope="row" class="key-column">{{ row.key }}</th>
              <td
                v-for="language in displayLanguageMetadata"
                :key="language.code"
                :class="language.typographyClass"
                :lang="language.htmlLang"
                :dir="language.dir"
              >
                {{ row[language.code] }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <ol
        v-else
        class="entry-list page-frame"
        :aria-label="$t('table.caption')"
        data-testid="translation-card-list"
      >
        <li v-for="(row, rowIndex) in displayData" :key="row.key" data-testid="translation-row">
          <article :aria-labelledby="`translation-key-${currentPage}-${rowIndex}`">
            <h2 :id="`translation-key-${currentPage}-${rowIndex}`" class="entry-list__head">
              {{ row.key }}
            </h2>
            <dl>
              <div v-for="language in displayLanguageMetadata" :key="language.code">
                <dt>
                  <span
                    :class="language.typographyClass"
                    :lang="language.htmlLang"
                    :dir="language.dir"
                    >{{ language.gameName }}</span
                  >
                  <code>{{ language.code }}</code>
                </dt>
                <dd :class="language.typographyClass" :lang="language.htmlLang" :dir="language.dir">
                  {{ row[language.code] }}
                </dd>
              </div>
            </dl>
          </article>
        </li>
      </ol>

      <Transition name="motion-status">
        <p
          v-if="filteredKeys.length === 0"
          :id="searchError ? 'table-search-error' : undefined"
          class="empty-results page-state page-frame"
          role="status"
        >
          <i-material-symbols-search-off aria-hidden="true" />
          {{ searchError || $t('table.empty') }}
        </p>
      </Transition>
      <Pagination
        v-if="usePagination && filteredKeys.length"
        class="table-pagination-bottom page-frame"
        :current-page="currentPage"
        :total-items="filteredKeys.length"
        :items-per-page="itemsPerPage"
        position="bottom"
        @update:current-page="goToPageFromBottom"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import mcVersion from '@/assets/mc_lang/version.txt?raw'
import { useDownload } from '@/composables/useDownload'
import { useTranslationData } from '@/composables/useTranslationData'
import { type LanguageCode, languageList, languageRegistry } from '@/data/languages'
import { createTextMatcher, defaultSearchOptions, type SearchOptions } from '@/domain/text-matcher'
import {
  clampPage,
  filterTranslationKeys,
  pageKeys,
  TABLE_PAGE_SIZE,
} from '@/features/table/table-data'
import { readBooleanPreference, readLanguageList, writeStoredValue } from '@/utils/storage'

import Header from './Table/TableHeader.vue'
import Pagination from './Table/TablePagination.vue'

const minecraftVersion = ref(mcVersion)
const { t } = useI18n()
const languages = languageList
const tableLanguages = languageRegistry.filter((language) => language.availableInTable)
const isCompactLayout = useMediaQuery('(max-width: 800px)')
const { files: translations, useFullLanguageFiles, ensureLanguages } = useTranslationData()
const orderedKeys = computed(() => Object.keys(translations.value.en_us ?? {}))

const searchQuery = ref('')
const searchOptions = ref<SearchOptions>({ ...defaultSearchOptions })
const matcher = computed(() => createTextMatcher(searchQuery.value, searchOptions.value))
const searchError = computed(() =>
  matcher.value.ok ? '' : t('search_options.invalid_regex', { reason: matcher.value.error }),
)

const selectedLanguages = ref<LanguageCode[]>(
  readLanguageList(
    'verdigloss:table:selectedLanguages:v1',
    languageList,
    ['en_us', 'zh_cn', 'zh_hk', 'zh_tw', 'lzh'],
    ['table:selectedLanguages'],
  ),
)

interface TableRow extends Record<string, string> {
  key: string
}

const loading = ref(true)
const usePagination = ref(true)
const downloadAllData = ref(readBooleanPreference('table:downloadAllData', true))
const exportFeedback = ref('')
let exportFeedbackTimer: number | undefined
const tableWrapper = ref<HTMLElement | null>(null)
const resultsBar = ref<HTMLElement | null>(null)

const displayLanguages = computed(() => {
  return languages.filter((lang) => selectedLanguages.value.includes(lang))
})
const displayLanguageMetadata = computed(() =>
  tableLanguages.filter((language) => selectedLanguages.value.includes(language.code)),
)

const filteredKeys = computed(() => {
  if (!searchQuery.value.trim()) return orderedKeys.value
  if (!matcher.value.ok) return []
  return filterTranslationKeys(
    orderedKeys.value,
    translations.value,
    displayLanguages.value,
    matcher.value.value,
  )
})
const filteredTableData = computed(() => filteredKeys.value.map(createRow))

const currentPage = ref(1)
const itemsPerPage = computed(() => (isCompactLayout.value ? 10 : TABLE_PAGE_SIZE))

function createRow(key: string): TableRow {
  return {
    key,
    ...Object.fromEntries(
      displayLanguages.value.map((language) => [
        language,
        translations.value[language]?.[key] ?? '?',
      ]),
    ),
  }
}

const displayData = computed(() => {
  if (!usePagination.value) {
    return filteredKeys.value.map(createRow)
  }
  return pageKeys(filteredKeys.value, currentPage.value, itemsPerPage.value).map(createRow)
})

const tableStatus = computed(() => {
  const total = filteredKeys.value.length
  if (!total) return ''
  if (!usePagination.value) return t('table.results_status_all', { total })
  const start = (currentPage.value - 1) * itemsPerPage.value + 1
  const end = Math.min(currentPage.value * itemsPerPage.value, total)
  return t('table.results_status_page', {
    start,
    end,
    total,
    page: currentPage.value,
    pages: Math.ceil(total / itemsPerPage.value),
  })
})

watch([filteredKeys, usePagination], () => {
  currentPage.value = usePagination.value
    ? clampPage(currentPage.value, filteredKeys.value.length, itemsPerPage.value)
    : 1
})
watch([itemsPerPage, searchQuery, searchOptions], () => {
  currentPage.value = 1
})
// A new page starts at its first row instead of inheriting the previous page's scroll position.
watch(currentPage, async () => {
  await nextTick()
  if (tableWrapper.value) tableWrapper.value.scrollTop = 0
})

/** The bottom pagination brings the reader back to the start of the new page. */
async function goToPageFromBottom(page: number) {
  currentPage.value = page
  await nextTick()
  resultsBar.value?.scrollIntoView({ block: 'start' })
}

const {
  downloadTsv,
  downloadCsv,
  downloadJson,
  downloadXml,
  downloadXlsx,
  downloadAllTsv,
  downloadAllCsv,
  downloadAllJson,
  downloadAllXml,
  downloadAllXlsx,
} = useDownload(displayLanguages, displayData, filteredTableData, minecraftVersion.value)

function handleDownload({ type, all }: { type: string; all: boolean }) {
  if (all) {
    if (type === 'tsv') downloadAllTsv()
    else if (type === 'csv') downloadAllCsv()
    else if (type === 'json') downloadAllJson()
    else if (type === 'xml') downloadAllXml()
    else if (type === 'xlsx') downloadAllXlsx()
  } else {
    if (type === 'tsv') downloadTsv()
    else if (type === 'csv') downloadCsv()
    else if (type === 'json') downloadJson()
    else if (type === 'xml') downloadXml()
    else if (type === 'xlsx') downloadXlsx()
  }
  exportFeedback.value = t(all ? 'table.export.started_all' : 'table.export.started_page', {
    format: type.toUpperCase(),
  })
  window.clearTimeout(exportFeedbackTimer)
  exportFeedbackTimer = window.setTimeout(() => (exportFeedback.value = ''), 6000)
}
onUnmounted(() => window.clearTimeout(exportFeedbackTimer))

let loadRevision = 0
watch(
  [selectedLanguages, useFullLanguageFiles],
  async ([newValue]) => {
    const revision = ++loadRevision
    loading.value = true
    writeStoredValue('verdigloss:table:selectedLanguages:v1', newValue)
    await ensureLanguages(['en_us', ...newValue])
    if (revision !== loadRevision) return
    currentPage.value = 1
    loading.value = false
  },
  { deep: true, immediate: true, flush: 'sync' },
)
</script>

<style scoped>
.translation-table {
  min-width: 0;
  padding-bottom: var(--space-6);
}

.loading-container {
  display: grid;
  min-height: 18rem;
  place-content: center;
  justify-items: center;
  gap: var(--space-3);
  color: var(--muted);
}

.loading-spinner {
  width: 2rem;
  height: 2rem;
  border: 3px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin var(--motion-spinner) linear infinite;
}

.results-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-4);
  min-height: calc(var(--control-height) + 2 * var(--space-2));
  padding-block: var(--space-2);
  scroll-margin-top: var(--app-bar-height);
}

.results-count {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}

.table-pagination-bottom {
  margin-block: var(--space-5) 0;
}

.table-wrapper {
  max-height: calc(100dvh - var(--app-bar-height) - var(--space-4));
  position: relative;
  overflow: auto;
  overscroll-behavior: contain;
  border-bottom: 1px solid var(--border);
  scroll-margin-top: var(--app-bar-height);
}

.table-wrapper table {
  min-width: 100%;
  font-size: 0.95rem;
}

.table-wrapper .key-column-track {
  width: 21rem;
}

.table-wrapper .language-column-track {
  width: 13rem;
}

.table-wrapper thead th {
  position: sticky;
  z-index: 4;
  top: 0;
  font-size: 0.85rem;
}

.table-wrapper tbody .key-column {
  color: var(--text-secondary);
  font: 0.76rem/1.5 var(--monospace-font);
}

.table-wrapper thead .key-column {
  z-index: 6;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
