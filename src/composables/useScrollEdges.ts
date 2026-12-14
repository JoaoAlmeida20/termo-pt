import { onMounted, onUnmounted, ref, type Ref } from 'vue'

/**
 * Which ends of a scroll box have more content past them. Pair it with the
 * `.scroll-edges` class (animations.css), which fades those edges out instead of
 * showing a scrollbar. `content` is watched for size changes (e.g. text loading in).
 */
export function useScrollEdges(box: Ref<HTMLElement | null>, content: Ref<HTMLElement | null>) {
  const moreAbove = ref(false)
  const moreBelow = ref(false)

  function update() {
    const el = box.value
    if (!el) return
    // 1px of slack: fractional scroll positions never quite reach the end.
    moreAbove.value = el.scrollTop > 1
    moreBelow.value = el.scrollTop + el.clientHeight < el.scrollHeight - 1
  }

  let observer: ResizeObserver | null = null
  onMounted(() => {
    box.value?.addEventListener('scroll', update, { passive: true })
    observer = new ResizeObserver(update)
    if (box.value) observer.observe(box.value)
    if (content.value) observer.observe(content.value)
    update()
  })
  onUnmounted(() => {
    box.value?.removeEventListener('scroll', update)
    observer?.disconnect()
  })

  return { moreAbove, moreBelow }
}
