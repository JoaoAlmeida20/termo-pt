import { readonly, ref } from 'vue'
import type { LetterState } from '../engine/types'

export interface DefinitionTarget {
  word: string
  /** Colours of the row it came from; none for plain tiles (a word looked up from another). */
  states?: readonly LetterState[]
}

// One definition modal for the whole app (mounted in App.vue), opened from any board.
const target = ref<DefinitionTarget | null>(null)

export const definitionTarget = readonly(target)

export function openDefinition(word: string, states?: readonly LetterState[]) {
  target.value = { word: word.toLowerCase(), states }
}

/** A round's answer, from the results: all green. */
export function openAnswerDefinition(word: string) {
  openDefinition(word, [...word].map(() => 'correct' as const))
}

export function closeDefinition() {
  target.value = null
}
