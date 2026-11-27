<script setup lang="ts">
import { ref, computed } from 'vue'
import { Swords } from '@lucide/vue'
import ModalOverlay from '../ModalOverlay.vue'
import { CODE_LENGTH, LIMITS, normalizeCode } from '../../versus/protocol'

const props = defineProps<{
  name: string
  /** Prefilled code (e.g. after a failed join) and the reason it failed. */
  code?: string
  error?: string
}>()

const emit = defineEmits<{
  close: []
  create: [name: string]
  join: [code: string, name: string]
}>()

const name = ref(props.name)
const code = ref(props.code ?? '')
const validCode = computed(() => normalizeCode(code.value))
const cleanName = computed(() => name.value.trim())
</script>

<template>
  <ModalOverlay @close="emit('close')">
    <h2 class="title"><Swords :size="22" /> Versus</h2>
    <p class="intro">Joga contra amigos: todos recebem a mesma palavra e ganha quem acertar primeiro.</p>

    <p v-if="error" class="error">{{ error }}</p>

    <label class="label" for="vm-name">O teu nome</label>
    <input id="vm-name" v-model="name" class="input" :maxlength="LIMITS.nameLength" @keydown.stop />

    <button v-blur-on-click class="btn btn--primary" :disabled="!cleanName" @click="emit('create', cleanName)">
      Criar sala
    </button>

    <div class="divider"><span>ou entra numa sala</span></div>

    <form class="join" @submit.prevent="validCode && cleanName && emit('join', validCode, cleanName)">
      <input
        v-model="code"
        class="input input--code"
        placeholder="CÓDIGO"
        :maxlength="CODE_LENGTH"
        autocapitalize="characters"
        autocomplete="off"
        spellcheck="false"
        @keydown.stop
      />
      <button v-blur-on-click type="submit" class="btn btn--secondary" :disabled="!validCode || !cleanName">Entrar</button>
    </form>
  </ModalOverlay>
</template>

<style scoped>
.title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 8px;
}

.intro {
  text-align: center;
  font-size: 14px;
  font-weight: 500;
  opacity: 0.8;
  margin-bottom: 16px;
}

.error {
  text-align: center;
  color: var(--color-wrong);
  margin-bottom: 12px;
}

.label {
  display: block;
  font-size: 13px;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.input {
  width: 100%;
  font: inherit;
  font-size: 16px;
  padding: 10px;
  border-radius: 4px;
  border: 1px solid var(--color-tile-border);
  background: transparent;
  color: var(--color-text);
  margin-bottom: 12px;
}

.input--code {
  margin-bottom: 0;
  text-transform: uppercase;
  letter-spacing: 0.3em;
  text-align: center;
}

.btn {
  width: 100%;
  padding: 12px;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 700;
  text-transform: uppercase;
}

.btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.btn--primary {
  background: var(--color-correct);
  color: var(--color-tile-text);
}

.btn--secondary {
  width: auto;
  background: var(--color-key-bg);
  color: var(--color-key-text);
}

.divider {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 16px 0;
  font-size: 12px;
  text-transform: uppercase;
  opacity: 0.6;
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--color-tile-border);
}

.join {
  display: flex;
  gap: 8px;
}
</style>
