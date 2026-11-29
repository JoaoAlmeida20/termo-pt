<script setup lang="ts">
import { computed } from 'vue'
import type { LetterState } from '../engine/types'
import { DAILY_MODES, isDailyMode, type ModeId } from '../game/modes'
import ModalOverlay from './ModalOverlay.vue'
import Tile from './Tile.vue'

const props = defineProps<{ mode: ModeId }>()

defineEmits<{
  close: []
}>()

const daily = computed(() => (isDailyMode(props.mode) ? DAILY_MODES[props.mode] : null))

const intro = computed(() => {
  const d = daily.value
  if (!d) return 'Todos recebem a mesma palavra. Ganha quem acertar primeiro.'
  const { boards, maxGuesses } = d.spec
  if (boards === 1) return `Adivinha a palavra em ${maxGuesses} tentativas.`
  return `Adivinha ${boards} palavras ao mesmo tempo, em ${maxGuesses} tentativas. Cada tentativa conta para todos os quadros.`
})

const examples: { word: string; at: number; state: LetterState; text: string }[] = [
  { word: 'falar', at: 0, state: 'correct', text: 'está na palavra e na posição certa.' },
  { word: 'casas', at: 1, state: 'present', text: 'está na palavra, noutra posição.' },
  { word: 'pedra', at: 4, state: 'absent', text: 'não está na palavra.' },
]
</script>

<template>
  <ModalOverlay @close="$emit('close')">
    <h2 class="help-title">Como jogar</h2>
    <p>{{ intro }}</p>
    <p>Cada tentativa tem de ser uma palavra válida de 5 letras. As cores mostram o quão perto estás.</p>
    <p v-if="daily && daily.spec.boards > 1">No teclado, cada tecla divide-se em {{ daily.spec.boards }} cores, uma por quadro.</p>
    <p v-if="!daily">O anfitrião escolhe o número de rondas e de tentativas.</p>

    <div class="examples">
      <template v-for="ex in examples" :key="ex.word">
        <div class="example-row">
          <Tile
            v-for="(ch, i) in ex.word"
            :key="i"
            :letter="ch"
            :state="i === ex.at ? ex.state : 'empty'"
          />
        </div>
        <p class="example-desc"><strong>{{ ex.word[ex.at].toUpperCase() }}</strong> {{ ex.text }}</p>
      </template>
    </div>

    <div class="accent-note">
      <p>Acentos e ç são preenchidos automaticamente: escreve "cacao" para "cação".</p>
    </div>
  </ModalOverlay>
</template>

<style scoped>
.help-title {
  text-align: center;
  margin-bottom: 16px;
}

p {
  margin-bottom: 8px;
  font-size: 14px;
  line-height: 1.4;
}

.examples {
  margin-top: 16px;
  border-top: 1px solid var(--color-header-border);
  padding-top: 8px;
  --tile-size: 40px;
}

.example-row {
  display: flex;
  gap: 4px;
  margin: 8px 0;
}

.example-row :deep(.tile) {
  cursor: default;
}

.example-desc {
  font-size: 13px;
}

.accent-note {
  margin-top: 16px;
  border-top: 1px solid var(--color-header-border);
  padding-top: 16px;
}
</style>
