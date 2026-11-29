<script setup lang="ts">
import { Check, Hourglass, WifiOff, UserMinus } from '@lucide/vue'
import type { PlayerView } from '../../versus/protocol'
import { playerTags } from '../../versus/format'

defineProps<{
  players: PlayerView[]
  meId: string | null
  /** The viewer is the host: offline players get a remove button. */
  canKick: boolean
  showWins: boolean
}>()

const emit = defineEmits<{ kick: [playerId: string] }>()
</script>

<template>
  <ul class="players">
    <li v-for="p in players" :key="p.id" class="player" :class="{ 'player--offline': !p.connected }">
      <span class="player-name">
        {{ p.name }}<span v-if="playerTags(p, meId)" class="tags"> {{ playerTags(p, meId) }}</span>
      </span>
      <span v-if="showWins" class="score">{{ p.wins }}</span>
      <button v-if="!p.connected && canKick" v-blur-on-click class="kick" aria-label="Remover" title="Remover" @click="emit('kick', p.id)">
        <UserMinus :size="16" />
      </button>
      <span class="status">
        <Transition name="icon-swap" mode="out-in">
          <WifiOff v-if="!p.connected" key="off" :size="16" class="muted" aria-label="Offline" />
          <Check v-else-if="p.ready" key="ready" :size="18" :stroke-width="3" class="ready" aria-label="Pronto" />
          <Hourglass v-else key="wait" :size="16" class="muted" aria-label="À espera" />
        </Transition>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.players {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.player {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 4px 10px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--color-absent) 25%, transparent);
}

.player--offline .player-name {
  opacity: 0.6;
}

.player-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tags,
.muted {
  opacity: 0.65;
  font-weight: 500;
}

.tags {
  font-size: 0.9em;
  margin-left: 0.3em;
}

.score {
  min-width: 22px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--color-absent);
  color: var(--color-tile-text);
  font-size: 13px;
  text-align: center;
}

.status {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
}

.ready {
  color: var(--color-correct);
}

.kick {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: -4px -4px -4px 0;
  border-radius: 4px;
  background: none;
  color: var(--color-wrong);
}
</style>
