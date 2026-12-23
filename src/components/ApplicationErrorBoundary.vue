<template>
  <slot v-if="!error" :key="revision" />
  <main
    v-else
    class="grid min-h-[calc(100dvh-var(--app-bar-height))] content-center justify-items-center gap-4 mx-auto w-[min(100%-2rem,42rem)] text-center text-content"
    aria-labelledby="application-error-title"
  >
    <h1 id="application-error-title" class="page-title" ref="errorHeading" tabindex="-1">
      {{ $t('error_boundary.title') }}
    </h1>
    <p role="alert">{{ $t('error_boundary.description') }}</p>
    <div class="flex flex-wrap justify-center gap-3">
      <button class="control control--primary px-4" type="button" @click="retry">
        {{ $t('error_boundary.retry') }}
      </button>
      <router-link
        class="control inline-flex items-center px-4 no-underline"
        to="/"
        @click="retry"
        >{{ $t('error_boundary.return_to_query') }}</router-link
      >
    </div>
  </main>
</template>

<script setup lang="ts">
import { nextTick, onErrorCaptured, ref } from 'vue'

const error = ref<unknown>(null)
const errorHeading = ref<HTMLElement | null>(null)
const revision = ref(0)

onErrorCaptured((cause) => {
  error.value = cause
  void nextTick(() => errorHeading.value?.focus())
  return false
})

function retry() {
  error.value = null
  revision.value += 1
  void nextTick(() => document.getElementById('main-content')?.focus())
}
</script>
