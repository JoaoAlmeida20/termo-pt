<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { DAILY_MODES, type DailyModeId } from '../game/modes'
import { useGameSession, flipDuration } from '../game/useGameSession'
import { createLocalJudge } from '../game/judge'
import { celebrate } from '../game/celebrate'
import { submitWithFeedback, praise } from '../game/feedback'
import { toast } from '../composables/useToast'
import { recordResult } from '../game/stats'
import { nextDailyMode } from '../game/progress'
import { getDictionary } from '../data/words'
import { pickWords, getDateKey } from '../engine/seed'
import { emojiGrid } from '../engine/game'
import { useKeyboard } from '../composables/useKeyboard'
import * as storage from '../storage/storage'
import Boards from '../components/Boards.vue'
import Keyboard from '../components/Keyboard.vue'
import StatsModal from '../components/StatsModal.vue'

const props = defineProps<{ mode: DailyModeId }>()
const emit = defineEmits<{ 'change-mode': [DailyModeId] }>()

// The parent re-creates this component (via :key) when the mode changes, so
// everything below is set up once per mode.
const mode = DAILY_MODES[props.mode]
const { spec } = mode
const dictionary = getDictionary(spec.wordLength)!
const dateKey = getDateKey()
const answers = pickWords(dictionary.answers, dateKey + mode.seedSuffix, spec.boards)

const saved = storage.loadGame(mode.gameKey)
const restored = saved?.dateKey === dateKey ? saved : null

const timers: ReturnType<typeof setTimeout>[] = []
const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms))
onUnmounted(() => timers.forEach(clearTimeout))

const game = useGameSession({
  spec,
  dictionary,
  judge: createLocalJudge(dictionary, answers),
  initialRows: restored?.rows,
  initialInput: restored?.currentInput,
  onChange: (rows, currentInput) => storage.saveGame(mode.gameKey, { v: 2, dateKey, rows, currentInput }),
  onFinish: (status, rows) => {
    const stats = storage.loadStats(mode.statsKey, spec.maxGuesses)
    storage.saveStats(mode.statsKey, recordResult(stats, status === 'won', rows.length, dateKey))
    const revealed = flipDuration(spec.wordLength)
    if (status === 'won') {
      later(() => toast(praise(rows.length, spec.maxGuesses), 2000), revealed)
      later(celebrate, revealed + 200)
      later(() => openStats(true), 3800)
    } else {
      later(() => toast(answers.map((a) => a.toUpperCase()).join(' · '), 2500), revealed)
      later(() => openStats(true), revealed + 2600)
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

const showStats = ref(false)
const stats = ref(storage.loadStats(mode.statsKey, spec.maxGuesses))

/** Mode offered under the share button when the modal opens at the end of a game. */
const nextMode = ref<DailyModeId | null>(null)

function openStats(gameEnded = false) {
  stats.value = storage.loadStats(mode.statsKey, spec.maxGuesses)
  nextMode.value = gameEnded ? nextDailyMode(mode.id) : null
  showStats.value = true
}

function goToNext() {
  if (!nextMode.value) return
  showStats.value = false
  emit('change-mode', nextMode.value)
}

const shareText = computed(() => {
  const name = mode.shareName ? ` ${mode.shareName}` : ''
  const score = game.status.value === 'won' ? game.rows.value.length : 'X'
  return `Termo PT${name} ${dateKey} ${score}/${spec.maxGuesses}\n\n${emojiGrid(game.rows.value)}`
})

defineExpose({ openStats: () => openStats(), reset: game.reset })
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

  <StatsModal
    v-if="showStats"
    :stats="stats"
    :game-status="game.status.value"
    :guess-count="game.rows.value.length"
    :share-text="shareText"
    :answers="answers"
    :mode-label="mode.label"
    :min-guesses="spec.boards"
    :next-mode="nextMode && DAILY_MODES[nextMode].label"
    @close="showStats = false"
    @next="goToNext"
  />
</template>

