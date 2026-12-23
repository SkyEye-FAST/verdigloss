<template>
  <div class="translation-quiz-sub">
    <h1 class="sr-only">{{ $t('quiz.title') }}</h1>
    <div
      v-if="isTimerMode"
      class="progress-bar"
      role="progressbar"
      :aria-label="$t('quiz.active.timer')"
      :aria-valuemin="0"
      :aria-valuemax="QUIZ_DURATION_SECONDS"
      :aria-valuenow="remainingTime"
      :aria-valuetext="$t('quiz.active.time_remaining', { time: formatTime(remainingTime) })"
    >
      <div
        class="progress-fill"
        :style="{ transform: `scaleX(${progressScale})` }"
        aria-hidden="true"
      ></div>
    </div>
    <div
      class="quiz-container page-frame"
      :class="{ 'quiz-container--summary': showSummary }"
      :aria-busy="loadingQuestions"
    >
      <p v-if="loadingQuestions" class="quiz-loading" role="status" aria-live="polite">
        {{ $t('quiz.active.loading') }}
      </p>
      <p v-if="routeError" role="alert" class="page-state">
        <i-material-symbols-search-off aria-hidden="true" />
        {{ routeError }}
      </p>
      <div class="quiz-info" v-show="!loadingQuestions && !showSummary && !routeError">
        <div class="quiz-status">
          <span class="quiz-progress" aria-hidden="true">{{ progressDisplay }}</span>
          <span class="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {{
              $t('quiz.active.question_position', {
                current: currentIndex + 1,
                total: questions.length,
              })
            }}
            <span class="en-us" lang="en-US">{{ currentQuestion?.source }}</span>
          </span>
          <span
            v-if="isTimerMode"
            class="timer"
            :aria-label="
              $t('quiz.active.time_remaining', {
                time: formatTime(remainingTime),
              })
            "
            ><i-material-symbols-timer aria-hidden="true" />{{ formatTime(remainingTime) }}</span
          >
        </div>
        <Transition :name="shouldAnimateQuestion ? 'motion-replace' : ''" mode="out-in">
          <section
            :key="currentQuestion?.key"
            class="quiz-question-content"
            aria-labelledby="quiz-question-source"
          >
            <div class="info">
              <h2 id="quiz-question-source" class="source en-us" lang="en-US">
                {{ currentQuestion?.source }}
              </h2>
              <p class="key">{{ currentQuestion?.key }}</p>
              <p class="key rating" v-if="currentQuestion?.rating !== undefined">
                <span class="sr-only">{{
                  $t('quiz.active.rating', {
                    rating: currentQuestion.rating.toFixed(2),
                  })
                }}</span>
                <span class="rating-stars" aria-hidden="true">
                  <span v-for="i in fullStars" :key="i">
                    <i-material-symbols-star aria-hidden="true" />
                  </span>
                  <span v-if="hasHalfStar">
                    <i-material-symbols-star-half aria-hidden="true" />
                  </span>
                </span>
                <span aria-hidden="true">{{ currentQuestion?.rating.toFixed(2) }}</span>
              </p>
            </div>
            <CharacterSlots :boxes="boxes" :language="targetLanguage" />
            <p
              v-if="characterFeedback"
              class="sr-only"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {{ characterFeedback }}
            </p>
            <StateLegend class="question-legend" :aria-label="$t('quiz.active.state_legend')" />
          </section>
        </Transition>
      </div>

      <template v-if="!loadingQuestions && !showSummary && !routeError">
        <label class="sr-only" for="quiz-answer">
          <i18n-t keypath="quiz.active.answer_for">
            <template #source>
              <span class="en-us" lang="en-US">{{ currentQuestion?.source }}</span>
            </template>
          </i18n-t>
        </label>
        <input
          id="quiz-answer"
          ref="inputRef"
          v-model="inputText"
          autocomplete="off"
          class="quiz-input control"
          :class="[targetLanguage.typographyClass, 'sans']"
          :lang="targetLanguage.htmlLang"
          :placeholder="$t('quiz.answer_placeholder')"
          type="text"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          @input="onInput"
          @compositionstart="onCompositionStart"
          @compositionend="onCompositionEnd"
        />
      </template>

      <div class="quiz-controls" v-if="!loadingQuestions && !showSummary && !routeError">
        <button
          class="quiz-hint-btn control interactive-control"
          type="button"
          :disabled="!canHint || isLocked"
          @click="showHint"
        >
          <i-material-symbols-lightbulb-outline aria-hidden="true" />
          {{ $t('quiz.hint') }}
        </button>
        <button
          class="quiz-skip-btn control interactive-control"
          type="button"
          :disabled="isLocked"
          @click="skipQuestion"
        >
          <i-material-symbols-skip-next aria-hidden="true" />
          {{ $t('quiz.skip') }}
        </button>
      </div>

      <div class="quiz-summary" v-if="showSummary && !routeError">
        <div class="quiz-summary__overview">
          <h2 ref="summaryRef" class="quiz-title page-title" tabindex="-1">
            {{ $t('quiz.complete') }}
          </h2>
          <ul v-if="isTimerMode || queryLang === 'zh_cn'" class="summary-statistics">
            <li v-if="isTimerMode">
              <i-material-symbols-timer aria-hidden="true" />
              {{ $t('quiz.summary.used_time', { time: formatTime(usedTime) }) }}
            </li>
            <template v-if="queryLang === 'zh_cn'">
              <li>
                <i-material-symbols-star aria-hidden="true" />
                {{ $t('quiz.summary.level', { level: totalLevel.toFixed(2) }) }}
              </li>
              <li>
                <i-material-symbols-stars aria-hidden="true" />
                {{ $t('quiz.summary.score', { score: totalScore.toFixed(2) }) }}
              </li>
            </template>
          </ul>
          <div class="quiz-summary-buttons">
            <button
              class="control control--primary interactive-control"
              type="button"
              @click="restartQuiz"
            >
              {{ $t('quiz.restart') }}
            </button>
            <button class="control interactive-control" type="button" @click="returnToPortal">
              {{ $t('quiz.return') }}
            </button>
          </div>
          <div class="quiz-share">
            <div class="quiz-code-container">
              <code class="quiz-code">{{ quizCode }}</code>
              <span class="quiz-code-actions">
                <button
                  class="control control--quiet interactive-control"
                  type="button"
                  :aria-label="
                    isCopied ? $t('quiz.feedback.code_copied') : $t('quiz.actions.copy_code')
                  "
                  @click="copyCode"
                >
                  <Transition name="motion-icon" mode="out-in">
                    <i-material-symbols-check v-if="isCopied" key="check" aria-hidden="true" />
                    <i-material-symbols-content-copy v-else key="copy" aria-hidden="true" />
                  </Transition>
                </button>
                <button
                  v-if="canShare"
                  class="control control--quiet interactive-control"
                  type="button"
                  :aria-label="$t('quiz.actions.share_result')"
                  @click="shareResult"
                >
                  <i-material-symbols-share aria-hidden="true" />
                </button>
              </span>
            </div>
            <p class="quiz-feedback" aria-live="polite">
              {{ isCopied ? $t('quiz.feedback.code_copied') : '' }}
            </p>
            <p v-if="actionError" role="alert" class="quiz-route-error">
              {{ actionError }}
            </p>
          </div>
        </div>
        <div
          class="quiz-summary-table-wrapper"
          role="region"
          tabindex="0"
          :aria-label="$t('quiz.summary.results_region')"
        >
          <table class="quiz-summary-table data-table">
            <colgroup>
              <col class="summary-source-column" />
              <col class="summary-translation-column" />
              <col class="summary-status-column" />
            </colgroup>
            <caption class="sr-only">
              {{
                $t('quiz.summary.caption')
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t('quiz.source') }}</th>
                <th scope="col">{{ $t('quiz.translation') }}</th>
                <th scope="col">{{ $t('quiz.summary.status') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="question in questions" :key="question.key">
                <td class="en-us" lang="en-US">{{ question.source }}</td>
                <td
                  :class="[targetLanguage.typographyClass, 'sans']"
                  :lang="targetLanguage.htmlLang"
                >
                  <span
                    v-for="(char, i) in question.translationChars"
                    :key="i"
                    class="transl character-state"
                    :class="questionResults[question.key]?.states[i] || 'empty'"
                    >{{ char }}</span
                  >
                </td>
                <td class="status-cell">
                  {{ completionLabel(questionResults[question.key]?.completion) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue'

import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import legacyQuizIdMap from '@/assets/data/id.json'
import quizIdData from '@/assets/data/quiz-id-map.json'
import ratingData from '@/assets/data/rating.json'
import { languageByCode, languageRegistry, type LanguageCode } from '@/data/languages'
import { matchCharacters, type CharacterState } from '@/domain/matching'
import {
  QUIZ_QUESTION_COUNT,
  buildEligibleQuestionPool,
  buildQuizQuestions,
  questionSegmentCount,
} from '@/domain/quiz'
import { decodeQuizCode, encodeQuizCode } from '@/domain/quiz-code'
import { parseTargetLanguage, parseTimerMode, type TimerMode } from '@/domain/route'
import { aggregateScores, calculateQuestionScore, type QuestionCompletion } from '@/domain/scoring'
import { shuffle } from '@/domain/shuffle'
import {
  createQuizTimer,
  elapsedMilliseconds,
  isTimerExpired,
  remainingSeconds,
  timerProgressPercent,
  type QuizTimer,
} from '@/domain/timer'
import { loadLanguages, type LanguageFile } from '@/services/translation-data'
import { copyText, shareContent } from '@/utils/sharing'
import { getSegmentedText } from '@/utils/text'

import CharacterSlots from './Quiz/CharacterSlots.vue'
import StateLegend from './Quiz/StateLegend.vue'

const { t } = useI18n()
const languageFiles = shallowRef<Partial<Record<LanguageCode, LanguageFile>>>({})

interface Question {
  source: string
  key: string
  translation: string
  rating?: number
  translationChars?: string[]
}

interface Box {
  char: string
  state: CharacterState
}

interface StoredQuestionResult {
  completion: QuestionCompletion
  score: number
  states: CharacterState[]
}

const route = useRoute()
const router = useRouter()

const currentIndex = ref(0)
const inputText = ref('')
const inputRef = ref<HTMLInputElement | null>(null)
const summaryRef = ref<HTMLElement | null>(null)
const showSummary = ref(false)
const shouldAnimateQuestion = ref(false)
const isComposing = ref(false)
const isLocked = ref(false)
const isCopied = ref(false)
const loadingQuestions = ref(true)
const routeError = ref<string | null>(null)
const actionError = ref<string | null>(null)
const questionResults = ref<Record<string, StoredQuestionResult>>({})
const hintsByQuestion = ref<Record<string, number[]>>({})

const onCompositionStart = () => {
  isComposing.value = true
}

const onCompositionEnd = () => {
  isComposing.value = false
  onInput()
}

const QUIZ_DURATION_SECONDS = 240
const timerMode = ref<TimerMode>('untimed')
const isTimerMode = computed(() => timerMode.value === 'timed')
const timer = ref<QuizTimer | null>(null)
const now = ref(Date.now())
let timerInterval: number | null = null

const remainingTime = computed(() => (timer.value ? remainingSeconds(timer.value, now.value) : 0))
const usedTime = computed(() =>
  timer.value
    ? Math.min(
        QUIZ_DURATION_SECONDS,
        Math.floor(elapsedMilliseconds(timer.value, now.value) / 1000),
      )
    : 0,
)
const progressScale = computed(() =>
  timer.value ? timerProgressPercent(timer.value, now.value) / 100 : 0,
)
const progressDisplay = computed(() => `${currentIndex.value + 1} / ${questions.value.length}`)

const completionLabel = (completion: QuestionCompletion | undefined) =>
  t(`quiz.completion.${completion ?? 'unanswered'}`)

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

const stopTimer = () => {
  if (timerInterval !== null) window.clearInterval(timerInterval)
  timerInterval = null
}

const startTimer = () => {
  // Timed quizzes use real elapsed time and deliberately continue while the page is hidden.
  if (!isTimerMode.value) return
  now.value = Date.now()
  timer.value = createQuizTimer(now.value, QUIZ_DURATION_SECONDS)
  timerInterval = window.setInterval(() => {
    now.value = Date.now()
    if (timer.value && isTimerExpired(timer.value, now.value)) finishTimedQuiz()
  }, 250)
}

const queryLang = ref<LanguageCode>('zh_cn')
const targetLanguage = computed(() => languageByCode[queryLang.value])
const quizCode = computed(() => route.params.code as string)
const questions = ref<Question[]>([])
const currentQuestion = computed(() => questions.value[currentIndex.value])
const boxes = computed(() => getBoxes())
const characterFeedback = computed(() => {
  if (!inputText.value && !boxes.value.some((box) => box.state.startsWith('hinted'))) return ''
  const counts: Record<CharacterState, number> = {
    empty: 0,
    correct: 0,
    present: 0,
    absent: 0,
    hinted: 0,
    'hinted-correct': 0,
  }
  for (const box of boxes.value) counts[box.state] += 1
  return t('quiz.active.character_feedback', {
    correct: counts.correct,
    present: counts.present,
    absent: counts.absent,
    hinted: counts.hinted + counts['hinted-correct'],
  })
})
const canHint = computed(
  () =>
    !showSummary.value &&
    boxes.value.filter(
      (box) => box.state !== 'correct' && box.state !== 'hinted' && box.state !== 'hinted-correct',
    ).length > 1,
)
const canShare = computed(() => typeof navigator !== 'undefined' && !!navigator.share)

const fullStars = computed(() => Math.floor(currentQuestion.value?.rating || 0))
const hasHalfStar = computed(() => (currentQuestion.value?.rating || 0) % 1 > 0)
const totalLevel = computed(() => questions.value.reduce((sum, q) => sum + (q.rating || 0), 0))
const totalScore = computed(() => aggregateScores(Object.values(questionResults.value)))

const getBoxes = (): Box[] => {
  const cq = currentQuestion.value
  if (!cq) return []
  return matchCharacters(
    cq.translation,
    inputText.value,
    new Set(hintsByQuestion.value[cq.key] ?? []),
  )
}

const onInput = () => {
  if (isComposing.value || isLocked.value) return

  const cq = currentQuestion.value
  const translation = cq ? cq.translation || '' : ''
  inputText.value = getSegmentedText(inputText.value)
    .slice(0, getSegmentedText(translation).length)
    .join('')

  if (cq && inputText.value === (cq.translation || '')) {
    handleCorrectAnswer()
  }
}

const ANSWER_FEEDBACK_DURATION_MS = 420

const handleCorrectAnswer = async () => {
  isLocked.value = true
  const cq = currentQuestion.value
  if (!cq) return
  recordCurrentResult('correct')

  await new Promise((resolve) => window.setTimeout(resolve, ANSWER_FEEDBACK_DURATION_MS))
  if (showSummary.value) {
    isLocked.value = false
    return
  }
  advanceQuestion()
  isLocked.value = false
}

const showHint = () => {
  if (isLocked.value) return
  const cq = currentQuestion.value
  if (!cq) return

  const currentBoxes = boxes.value

  const hintIndex = currentBoxes.findIndex(
    (box) => box.state !== 'correct' && box.state !== 'hinted' && box.state !== 'hinted-correct',
  )

  if (hintIndex !== -1) {
    const currentHints = hintsByQuestion.value[cq.key] ?? []
    hintsByQuestion.value = {
      ...hintsByQuestion.value,
      [cq.key]: [...currentHints, hintIndex],
    }
  }
}

const skipQuestion = async () => {
  if (isLocked.value) return
  isLocked.value = true
  recordCurrentResult('skipped')
  advanceQuestion()
  isLocked.value = false
}

const recordCurrentResult = (completion: QuestionCompletion) => {
  const question = currentQuestion.value
  if (!question) return
  const states = boxes.value.map((box) => box.state)
  const score = calculateQuestionScore({
    completion,
    hintCount: (hintsByQuestion.value[question.key] ?? []).length,
    segmentCount: questionSegmentCount(question),
  })
  questionResults.value = {
    ...questionResults.value,
    [question.key]: { completion, score: score.score, states },
  }
}

const advanceQuestion = () => {
  if (currentIndex.value >= questions.value.length - 1) {
    stopTimer()
    showSummary.value = true
    void focusSummary()
    return
  }
  shouldAnimateQuestion.value = true
  currentIndex.value += 1
  inputText.value = ''
  void nextTick(() => inputRef.value?.focus())
}

const finishTimedQuiz = () => {
  if (showSummary.value) return
  for (let index = currentIndex.value; index < questions.value.length; index += 1) {
    const question = questions.value[index] as Question
    if (questionResults.value[question.key]) continue
    const states = index === currentIndex.value ? boxes.value.map((box) => box.state) : []
    const score = calculateQuestionScore({
      completion: 'timed-out',
      hintCount: (hintsByQuestion.value[question.key] ?? []).length,
      segmentCount: questionSegmentCount(question),
    })
    questionResults.value = {
      ...questionResults.value,
      [question.key]: { completion: 'timed-out', score: score.score, states },
    }
  }
  stopTimer()
  showSummary.value = true
  void focusSummary()
}

async function focusSummary() {
  await nextTick()
  summaryRef.value?.focus()
  summaryRef.value?.scrollIntoView({ block: 'start' })
}

const copyCode = async () => {
  const result = await copyText(quizCode.value)
  if (!result.ok) {
    actionError.value = t('quiz.errors.copy_failure')
    return
  }
  actionError.value = null
  isCopied.value = true
  setTimeout(() => {
    isCopied.value = false
  }, 2000)
}

const shareResult = async () => {
  const result = await shareContent({
    title: t('quiz.title'),
    text: t('quiz.description'),
    url: window.location.href,
  })
  if (!result.ok) {
    actionError.value = t('quiz.errors.share_failure')
  }
}

const restartQuiz = () => {
  const eligible = buildEligibleQuestionPool(
    queryLang.value,
    languageFiles.value as Record<LanguageCode, LanguageFile>,
    quizIdData.ids,
  )
  const code = encodeQuizCode(
    shuffle(eligible.map((question) => question.key)).slice(0, QUIZ_QUESTION_COUNT),
    quizIdData.ids,
  )
  if (!code.ok) {
    actionError.value = t('quiz.errors.replacement_failure')
    return
  }
  router.push({
    name: 'quiz-code',
    params: { code: code.value },
    query: { l: queryLang.value, t: isTimerMode.value ? '1' : '0' },
  })
}

const returnToPortal = () => {
  router.push('/quiz')
}

const resetQuizState = () => {
  stopTimer()
  currentIndex.value = 0
  inputText.value = ''
  showSummary.value = false
  isComposing.value = false
  isLocked.value = false
  isCopied.value = false
  actionError.value = null
  questionResults.value = {}
  hintsByQuestion.value = {}
  timer.value = null
  shouldAnimateQuestion.value = false
}

const loadQuestions = async () => {
  resetQuizState()
  loadingQuestions.value = true
  routeError.value = null
  const decoded = decodeQuizCode(quizCode.value, quizIdData.ids, legacyQuizIdMap)
  if (!decoded.ok) {
    routeError.value = t('quiz.errors.invalid_route_code')
    questions.value = []
    loadingQuestions.value = false
    return
  }
  const quizLanguages = languageRegistry
    .filter((language) => language.quiz.enabled)
    .map((language) => language.code)
  const language = parseTargetLanguage(route.query.l, quizLanguages, 'zh_cn')
  const timerResult = parseTimerMode(route.query.t)
  if (!language.ok || !timerResult.ok) {
    routeError.value = t('quiz.errors.invalid_route_options')
    questions.value = []
    loadingQuestions.value = false
    return
  }
  queryLang.value = language.value
  timerMode.value = timerResult.value
  try {
    languageFiles.value = {
      ...languageFiles.value,
      ...(await loadLanguages(['en_us', queryLang.value])),
    }
  } catch {
    routeError.value = t('quiz.errors.load_failure')
    questions.value = []
    loadingQuestions.value = false
    return
  }
  const selected = buildQuizQuestions(
    decoded.value.keys,
    queryLang.value,
    languageFiles.value as Record<LanguageCode, LanguageFile>,
    quizIdData.ids,
  )
  if (!selected.ok) {
    routeError.value = t('quiz.errors.insufficient_route_questions', {
      minimum: QUIZ_QUESTION_COUNT,
    })
    questions.value = []
    loadingQuestions.value = false
    return
  }
  questions.value = shuffle(selected.value).map((question) => ({
    ...question,
    rating:
      queryLang.value === 'zh_cn' ? ratingData[question.key as keyof typeof ratingData] : undefined,
    translationChars: getSegmentedText(question.translation),
  }))
  loadingQuestions.value = false
  startTimer()
}

watch(
  () => [route.params.code, route.query.l, route.query.t],
  () => void loadQuestions(),
  { immediate: true },
)

onUnmounted(() => {
  stopTimer()
})
</script>

<style scoped>
.translation-quiz-sub {
  min-height: calc(100dvh - var(--app-bar-height));
}

.progress-bar {
  position: sticky;
  z-index: 45;
  top: var(--app-bar-height);
  height: 3px;
  background: var(--border);
}

.progress-fill {
  height: 100%;
  background: var(--accent);
  transform-origin: left;
  transition: transform 250ms linear;
}

.quiz-container {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: var(--space-4);
  min-height: calc(100dvh - var(--app-bar-height) - 3px);
  padding-block: clamp(1.5rem, 5vh, 3.5rem) max(3rem, env(keyboard-inset-height, 0px));
}

.quiz-container--summary {
  align-content: start;
  padding-block: var(--space-8) var(--space-12);
}

.quiz-loading,
.quiz-route-error {
  margin: 0;
  color: var(--text-secondary);
}

.quiz-route-error {
  max-width: 42rem;
  color: var(--error);
  font-weight: 600;
}

.quiz-info,
.quiz-question-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: var(--space-5);
  width: 100%;
  max-width: 64rem;
  text-align: center;
}

.quiz-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-5);
  font-variant-numeric: tabular-nums;
}

.quiz-progress {
  color: var(--text-secondary);
  font-weight: 600;
}

.timer {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--warning);
  font-weight: 700;
}

.info {
  display: grid;
  justify-items: center;
  gap: var(--space-2);
  width: 100%;
}

.source {
  max-width: 100%;
  margin: 0;
  font: 700 clamp(2rem, 6vw, 4.25rem)/1.08 var(--serif-font);
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}

.key {
  max-width: 100%;
  margin: 0;
  color: var(--muted);
  font: clamp(0.8rem, 2vw, 1.05rem) var(--monospace-font);
  overflow-wrap: anywhere;
}

.rating {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.rating-stars {
  display: inline-flex;
  color: var(--warning);
}

.question-legend {
  justify-content: center;
  font-size: 0.8rem;
}

.quiz-input,
.quiz-controls {
  width: min(100%, 42rem);
}

.quiz-input {
  min-height: 3.5rem;
  padding: 0.65rem 1rem;
  font-size: clamp(1.05rem, 2.5vw, 1.35rem);
  text-align: center;
  scroll-margin-bottom: 40dvh;
}

.quiz-controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.quiz-controls button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  font-weight: 600;
}

.quiz-summary {
  display: grid;
  grid-template-columns: minmax(17rem, 25rem) minmax(0, 1fr);
  align-items: start;
  gap: clamp(var(--space-6), 4vw, 4.5rem);
  width: 100%;
}

.quiz-summary__overview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-5);
}

.quiz-title {
  scroll-margin-top: calc(var(--app-bar-height) + var(--space-6));
}

.summary-statistics {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  color: var(--text-secondary);
  font-size: 1.05rem;
  font-variant-numeric: tabular-nums;
  list-style: none;
}

.summary-statistics li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.summary-statistics svg {
  color: var(--accent);
}

.quiz-summary-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.quiz-summary-buttons button {
  padding-inline: var(--space-4);
  font-weight: 600;
}

.quiz-code-container {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: var(--space-2);
}

.quiz-code {
  min-width: 0;
  padding-top: 0.7rem;
  color: var(--text-secondary);
  font: 0.8rem/1.5 var(--monospace-font);
  overflow-wrap: anywhere;
}

.quiz-code-actions {
  display: flex;
}

.quiz-code-actions button {
  display: grid;
  width: var(--control-height);
  place-items: center;
}

.quiz-feedback {
  min-height: 1.5rem;
  margin: 0;
  color: var(--success);
  font-size: 0.9rem;
}

.quiz-summary-table-wrapper {
  position: relative;
  overflow-x: auto;
  border-bottom: 1px solid var(--border);
}

.summary-source-column {
  width: 38%;
}

.summary-translation-column {
  width: 42%;
}

.summary-status-column {
  width: 20%;
}

.transl {
  display: inline-block;
  min-width: 1.3em;
  margin: 1px;
  padding: 0.08rem 0.16rem;
  text-align: center;
}

.transl.empty {
  background: transparent;
}

.quiz-summary-table td {
  vertical-align: baseline;
}

.quiz-summary-table th {
  font: 700 1.05rem/1.4 var(--title-font);
}

.quiz-summary-table :is(th, td) {
  padding-block: clamp(0.65rem, 1.3dvh, 1.1rem);
}

.status-cell {
  font-weight: 600;
}

@media (max-width: 1000px) {
  .quiz-summary {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 800px) {
  .quiz-container {
    min-height: calc(100dvh - var(--app-bar-height) - 70px);
    padding-block: var(--space-5) max(6rem, env(keyboard-inset-height, 0px));
    align-content: start;
  }

  .quiz-container--summary {
    padding-bottom: var(--space-8);
  }

  .source {
    font-size: clamp(1.8rem, 9vw, 2.8rem);
  }

  .quiz-summary-table :is(th, td) {
    padding: 0.55rem 0.5rem;
    font-size: 0.9rem;
  }

  .quiz-summary-table .status-cell {
    padding-inline: 0.3rem;
    font-size: 0.82rem;
  }
}

@media (max-height: 500px) and (orientation: landscape) {
  .quiz-container {
    min-height: auto;
    padding-block: var(--space-4);
    align-content: start;
  }

  .source {
    font-size: 2rem;
  }
}
</style>
