import { nextTick } from 'vue'

/**
 * Shows the change that `update` makes to the page as one movement, following the rules in
 * motion.css. It appears at once in browsers without view transitions and with reduced motion.
 */
export function withViewTransition(update: () => unknown) {
  if (
    !document.startViewTransition ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    void update()
    return
  }
  const { ready } = document.startViewTransition(async () => {
    await update()
    await nextTick()
  })
  // Rejects when the browser skips the movement, as in a hidden tab. The update still happens.
  ready.catch(() => {})
}
