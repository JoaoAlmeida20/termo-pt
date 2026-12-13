<script setup lang="ts">
import { onUnmounted } from 'vue'
import type { GameSpec } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { useGameSession, flipDuration } from '../game/useGameSession'
import { createLocalJudge } from '../game/judge'
import { celebrate } from '../game/celebrate'
import { submitWithFeedback, praise } from '../game/feedback'
import { toast } from '../composables/useToast'
import { useKeyboard } from '../composables/useKeyboard'
import Boards from '../components/Boards.vue'
import Keyboard from '../components/Keyboard.vue'

// One instance per practice game (the parent keys it), so the session starts fresh.
const props = defineProps<{
  spec: GameSpec
  dictionary: Dictionary
  answers: string[]
}>()

const timers: ReturnType<typeof setTimeout>[] = []
const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms))
onUnmounted(() => timers.forEach(clearTimeout))

const game = useGameSession({
  spec: props.spec,
  dictionary: props.dictionary,
  judge: createLocalJudge(props.dictionary, props.answers),
  onFinish: (status, rows) => {
    const revealed = flipDuration(props.spec.wordLength)
    if (status === 'won') {
      later(() => toast(praise(rows.length, props.spec.maxGuesses), 2000), revealed)
      later(celebrate, revealed + 200)
    } else {
      later(() => toast(props.answers.map((a) => a.toUpperCase()).join(' · '), 4000), revealed)
    }
  },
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
    :spec="spec"
    :boards="game.boards.value"
    :board-statuses="game.boardStatuses.value"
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
