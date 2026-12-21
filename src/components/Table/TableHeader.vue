<template>
  <header
    class="mx-auto mt-[var(--space-6)] mb-[var(--space-4)] w-[min(100%-2rem,var(--content-max))] border-b border-border max-[640px]:mt-[var(--space-4)] max-[640px]:w-[min(100%-1rem,var(--content-max))]"
  >
    <div
      class="flex items-baseline justify-between gap-[var(--space-4)] pb-[var(--space-4)] max-[640px]:block"
    >
      <h1
        class="table-header__title m-0 font-app-serif text-[clamp(1.5rem,3vw,2.25rem)] leading-[1.1] font-bold tracking-[-0.025em]"
      >
        {{ $t('table.title') }}
      </h1>
      <p class="m-0 text-[0.9rem] text-muted max-[640px]:mt-[0.35rem]">
        {{
          $t('table.version_credit', {
            version: minecraftVersion,
            author: $t('table.author'),
          })
        }}
      </p>
    </div>
    <TableSectionNav class="pb-[var(--space-4)]" />
    <div class="table-toolbar" role="group" :aria-label="$t('table.controls_label')">
      <label
        class="table-toolbar__search flex min-h-[var(--control-height)] min-w-0 items-center rounded-[var(--radius-sm)] border border-border-strong bg-surface shadow-app-sm"
        ><span class="sr-only">{{ $t('table.search_placeholder') }}</span
        ><i-material-symbols-search
          class="ml-[0.7rem] shrink-0 text-muted"
          aria-hidden="true" /><input
          class="h-[42px] min-w-0 w-full border-0 bg-transparent px-[0.7rem]"
          :value="searchQuery"
          type="search"
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="search"
          :placeholder="$t('table.search_placeholder')"
          @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
      /></label>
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
          class="interactive-control flex min-h-[var(--control-height)] list-none items-center gap-[0.35rem] rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3 font-bold shadow-app-sm [&::-webkit-details-marker]:hidden"
        >
          <i-material-symbols-download aria-hidden="true" /> {{ $t('table.export.label') }}
        </summary>
        <div
          class="absolute z-30 right-0 mt-[0.35rem] min-w-[230px] rounded-[var(--radius-md)] border border-border-strong bg-surface-raised p-3 shadow-app-md"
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
              class="interactive-control min-h-9 rounded-[var(--radius-sm)] border border-border bg-surface font-mono text-[0.75rem] hover:border-accent hover:bg-accent-soft"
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
  </header>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useDismissiblePopover } from '@/composables/useDismissiblePopover'
import type { LanguageMetadata } from '@/data/languages'
import { readBooleanPreference, writeStoredValue } from '@/utils/storage'
import LanguageSelector from '../Query/LanguageSelector.vue'
import FullLanguageFilesOption from '../FullLanguageFilesOption.vue'
import TableSectionNav from './TableSectionNav.vue'

const props = defineProps<{
  searchQuery: string
  minecraftVersion: string
  languages: readonly LanguageMetadata[]
  exportFeedback?: string
}>()
const emit = defineEmits<{
  'update:searchQuery': [string]
  download: [{ type: 'tsv' | 'csv' | 'json' | 'xml' | 'xlsx'; all: boolean }]
}>()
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
  grid-template-columns: minmax(220px, 1.4fr) minmax(220px, 1fr) auto;
  grid-template-areas:
    'search languages export'
    'options options options';
  align-items: center;
  gap: var(--space-2) var(--space-3);
  padding-bottom: var(--space-3);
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

@media (max-width: 1023px) {
  .table-toolbar {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas:
      'search languages'
      'options export';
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
