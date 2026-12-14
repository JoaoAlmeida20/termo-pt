<script lang="ts">
/** Open modals, in opening order. The topmost (highest priority, then latest) handles keys. */
const stack: { id: symbol; priority: number }[] = []

function topmost(): symbol | undefined {
  let top: (typeof stack)[number] | undefined
  for (const m of stack) if (!top || m.priority >= top.priority) top = m
  return top?.id
}
</script>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { X } from '@lucide/vue'
import { useScrollEdges } from '../composables/useScrollEdges'
import { useSheetDrag } from '../composables/useSheetDrag'

const props = withDefaults(defineProps<{
  /** Drawn above lower-priority modals, whatever the order they opened in. */
  priority?: number
  /** On phones, slides up from the bottom edge instead of sitting in the middle. */
  sheet?: boolean
}>(), { priority: 0, sheet: false })

const emit = defineEmits<{
  close: []
}>()

const id = Symbol('modal')

const modal = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const handle = ref<HTMLElement | null>(null)

const { moreAbove, moreBelow } = useScrollEdges(body, content)

/** Must match the sheet breakpoint in the styles below. */
const SHEET_MEDIA = '(max-width: 500px)'
const drag = useSheetDrag({
  sheet: modal,
  scroller: body,
  handle,
  enabled: () => props.sheet && matchMedia(SHEET_MEDIA).matches,
  onClose: () => emit('close'),
})
const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`
let returnFocus: HTMLElement | null = null

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

function handleKeydown(e: KeyboardEvent) {
  // Only the topmost modal reacts.
  if (topmost() !== id) return
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
    return
  }
  if (e.key !== 'Tab' || !modal.value) return
  const items = Array.from(modal.value.querySelectorAll<HTMLElement>(FOCUSABLE))
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (e.shiftKey && (active === first || !modal.value.contains(active))) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && (active === last || !modal.value.contains(active))) {
    e.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  stack.push({ id, priority: props.priority })
  // Hand focus back only to keyboard users; after a mouse click, a focused header
  // button would swallow the next Enter meant for the game.
  const active = document.activeElement
  returnFocus = active instanceof HTMLElement && active.matches(':focus-visible') ? active : null
  const heading = modal.value?.querySelector('h2')
  if (heading && !heading.id) heading.id = titleId
  modal.value?.setAttribute('aria-labelledby', heading?.id ?? '')
  // The scroll area takes focus, so arrow keys and Page Down scroll a long modal.
  body.value?.focus({ preventScroll: true })
  window.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => {
  stack.splice(stack.findIndex((m) => m.id === id), 1)
  window.removeEventListener('keydown', handleKeydown)
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
})
</script>

<template>
  <Teleport to="body">
    <div
      class="overlay"
      :class="{ 'overlay--sheet': sheet }"
      :style="{ zIndex: 100 + priority, '--backdrop': drag.backdrop.value }"
      @click.self="emit('close')"
    >
      <div ref="modal" class="modal" role="dialog" aria-modal="true" :style="drag.sheetStyle.value">
        <div v-if="sheet" ref="handle" class="sheet-handle" aria-hidden="true" @pointerdown="drag.onHandlePointerDown" />
        <button v-blur-on-click class="close-btn" @click="emit('close')" aria-label="Fechar">
          <X :size="20" />
        </button>
        <!-- Scrolls without a scrollbar; an edge with more past it fades out instead. -->
        <div
          ref="body"
          class="modal-body scroll-edges"
          :class="{ 'scroll-edges--above': moreAbove, 'scroll-edges--below': moreBelow }"
          tabindex="-1"
        >
          <div ref="content">
            <slot />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Its own layer, so a sheet being dragged away can fade it. */
.overlay::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--color-overlay);
  opacity: var(--backdrop, 1);
  pointer-events: none;
}

.modal {
  position: relative;
  display: flex;
  flex-direction: column;
  background: var(--color-modal-bg);
  color: var(--color-text);
  border-radius: 8px;
  max-width: 400px;
  width: 90%;
  max-height: 90vh;
  outline: none;
}

.modal-body {
  padding: 24px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
}

.close-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  background: none;
  color: var(--color-text);
  padding: 8px;
  display: flex;
  border-radius: 4px;
}

.sheet-handle {
  display: none;
}

.overlay--sheet::before {
  animation: overlay-in 0.16s ease-out;
}

.overlay--sheet .modal {
  animation: modal-in 0.18s ease-out;
}

@media (max-width: 500px) {
  .overlay--sheet {
    align-items: flex-end;
  }

  .overlay--sheet .modal {
    width: 100%;
    max-width: none;
    max-height: 85dvh;
    border-radius: 16px 16px 0 0;
    animation: sheet-in 0.22s cubic-bezier(0.2, 0.8, 0.3, 1);
  }

  .overlay--sheet .modal-body {
    padding-top: 28px;
    padding-bottom: calc(28px + env(safe-area-inset-bottom));
  }

  /* A wide strip along the top edge to grab; the bar is drawn in its middle. */
  .overlay--sheet .sheet-handle {
    display: block;
    position: absolute;
    top: 0;
    left: 0;
    right: 56px;
    height: 28px;
    z-index: 1;
    cursor: grab;
    touch-action: none;
  }

  .overlay--sheet .sheet-handle::after {
    content: '';
    position: absolute;
    top: 8px;
    left: calc(50% + 28px);
    width: 40px;
    height: 4px;
    margin-left: -20px;
    border-radius: 2px;
    background: var(--color-tile-border);
    opacity: 0.6;
  }
}

@keyframes overlay-in {
  from { opacity: 0; }
}

@keyframes modal-in {
  from { opacity: 0; transform: scale(0.95); }
}

@keyframes sheet-in {
  from { transform: translateY(100%); }
}

@media (prefers-reduced-motion: reduce) {
  .overlay--sheet::before,
  .overlay--sheet .modal {
    animation: none;
  }
}
</style>
