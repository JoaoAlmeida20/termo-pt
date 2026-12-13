<script setup lang="ts">
// Dev-only playground: any board count, word length and number of tries, with
// random words each game. Nothing is saved except the last settings.
import { ref, shallowRef } from 'vue'
import { Minus, Plus } from '@lucide/vue'
import type { GameSpec } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { recommendedTries } from '../engine/game'
import { pickWordsWith } from '../engine/seed'
import { availableWordLengths, loadDictionary } from '../data/words'
import ModalOverlay from '../components/ModalOverlay.vue'
import PracticeRound from './PracticeRound.vue'

const SETTINGS_KEY = 'termo-pt-dev-treino'
const BOARDS = [1, 8] as const
const TRIES = [1, 20] as const
const lengths = availableWordLengths()

function loadSpec(): GameSpec {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as GameSpec | null
    if (s && lengths.includes(s.wordLength) && s.boards >= BOARDS[0] && s.boards <= BOARDS[1]) return s
  } catch {
    // fall through to the default
  }
  return { boards: 1, wordLength: 5, maxGuesses: recommendedTries(1, 5) }
}

const game = shallowRef<{ spec: GameSpec; dictionary: Dictionary; answers: string[]; id: number } | null>(null)
let games = 0

async function start(spec: GameSpec) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(spec))
  const dictionary = await loadDictionary(spec.wordLength)
  const answers = pickWordsWith(dictionary.answers, Math.random, spec.boards)
  game.value = { spec, dictionary, answers, id: ++games }
}

void start(loadSpec())

// ---------------------------------------------------------------- settings panel

const showSettings = ref(false)
const showAnswers = ref(false)
const draft = ref<GameSpec>(loadSpec())

function openSettings() {
  draft.value = { ...(game.value?.spec ?? loadSpec()) }
  showAnswers.value = false
  showSettings.value = true
}

/** Boards or letters changed: tries go back to the recommendation for the new shape. */
function reshape(patch: Partial<GameSpec>) {
  const next = { ...draft.value, ...patch }
  next.maxGuesses = recommendedTries(next.boards, next.wordLength)
  draft.value = next
}

function step(key: keyof GameSpec, delta: number) {
  if (key === 'wordLength') {
    // Only lengths that have word lists.
    const n = lengths[lengths.indexOf(draft.value.wordLength) + delta]
    if (n !== undefined) reshape({ wordLength: n })
    return
  }
  const [min, max] = key === 'boards' ? BOARDS : TRIES
  const n = draft.value[key] + delta
  if (n < min || n > max) return
  if (key === 'boards') reshape({ boards: n })
  else draft.value = { ...draft.value, maxGuesses: n }
}

function play() {
  showSettings.value = false
  void start({ ...draft.value })
}

defineExpose({ openSettings })
</script>

<template>
  <PracticeRound v-if="game" :key="game.id" :spec="game.spec" :dictionary="game.dictionary" :answers="game.answers" />

  <ModalOverlay v-if="showSettings" @close="showSettings = false">
    <h2 class="title">Treino</h2>
    <div class="settings">
      <div class="setting">
        <span class="setting-label">Palavras</span>
        <div class="stepper">
          <button v-blur-on-click aria-label="Menos" @click="step('boards', -1)"><Minus :size="16" /></button>
          <span>{{ draft.boards }}</span>
          <button v-blur-on-click aria-label="Mais" @click="step('boards', 1)"><Plus :size="16" /></button>
        </div>
      </div>
      <div class="setting">
        <span class="setting-label">Letras</span>
        <div class="stepper">
          <button v-blur-on-click aria-label="Menos" @click="step('wordLength', -1)"><Minus :size="16" /></button>
          <span>{{ draft.wordLength }}</span>
          <button v-blur-on-click aria-label="Mais" @click="step('wordLength', 1)"><Plus :size="16" /></button>
        </div>
      </div>
      <div class="setting">
        <span class="setting-label">Tentativas</span>
        <div class="stepper">
          <button v-blur-on-click aria-label="Menos" @click="step('maxGuesses', -1)"><Minus :size="16" /></button>
          <span>{{ draft.maxGuesses }}</span>
          <button v-blur-on-click aria-label="Mais" @click="step('maxGuesses', 1)"><Plus :size="16" /></button>
        </div>
      </div>
    </div>
    <p class="hint">Recomendado: {{ recommendedTries(draft.boards, draft.wordLength) }} tentativas</p>
    <button v-blur-on-click class="play-btn" @click="play">Jogar</button>
    <button v-if="game" v-blur-on-click class="reveal-btn" @click="showAnswers = !showAnswers">
      {{ showAnswers ? game.answers.map((a) => a.toUpperCase()).join(' · ') : 'Ver palavras' }}
    </button>
  </ModalOverlay>
</template>

<style scoped>
.title {
  font-size: 20px;
  font-weight: 700;
  text-align: center;
  margin-bottom: 16px;
  text-transform: uppercase;
}

.settings {
  display: flex;
  flex-direction: column;
  gap: 10px;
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

.stepper {
  display: flex;
  align-items: center;
  gap: 4px;
}

.stepper button {
  background: var(--color-key-bg);
  color: var(--color-key-text);
  border-radius: 4px;
  min-height: 36px;
  min-width: 36px;
  padding: 6px 8px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stepper span {
  min-width: 24px;
  text-align: center;
}

.hint {
  margin-top: 12px;
  text-align: center;
  font-size: 13px;
  opacity: 0.65;
}

.play-btn {
  display: block;
  width: 100%;
  margin-top: 12px;
  padding: 12px;
  border-radius: 4px;
  background: var(--color-correct);
  color: var(--color-tile-text);
  font-size: 16px;
  font-weight: 700;
  text-transform: uppercase;
}

.reveal-btn {
  display: block;
  width: 100%;
  margin-top: 8px;
  padding: 8px;
  background: none;
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
  opacity: 0.7;
}
</style>
