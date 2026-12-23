<template>
  <header class="page-band">
    <div class="page-frame">
      <div class="page-heading">
        <h1 class="table-header__title page-title">{{ $t('table.title') }}</h1>
        <TableSectionNav />
        <p class="page-meta">
          {{
            $t('table.version_credit', {
              version: minecraftVersion,
              author: $t('table.author'),
            })
          }}
        </p>
      </div>
      <div class="table-toolbar" role="group" :aria-label="$t('table.controls_label')">
        <div class="table-toolbar__search min-w-0">
          <SearchField
            v-model="searchQuery"
            v-model:options="searchOptions"
            :invalid="Boolean(searchError)"
            :aria-label="$t('table.search_placeholder')"
            :aria-describedby="searchError ? 'table-search-error' : undefined"
            :placeholder="$t('table.search_placeholder')"
          >
            <i-material-symbols-search class="ml-[0.7rem] shrink-0 text-muted" aria-hidden="true" />
          </SearchField>
        </div>
        <LanguageSelector
          class="table-toolbar__languages font-mono"
          v-model="selectedLanguages"
          :label="$t('table.displayed_languages')"
          :placeholder="$t('language_selector.choose')"
          :options="languageOptions"
          summary-mode="codes"
        />
        <div
          class="table-toolbar__options flex min-w-0 flex-wrap items-center gap-x-[var(--space-5)]"
        >
          <label
            class="inline-flex min-h-[var(--control-height)] items-center gap-2 text-[0.9rem] text-content-secondary"
            ><input
              class="size-[1.1rem] shrink-0 accent-accent"
              v-model="usePagination"
              type="checkbox"
            /><span>{{ $t('table.use_pagination') }}</span></label
          >
          <FullLanguageFilesOption v-model="useFullLanguageFiles" />
        </div>
        <details
          ref="exportMenu"
          class="table-toolbar__export export-menu relative"
          @toggle="syncExportMenuState"
          @keydown.escape.stop.prevent="closeExportMenu(true)"
        >
          <summary
            ref="exportSummary"
            class="control interactive-control flex list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden"
          >
            <i-material-symbols-download aria-hidden="true" /> {{ $t('table.export.label') }}
          </summary>
          <div
            class="export-menu__popover absolute z-30 right-0 mt-[0.35rem] min-w-[230px] rounded-[var(--radius)] border border-border-strong bg-surface-raised p-3 shadow-app"
          >
            <fieldset v-if="usePagination" class="m-0 mb-2 grid border-0 p-0">
              <legend class="sr-only">{{ $t('table.export.scope') }}</legend>
              <label
                v-for="scope in exportScopes"
                :key="String(scope.all)"
                class="inline-flex min-h-[var(--control-height)] items-center gap-2 whitespace-nowrap text-[0.9rem] text-content-secondary"
                ><input
                  class="size-[1.1rem] accent-accent"
                  v-model="downloadAllData"
                  type="radio"
                  name="table-export-scope"
                  :value="scope.all"
                /><span>{{ $t(scope.label) }}</span></label
              >
            </fieldset>
            <div class="grid grid-cols-3 gap-[0.35rem]">
              <button
                v-for="type in formats"
                :key="type"
                class="control interactive-control min-h-9 font-mono text-[0.75rem]"
                type="button"
                @click="emitDownload(type)"
              >
                {{ type.toUpperCase() }}
              </button>
            </div>
          </div>
        </details>
      </div>
      <Transition name="motion-status">
        <p
          v-if="exportFeedback"
          class="export-feedback m-0 pb-[var(--space-3)] text-[0.9rem] text-[var(--success)]"
          role="status"
        >
          {{ exportFeedback }}
        </p>
      </Transition>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useDismissiblePopover } from '@/composables/useDismissiblePopover'
import type { LanguageMetadata } from '@/data/languages'
import type { SearchOptions } from '@/domain/text-matcher'
import { readBooleanPreference, writeStoredValue } from '@/utils/storage'
import LanguageSelector from '../Query/LanguageSelector.vue'
import SearchField from '../SearchField.vue'
import FullLanguageFilesOption from '../FullLanguageFilesOption.vue'
import TableSectionNav from './TableSectionNav.vue'

const props = defineProps<{
  searchError: string
  minecraftVersion: string
  languages: readonly LanguageMetadata[]
  exportFeedback?: string
}>()
const emit = defineEmits<{
  download: [{ type: 'tsv' | 'csv' | 'json' | 'xml' | 'xlsx'; all: boolean }]
}>()
const searchQuery = defineModel<string>('searchQuery', { required: true })
const searchOptions = defineModel<SearchOptions>('searchOptions', { required: true })
const selectedLanguages = defineModel<string[]>('selectedLanguages', {
  default: () => ['en_us', 'zh_cn', 'zh_hk', 'zh_tw', 'lzh'],
})
const usePagination = defineModel('usePagination', { default: true })
const useFullLanguageFiles = defineModel<boolean>('useFullLanguageFiles', { required: true })
const downloadAllData = defineModel('downloadAllData', {
  default: readBooleanPreference('table:downloadAllData', true),
})
const formats = ['tsv', 'csv', 'json', 'xml', 'xlsx'] as const
const exportScopes = [
  { all: true, label: 'table.export.all_rows' },
  { all: false, label: 'table.export.current_page' },
] as const
const exportMenu = ref<HTMLDetailsElement | null>(null)
const exportSummary = ref<HTMLElement | null>(null)
const isExportMenuOpen = ref(false)
const languageOptions = computed(() =>
  props.languages.map((language) => ({
    value: language.code,
    label: language.gameName,
    htmlLang: language.htmlLang,
  })),
)

async function closeExportMenu(restoreFocus = false) {
  exportMenu.value?.removeAttribute('open')
  isExportMenuOpen.value = false
  if (restoreFocus) {
    await nextTick()
    exportSummary.value?.focus()
  }
}

function syncExportMenuState() {
  isExportMenuOpen.value = exportMenu.value?.open ?? false
}

function emitDownload(type: (typeof formats)[number]) {
  void closeExportMenu(true)
  // Without pagination the "current page" already holds every filtered row.
  emit('download', { type, all: downloadAllData.value || !usePagination.value })
}

useDismissiblePopover(exportMenu, isExportMenuOpen, () => closeExportMenu())
watch(downloadAllData, (value) => writeStoredValue('table:downloadAllData', value))
</script>

<style scoped>
.table-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) auto auto;
  grid-template-areas: 'search languages options export';
  align-items: center;
  gap: var(--space-3) var(--space-5);
  padding-bottom: var(--space-5);
}

.table-toolbar__search {
  grid-area: search;
}

.table-toolbar__languages {
  grid-area: languages;
}

.table-toolbar__options {
  grid-area: options;
}

.table-toolbar__export {
  grid-area: export;
  justify-self: end;
}

@media (max-width: 1200px) {
  .table-toolbar {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas:
      'search languages'
      'options export';
    padding-bottom: var(--space-3);
  }
}

@media (max-width: 640px) {
  .table-toolbar {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'search search'
      'languages languages'
      'options export';
  }
}
</style>
