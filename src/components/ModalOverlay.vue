<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { X } from '@lucide/vue'

const emit = defineEmits<{
  close: []
}>()

const modal = ref<HTMLElement | null>(null)
const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`
let returnFocus: HTMLElement | null = null

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

function handleKeydown(e: KeyboardEvent) {
  // Only the topmost modal reacts.
  const all = document.querySelectorAll('.modal')
  if (all[all.length - 1] !== modal.value) return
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
  // Hand focus back only to keyboard users; after a mouse click, a focused header
  // button would swallow the next Enter meant for the game.
  const active = document.activeElement
  returnFocus = active instanceof HTMLElement && active.matches(':focus-visible') ? active : null
  const heading = modal.value?.querySelector('h2')
  if (heading && !heading.id) heading.id = titleId
  modal.value?.setAttribute('aria-labelledby', heading?.id ?? '')
  modal.value?.focus({ preventScroll: true })
  window.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
})
</script>

<template>
  <Teleport to="body">
    <div class="overlay" @click.self="emit('close')">
      <div ref="modal" class="modal" role="dialog" aria-modal="true" tabindex="-1">
        <button v-blur-on-click class="close-btn" @click="emit('close')" aria-label="Fechar">
          <X :size="20" />
        </button>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: var(--color-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal {
  background: var(--color-modal-bg);
  color: var(--color-text);
  border-radius: 8px;
  padding: 24px;
  max-width: 400px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
  position: relative;
  outline: none;
}

.close-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  background: none;
  color: var(--color-text);
  padding: 8px;
  display: flex;
  border-radius: 4px;
}
</style>
