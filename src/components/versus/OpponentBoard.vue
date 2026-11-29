<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, X, WifiOff, Crown, Hourglass, UserMinus } from '@lucide/vue'
import type { PlayerView } from '../../versus/protocol'
import type { EvaluatedGuess } from '../../engine/types'
import { fromPattern } from '../../engine/evaluate'
import GameBoard from '../GameBoard.vue'
import { useFitText } from '../../composables/useFitText'

const props = defineProps<{
  player: PlayerView
  maxGuesses: number
  wordLength: number
  /** Full rows with letters (after the round); otherwise the letterless patterns are shown. */
  revealed?: EvaluatedGuess[]
  /** Wins that take the match: one mark each, filled as they're won. 0/absent = no marks (single round). */
  winsNeeded?: number
  winner?: boolean
  /** Between rounds: show whether the player is ready instead of how their round went. */
  readyState?: boolean
  isMe?: boolean
  /** Show a remove button while the player is offline (host only). */
  kickable?: boolean
}>()

const emit = defineEmits<{ kick: [] }>()

const guesses = computed(() => props.revealed ?? props.player.patterns.map(fromPattern))
const marks = computed(() => Array.from({ length: props.winsNeeded ?? 0 }, (_, i) => i < props.player.wins))

// A name too long for the board's width gets a smaller font instead of being cut.
const nameRow = ref<HTMLElement | null>(null)
const nameText = ref<HTMLElement | null>(null)
useFitText(nameRow, nameText)
</script>

<template>
  <div
    class="opponent"
    :class="{
      'opponent--out': player.out && !player.solved,
      'opponent--offline': !player.connected,
      'opponent--between': readyState,
    }"
  >
    <!-- Between rounds: name on top (crown slots either side keep it centred), marks and status below. -->
    <template v-if="readyState">
      <div ref="nameRow" class="opponent-name">
        <span class="crown-slot">
          <Crown v-if="winner" :size="14" fill="currentColor" class="icon-crown" aria-label="Vencedor" />
        </span>
        <span ref="nameText" class="name">{{ player.name }}</span>
        <span v-if="isMe" class="me">(tu)</span>
        <span class="crown-slot" />
      </div>
      <div class="opponent-meta">
        <span v-if="marks.length" class="marks" :aria-label="`${player.wins} ${player.wins === 1 ? 'vitória' : 'vitórias'}`">
          <span v-for="(on, i) in marks" :key="i" class="mark" :class="{ 'mark--on': on }" />
        </span>
        <span class="status">
          <WifiOff v-if="!player.connected" :size="13" class="icon-muted" aria-label="Offline" />
          <Transition v-else name="icon-swap" mode="out-in">
            <Check v-if="player.ready" key="ready" :size="15" :stroke-width="3" class="icon-win" aria-label="Pronto" />
            <Hourglass v-else key="wait" :size="13" class="icon-muted" aria-label="À espera" />
          </Transition>
        </span>
        <button v-if="!player.connected && kickable" v-blur-on-click class="kick" aria-label="Remover" title="Remover" @click="emit('kick')">
          <UserMinus :size="14" />
        </button>
      </div>
    </template>

    <!-- During a round: one compact line. -->
    <div v-else ref="nameRow" class="opponent-name">
      <span ref="nameText" class="name">{{ player.name }}</span>
      <span v-if="isMe" class="me">(tu)</span>
      <span v-if="marks.length" class="marks" :aria-label="`${player.wins} ${player.wins === 1 ? 'vitória' : 'vitórias'}`">
        <span v-for="(on, i) in marks" :key="i" class="mark" :class="{ 'mark--on': on }" />
      </span>
      <Check v-if="player.solved" :size="12" :stroke-width="3" class="icon-win" aria-label="Acertou" />
      <X v-else-if="player.out" :size="12" class="icon-out" aria-label="Sem tentativas" />
      <WifiOff v-if="!player.connected" :size="12" class="icon-muted" aria-label="Offline" />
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

.opponent--between {
  gap: 4px;
}

.opponent--out .opponent-board,
.opponent--offline .opponent-board {
  opacity: 0.55;
}

.opponent--offline .name {
  opacity: 0.6;
}

/* Never wider than the board (a long name shrinks to fit, see useFitText), so it can't shift the board sideways. */
.opponent-name {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 3px;
  width: 0;
  min-width: 100%;
  font-size: max(11px, calc(var(--tile-size) * 0.48));
  line-height: 1.25;
}

.opponent-name > svg {
  align-self: center;
  flex-shrink: 0;
}

.name {
  flex-shrink: 0;
  white-space: nowrap;
  font-size: calc(1em * var(--fit, 1));
}

.me {
  flex-shrink: 0;
  font-size: 0.72em;
  font-weight: 500;
  opacity: 0.6;
}

.crown-slot {
  display: flex;
  align-self: center;
  justify-content: center;
  flex-shrink: 0;
  width: 16px;
}

.icon-crown {
  color: var(--color-correct);
}

.opponent-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 16px;
}

.marks {
  display: flex;
  align-self: center;
  gap: 3px;
  flex-shrink: 0;
}

.opponent-name .marks {
  margin-left: 2px;
}

.mark {
  width: max(5px, calc(var(--tile-size) * 0.25));
  height: max(5px, calc(var(--tile-size) * 0.25));
  max-width: 9px;
  max-height: 9px;
  border-radius: 2px;
  background: var(--color-tile-waiting);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-tile-border) 45%, transparent);
}

.mark--on {
  background: var(--color-correct);
  box-shadow: none;
  filter: drop-shadow(0 0 2px color-mix(in srgb, var(--color-correct) 80%, transparent));
}

/* Fixed box: the check and the hourglass differ in size, and nothing should move when they swap. */
.status {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.icon-win {
  color: var(--color-correct);
  flex-shrink: 0;
}

.icon-muted {
  opacity: 0.65;
  flex-shrink: 0;
}

.icon-out {
  color: var(--color-wrong);
  flex-shrink: 0;
}

.kick {
  display: flex;
  padding: 4px;
  margin: -4px;
  border-radius: 4px;
  background: none;
  color: var(--color-wrong);
}

.opponent-board {
  padding: 0;
  flex-grow: 0;
}

/* Letterless boards rely on colour alone: keep empty rows well clear of grey guesses. */
.opponent-board :deep(.tile--waiting) {
  opacity: 0.45;
}
</style>
