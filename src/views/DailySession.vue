<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import type { GameSpec } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { DAILY_MODES, type DailyModeId } from '../game/modes'
import { useGameSession, flipDuration } from '../game/useGameSession'
import { createLocalJudge } from '../game/judge'
import { celebrate } from '../game/celebrate'
import { submitWithFeedback, praise } from '../game/feedback'
import { toast } from '../composables/useToast'
import { recordResult } from '../game/stats'
import { nextDailyMode, todaysGame } from '../game/progress'
import { describeShape } from '../game/sortido'
import { pickWords } from '../engine/seed'
import { emojiGrid } from '../engine/game'
import { useKeyboard } from '../composables/useKeyboard'
import * as storage from '../storage/storage'
import Boards from '../components/Boards.vue'
import Keyboard from '../components/Keyboard.vue'
import StatsModal from '../components/StatsModal.vue'

// One daily game, once its word list is loaded (see DailyGame.vue). The parent
// re-creates it when the mode changes, so everything below is set up once.
const props = defineProps<{ mode: DailyModeId; dateKey: string; spec: GameSpec; dictionary: Dictionary }>()
const emit = defineEmits<{ 'change-mode': [DailyModeId] }>()

const mode = DAILY_MODES[props.mode]
const { spec, dictionary, dateKey } = props
const answers = pickWords(dictionary.answers, dateKey + mode.seedSuffix, spec.boards)
/** Sortido's tries change daily, so it keeps no guess distribution. */
const distributionSize = mode.variable ? 0 : spec.maxGuesses

const restored = todaysGame(mode.id, dateKey)
const save = (rows: typeof game.rows.value, currentInput: string) =>
  storage.saveGame(mode.gameKey, { v: 2, dateKey, rows, currentInput, spec })

const timers: ReturnType<typeof setTimeout>[] = []
const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms))
onUnmounted(() => timers.forEach(clearTimeout))

const game = useGameSession({
  spec,
  dictionary,
  judge: createLocalJudge(dictionary, answers),
  initialRows: restored?.rows,
  initialInput: restored?.currentInput,
  onChange: save,
  onFinish: (status, rows) => {
    const stats = storage.loadStats(mode.statsKey, distributionSize)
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

// A shape that changes daily is announced once, the first time the day's game opens.
onMounted(() => {
  if (!mode.variable || restored) return
  toast(describeShape(spec), 3000)
  save([], '')
})

useKeyboard({
  onLetter: game.addLetter,
  onEnter: () => void submitWithFeedback(game),
  onBackspace: game.removeLetter,
  onArrowLeft: () => game.moveCursor(-1),
  onArrowRight: () => game.moveCursor(1),
})

const showStats = ref(false)
const stats = ref(storage.loadStats(mode.statsKey, distributionSize))

/** Mode offered under the share button when the modal opens at the end of a game. */
const nextMode = ref<DailyModeId | null>(null)

function openStats(gameEnded = false) {
  stats.value = storage.loadStats(mode.statsKey, distributionSize)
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
  const shape = mode.variable ? ` · ${spec.boards}×${spec.wordLength}` : ''
  const grid = emojiGrid(game.rows.value, mode.variable ? 2 : Infinity)
  return `Termo PT${name} ${dateKey} ${score}/${spec.maxGuesses}${shape}\n\n${grid}`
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
    :mode-label="mode.variable ? `${mode.label} · ${describeShape(spec).toUpperCase()}` : mode.label"
    :min-guesses="spec.boards"
    :show-distribution="!mode.variable"
    :next-mode="nextMode && DAILY_MODES[nextMode].label"
    @close="showStats = false"
    @next="goToNext"
  />
</template>
