<template>
  <SectionNav
    class="table-section-nav"
    :label="$t('table.sections.label')"
    :links="[
      { to: '/table', label: $t('table.sections.standard') },
      { to: '/table/color', label: $t('table.sections.colors') },
    ]"
  />
</template>

<script setup lang="ts">
import SectionNav from '../SectionNav.vue'
</script>
