<template>
  <div class="search-field control flex min-w-0 items-center" :class="{ 'is-invalid': invalid }">
    <slot />
    <input
      v-model="query"
      class="h-[calc(var(--control-height)-2px)] min-w-0 flex-1 border-0 bg-transparent px-[0.7rem]"
      type="search"
      autocomplete="off"
      autocapitalize="none"
      autocorrect="off"
      spellcheck="false"
      enterkeyhint="search"
      :aria-invalid="invalid"
      v-bind="$attrs"
    />
    <div
      class="flex shrink-0 gap-[0.15rem] pr-[0.3rem]"
      role="group"
      :aria-label="$t('search_options.label')"
    >
      <button
        v-for="{ name, icon } in toggles"
        :key="name"
        class="search-field__toggle grid size-[2rem] place-items-center rounded-[var(--radius)] border border-transparent text-[1.3rem] text-content-secondary"
        type="button"
        :aria-pressed="options[name]"
        :aria-label="$t(`search_options.${name}`)"
        :title="$t(`search_options.${name}`)"
        @click="options = { ...options, [name]: !options[name] }"
      >
        <component :is="icon" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import IconMatchCase from '~icons/material-symbols/match-case'
import IconMatchWord from '~icons/material-symbols/match-word'
import IconRegularExpression from '~icons/material-symbols/regular-expression'
import type { SearchOptions } from '@/domain/text-matcher'

defineOptions({ inheritAttrs: false })
defineProps<{ invalid: boolean }>()
const query = defineModel<string>({ required: true })
const options = defineModel<SearchOptions>('options', { required: true })

const toggles = [
  { name: 'caseSensitive', icon: IconMatchCase },
  { name: 'wholeWord', icon: IconMatchWord },
  { name: 'regex', icon: IconRegularExpression },
] as const
</script>

<style scoped>
/* The ring surrounds the whole field, so the buttons inside keep a ring of their own. */
.search-field input:focus-visible {
  outline: none;
}

.search-field:has(input:focus-visible) {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.search-field.is-invalid {
  border-color: var(--error);
}

.search-field__toggle:hover {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.search-field__toggle[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}
</style>
