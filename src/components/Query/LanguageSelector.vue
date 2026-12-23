<template>
  <div ref="root" class="language-selector relative z-20 min-w-0 w-full max-w-full">
    <span :id="labelId" class="sr-only">{{ resolvedLabel }}</span>
    <button
      ref="trigger"
      :id="id"
      class="language-selector__trigger interactive-control flex min-h-[var(--control-height)] w-full items-center justify-between gap-2 overflow-hidden rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3 py-2 text-left text-content shadow-app-sm"
      type="button"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? popupId : undefined"
      :aria-labelledby="`${labelId} ${summaryId}`"
      @click="toggleDropdown"
      @keydown.escape.stop.prevent="closeAndRestoreFocus"
    >
      <span :id="summaryId" class="language-selector__summary flex min-w-0 flex-1 flex-wrap gap-1">
        <template v-if="selectedOptions.length">
          <span
            v-for="option in summaryOptions"
            :key="option.value"
            class="rounded bg-accent-soft px-1.5 py-0.5 text-[0.8rem] leading-none text-accent-strong"
            :lang="summaryMode === 'labels' ? option.htmlLang : undefined"
            :class="summaryMode === 'labels' ? [option.value.replace(/_/, '-'), 'sans'] : undefined"
          >
            {{ summaryMode === 'codes' ? option.value : option.label }}
          </span>
          <span
            v-if="selectedOptions.length > summaryOptions.length"
            class="rounded bg-surface-subtle px-1.5 py-0.5 text-[0.8rem] leading-none text-content-secondary"
          >
            {{ `+${selectedOptions.length - summaryOptions.length}` }}
          </span>
        </template>
        <span v-else class="truncate text-muted">{{ resolvedPlaceholder }}</span>
      </span>
      <i-material-symbols-expand-more
        class="shrink-0 transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)]"
        aria-hidden="true"
        :class="{ 'rotate-180': isOpen }"
      />
    </button>
    <Transition name="motion-popover">
      <fieldset
        v-if="isOpen"
        :id="popupId"
        ref="popup"
        :class="placement === 'above' ? 'bottom-[calc(100%+0.35rem)]' : 'top-[calc(100%+0.35rem)]'"
        class="language-selector__popover absolute z-[100] right-0 left-0 m-0 min-w-0 overflow-hidden rounded-[var(--radius-md)] border border-border-strong bg-surface-raised p-0 shadow-app-md max-[800px]:fixed max-[800px]:z-[110] max-[800px]:inset-[auto_var(--space-4)_calc(70px+var(--safe-bottom))] max-[800px]:w-auto max-[800px]:max-w-none"
        @keydown.esc.stop.prevent="closeAndRestoreFocus"
      >
        <legend class="sr-only">{{ resolvedLabel }}</legend>
        <div class="flex flex-wrap gap-2 border-b border-border p-2">
          <input
            v-model="filter"
            class="min-h-9 min-w-0 flex-[1_1_8rem] rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3 font-app-sans text-content"
            type="search"
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            :aria-label="$t('language_selector.search')"
            :placeholder="$t('language_selector.search')"
          />
          <button
            class="interactive-control min-h-9 rounded-[var(--radius-sm)] bg-accent px-3 font-bold text-on-accent shadow-app-sm hover:bg-accent-strong"
            type="button"
            @click="selectAll"
          >
            {{ $t('language_selector.select_all') }}
          </button>
          <button
            class="interactive-control min-h-9 rounded-[var(--radius-sm)] border border-border-strong bg-surface px-3 font-bold text-content-secondary hover:bg-surface-subtle"
            type="button"
            @click="clearAll"
          >
            {{ $t('language_selector.clear') }}
          </button>
        </div>
        <div
          class="max-h-[min(45dvh,320px)] overflow-auto overscroll-contain max-[800px]:max-h-[min(48dvh,360px)]"
        >
          <label
            v-for="option in filteredOptions"
            :key="option.value"
            :for="`${popupId}-${option.value}`"
            class="grid min-h-11 cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-[0.65rem] border-b border-border px-3 py-[0.45rem] hover:bg-surface-subtle"
          >
            <input
              :id="`${popupId}-${option.value}`"
              type="checkbox"
              :value="option.value"
              :checked="modelValue.includes(option.value)"
              class="size-[1.125rem] accent-accent"
              @change="toggleOption(option.value)"
            />
            <span class="lang-text sans min-w-0 truncate" :class="option.value.replace(/_/, '-')"
              ><bdi :lang="option.htmlLang">{{ option.label }}</bdi></span
            >
            <code class="font-mono text-[0.75rem] text-content-secondary">{{ option.value }}</code>
          </label>
          <p
            v-if="!filteredOptions.length"
            class="m-0 px-3 py-4 text-center font-app-sans text-[0.9rem] text-muted"
            role="status"
          >
            {{ $t('language_selector.no_results') }}
          </p>
        </div>
      </fieldset>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDismissiblePopover } from '@/composables/useDismissiblePopover'
import { foldText, languageDisplayName } from '@/utils/text'

interface Option {
  value: string
  label: string
  htmlLang: string
}
const props = defineProps<{
  modelValue: string[]
  id?: string
  options: Option[]
  placeholder?: string
  label?: string
  summaryMode?: 'codes' | 'labels'
}>()
const MAX_SUMMARY_OPTIONS = 12
const { t, locale } = useI18n()
const emit = defineEmits<{
  (e: 'update:modelValue', value: string[]): void
  (e: 'change', value: string[]): void
}>()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const popup = ref<HTMLElement | null>(null)
const isOpen = ref(false)
const filter = ref('')
const placement = ref<'below' | 'above'>('below')
const instanceId = useId()
const popupId = `language-selector-${instanceId}`
const labelId = `language-selector-label-${instanceId}`
const summaryId = `language-selector-summary-${instanceId}`
const resolvedLabel = computed(() => props.label ?? t('language_selector.selected'))
const resolvedPlaceholder = computed(() => props.placeholder ?? t('language_selector.choose'))
const selectedOptions = computed(() =>
  props.options.filter((option) => props.modelValue.includes(option.value)),
)
const summaryOptions = computed(() => selectedOptions.value.slice(0, MAX_SUMMARY_OPTIONS))
/** Lets readers find a language by its own name, its code, or its name in the interface language. */
const searchTexts = computed(() => {
  return new Map(
    props.options.map((option) => [
      option.value,
      foldText(
        `${option.label}\n${option.value}\n${languageDisplayName(option.htmlLang, locale.value)}`,
      ),
    ]),
  )
})
const filteredOptions = computed(() => {
  const query = foldText(filter.value.trim())
  return props.options.filter((option) => searchTexts.value.get(option.value)?.includes(query))
})
function toggleDropdown() {
  isOpen.value = !isOpen.value
  filter.value = ''
  if (isOpen.value) void updatePlacement()
}
/**
 * Keeps the list and its trigger on screen: wide layouts open upward when only the space above
 * fits (e.g. at the bottom of a sticky panel); the phone sheet scrolls the trigger above itself.
 */
async function updatePlacement() {
  placement.value = 'below'
  await nextTick()
  const button = trigger.value
  const popover = popup.value
  if (!button || !popover) return
  const box = button.getBoundingClientRect()
  if (window.matchMedia('(max-width: 800px)').matches) {
    const overlap = box.bottom - popover.getBoundingClientRect().top + 8
    if (overlap > 0) window.scrollBy({ top: overlap })
    return
  }
  const ceiling = document.querySelector('.app-bar')?.getBoundingClientRect().bottom ?? 0
  const height = popover.offsetHeight
  if (height > window.innerHeight - box.bottom && height <= box.top - ceiling) {
    placement.value = 'above'
  }
}
function closeDropdown() {
  isOpen.value = false
}
async function closeAndRestoreFocus() {
  closeDropdown()
  await nextTick()
  trigger.value?.focus()
}
function update(value: string[]) {
  emit('update:modelValue', value)
  emit('change', value)
}
function toggleOption(value: string) {
  update(
    props.modelValue.includes(value)
      ? props.modelValue.filter((item) => item !== value)
      : [...props.modelValue, value],
  )
}
function selectAll() {
  const added = filteredOptions.value.map((option) => option.value)
  update([...new Set([...props.modelValue, ...added])])
}
function clearAll() {
  update([])
}
useDismissiblePopover(root, isOpen, closeDropdown)
</script>
