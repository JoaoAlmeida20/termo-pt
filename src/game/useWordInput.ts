import { ref, computed } from 'vue'

/** The editable row: letters plus a cursor that wraps to the next empty slot. */
export function useWordInput(wordLength: number, initial = '', canEdit: () => boolean = () => true) {
  function fromString(s: string): string[] {
    const arr: string[] = Array(wordLength).fill('')
    for (let i = 0; i < Math.min(s.length, wordLength); i++) arr[i] = s[i]
    return arr
  }

  const letters = ref<string[]>(fromString(initial))
  const cursor = ref(Math.min(initial.length, wordLength - 1))
  const word = computed(() => letters.value.join(''))
  const isComplete = computed(() => letters.value.every((l) => l !== ''))

  function addLetter(letter: string) {
    if (!canEdit()) return
    letters.value[cursor.value] = letter.toLowerCase()
    const start = cursor.value
    let next = (start + 1) % wordLength
    while (next !== start && letters.value[next] !== '') next = (next + 1) % wordLength
    cursor.value = next
  }

  function removeLetter() {
    if (!canEdit()) return
    if (letters.value[cursor.value] !== '') {
      letters.value[cursor.value] = ''
    } else if (cursor.value > 0) {
      cursor.value--
      letters.value[cursor.value] = ''
    }
  }

  function moveCursor(delta: number) {
    if (!canEdit()) return
    cursor.value = Math.max(0, Math.min(wordLength - 1, cursor.value + delta))
  }

  function jumpCursor(index: number) {
    if (!canEdit()) return
    cursor.value = Math.max(0, Math.min(wordLength - 1, index))
  }

  function clear() {
    letters.value = Array(wordLength).fill('')
    cursor.value = 0
  }

  return { letters, cursor, word, isComplete, addLetter, removeLetter, moveCursor, jumpCursor, clear }
}
