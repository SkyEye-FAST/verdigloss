<template>
  <!-- Raised only while open, so that the closed field never covers the menus of its neighbours. -->
  <div ref="root" class="scope-selector relative w-full min-w-0" :class="{ 'z-30': isOpen }">
    <button
      :id="id"
      ref="trigger"
      class="control interactive-control flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      type="button"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? popupId : undefined"
      :aria-labelledby="`${labelledby} ${summaryId}`"
      @click="isOpen = !isOpen"
      @keydown.down="focusFirst"
      @keydown.escape.stop.prevent="close"
    >
      <span :id="summaryId" class="min-w-0 truncate" :class="{ 'text-muted': !scopes.length }">{{
        summary
      }}</span>
      <i-material-symbols-expand-more
        class="shrink-0 transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)]"
        aria-hidden="true"
        :class="{ 'rotate-180': isOpen }"
      />
    </button>
    <Transition name="motion-popover">
      <div
        v-if="isOpen"
        :id="popupId"
        ref="popup"
        class="absolute inset-x-0 top-[calc(100%+0.35rem)] overflow-hidden rounded-[var(--radius)] border border-border bg-surface-raised shadow-app"
        role="group"
        :aria-labelledby="labelledby"
        @keydown.down="moveCheckboxFocus($event, popup, 1, trigger)"
        @keydown.up="moveCheckboxFocus($event, popup, -1, trigger)"
        @keydown.escape.stop.prevent="close"
      >
        <label
          v-for="scope in searchScopes"
          :key="scope"
          class="flex min-h-11 cursor-pointer select-none items-center gap-[0.65rem] px-3 hover:bg-accent-soft"
        >
          <input
            v-model="scopes"
            class="size-[1.125rem] shrink-0 accent-accent"
            type="checkbox"
            :value="scope"
          />
          <span>{{ $t(`query.scopes.${scope}`) }}</span>
        </label>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDismissiblePopover } from '@/composables/useDismissiblePopover'
import { type SearchScope, searchScopes } from '@/features/query/search'
import { moveCheckboxFocus } from '@/utils/focus'

defineProps<{ id: string; labelledby: string }>()
const scopes = defineModel<SearchScope[]>({ required: true })

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const popup = ref<HTMLElement | null>(null)
const isOpen = ref(false)
const popupId = useId()
const summaryId = useId()

const summary = computed(() => {
  if (!scopes.value.length) return t('query.choose_scope')
  if (scopes.value.length === searchScopes.length) return t('query.all_scopes')
  return searchScopes
    .filter((scope) => scopes.value.includes(scope))
    .map((scope) => t(`query.scopes.${scope}`))
    .join(t('language_selector.list_separator'))
})

async function focusFirst(event: KeyboardEvent) {
  event.preventDefault()
  isOpen.value = true
  await nextTick()
  popup.value?.querySelector('input')?.focus()
}

function close() {
  isOpen.value = false
  trigger.value?.focus()
}

useDismissiblePopover(root, isOpen, () => {
  isOpen.value = false
})
</script>
