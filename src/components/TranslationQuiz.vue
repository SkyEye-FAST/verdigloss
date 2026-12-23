<template>
  <section class="quiz-portal" aria-labelledby="quiz-title">
    <div class="quiz-start">
      <h1 id="quiz-title" class="quiz-title">{{ $t('quiz.title') }}</h1>
      <p class="quiz-description">{{ $t('quiz.portal_description') }}</p>
      <div class="quiz-options">
        <label class="quiz-field" for="query-lang">
          <span>{{ $t('quiz.language') }}</span>
          <SelectMenu
            id="query-lang"
            v-model="queryLang"
            :options="
              quizLanguages.map((language) => ({
                value: language.code,
                label: language.gameName,
                htmlLang: language.htmlLang,
                typographyClass: `${language.typographyClass} sans`,
              }))
            "
          />
        </label>
        <label for="timer-mode" class="timer-control">
          <input type="checkbox" id="timer-mode" v-model="timerMode" />
          <span>{{ $t('quiz.timer_mode') }}</span>
        </label>
      </div>
      <div class="quiz-generator">
        <button
          class="quiz-btn-primary control control--primary interactive-control"
          type="button"
          :disabled="eligibility.status !== 'available' || isStartingQuiz"
          @click="startRandomQuiz"
        >
          <i-material-symbols-shuffle aria-hidden="true" />
          {{
            eligibility.status === 'loading' || isStartingQuiz
              ? $t('quiz.eligibility.loading_button')
              : $t('quiz.random_quiz')
          }}
        </button>
        <Transition name="motion-status" mode="out-in">
          <p
            :key="eligibility.status"
            class="quiz-eligibility"
            :class="`quiz-eligibility--${eligibility.status}`"
            :role="eligibility.status === 'error' ? 'alert' : 'status'"
            aria-live="polite"
          >
            <template v-if="eligibility.status === 'loading'">
              {{ $t('quiz.eligibility.loading') }}
            </template>
            <template v-else-if="eligibility.status === 'available'">
              {{ $t('quiz.eligibility.available', { count: eligibility.count }) }}
            </template>
            <template v-else-if="eligibility.status === 'unavailable'">
              {{
                $t('quiz.eligibility.unavailable', {
                  count: eligibility.count,
                  minimum: quizQuestionCount,
                })
              }}
            </template>
            <template v-else>{{ $t('quiz.eligibility.failure') }}</template>
          </p>
        </Transition>
      </div>
      <form class="quiz-code-entry" @submit.prevent="startQuiz">
        <div class="quiz-field">
          <label for="quiz-code">{{ $t('quiz.code_label') }}</label>
          <div class="quiz-code-row">
            <input
              v-model="inputCode"
              type="text"
              id="quiz-code"
              class="control w-full min-w-0 px-3 font-mono font-normal"
              name="code"
              autocomplete="off"
              autocapitalize="none"
              autocorrect="off"
              spellcheck="false"
              enterkeyhint="go"
              :placeholder="$t('quiz.code_placeholder')"
              @input="quizError = ''"
            />
            <button class="quiz-enter-button control interactive-control" type="submit">
              {{ $t('quiz.nav.enter') }}
            </button>
          </div>
        </div>
        <Transition name="motion-status">
          <p v-if="quizError" role="alert" class="quiz-error">{{ quizError }}</p>
        </Transition>
      </form>
    </div>
    <section class="quiz-example" aria-labelledby="quiz-example-title">
      <h2 id="quiz-example-title" class="quiz-example__title">{{ $t('quiz.example') }}</h2>
      <div v-if="example" class="quiz-example__question">
        <p class="quiz-example__source en-us" lang="en-US">{{ example.source }}</p>
        <p class="quiz-example__key">{{ EXAMPLE_KEY }}</p>
        <CharacterSlots :boxes="example.boxes" :language="languageByCode[queryLang]" />
      </div>
      <StateLegend class="quiz-example__legend" :aria-label="$t('quiz.active.state_legend')" />
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import quizIdData from '@/assets/data/quiz-id-map.json'
import legacyQuizIdMap from '@/assets/data/id.json'
import { languageByCode, languageRegistry, type LanguageCode } from '@/data/languages'
import { matchCharacters } from '@/domain/matching'
import {
  QUIZ_QUESTION_COUNT,
  buildEligibleQuestionPool,
  getQuizLanguageAvailability,
} from '@/domain/quiz'
import { decodeQuizCode, encodeQuizCode } from '@/domain/quiz-code'
import { shuffle } from '@/domain/shuffle'
import { loadLanguages, type LanguageFile } from '@/services/translation-data'
import { getSegmentedText } from '@/utils/text'
import CharacterSlots from './Quiz/CharacterSlots.vue'
import StateLegend from './Quiz/StateLegend.vue'
import SelectMenu from './SelectMenu.vue'

const router = useRouter()
const { t } = useI18n()

const queryLang = ref<LanguageCode>('zh_cn')
const inputCode = ref('')
const timerMode = ref(false)
const quizError = ref('')
const isStartingQuiz = ref(false)
const quizQuestionCount = QUIZ_QUESTION_COUNT
const quizIdMap = quizIdData.ids
const loadedQuizData = ref<Partial<Record<LanguageCode, LanguageFile>>>({})
type EligibilityState =
  | { status: 'loading' }
  | { status: 'available'; count: number }
  | { status: 'unavailable'; count: number }
  | { status: 'error' }
const eligibility = ref<EligibilityState>({ status: 'loading' })
let eligibilityRevision = 0

const quizLanguages = computed(() => languageRegistry.filter((language) => language.quiz.enabled))

const EXAMPLE_KEY = 'item.minecraft.enchanted_golden_apple'

/** A sample attempt with a hint, two swapped characters and a wrong one, judged by the quiz rules. */
const example = computed(() => {
  const source = loadedQuizData.value.en_us?.[EXAMPLE_KEY]
  const file = loadedQuizData.value[queryLang.value]
  const translation = file?.[EXAMPLE_KEY]
  if (!source || !translation) return undefined
  const characters = getSegmentedText(translation)
  const wrong = getSegmentedText(file['block.minecraft.crafting_table'] ?? '').find(
    (character) => !characters.includes(character),
  )
  const [first = '', second = '', third = '', fourth = '', , ...rest] = characters
  const attempt = [first, second, fourth, third, wrong ?? '?', ...rest].join('')
  return { source, boxes: matchCharacters(translation, attempt, new Set([1])) }
})

async function loadEligibility(language: LanguageCode) {
  const revision = ++eligibilityRevision
  eligibility.value = { status: 'loading' }
  quizError.value = ''
  try {
    loadedQuizData.value = {
      ...loadedQuizData.value,
      ...(await loadLanguages(['en_us', language])),
    }
    if (revision !== eligibilityRevision) return
    const availability = getQuizLanguageAvailability(
      language,
      loadedQuizData.value as Record<LanguageCode, LanguageFile>,
      quizIdMap,
    )
    eligibility.value = availability.available
      ? { status: 'available', count: availability.eligibleCount }
      : { status: 'unavailable', count: availability.eligibleCount }
  } catch {
    if (revision === eligibilityRevision) eligibility.value = { status: 'error' }
  }
}

watch(queryLang, (language) => void loadEligibility(language), { immediate: true })

const generateQuizCode = async () => {
  loadedQuizData.value = {
    ...loadedQuizData.value,
    ...(await loadLanguages(['en_us', queryLang.value])),
  }
  const eligible = buildEligibleQuestionPool(
    queryLang.value,
    loadedQuizData.value as Record<LanguageCode, LanguageFile>,
    quizIdMap,
  )
  if (eligible.length < QUIZ_QUESTION_COUNT) {
    quizError.value = t('quiz.eligibility.unavailable', {
      minimum: QUIZ_QUESTION_COUNT,
      count: eligible.length,
    })
    return undefined
  }
  return encodeQuizCode(
    shuffle(eligible.map((question) => question.key)).slice(0, QUIZ_QUESTION_COUNT),
    quizIdMap,
  )
}

const startRandomQuiz = async () => {
  quizError.value = ''
  isStartingQuiz.value = true
  try {
    const result = await generateQuizCode()
    if (!result) return
    if (!result.ok) {
      quizError.value = t('quiz.errors.invalid_mapping')
      return
    }
    await router.push({
      name: 'quiz-code',
      params: { code: result.value },
      query: { l: queryLang.value, t: timerMode.value ? '1' : '0' },
    })
  } catch {
    quizError.value = t('quiz.errors.generate_failure')
  } finally {
    isStartingQuiz.value = false
  }
}

const startQuiz = () => {
  quizError.value = ''
  const code = inputCode.value.trim()
  const result = decodeQuizCode(code, quizIdMap, legacyQuizIdMap)
  if (!result.ok) {
    quizError.value = t('quiz.errors.unsupported_code')
    return
  }
  router.push({
    name: 'quiz-code',
    params: { code },
    query: { l: queryLang.value, t: timerMode.value ? '1' : '0' },
  })
}
</script>

<style scoped>
/* Two halves fill the screen: starting a quiz, and what answering one looks like. */
.quiz-portal {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: calc(100dvh - var(--app-bar-height));
  padding-left: max(var(--gutter), (100% - var(--content-max)) / 2);
}

.quiz-start,
.quiz-example {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  padding-block: var(--space-12);
}

.quiz-start {
  gap: var(--space-8);
  padding-right: clamp(var(--space-8), 5vw, 6rem);
}

.quiz-title {
  margin: 0;
  font: 700 clamp(2.25rem, 3.6vw, 4rem)/1.15 var(--title-font);
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.quiz-description {
  max-width: 36em;
  margin: calc(-1 * var(--space-4)) 0 0;
  color: var(--text-secondary);
  font-size: 1.1rem;
}

.quiz-options,
.quiz-generator {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-3) var(--space-6);
}

.quiz-options .quiz-field {
  flex: 0 1 22rem;
}

.quiz-generator {
  align-items: center;
}

.quiz-code-entry {
  display: grid;
  gap: var(--space-3);
  max-width: 34rem;
  padding-top: var(--space-8);
  border-top: 1px solid var(--border);
}

.quiz-field {
  display: grid;
  gap: var(--space-1);
  min-width: 0;
  color: var(--text-secondary);
  font-size: 0.875rem;
  font-weight: 600;
}

.quiz-field > :last-child {
  font-size: 1rem;
  font-weight: 400;
}

.quiz-code-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--space-2);
}

.quiz-btn-primary,
.quiz-enter-button {
  padding-inline: var(--space-5);
  font-weight: 700;
}

.quiz-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-width: 14rem;
  min-height: 3.25rem;
}

.timer-control {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-height);
  color: var(--text-secondary);
}

.timer-control input {
  width: 1.1rem;
  height: 1.1rem;
  accent-color: var(--accent);
}

.quiz-eligibility,
.quiz-error {
  margin: 0;
}

.quiz-eligibility {
  color: var(--text-secondary);
}

.quiz-eligibility--unavailable,
.quiz-eligibility--error,
.quiz-error {
  color: var(--error);
}

.quiz-example {
  justify-items: center;
  gap: var(--space-8);
  padding-inline: var(--gutter);
  background: var(--surface-subtle);
  text-align: center;
}

.quiz-example__title {
  margin: 0;
  color: var(--text-secondary);
  font: 600 1.25rem/1.4 var(--title-font);
}

.quiz-example__question {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
  width: 100%;
  max-width: 44rem;
}

.quiz-example__source {
  margin: 0;
  font-size: clamp(1.9rem, 3.2vw, 3.5rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.quiz-example__key {
  margin: 0 0 var(--space-5);
  color: var(--muted);
  font: 1rem var(--monospace-font);
  overflow-wrap: anywhere;
}

.quiz-example__legend {
  justify-content: center;
}

@media (max-width: 1000px) {
  .quiz-portal {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
    padding-left: 0;
  }

  .quiz-start {
    gap: var(--space-6);
    padding: var(--space-8) var(--gutter);
  }

  .quiz-example {
    padding-block: var(--space-8);
  }
}

@media (max-width: 800px) {
  .quiz-title {
    font-size: 2rem;
  }

  .quiz-start {
    padding-block: var(--space-6);
  }

  .quiz-options .quiz-field,
  .quiz-btn-primary {
    flex: 1 1 100%;
  }

  .quiz-code-entry {
    max-width: none;
    padding-top: var(--space-6);
  }
}
</style>
