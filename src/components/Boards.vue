<script setup lang="ts">
import { computed } from 'vue'
import type { EvaluatedGuess, GameSpec, GameStatus } from '../engine/types'
import GameBoard from './GameBoard.vue'

const emit = defineEmits<{ 'cursor-jump': [index: number] }>()

const props = defineProps<{
  spec: GameSpec
  boards: EvaluatedGuess[][]
  boardStatuses: GameStatus[]
  currentLetters: string[]
  cursorPosition: number
  shakeRow: boolean
  revealRow: number
  bounceRows: number[]
}>()

// Layout: 1 board alone; 2 side by side; more → 2 columns on narrow screens, 4 on wide.
const layoutVars = computed(() => {
  const n = props.spec.boards
  const colsNarrow = n === 1 ? 1 : 2
  const colsWide = n <= 2 ? n : 4
  return {
    '--wl': props.spec.wordLength,
    '--mg': props.spec.maxGuesses,
    '--cols-narrow': colsNarrow,
    '--cols-wide': colsWide,
    '--rows-narrow': Math.ceil(n / colsNarrow),
    '--rows-wide': Math.ceil(n / colsWide),
    '--tile-max': n <= 2 ? '62px' : '52px',
  }
})
</script>

<template>
  <div v-if="spec.boards === 1" class="boards boards--single" :style="layoutVars">
    <GameBoard
      :guesses="boards[0]"
      :current-letters="currentLetters"
      :cursor-position="cursorPosition"
      :word-length="spec.wordLength"
      :max-guesses="spec.maxGuesses"
      :shake-row="shakeRow"
      :reveal-row="revealRow"
      :bounce-row="bounceRows[0]"
      :status="boardStatuses[0]"
      @cursor-jump="emit('cursor-jump', $event)"
    />
  </div>
  <div v-else class="boards boards--multi" :style="layoutVars">
    <div v-for="(guesses, b) in boards" :key="b" class="board-cell">
      <GameBoard
        :guesses="guesses"
        :current-letters="currentLetters"
        :cursor-position="cursorPosition"
        :word-length="spec.wordLength"
        :max-guesses="spec.maxGuesses"
        :shake-row="shakeRow"
        :reveal-row="revealRow"
        :bounce-row="bounceRows[b]"
        :status="boardStatuses[b]"
        @cursor-jump="emit('cursor-jump', $event)"
      />
    </div>
  </div>
</template>

<style scoped>
.boards--single {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  width: 100%;
  /* Width and height both bound the tiles, so short phones keep the keyboard on screen. */
  --tile-size: min(62px, calc((100vw - 60px) / var(--wl)), calc((79dvh - 140px) / var(--mg)));
}

/*
 * Tile size = the smallest of: a cap, the column width / word length, and the
 * available height / (board rows × guesses). For 2 and 4 boards of 5 letters this
 * reproduces the original dueto/quarteto sizes.
 */
.boards--multi {
  --cols: var(--cols-narrow);
  --grid-rows: var(--rows-narrow);
  flex: 1 1 0;
  display: grid;
  /* Columns hug the boards and sit centred, so wide screens don't spread them apart. */
  grid-template-columns: repeat(var(--cols), auto);
  justify-content: center;
  width: 100%;
  padding: 4px 8px;
  gap: 8px max(8px, calc(var(--tile-size) * 0.6));
  --tile-size: min(
    var(--tile-max),
    calc((100vw / var(--cols) - (20px + 40px / var(--cols))) / var(--wl)),
    calc((85dvh - (71px + 60px * var(--grid-rows))) / (var(--grid-rows) * var(--mg)))
  );
}

@media (min-width: 600px) {
  .boards--multi {
    --cols: var(--cols-wide);
    --grid-rows: var(--rows-wide);
  }
}

.board-cell {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* Two columns with an odd count (3 boards): the last one sits alone, centred under the pair. */
@media (max-width: 599px) {
  .board-cell:last-child:nth-child(odd) {
    grid-column: 1 / -1;
    justify-self: center;
  }
}
</style>
