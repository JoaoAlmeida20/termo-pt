<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import type { EvaluatedGuess, GameSpec, GameStatus } from '../engine/types'
import { fitBoards } from '../game/layout'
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

const singleVars = computed(() => ({ '--wl': props.spec.wordLength, '--mg': props.spec.maxGuesses }))

// Several boards: measure the space left between header and keyboard and fit the
// boards to it exactly (see fitBoards), so nothing ever scrolls.
const area = ref<HTMLElement | null>(null)
const size = ref<{ width: number; height: number } | null>(null)
let observer: ResizeObserver | null = null

onMounted(() => {
  if (!area.value) return
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    size.value = { width, height }
  })
  observer.observe(area.value)
})
onUnmounted(() => observer?.disconnect())

const multiVars = computed(() => {
  if (!size.value) return { visibility: 'hidden' as const }
  const n = props.spec.boards
  const fit = fitBoards({
    count: n,
    wordLength: props.spec.wordLength,
    maxGuesses: props.spec.maxGuesses,
    width: size.value.width,
    height: size.value.height,
    maxTile: n <= 2 ? 62 : 52,
  })
  return {
    '--tile-size': `${fit.tile}px`,
    '--tile-gap': `${fit.gap}px`,
    '--board-pad': `${fit.pad}px`,
    '--col-gap': `${fit.colGap}px`,
    '--row-gap': `${fit.rowGap}px`,
    '--grid-w': `${fit.gridW}px`,
  }
})
</script>

<template>
  <div v-if="spec.boards === 1" class="boards boards--single" :style="singleVars">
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
  <div v-else ref="area" class="boards boards--multi">
    <div class="boards-grid" :style="multiVars">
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

/* The area takes whatever the header and keyboard leave; its content never sizes it. */
.boards--multi {
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  padding: 4px 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

/* Wraps at the fitted column count; a shorter last row stays centred. */
.boards-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--row-gap) var(--col-gap);
  /* +1px: sub-pixel rounding must not wrap a board early. */
  width: calc(var(--grid-w) + 1px);
}

.board-cell {
  display: flex;
  flex-direction: column;
}

.board-cell :deep(.board) {
  padding: var(--board-pad) 0;
}
</style>
