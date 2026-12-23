<template>
  <nav class="section-nav" :aria-label="label">
    <router-link
      v-for="link in links"
      :key="link.to"
      class="section-link interactive-control"
      :to="link.to"
      >{{ link.label }}</router-link
    >
  </nav>
</template>

<script setup lang="ts">
defineProps<{ label: string; links: readonly { to: string; label: string }[] }>()
</script>

<style scoped>
.section-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--space-5);
}

.section-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.25rem;
  border-bottom: 2px solid transparent;
  color: var(--text-secondary);
  font-weight: 600;
  text-decoration: none;
}

.section-link:hover {
  color: var(--accent-strong);
}

.section-link.router-link-exact-active {
  border-bottom-color: var(--accent);
  color: var(--accent-strong);
}
</style>
