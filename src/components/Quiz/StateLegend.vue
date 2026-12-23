<template>
  <ul class="state-legend">
    <li v-for="state in states" :key="state">
      <span
        class="state-swatch character-state character-state--slot"
        :class="state"
        aria-hidden="true"
      ></span>
      {{ $t(`quiz.character_state.${state}`) }}
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { CharacterState } from '@/domain/matching'

const states: CharacterState[] = ['correct', 'present', 'absent', 'hinted', 'hinted-correct']
</script>

<style scoped>
.state-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
  margin: 0;
  padding: 0;
  color: var(--text-secondary);
  list-style: none;
}

.state-legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.5em;
}

.state-swatch {
  flex: none;
  width: 1.25em;
  height: 1.25em;
}
</style>
