<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import type { PlayerStats, GameStatus } from '../engine/types'
import { Skull, ArrowRight } from '@lucide/vue'
import ModalOverlay from './ModalOverlay.vue'
import { openAnswerDefinition } from '../composables/useDefinition'

const props = withDefaults(defineProps<{
  stats: PlayerStats
  gameStatus: GameStatus
  guessCount: number
  shareText: string
  answers: string[]
  /** Stats are kept per mode; shown under the title. */
  modeLabel: string
  /** Fewest guesses that can win (one per board); the chart starts there. */
  minGuesses: number
  /** Label of the mode to play next, offered when the modal opens at the end of a game. */
  nextMode?: string | null
  /** Off for modes whose number of tries changes daily (Sortido). */
  showDistribution?: boolean
}>(), { nextMode: null, showDistribution: true })

defineEmits<{
  close: []
  next: []
}>()

const copied = ref(false)

function share() {
  navigator.clipboard.writeText(props.shareText).then(() => {
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  })
}

function winPercent() {
  if (props.stats.gamesPlayed === 0) return 0
  return Math.round((props.stats.gamesWon / props.stats.gamesPlayed) * 100)
}

const lossCount = computed(() => Math.max(0, props.stats.gamesPlayed - props.stats.gamesWon))

/** Distribution rows that can be reached, as [guess count, games]. */
const distribution = computed(() =>
  props.stats.guessDistribution.map((count, i) => [i + 1, count] as const).slice(props.minGuesses - 1),
)

function maxDistribution() {
  return Math.max(...props.stats.guessDistribution, lossCount.value, 1)
}

const timeUntilMidnight = ref('')

function calcTimeUntilMidnight(): string {
  const now = new Date()
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  const diff = midnight.getTime() - now.getTime()
  const h = Math.floor(diff / 3_600_000)
  const m = Math.floor((diff % 3_600_000) / 60_000)
  const s = Math.floor((diff % 60_000) / 1_000)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  timeUntilMidnight.value = calcTimeUntilMidnight()
  timer = setInterval(() => {
    timeUntilMidnight.value = calcTimeUntilMidnight()
  }, 1000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <ModalOverlay @close="$emit('close')">
    <h2 class="stats-title">Estatísticas</h2>
    <p class="stats-mode">{{ modeLabel }}</p>

    <div v-if="gameStatus === 'lost'" class="answer-reveal">
      {{ answers.length === 1 ? 'A palavra era' : 'As palavras eram' }}
      <template v-for="(a, i) in answers" :key="a">
        <template v-if="i">, </template>
        <button v-blur-on-click class="answer-word" :aria-label="`${a}: ver definição`" @click="openAnswerDefinition(a)">{{ a }}</button>
      </template>
    </div>

    <div class="stats-row">
      <div class="stat">
        <div class="stat-value">{{ stats.gamesPlayed }}</div>
        <div class="stat-label">Jogos</div>
      </div>
      <div class="stat">
        <div class="stat-value">{{ winPercent() }}%</div>
        <div class="stat-label">Vitórias</div>
      </div>
      <div class="stat">
        <div class="stat-value">{{ stats.currentStreak }}</div>
        <div class="stat-label">Sequência atual</div>
      </div>
      <div class="stat">
        <div class="stat-value">{{ stats.maxStreak }}</div>
        <div class="stat-label">Melhor sequência</div>
      </div>
    </div>

    <h3 v-if="showDistribution" class="dist-title">Distribuição</h3>
    <div v-if="showDistribution" class="distribution">
      <div
        v-for="[guesses, count] in distribution"
        :key="guesses"
        class="dist-row"
      >
        <span class="dist-label">{{ guesses }}</span>
        <div
          class="dist-bar"
          :class="{
            'dist-bar--today': gameStatus === 'won' && guesses === guessCount,
            'dist-bar--empty': count === 0,
          }"
          :style="count > 0 ? { width: `${Math.max((count / maxDistribution()) * 100, 7)}%` } : {}"
        >
          {{ count }}
        </div>
      </div>
      <div class="dist-row">
        <span class="dist-label" aria-label="Derrotas"><Skull :size="17" :stroke-width="2.5" /></span>
        <div
          class="dist-bar"
          :class="{
            'dist-bar--loss': gameStatus === 'lost',
            'dist-bar--empty': lossCount === 0,
          }"
          :style="lossCount > 0 ? { width: `${Math.max((lossCount / maxDistribution()) * 100, 7)}%` } : {}"
        >
          {{ lossCount }}
        </div>
      </div>
    </div>


    <div v-if="gameStatus !== 'playing'" class="bottom-row">
      <div class="next-word">
        <div class="next-word-label">Próxima palavra em</div>
        <div class="next-word-countdown">{{ timeUntilMidnight }}</div>
      </div>
      <button v-blur-on-click class="share-btn" @click="share">
        <!-- Both labels share one grid cell so the button keeps the wider one's size. -->
        <span :class="{ hidden: copied }">Partilhar</span>
        <span :class="{ hidden: !copied }" aria-live="polite">Copiado!</span>
      </button>
    </div>

    <button v-if="nextMode && gameStatus !== 'playing'" v-blur-on-click class="next-btn" @click="$emit('next')">
      Jogar {{ nextMode }}
      <ArrowRight :size="20" :stroke-width="2.5" />
    </button>
  </ModalOverlay>
</template>

<style scoped>
.stats-title,
.dist-title {
  text-align: center;
  margin-bottom: 12px;
}

.stats-title {
  margin-bottom: 2px;
}

.stats-mode {
  text-align: center;
  font-size: 13px;
  letter-spacing: 0.1em;
  opacity: 0.65;
  margin-bottom: 16px;
}

.dist-title {
  margin-top: 20px;
  font-size: 14px;
  text-transform: uppercase;
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px 8px;
}

.stat {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  line-height: 1;
}

.stat-label {
  font-size: 13px;
  line-height: 1.3;
  max-width: 100px;
}

.distribution {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dist-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.dist-label {
  font-size: 17px;
  font-weight: 700;
  width: 20px;
  text-align: center;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
}


.dist-bar {
  background: var(--color-absent);
  color: var(--color-tile-text);
  font-size: 17px;
  font-weight: 700;
  padding: 2px 8px;
  text-align: right;
  min-width: 24px;
  border-radius: 2px;
}

.dist-bar--today {
  background: var(--color-correct);
}

.dist-bar--loss {
  background: var(--color-wrong);
}

.dist-bar--empty {
  background: transparent;
  color: var(--color-absent);
  min-width: 0;
}

.answer-reveal {
  text-align: center;
  margin-bottom: 16px;
  font-size: 16px;
  text-transform: uppercase;
}

/* Opens the word's definition over this modal. */
.answer-word {
  background: none;
  padding: 0;
  color: var(--color-link);
  font-size: inherit;
  font-weight: 800;
  text-transform: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.bottom-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 16px;
  margin-top: 20px;
}

.next-word {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.next-word-label {
  font-size: 12px;
  text-transform: uppercase;
  color: var(--color-text);
  font-weight: 700;
  text-align: center;
  text-wrap: balance;
}

.next-word-countdown {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 2px;
  align-self: center;
}

.share-btn {
  display: grid;
  width: 100%;
  padding: 12px 8px;
  background: var(--color-correct);
  color: white;
  font-size: 18px;
  font-weight: 700;
  border-radius: 4px;
  text-transform: uppercase;
}

.share-btn > span {
  grid-area: 1 / 1;
}

.share-btn > .hidden {
  visibility: hidden;
}

.share-btn:hover,
.next-btn:hover {
  opacity: 0.9;
}

.next-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 16px;
  padding: 12px 16px;
  background: none;
  border: 2px solid var(--color-correct);
  color: var(--color-correct);
  font-size: 16px;
  font-weight: 700;
  border-radius: 4px;
  text-transform: uppercase;
}
</style>
