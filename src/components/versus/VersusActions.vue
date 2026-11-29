<script setup lang="ts">
import { computed } from 'vue'
import { LogOut } from '@lucide/vue'
import type { LobbyView, PlayerView } from '../../versus/protocol'

const props = defineProps<{
  lobby: LobbyView
  me: PlayerView | null
  /** Extra info appended to the status line (e.g. the next match's settings). */
  note?: string
}>()

const emit = defineEmits<{
  ready: [ready: boolean]
  leave: []
}>()

const connectedPlayers = computed(() => props.lobby.players.filter((p) => p.role === 'player' && p.connected))

const readyLabel = computed(() => {
  if (props.me?.ready) return 'Afinal não'
  if (props.lobby.phase === 'roundOver') return 'Próxima ronda'
  if (props.lobby.phase === 'matchOver') return 'Desforra'
  return 'Pronto'
})

const waitingText = computed(() => {
  const n = connectedPlayers.value.length
  if (n < 2) return 'À espera de outro jogador…'
  return `Prontos: ${connectedPlayers.value.filter((p) => p.ready).length}/${n}`
})
</script>

<template>
  <div class="actions">
    <p class="hint">
      {{ waitingText }}<template v-if="note"> · {{ note }}</template>
    </p>
    <div class="row">
      <button v-blur-on-click class="btn btn--ghost" @click="emit('leave')"><LogOut :size="16" /> Sair</button>
      <button
        v-if="me"
        v-blur-on-click
        class="btn btn--primary"
        :class="{ 'btn--secondary': me.ready }"
        @click="emit('ready', !me.ready)"
      >
        <Transition name="label-swap" mode="out-in">
          <span :key="readyLabel">{{ readyLabel }}</span>
        </Transition>
      </button>
    </div>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row {
  display: flex;
  gap: 8px;
}

.hint {
  text-align: center;
  font-size: 13px;
  font-weight: 500;
  opacity: 0.65;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 4px;
  font-weight: 700;
  text-transform: uppercase;
}

.btn--primary {
  flex: 1;
  padding: 12px;
  font-size: 18px;
  background: var(--color-correct);
  color: var(--color-tile-text);
  overflow: hidden;
  transition: background-color 0.18s ease-out, transform 0.1s ease;
}

.btn--primary:active {
  transform: scale(0.98);
}

.btn--secondary {
  background: var(--color-absent);
}

.btn--ghost {
  padding: 8px 14px;
  font-size: 14px;
  background: none;
  color: var(--color-text);
  border: 1px solid var(--color-header-border);
  opacity: 0.85;
}
</style>
