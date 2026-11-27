<script setup lang="ts">
import { computed } from 'vue'
import type { EvaluatedGuess, EvaluatedLetter, GameStatus } from '../engine/types'
import TileRow from './TileRow.vue'

const emit = defineEmits<{ 'cursor-jump': [index: number] }>()

const props = withDefaults(defineProps<{
  guesses: EvaluatedGuess[]
  currentLetters?: string[]
  cursorPosition?: number
  wordLength: number
  maxGuesses: number
  shakeRow?: boolean
  revealRow: number
  bounceRow?: number
  status: GameStatus
  /** false for read-only boards (opponents): no editable row is drawn. */
  interactive?: boolean
}>(), { interactive: true, currentLetters: () => [], cursorPosition: 0, shakeRow: false, bounceRow: -1 })

interface RowData {
  type: 'submitted' | 'active' | 'empty'
  letters?: EvaluatedLetter[]
  reveal?: boolean
  bounce?: boolean
  inputLetters?: string[]
  cursorIndex?: number
  shake?: boolean
}

const rows = computed<RowData[]>(() => {
  const result: RowData[] = []
  for (let i = 0; i < props.maxGuesses; i++) {
    if (i < props.guesses.length) {
      result.push({
        type: 'submitted',
        letters: props.guesses[i].letters,
        reveal: i === props.revealRow,
        bounce: i === props.bounceRow,
      })
    } else if (i === props.guesses.length && props.status === 'playing' && props.interactive) {
      result.push({
        type: 'active',
        inputLetters: props.currentLetters,
        cursorIndex: props.cursorPosition,
        shake: props.shakeRow,
      })
    } else {
      result.push({ type: 'empty' })
    }
  }
  return result
})
</script>

<template>
  <div class="board">
    <TileRow
      v-for="(row, i) in rows"
      :key="`${i}-${row.type}`"
      :letters="row.letters"
      :input-letters="row.type === 'active' ? row.inputLetters : undefined"
      :cursor-index="row.type === 'active' ? row.cursorIndex : undefined"
      :word-length="wordLength"
      :reveal="row.reveal"
      :bounce="row.bounce"
      :shake="row.shake"
      :waiting="row.type === 'empty'"
      @cursor-jump="emit('cursor-jump', $event)"
    />
  </div>
</template>

<style scoped>
.board {
  display: flex;
  flex-direction: column;
  gap: var(--tile-gap);
  padding: 10px 0;
  flex-grow: 1;
  align-items: center;
  justify-content: center;
}
</style>
