import { onMounted, onUpdated, onUnmounted, type Ref } from 'vue'

/**
 * Shrinks `text` (via its `--fit` CSS variable, a 0..1 scale for its font size) just
 * enough for everything in `row` to fit the row's width. Re-measures when the row
 * resizes, after any re-render, and once the web font has loaded.
 */
export function useFitText(row: Ref<HTMLElement | null>, text: Ref<HTMLElement | null>) {
  function fit() {
    const r = row.value
    const t = text.value
    if (!r || !t) return
    t.style.setProperty('--fit', '1')
    const gap = parseFloat(getComputedStyle(r).columnGap) || 0
    const kids = Array.from(r.children) as HTMLElement[]
    const used = kids.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0) + gap * Math.max(0, kids.length - 1)
    const over = used - r.clientWidth
    if (over <= 0) return
    const width = t.getBoundingClientRect().width
    t.style.setProperty('--fit', String(Math.max(0.3, (width - over - 1) / width)))
  }

  let observer: ResizeObserver | null = null
  onMounted(() => {
    fit()
    document.fonts?.ready.then(fit)
    if (row.value && typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(fit)
      observer.observe(row.value)
    }
  })
  onUpdated(fit)
  onUnmounted(() => observer?.disconnect())
}
