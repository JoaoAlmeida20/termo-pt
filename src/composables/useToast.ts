import { ref } from 'vue'

export interface ToastItem {
  id: number
  text: string
}

const toasts = ref<ToastItem[]>([])
let nextId = 0

/** Short app-wide message under the header. Identical messages don't stack. */
export function toast(text: string, ms = 1500) {
  toasts.value = toasts.value.filter((t) => t.text !== text)
  const id = ++nextId
  toasts.value = [{ id, text }, ...toasts.value].slice(0, 3)
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), ms)
}

export function useToasts() {
  return toasts
}
