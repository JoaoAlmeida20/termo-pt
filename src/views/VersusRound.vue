<script setup lang="ts">
import { watch } from 'vue'
import type { GameSpec, EvaluatedGuess } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import type { VersusConnection } from '../versus/useVersus'
import { useGameSession, flipDuration } from '../game/useGameSession'
import { celebrate } from '../game/celebrate'
import { submitWithFeedback } from '../game/feedback'
import { useKeyboard } from '../composables/useKeyboard'
import Boards from '../components/Boards.vue'
import Keyboard from '../components/Keyboard.vue'

// One instance per round (the parent keys it by round number), so the session
// starts fresh each round and resumes from the server's copy after a reconnect.
const props = defineProps<{
  conn: VersusConnection
  spec: GameSpec
  dictionary: Dictionary
  /** My rows so far this round, from the server (after a reconnect). */
  initialRows: EvaluatedGuess[]
  /** Input is accepted only while true. */
  live: boolean
}>()

const game = useGameSession({
  spec: props.spec,
  dictionary: props.dictionary,
  judge: props.conn.judge,
  initialRows: props.initialRows.map((row) => ({ evaluations: [row] })),
  locked: () => !props.live,
})

watch(game.status, (s) => {
  if (s === 'won') setTimeout(celebrate, flipDuration(props.spec.wordLength) + 200)
})

useKeyboard({
  onLetter: game.addLetter,
  onEnter: () => void submitWithFeedback(game),
  onBackspace: game.removeLetter,
  onArrowLeft: () => game.moveCursor(-1),
  onArrowRight: () => game.moveCursor(1),
})
</script>

<template>
  <Boards
    class="versus-boards"
    :spec="spec"
    :boards="game.boards.value"
    :board-statuses="live ? game.boardStatuses.value : game.boardStatuses.value.map((s) => (s === 'playing' ? 'lost' : s))"
    :current-letters="game.letters.value"
    :cursor-position="game.cursor.value"
    :shake-row="game.shakeRow.value"
    :reveal-row="game.revealRow.value"
    :bounce-rows="game.bounceRows.value"
    @cursor-jump="game.jumpCursor"
  />
  <Keyboard
    :keyboard-state="game.keyboardState.value"
    @key="game.addLetter"
    @enter="submitWithFeedback(game)"
    @backspace="game.removeLetter"
  />
</template>
