<template>
  <nav class="table-section-nav" :aria-label="$t('table.sections.label')">
    <router-link class="section-link interactive-control" to="/table">{{
      $t('table.sections.standard')
    }}</router-link>
    <router-link class="section-link interactive-control" to="/table/color">{{
      $t('table.sections.colors')
    }}</router-link>
  </nav>
</template>

<style scoped>
.table-section-nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-5);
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
