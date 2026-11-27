<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Loader, WifiOff } from '@lucide/vue'
import { useVersus } from '../versus/useVersus'
import { formatClock } from '../versus/format'
import type { ErrorCode } from '../versus/protocol'
import type { GameSpec } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { loadDictionary } from '../data/words'
import { saveVersusName } from '../storage/storage'
import VersusRound from './VersusRound.vue'
import VersusPanel from '../components/versus/VersusPanel.vue'
import OpponentBoard from '../components/versus/OpponentBoard.vue'

const props = defineProps<{
  serverUrl: string
  code: string
  create: boolean
  playerId: string
  name: string
}>()

const emit = defineEmits<{
  leave: []
  failed: [code: ErrorCode, message: string]
}>()

const conn = useVersus({ ...props })
const { lobby, me } = conn

watch(conn.error, (e) => {
  if (e && e.code !== 'bad-request') emit('failed', e.code, e.message)
})

// Clock for the countdown and the round timer
const now = ref(performance.now())
const clock = setInterval(() => (now.value = performance.now()), 100)
onUnmounted(() => clearInterval(clock))

const phase = computed(() => lobby.value?.phase ?? null)
const countdownLeft = computed(() =>
  phase.value === 'countdown' && conn.countdownEndsAt.value !== null
    ? Math.max(0, conn.countdownEndsAt.value - now.value)
    : null,
)
/** The round is live locally once our countdown hits zero (the server accepts guesses from then too). */
const live = computed(() => {
  if (phase.value === 'playing') return !!me.value?.inRound
  return phase.value === 'countdown' && me.value?.role === 'player' && countdownLeft.value !== null && countdownLeft.value <= 0
})
const elapsed = computed(() =>
  phase.value === 'playing' && conn.roundStartedAt.value !== null ? now.value - conn.roundStartedAt.value : null,
)

// Word list for the lobby's word length (5 is bundled; others load lazily)
const dictionary = ref<Dictionary | null>(null)
watch(
  () => lobby.value?.settings.wordLength,
  async (n) => {
    if (n && dictionary.value?.wordLength !== n) dictionary.value = await loadDictionary(n)
  },
  { immediate: true },
)

const spec = computed<GameSpec | null>(() =>
  lobby.value ? { boards: 1, wordLength: lobby.value.settings.wordLength, maxGuesses: lobby.value.settings.maxGuesses } : null,
)

// During the countdown the server still reports the previous round (number,
// rows, inRound flags), so the upcoming round is `round + 1` and starts blank.
const upcoming = computed(() => phase.value === 'countdown')

/** My board: from the first countdown on, while I'm (about to be) playing. */
const showMyBoard = computed(() => {
  if (!me.value || !spec.value || !dictionary.value || !lobby.value) return false
  if (upcoming.value) return me.value.role === 'player' && me.value.connected
  return lobby.value.round > 0 && me.value.inRound
})
/** Same key from countdown through the round's end, so the board isn't rebuilt mid-round. */
const roundKey = computed(() => (lobby.value?.round ?? 0) + (upcoming.value ? 1 : 0))
const initialRows = computed(() => (upcoming.value ? [] : (lobby.value?.yourRows ?? [])))

const opponents = computed(() => {
  const l = lobby.value
  if (!l) return []
  if (upcoming.value) {
    return l.players
      .filter((p) => p.id !== me.value?.id && p.role === 'player' && p.connected)
      .map((p) => ({ ...p, patterns: [], solved: false, out: false }))
  }
  if (phase.value !== 'playing') return []
  return l.players.filter((p) => p.id !== me.value?.id && p.inRound)
})
const spectating = computed(() => phase.value === 'playing' && !me.value?.inRound)
const showPanel = computed(() => phase.value === 'lobby' || phase.value === 'roundOver' || phase.value === 'matchOver')

const roundLabel = computed(() => {
  const l = lobby.value
  if (!l || l.round === 0) return ''
  return l.settings.bestOf > 1 ? `Ronda ${l.round} · MD${l.settings.bestOf}` : 'Ronda única'
})

function rename(name: string) {
  saveVersusName(name)
  conn.setName(name)
}
</script>

<template>
  <div class="versus" :class="{ 'versus--crowded': opponents.length > 3 }">
    <div class="versus-bar">
      <span class="bar-code">{{ code }}</span>
      <span class="bar-round">{{ roundLabel }}</span>
      <span class="bar-clock">
        <template v-if="conn.status.value === 'reconnecting'"><WifiOff :size="14" /> a religar…</template>
        <template v-else-if="elapsed !== null">{{ formatClock(elapsed) }}</template>
      </span>
    </div>

    <div v-if="!lobby" class="center">
      <Loader class="spin" :size="28" />
      <p>A ligar à sala…</p>
    </div>

    <template v-else>
      <div v-if="opponents.length" class="opponents" :class="{ 'opponents--spectating': spectating }">
        <OpponentBoard
          v-for="p in opponents"
          :key="p.id"
          :player="p"
          :max-guesses="lobby.settings.maxGuesses"
          :word-length="lobby.settings.wordLength"
          :show-wins="lobby.settings.bestOf > 1"
        />
      </div>

      <p v-if="spectating" class="center spectating">A assistir — entras na próxima ronda.</p>

      <VersusRound
        v-if="showMyBoard && !spectating"
        :key="roundKey"
        :conn="conn"
        :spec="spec!"
        :dictionary="dictionary!"
        :initial-rows="initialRows"
        :live="live"
      />

      <div v-if="countdownLeft !== null && countdownLeft > 0" class="countdown" aria-live="assertive">
        {{ Math.ceil(countdownLeft / 1000) }}
      </div>

      <div v-if="showPanel" class="panel-wrap" :class="{ 'panel-wrap--overlay': lobby.round > 0 }">
        <div class="panel-card">
          <VersusPanel
            :lobby="lobby"
            :me="me"
            @ready="conn.setReady"
            @configure="conn.configure"
            @rename="rename"
            @leave="emit('leave')"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.versus {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  /* Leave room for the opponents strip above the main board */
  --opponents-height: 92px;
}

.versus :deep(.boards--single) {
  --tile-size: min(
    56px,
    calc((100vw - 60px) / var(--wl)),
    calc((79dvh - 150px - var(--opponents-height)) / var(--mg))
  );
}

.versus-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  width: 100%;
  max-width: 500px;
  padding: 6px 16px 0;
  font-size: 13px;
}

.bar-code {
  letter-spacing: 0.15em;
  opacity: 0.7;
}

.bar-round {
  text-align: center;
}

.bar-clock {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}

.opponents {
  display: flex;
  justify-content: center;
  gap: 14px;
  padding: 6px 8px 0;
  width: 100%;
  overflow-x: auto;
  --tile-size: 11px;
  --tile-gap: 2px;
}

.versus--crowded .opponents {
  --tile-size: 8px;
  gap: 8px;
}

.opponents--spectating {
  flex-wrap: wrap;
  --tile-size: 26px;
  gap: 18px;
  padding-top: 16px;
}

.center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex: 1;
}

.spectating {
  flex: 0;
  padding: 12px;
  opacity: 0.7;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.countdown {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 120px;
  font-weight: 800;
  color: var(--color-correct);
  text-shadow: 0 4px 24px rgba(0, 0, 0, 0.35);
  pointer-events: none;
  z-index: 20;
}

.panel-wrap {
  width: 100%;
  max-width: 420px;
  padding: 16px;
  overflow-y: auto;
}

.panel-wrap--overlay {
  position: absolute;
  inset: 0;
  max-width: none;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  background: var(--color-overlay);
  z-index: 10;
}

.panel-card {
  background: var(--color-modal-bg);
  color: var(--color-text);
  border-radius: 8px;
  padding: 20px;
  width: 100%;
  max-width: 420px;
}

.panel-wrap--overlay .panel-card {
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
}
</style>
