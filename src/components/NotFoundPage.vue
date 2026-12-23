<template>
  <section
    class="page-frame grid min-h-[calc(100dvh-var(--app-bar-height)-5rem)] content-center justify-items-center gap-4 py-12 text-center"
    aria-labelledby="not-found-title"
  >
    <h1 id="not-found-title" class="page-title text-[clamp(2.25rem,4vw,4rem)]">
      {{ $t('not_found.heading') }}
    </h1>
    <p class="text-lg text-content-secondary">{{ $t('not_found.description') }}</p>
    <router-link
      class="control control--primary interactive-control mt-2 inline-flex items-center px-4 no-underline"
      to="/"
      >{{ $t('not_found.return_home') }}</router-link
    >
  </section>
</template>
