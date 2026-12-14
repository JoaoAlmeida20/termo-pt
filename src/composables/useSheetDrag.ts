import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue'

/** Pulled down further than this (or flicked), the sheet closes. */
const CLOSE_FRACTION = 0.25
const CLOSE_MAX_PX = 140
const FLICK_PX_PER_MS = 0.6
/** Movement before a touch counts as a drag (or as a scroll). */
const SLOP_PX = 6
const SETTLE_MS = 200

/**
 * Drag-down-to-close for a bottom sheet. Drags start from the handle, or from
 * anywhere on the sheet while its content is scrolled to the top (so pulling
 * down at the top closes it, and scrolling works as usual otherwise).
 * Only active while `enabled()` is true (the sheet layout applies).
 */
export function useSheetDrag(opts: {
  sheet: Ref<HTMLElement | null>
  scroller: Ref<HTMLElement | null>
  handle: Ref<HTMLElement | null>
  enabled: () => boolean
  onClose: () => void
}) {
  const offset = ref(0)
  const dragging = ref(false)
  const closing = ref(false)
  /** Springing back after a short drag (keeps the transition on until it lands). */
  const settling = ref(false)

  let startY = 0
  let lastY = 0
  let lastT = 0
  let velocity = 0
  let mode: 'idle' | 'undecided' | 'drag' | 'scroll' = 'idle'

  function begin(y: number, fromHandle: boolean) {
    if (closing.value || !opts.enabled()) return
    startY = lastY = y
    lastT = performance.now()
    velocity = 0
    mode = fromHandle ? 'drag' : 'undecided'
    dragging.value = fromHandle
  }

  /** Returns true when the move belongs to the drag (the caller then stops scrolling). */
  function move(y: number): boolean {
    if (mode === 'idle' || mode === 'scroll') return false
    const dy = y - startY
    if (mode === 'undecided') {
      if (Math.abs(dy) < SLOP_PX) return false
      const atTop = (opts.scroller.value?.scrollTop ?? 0) <= 0
      mode = dy > 0 && atTop ? 'drag' : 'scroll'
      if (mode === 'scroll') return false
      dragging.value = true
      startY = y // no jump by the slop
    }
    const now = performance.now()
    velocity = (y - lastY) / Math.max(1, now - lastT)
    lastY = y
    lastT = now
    offset.value = Math.max(0, y - startY)
    return true
  }

  function end() {
    if (mode !== 'drag') {
      mode = 'idle'
      return
    }
    mode = 'idle'
    dragging.value = false
    const height = opts.sheet.value?.offsetHeight ?? 400
    if (offset.value > Math.min(CLOSE_MAX_PX, height * CLOSE_FRACTION) || velocity > FLICK_PX_PER_MS) {
      closing.value = true
      offset.value = height
      setTimeout(opts.onClose, SETTLE_MS)
    } else {
      settling.value = true
      offset.value = 0
      setTimeout(() => (settling.value = false), SETTLE_MS)
    }
  }

  // Touch: listened on the whole sheet, with a non-passive move so a drag can stop the scroll.
  function onTouchStart(e: TouchEvent) {
    if (e.touches.length !== 1) return
    const fromHandle = !!opts.handle.value?.contains(e.target as Node)
    begin(e.touches[0].clientY, fromHandle)
  }
  function onTouchMove(e: TouchEvent) {
    if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault()
  }

  // Mouse (narrow desktop windows): from the handle only.
  function onHandlePointerDown(e: PointerEvent) {
    if (e.pointerType === 'touch' || e.button !== 0) return
    begin(e.clientY, true)
    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerUp, { once: true })
  }
  function onWindowPointerMove(e: PointerEvent) {
    move(e.clientY)
  }
  function onWindowPointerUp() {
    window.removeEventListener('pointermove', onWindowPointerMove)
    end()
  }

  onMounted(() => {
    const el = opts.sheet.value
    if (!el) return
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
  })
  onUnmounted(() => {
    const el = opts.sheet.value
    el?.removeEventListener('touchstart', onTouchStart)
    el?.removeEventListener('touchmove', onTouchMove)
    el?.removeEventListener('touchend', end)
    el?.removeEventListener('touchcancel', end)
    window.removeEventListener('pointermove', onWindowPointerMove)
  })

  /** Inline styles for the sheet, and how much of the backdrop to show (1 = all). */
  const sheetStyle = computed(() =>
    offset.value || dragging.value || closing.value || settling.value
      ? {
          transform: `translateY(${offset.value}px)`,
          transition: dragging.value ? 'none' : `transform ${SETTLE_MS}ms ease-out`,
        }
      : {},
  )
  const backdrop = computed(() => {
    const height = opts.sheet.value?.offsetHeight || 1
    return Math.max(0, 1 - offset.value / height)
  })

  return { sheetStyle, backdrop, dragging, onHandlePointerDown }
}
