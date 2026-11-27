<script setup lang="ts">
import { computed } from 'vue'
import { Check, X, WifiOff, Crown } from '@lucide/vue'
import type { PlayerView } from '../../versus/protocol'
import type { EvaluatedGuess } from '../../engine/types'
import { fromPattern } from '../../engine/evaluate'
import GameBoard from '../GameBoard.vue'

const props = defineProps<{
  player: PlayerView
  maxGuesses: number
  wordLength: number
  /** Full rows with letters (after the round); otherwise the letterless patterns are shown. */
  revealed?: EvaluatedGuess[]
  showWins?: boolean
  winner?: boolean
}>()

const guesses = computed(() => props.revealed ?? props.player.patterns.map(fromPattern))
</script>

<template>
  <div class="opponent" :class="{ 'opponent--out': player.out && !player.solved, 'opponent--offline': !player.connected }">
    <div class="opponent-name">
      <Crown v-if="winner" :size="12" class="icon-win" />
      <span class="name">{{ player.name }}</span>
      <span v-if="showWins" class="wins">{{ player.wins }}</span>
      <Check v-if="player.solved" :size="12" class="icon-win" />
      <X v-else-if="player.out" :size="12" class="icon-out" />
      <WifiOff v-if="!player.connected" :size="12" class="icon-out" />
    </div>
    <GameBoard
      class="opponent-board"
      :guesses="guesses"
      :word-length="wordLength"
      :max-guesses="maxGuesses"
      :reveal-row="revealed ? -1 : guesses.length - 1"
      status="playing"
      :interactive="false"
    />
  </div>
</template>

<style scoped>
.opponent {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.opponent--out .opponent-board,
.opponent--offline .opponent-board {
  opacity: 0.55;
}

.opponent-name {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  max-width: 100%;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wins {
  background: var(--color-absent);
  color: var(--color-tile-text);
  border-radius: 3px;
  padding: 0 4px;
  font-size: 10px;
}

.icon-win {
  color: var(--color-correct);
  flex-shrink: 0;
}

.icon-out {
  color: var(--color-wrong);
  flex-shrink: 0;
}

.opponent-board {
  padding: 0;
  flex-grow: 0;
}
</style>
