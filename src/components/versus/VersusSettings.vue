<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import type { LobbySettings } from '../../versus/protocol'
import { BEST_OF, MAX_GUESSES_RANGE, WORD_LENGTHS } from '../../versus/protocol'
import { recommendedTries } from '../../engine/game'

const props = defineProps<{
  settings: LobbySettings
  /** The viewer may change the settings (host, between matches). */
  editable: boolean
  isHost: boolean
  /** One row with small labels, for the results footer. */
  compact?: boolean
}>()

const emit = defineEmits<{ configure: [settings: Partial<LobbySettings>] }>()

function setMaxGuesses(delta: number) {
  const n = props.settings.maxGuesses + delta
  if (n >= MAX_GUESSES_RANGE[0] && n <= MAX_GUESSES_RANGE[1]) emit('configure', { maxGuesses: n })
}

/** Another word length also resets the tries to what suits it. */
function setWordLength(delta: number) {
  const n = WORD_LENGTHS[WORD_LENGTHS.indexOf(props.settings.wordLength as (typeof WORD_LENGTHS)[number]) + delta]
  if (n === undefined) return
  const [min, max] = MAX_GUESSES_RANGE
  emit('configure', { wordLength: n, maxGuesses: Math.min(max, Math.max(min, recommendedTries(1, n))) })
}
</script>

<template>
  <div class="settings" :class="{ 'settings--compact': compact }">
    <div class="setting">
      <span class="setting-label">Partida</span>
      <div class="segmented">
        <button
          v-for="n in BEST_OF"
          :key="n"
          v-blur-on-click
          :class="{ active: settings.bestOf === n }"
          :disabled="!editable"
          :title="`Melhor de ${n}`"
          :aria-label="`Melhor de ${n}`"
          @click="emit('configure', { bestOf: n })"
        >
          MD{{ n }}
        </button>
      </div>
    </div>
    <div class="setting">
      <span class="setting-label">Letras</span>
      <div class="stepper">
        <button v-blur-on-click :disabled="!editable" aria-label="Menos letras" @click="setWordLength(-1)"><Minus :size="16" /></button>
        <span>{{ settings.wordLength }}</span>
        <button v-blur-on-click :disabled="!editable" aria-label="Mais letras" @click="setWordLength(1)"><Plus :size="16" /></button>
      </div>
    </div>
    <div class="setting">
      <span class="setting-label">Tentativas</span>
      <div class="stepper">
        <button v-blur-on-click :disabled="!editable" aria-label="Menos tentativas" @click="setMaxGuesses(-1)"><Minus :size="16" /></button>
        <span>{{ settings.maxGuesses }}</span>
        <button v-blur-on-click :disabled="!editable" aria-label="Mais tentativas" @click="setMaxGuesses(1)"><Plus :size="16" /></button>
      </div>
    </div>
    <p v-if="!isHost && !compact" class="hint">Só o anfitrião muda as regras.</p>
  </div>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.setting-label {
  font-size: 14px;
  text-transform: uppercase;
}

.segmented,
.stepper {
  display: flex;
  align-items: center;
  gap: 4px;
}

.segmented button,
.stepper button {
  background: var(--color-key-bg);
  color: var(--color-key-text);
  border-radius: 4px;
  min-height: 36px;
  min-width: 40px;
  padding: 6px 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease-out, color 0.15s ease-out;
}

.segmented button.active {
  background: var(--color-correct);
  color: var(--color-tile-text);
}

.segmented button:disabled,
.stepper button:disabled {
  cursor: default;
  opacity: 0.6;
}

.segmented button.active:disabled {
  opacity: 1;
}

.stepper span {
  min-width: 24px;
  text-align: center;
}

/* Three settings side by side: tight enough for a 360px phone, wraps if narrower still. */
.settings--compact {
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 8px;
}

.settings--compact .segmented,
.settings--compact .stepper {
  gap: 2px;
}

.settings--compact .setting {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.settings--compact .setting-label {
  font-size: 11px;
  letter-spacing: 0.06em;
  opacity: 0.7;
}

.settings--compact .segmented button,
.settings--compact .stepper button {
  min-height: 34px;
  min-width: 30px;
  padding: 4px 6px;
}

.settings--compact .segmented button {
  font-size: 14px;
}

.settings--compact .stepper span {
  min-width: 18px;
}

.hint {
  text-align: center;
  font-size: 13px;
  font-weight: 500;
  opacity: 0.65;
}
</style>
