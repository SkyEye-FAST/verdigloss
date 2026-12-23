<template>
  <div class="page-content">
    <header class="page-band">
      <div class="page-frame">
        <div class="page-heading">
          <h1 class="page-title">{{ $t('table.colors.title') }}</h1>
          <TableSectionNav />
          <p class="page-meta">
            {{ $t('table.colors.updated', { date: colorDataset.updatedAt }) }}
          </p>
        </div>
        <fieldset class="color-variants">
          <legend>{{ $t('table.colors.variants') }}</legend>
          <label>
            <input type="checkbox" v-model="showKoreanMixed" />
            {{ $t('table.colors.show_korean_mixed') }}
          </label>
          <label>
            <input type="checkbox" v-model="showChuNom" />
            {{ $t('table.colors.show_chu_nom') }}
          </label>
        </fieldset>
      </div>
    </header>
    <div
      v-if="!isCompactLayout"
      class="table-wrapper page-frame"
      role="region"
      tabindex="0"
      :aria-label="$t('table.colors.region')"
    >
      <table class="data-table" :style="{ minWidth: `${13 + colorLanguages.length * 8.5}rem` }">
        <caption class="sr-only">
          {{
            $t('table.colors.caption')
          }}
        </caption>
        <colgroup>
          <col class="key-column-track" />
          <col v-for="language in colorLanguages" :key="language.code" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" class="key-column">
              {{ $t('table.colors.color_id') }}
            </th>
            <th v-for="language in colorLanguages" :key="language.code" scope="col">
              <code aria-hidden="true">{{ language.code }}</code>
              <span class="sr-only" :lang="language.htmlLang">{{ language.gameName }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="color in colorDataset.colors" :key="color.key">
            <th scope="row" class="key-column">
              <div class="key-cell-content">
                <ColorIcon
                  :src="color.icon"
                  :alt="$t('table.colors.dye_icon_legacy', { color: color.key })"
                />
                <ColorIcon
                  :src="color.iconNew"
                  :alt="$t('table.colors.dye_icon_current', { color: color.key })"
                />
                <ColorPreview :color="color.hex" />
                <ColorPreview :color="color.textHex" />
                {{ color.key }}
              </div>
            </th>
            <td
              v-for="language in colorLanguages"
              :key="language.code"
              :class="language.typographyClass"
              :lang="language.htmlLang"
            >
              {{ translationFor(color, language.code) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ol
      v-else
      class="color-card-list entry-list page-frame"
      :aria-label="$t('table.colors.caption')"
    >
      <li v-for="(color, colorIndex) in colorDataset.colors" :key="color.key">
        <article :aria-labelledby="`color-key-${colorIndex}`">
          <header class="entry-list__head">
            <div class="color-card-visuals">
              <ColorIcon
                :src="color.icon"
                :alt="$t('table.colors.dye_icon_legacy', { color: color.key })"
              />
              <ColorIcon
                :src="color.iconNew"
                :alt="$t('table.colors.dye_icon_current', { color: color.key })"
              />
              <ColorPreview :color="color.hex" />
              <ColorPreview :color="color.textHex" />
            </div>
            <h2 :id="`color-key-${colorIndex}`">{{ color.key }}</h2>
          </header>
          <dl>
            <div v-for="language in colorLanguages" :key="language.code">
              <dt>
                <span :class="language.typographyClass" :lang="language.htmlLang">{{
                  language.gameName
                }}</span>
                <code>{{ language.code }}</code>
              </dt>
              <dd :class="language.typographyClass" :lang="language.htmlLang">
                {{ translationFor(color, language.code) }}
              </dd>
            </div>
          </dl>
        </article>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { ref } from 'vue'

import { languageByCode } from '@/data/languages'
import { colorDataset } from '@/features/colors/color-data'

import ColorIcon from './ColorTable/ColorIcon.vue'
import ColorPreview from './ColorTable/ColorPreview.vue'
import TableSectionNav from '../Table/TableSectionNav.vue'

const isCompactLayout = useMediaQuery('(max-width: 800px)')

const showKoreanMixed = ref(true)
const showChuNom = ref(true)
type ColorRow = (typeof colorDataset.colors)[number]
type ColorLanguageCode = keyof ColorRow['translations']
const languageCodes: ColorLanguageCode[] = [
  'en_us',
  'zh_cn',
  'zh_hk',
  'zh_tw',
  'lzh',
  'ja_jp',
  'ko_kr',
  'vi_vn',
]
const colorLanguages = languageCodes.map((code) => languageByCode[code])

function translationFor(color: ColorRow, language: ColorLanguageCode) {
  if (language === 'ko_kr') {
    return `${color.korean.label}${showKoreanMixed.value ? ` ${color.korean.annotation}` : ''}`
  }
  if (language === 'vi_vn') {
    return `${color.chuNom.label}${showChuNom.value ? ` ${color.chuNom.annotation}` : ''}`
  }
  return color.translations[language] || ''
}
</script>

<style scoped>
.page-content {
  padding-bottom: var(--space-8);
}

.color-variants {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--space-6);
  min-width: 0;
  margin: 0;
  padding: 0 0 var(--space-3);
  border: 0;
  color: var(--text-secondary);
  font-size: 0.9rem;
}

/* A floated legend joins the flex row, so the group label sits inline with its options. */
.color-variants legend {
  float: left;
  padding: 0;
  font-weight: 600;
}

.color-variants label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-height);
}

.color-variants input {
  width: 1.1rem;
  height: 1.1rem;
  accent-color: var(--accent);
}

.table-wrapper {
  position: relative;
  margin-top: var(--space-6);
  overflow-x: auto;
  overscroll-behavior-inline: contain;
  border-bottom: 1px solid var(--border);
}

.table-wrapper table {
  font-size: 0.95rem;
}

.table-wrapper .key-column-track {
  width: 14rem;
}

.table-wrapper :is(th, td) {
  vertical-align: middle;
}

.table-wrapper thead th {
  font-size: 0.85rem;
}

.key-cell-content {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font: 0.8rem var(--monospace-font);
}

.color-card-list {
  margin-top: var(--space-4);
}

.color-card-list .entry-list__head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.color-card-visuals {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
</style>
