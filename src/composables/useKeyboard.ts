import { onMounted, onUnmounted } from 'vue'

/**
 * Physical keys that should go to the game. Skipped while typing in a field,
 * while a modal (or full-screen page) is open, and for Enter/Space on a focused
 * control, which already activates that control.
 */
export function isGameKeyEvent(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  const target = e.target instanceof Element ? e.target : null
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return false
  if (document.querySelector('[aria-modal="true"]')) return false
  if ((e.key === 'Enter' || e.key === ' ') && target?.closest('button, a, [role="menuitem"]')) return false
  return true
}

export function useKeyboard(handlers: {
  onLetter: (letter: string) => void
  onEnter: () => void
  onBackspace: () => void
  onArrowLeft?: () => void
  onArrowRight?: () => void
}) {
  function handleKeydown(e: KeyboardEvent) {
    if (!isGameKeyEvent(e)) return
    if (e.key === 'Enter') {
      handlers.onEnter()
      return
    }
    if (e.key === 'Backspace') {
      handlers.onBackspace()
      return
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      handlers.onArrowLeft?.()
      return
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      handlers.onArrowRight?.()
      return
    }
    if (/^[a-z]$/i.test(e.key)) {
      handlers.onLetter(e.key.toLowerCase())
    }
  }

  onMounted(() => window.addEventListener('keydown', handleKeydown))
  onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
}
