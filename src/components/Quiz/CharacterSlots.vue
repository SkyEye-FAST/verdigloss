<template>
  <div class="quiz-boxes" role="group" :aria-label="$t('quiz.active.character_states')">
    <div
      v-for="(box, index) in boxes"
      :key="index"
      class="translation-character character-state character-state--slot"
      :class="[language.typographyClass, box.state]"
      role="img"
      :aria-labelledby="`${id}-${index}`"
    >
      <span aria-hidden="true">{{ box.char }}</span>
      <span :id="`${id}-${index}`" class="sr-only">
        <span v-if="box.char" :lang="language.htmlLang">{{ box.char }}</span>
        <span v-else>{{ $t('quiz.active.blank_character') }}</span>
        <span
          >{{ $t('quiz.active.character_state_separator')
          }}{{ $t(`quiz.character_state.${box.state}`) }}</span
        >
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'

import type { LanguageMetadata } from '@/data/languages'
import type { CharacterMatch } from '@/domain/matching'

defineProps<{ boxes: CharacterMatch[]; language: LanguageMetadata }>()
const id = useId()
</script>

<style scoped>
.quiz-boxes {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: clamp(0.3rem, 1vw, 0.55rem);
  width: 100%;
}

.translation-character {
  display: grid;
  place-items: center;
  inline-size: clamp(2.7rem, 6vw, 5rem);
  block-size: clamp(3rem, 7vw, 5.4rem);
  color: var(--text);
  font-size: clamp(1.25rem, 3vw, 2.2rem);
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard);
}

@media (max-width: 800px) {
  .translation-character {
    inline-size: clamp(2.35rem, 13vw, 3.2rem);
    block-size: clamp(2.7rem, 14vw, 3.4rem);
  }
}

@media (max-height: 500px) and (orientation: landscape) {
  .translation-character {
    inline-size: 2.5rem;
    block-size: 2.7rem;
    font-size: 1.2rem;
  }
}
</style>
