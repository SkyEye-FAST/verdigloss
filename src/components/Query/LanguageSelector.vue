<template>
  <div ref="root" class="language-selector relative z-20 min-w-0 w-full max-w-full">
    <span :id="labelId" class="sr-only">{{ resolvedLabel }}</span>
    <button
      ref="trigger"
      :id="id"
      class="language-selector__trigger control interactive-control flex w-full items-center justify-between gap-2 overflow-hidden px-3 py-2 text-left"
      type="button"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? popupId : undefined"
      :aria-labelledby="`${labelId} ${summaryId}`"
      @click="toggleDropdown"
      @keydown.escape.stop.prevent="closeAndRestoreFocus"
    >
      <span
        :id="summaryId"
        class="language-selector__summary flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1"
      >
        <template v-if="selectedOptions.length">
          <span
            v-for="option in summaryOptions"
            :key="option.value"
            class="text-[0.85rem] leading-tight text-accent-strong"
            :lang="summaryMode === 'labels' ? option.htmlLang : undefined"
            :class="summaryMode === 'labels' ? [option.value.replace(/_/, '-'), 'sans'] : undefined"
          >
            {{ summaryMode === 'codes' ? option.value : option.label }}
          </span>
          <span
            v-if="selectedOptions.length > summaryOptions.length"
            class="text-[0.85rem] leading-tight text-content-secondary"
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
        class="language-selector__popover absolute z-[100] right-0 left-0 m-0 min-w-0 overflow-hidden rounded-[var(--radius)] border border-border bg-surface-raised p-0 shadow-app max-[800px]:fixed max-[800px]:z-[110] max-[800px]:inset-[auto_var(--space-4)_calc(70px+var(--safe-bottom))] max-[800px]:w-auto max-[800px]:max-w-none"
        @keydown.esc.stop.prevent="closeAndRestoreFocus"
      >
        <legend class="sr-only">{{ resolvedLabel }}</legend>
        <div class="border-b border-border p-2 pb-1">
          <input
            ref="search"
            v-model="filter"
            class="control min-h-9 w-full min-w-0 px-3 font-app-sans"
            type="search"
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            :aria-label="$t('language_selector.search')"
            :placeholder="$t('language_selector.search')"
            @keydown.down="moveCheckboxFocus($event, list, 1, search)"
            @keydown.enter="moveCheckboxFocus($event, list, 1, search)"
          />
          <div class="mt-1 flex flex-wrap items-center font-app-sans text-[0.875rem]">
            <span class="mr-auto px-1 text-content-secondary" aria-live="polite">{{
              $t('language_selector.count', { count: selectedOptions.length })
            }}</span>
            <button
              v-if="undoValue"
              class="control control--quiet interactive-control min-h-9 px-2 font-semibold text-accent-strong"
              type="button"
              @click="undo"
            >
              {{ $t('language_selector.undo') }}
            </button>
            <button
              ref="selectAllButton"
              class="control control--quiet interactive-control min-h-9 px-2"
              type="button"
              @click="setSelected(shownValues, true)"
            >
              {{ $t(`language_selector.${isFiltered ? 'select_matches' : 'select_all'}`) }}
            </button>
            <button
              class="control control--quiet interactive-control min-h-9 px-2"
              type="button"
              @click="setSelected(shownValues, false)"
            >
              {{ $t(`language_selector.${isFiltered ? 'clear_matches' : 'clear'}`) }}
            </button>
          </div>
        </div>
        <div
          ref="list"
          class="max-h-[min(45dvh,320px)] overflow-auto overscroll-contain max-[800px]:max-h-[min(48dvh,360px)]"
          @keydown.down="moveCheckboxFocus($event, list, 1, search)"
          @keydown.up="moveCheckboxFocus($event, list, -1, search)"
        >
          <label
            v-for="(option, index) in shownOptions"
            :key="option.value"
            :for="`${popupId}-${option.value}`"
            class="grid min-h-11 cursor-pointer select-none grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-[0.65rem] border-t px-3 py-[0.45rem] hover:bg-accent-soft"
            :class="index && index === pinnedCount ? 'border-border-strong' : 'border-transparent'"
          >
            <input
              :id="`${popupId}-${option.value}`"
              type="checkbox"
              :value="option.value"
              :checked="modelValue.includes(option.value)"
              class="size-[1.125rem] accent-accent"
              @click="onOptionClick($event, option.value)"
            />
            <span
              class="lang-text lang-label sans min-w-0 truncate"
              :class="option.value.replace(/_/, '-')"
              ><bdi :lang="option.htmlLang">{{ option.label }}</bdi></span
            >
            <code class="font-mono text-[0.75rem] text-content-secondary">{{ option.value }}</code>
          </label>
          <p
            v-if="!shownOptions.length"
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
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDismissiblePopover } from '@/composables/useDismissiblePopover'
import { moveCheckboxFocus } from '@/utils/focus'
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
const search = ref<HTMLInputElement | null>(null)
const selectAllButton = ref<HTMLButtonElement | null>(null)
const list = ref<HTMLElement | null>(null)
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
const isFiltered = computed(() => Boolean(filter.value.trim()))
/**
 * What was selected when the whole list was last shown anew. These options come first, so they are
 * easy to review, and rows do not move while they are being ticked.
 */
const pinned = ref<ReadonlySet<string>>(new Set())
const shownOptions = computed(() => {
  if (isFiltered.value) {
    const query = foldText(filter.value.trim())
    return props.options.filter((option) => searchTexts.value.get(option.value)?.includes(query))
  }
  const isPinned = (option: Option) => pinned.value.has(option.value)
  return [...props.options.filter(isPinned), ...props.options.filter((option) => !isPinned(option))]
})
const shownValues = computed(() => shownOptions.value.map((option) => option.value))
const pinnedCount = computed(() => (isFiltered.value ? 0 : pinned.value.size))
/** The selection before the last change to several options at once. */
const undoValue = ref<string[] | null>(null)
/** The option clicked last, where a range selected with Shift starts. */
let rangeStart = ''

function pinSelected() {
  pinned.value = new Set(selectedOptions.value.map((option) => option.value))
}
watch(filter, () => {
  if (!isFiltered.value) pinSelected()
  if (list.value) list.value.scrollTop = 0
})
function toggleDropdown() {
  isOpen.value = !isOpen.value
  filter.value = ''
  undoValue.value = null
  rangeStart = ''
  pinSelected()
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
function setSelected(values: readonly string[], isSelected: boolean) {
  const previous = props.modelValue
  const next = isSelected
    ? [...new Set([...previous, ...values])]
    : previous.filter((value) => !values.includes(value))
  if (next.length === previous.length) return
  undoValue.value = values.length > 1 ? previous : null
  update(next)
}
async function undo() {
  if (undoValue.value) update(undoValue.value)
  undoValue.value = null
  // The button that had focus is gone.
  await nextTick()
  selectAllButton.value?.focus()
}
/** A click with Shift gives every option since the last clicked one the same state. */
function onOptionClick(event: MouseEvent, value: string) {
  const end = shownValues.value.indexOf(value)
  const start = event.shiftKey ? shownValues.value.indexOf(rangeStart) : -1
  rangeStart = value
  setSelected(
    start < 0 ? [value] : shownValues.value.slice(Math.min(start, end), Math.max(start, end) + 1),
    (event.target as HTMLInputElement).checked,
  )
}
useDismissiblePopover(root, isOpen, closeDropdown)
</script>
