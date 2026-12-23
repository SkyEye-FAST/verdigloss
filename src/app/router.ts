import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import { withViewTransition } from '@/utils/view-transition'

declare module 'vue-router' {
  interface RouteMeta {
    titleKey?: string
    fallbackTitle: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'query',
    component: () => import('@/components/TranslationQuery.vue'),
    meta: { titleKey: 'query.title', fallbackTitle: 'Translation query' },
  },
  {
    path: '/bedrock',
    name: 'bedrock',
    component: () => import('@/components/TranslationQuery.vue'),
    props: { edition: 'bedrock' },
    meta: { titleKey: 'bedrock.title', fallbackTitle: 'Bedrock Edition translations' },
  },
  {
    path: '/table',
    name: 'table',
    component: () => import('@/components/TranslationTable.vue'),
    meta: { titleKey: 'table.title', fallbackTitle: 'Translation table' },
  },
  {
    path: '/table/color',
    name: 'colors',
    component: () => import('@/components/Extra/ColorTable.vue'),
    meta: { titleKey: 'table.colors.title', fallbackTitle: 'Color table' },
  },
  {
    path: '/quiz',
    name: 'quiz',
    component: () => import('@/components/TranslationQuiz.vue'),
    meta: { titleKey: 'quiz.title', fallbackTitle: 'Translation quiz' },
  },
  {
    path: '/quiz/:code',
    name: 'quiz-code',
    component: () => import('@/components/TranslationQuizSub.vue'),
    meta: { titleKey: 'quiz.title', fallbackTitle: 'Translation quiz' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/components/NotFoundPage.vue'),
    meta: { titleKey: 'not_found.title', fallbackTitle: 'Page not found' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

let showNewPage = () => {}
router.beforeResolve((to, from) => {
  // Nothing is on screen before the first page.
  if (!from.name || to.name === from.name) return
  return new Promise<void>((proceed) => {
    withViewTransition(() => {
      proceed()
      return new Promise<void>((shown) => {
        showNewPage = shown
      })
    })
  })
})
router.afterEach(() => showNewPage())
