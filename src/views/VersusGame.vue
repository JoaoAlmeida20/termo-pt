<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Loader, WifiOff } from '@lucide/vue'
import { useVersus } from '../versus/useVersus'
import { formatClock } from '../versus/format'
import { winsNeeded, type ErrorCode } from '../versus/protocol'
import type { GameSpec } from '../engine/types'
import type { Dictionary } from '../engine/dictionary'
import { loadDictionary } from '../data/words'
import { saveVersusName } from '../storage/storage'
import { flipDuration } from '../game/useGameSession'
import { toast } from '../composables/useToast'
import ConfirmModal from '../components/ConfirmModal.vue'
import { useViewport, useBoardGrid } from '../composables/useBoardGrid'
import VersusRound from './VersusRound.vue'
import VersusLobby from '../components/versus/VersusLobby.vue'
import VersusResults from '../components/versus/VersusResults.vue'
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

const serverPhase = computed(() => lobby.value?.phase ?? null)

// The server ends the round the moment someone solves it. Hold the results for as
// long as the winning row takes to flip (plus the confetti) so everyone sees the
// reveal first. Meanwhile the round looks unchanged for everyone else: boards stay
// editable and the clock runs; a guess sent in that window is refused by the
// server and silently dropped. Only a live playing → over transition holds; a
// snapshot that arrives already over (reconnect, late join) shows the results
// straight away.
const RESULT_HOLD_EXTRA_MS = 1200
const holding = ref(false)
let holdTimer: ReturnType<typeof setTimeout> | null = null
watch(serverPhase, (p, prev) => {
  if (prev !== 'playing' || (p !== 'roundOver' && p !== 'matchOver')) return
  const l = lobby.value!
  holding.value = true
  if (holdTimer) clearTimeout(holdTimer)
  holdTimer = setTimeout(() => (holding.value = false), flipDuration(l.settings.wordLength) + RESULT_HOLD_EXTRA_MS)
  const winner = l.lastRound?.winner
  if (winner && winner !== me.value?.id) {
    const name = l.lastRound?.players?.[winner]?.name ?? l.players.find((x) => x.id === winner)?.name
    if (name) setTimeout(() => toast(`${name} acertou!`, 2000), flipDuration(l.settings.wordLength))
  }
})
onUnmounted(() => holdTimer && clearTimeout(holdTimer))
/** Phase as presented: still 'playing' while the final reveal plays out. */
const phase = computed(() => (holding.value ? 'playing' : serverPhase.value))
const countdownLeft = computed(() =>
  phase.value === 'countdown' && conn.countdownEndsAt.value !== null
    ? Math.max(0, conn.countdownEndsAt.value - now.value)
    : null,
)
/** The round is live locally once our countdown hits zero (the server accepts guesses from then too). */
const live = computed(() => {
  if (serverPhase.value === 'playing' || holding.value) return !!me.value?.inRound
  return phase.value === 'countdown' && me.value?.role === 'player' && countdownLeft.value !== null && countdownLeft.value <= 0
})
// The server clears the start time when the round ends; keep it for the hold.
const roundStart = ref<number | null>(null)
watch(conn.roundStartedAt, (t) => t !== null && (roundStart.value = t), { immediate: true })
const elapsed = computed(() => (phase.value === 'playing' && roundStart.value !== null ? now.value - roundStart.value : null))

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
// rows, inRound flags, wins), so the upcoming round is `round + 1` and starts blank.
const upcoming = computed(() => phase.value === 'countdown')
/** The countdown leads into a new match (from the lobby or after one ended): wins start over. */
const upcomingNewMatch = computed(() => {
  const l = lobby.value
  if (!l || !upcoming.value) return false
  const last = l.lastRound
  return l.round === 0 || !last || l.matchWinner !== null || last.round >= (last.bestOf ?? l.settings.bestOf)
})
/** Marks above each opponent's board: one per win the match needs. */
const marks = computed(() => {
  const bestOf = lobby.value?.settings.bestOf ?? 1
  return bestOf > 1 ? winsNeeded(bestOf) : 0
})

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
      .map((p) => ({ ...p, patterns: [], solved: false, out: false, wins: upcomingNewMatch.value ? 0 : p.wins }))
  }
  if (phase.value !== 'playing') return []
  return l.players.filter((p) => p.id !== me.value?.id && p.inRound)
})
const spectating = computed(() => phase.value === 'playing' && !me.value?.inRound)

// Opponent layouts. Phones: a strip above the board (two rows when crowded).
// Wide screens: columns on both sides of the board (see wideLayout), sized to
// stay clear of the keyboard. Spectators: a grid filling the screen.
const vp = useViewport()
const wide = computed(() => vp.width.value >= 900)
const maxGuesses = computed(() => lobby.value?.settings.maxGuesses ?? 6)
const wordLength = computed(() => lobby.value?.settings.wordLength ?? 5)

/**
 * Crowded strip cells: wide enough for the name (78px) and for the board itself, so
 * long words don't run into each other. Long words get smaller tiles while that
 * saves a row (4 a row is what 5 letters fit on a phone).
 */
const STRIP_GAP = 14
const strip = computed(() => {
  const n = opponents.value.length
  const crowded = n > 3
  const wl = wordLength.value
  const cellW = (t: number) => Math.max(78, wl * (t + 2) - 2)
  const perRow = (t: number) => Math.max(1, Math.floor((vp.width.value - 16 + STRIP_GAP) / (cellW(t) + STRIP_GAP)))
  const rowsAt = (t: number) => Math.ceil(n / perRow(t))
  // Largest tile (9 → 7px) among those that need the fewest rows.
  const tile = crowded ? [9, 8, 7].reduce((best, t) => (rowsAt(t) < rowsAt(best) ? t : best)) : 11
  const rows = crowded ? rowsAt(tile) : 1
  const height = n ? rows * (18 + maxGuesses.value * (tile + 2)) + (rows - 1) * 6 + 8 : 0
  return { crowded, tile, height, cellW: cellW(tile) }
})

/**
 * Wide screens: opponents split evenly between the two sides of my board. With an
 * odd number, one goes above my board instead, when that leaves my tiles (nearly)
 * as large. Each side is one column when it fits (several otherwise), centred
 * vertically in the space between the bar and the keyboard.
 */
/** Height of an opponent's board (name line included) above my board. */
const topHeight = (tile: number) => 18 + maxGuesses.value * (tile + 2) + 8
/** My tile size, as `.boards--single` below computes it, with `above` px taken over it. */
function ownTile(above: number) {
  return Math.min(56, (0.79 * vp.height.value - 150 - above) / maxGuesses.value)
}
const wideLayout = computed(() => {
  const keyboard = Math.max(122, 0.21 * vp.height.value + 26) + 8
  const available = Math.max(0, vp.height.value - 50 - 48 - keyboard - 24)
  const gap = 16
  const boardHeight = (tile: number) => 18 + maxGuesses.value * (tile + 2)
  const perColumn = (tile: number) => Math.max(1, Math.floor((available + gap) / (boardHeight(tile) + gap)))

  const all = opponents.value
  const odd = all.length % 2 === 1
  const tile = [20, 16].find((t) => perColumn(t) >= Math.floor(all.length / 2)) ?? 16
  // The odd one out goes above my board (as large as the side boards when there's room)
  // if my board keeps (nearly) its size; otherwise it joins a side.
  const topTile = odd ? [tile, 12].find((t) => ownTile(topHeight(t)) >= ownTile(0) * 0.92) : undefined
  const top = topTile ? all[0] : null
  const list = top ? all.slice(1) : all
  const right = list.slice(0, Math.ceil(list.length / 2))
  const left = list.slice(right.length)
  const rows = perColumn(tile)
  /** Balanced columns: 5 → 3 + 2, never 4 + 1. */
  const columns = (side: typeof list) => {
    if (!side.length) return []
    const per = Math.ceil(side.length / Math.ceil(side.length / rows))
    return Array.from({ length: Math.ceil(side.length / per) }, (_, i) => side.slice(i * per, (i + 1) * per))
  }
  const rightCols = columns(right)
  const leftCols = columns(left)
  // My board sits between the sides: as large as the height allows, but narrow
  // enough that the widest side still fits next to it (long words).
  const wl = wordLength.value
  const opponentW = Math.max(80, wl * (tile + 2) - 2)
  const sideW = Math.max(rightCols.length, leftCols.length) * (opponentW + 20)
  const own = Math.floor(Math.min(ownTile(top ? topHeight(topTile ?? 12) : 0), (vp.width.value - 2 * (sideW + 42)) / wl - 4))
  const ownW = wl * own + (wl - 1) * 4
  return {
    top,
    topTile: topTile ?? 12,
    right: rightCols,
    left: leftCols,
    style: { '--tile-size': `${tile}px`, height: `${available}px` },
    /** 5 letters: 296px board → sides 190px from the centre, as before. */
    ownVars: { '--own-max': `${own}px`, '--side-offset': `${Math.round(ownW / 2 + 42)}px` },
  }
})
const opponentsHeight = computed(() => {
  if (!opponents.value.length) return 0
  if (wide.value) return wideLayout.value.top ? topHeight(wideLayout.value.topTile) : 0
  return strip.value.height
})

const spectatorGrid = useBoardGrid({
  count: computed(() => opponents.value.length),
  maxGuesses,
  wordLength,
  chrome: computed(() => 50 + 40 + 70),
  maxTile: 32,
})
const showLobby = computed(() => phase.value === 'lobby')
const showResults = computed(() => (phase.value === 'roundOver' || phase.value === 'matchOver') && !!lobby.value?.lastRound)

const roundLabel = computed(() => {
  const l = lobby.value
  if (!l) return ''
  let round = l.round
  // During the countdown the server still reports the previous round.
  if (upcoming.value) round = upcomingNewMatch.value ? 1 : l.round + 1
  if (round === 0) return ''
  return l.settings.bestOf > 1 ? `Ronda ${round} · MD${l.settings.bestOf}` : 'Ronda única'
})
const showBar = computed(() => !!lobby.value && !showResults.value && (lobby.value.round > 0 || phase.value === 'countdown'))

/** Leaving now would abandon a match in progress (the header's mode switch asks first too). */
const inMatch = computed(() => (lobby.value?.round ?? 0) > 0 || phase.value === 'playing')
const confirmLeave = ref(false)
function requestLeave() {
  confirmLeave.value = true
}
defineExpose({ inMatch })

function rename(name: string) {
  saveVersusName(name)
  conn.setName(name)
}
</script>

<template>
  <div
    class="versus"
    :style="{ '--opponents-height': `${opponentsHeight}px`, ...(wide && opponents.length && !spectating ? wideLayout.ownVars : {}) }"
  >
    <div v-if="showBar" class="versus-bar">
      <span class="bar-code" title="Sala">{{ code }}</span>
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
      <template v-if="opponents.length && !showResults">
        <div v-if="spectating" class="spectator-grid" :style="spectatorGrid">
          <OpponentBoard
            v-for="p in opponents"
            :key="p.id"
            :player="p"
            :max-guesses="maxGuesses"
            :word-length="wordLength"
            :wins-needed="marks"
          />
        </div>
        <template v-else-if="wide">
          <div v-if="wideLayout.top" class="opponents" :style="{ '--tile-size': `${wideLayout.topTile}px` }">
            <OpponentBoard
              :player="wideLayout.top"
              :max-guesses="maxGuesses"
              :word-length="wordLength"
              :wins-needed="marks"
            />
          </div>
          <div v-for="side in (['right', 'left'] as const)" :key="side" class="side" :class="`side--${side}`" :style="wideLayout.style">
            <div v-for="(column, i) in wideLayout[side]" :key="i" class="side-column">
              <OpponentBoard
                v-for="p in column"
                :key="p.id"
                :player="p"
                :max-guesses="maxGuesses"
                :word-length="wordLength"
                :wins-needed="marks"
              />
            </div>
          </div>
        </template>
        <div
          v-else
          class="opponents"
          :class="{ 'opponents--crowded': strip.crowded }"
          :style="{ '--tile-size': `${strip.tile}px`, '--cell-w': `${strip.cellW}px` }"
        >
          <OpponentBoard
            v-for="p in opponents"
            :key="p.id"
            :player="p"
            :max-guesses="maxGuesses"
            :word-length="wordLength"
            :wins-needed="marks"
          />
        </div>
      </template>

      <p v-if="spectating" class="center spectating">A assistir — entras na próxima ronda.</p>

      <VersusRound
        v-if="showMyBoard && !spectating && !showResults"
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

      <div v-if="showLobby" class="lobby-wrap">
        <div class="lobby-card">
          <VersusLobby
            :lobby="lobby"
            :me="me"
            @ready="conn.setReady"
            @configure="conn.configure"
            @rename="rename"
            @kick="conn.kick"
            @leave="requestLeave"
          />
        </div>
      </div>

      <VersusResults
        v-if="showResults"
        :lobby="lobby"
        :me="me"
        @ready="conn.setReady"
        @configure="conn.configure"
        @kick="conn.kick"
        @leave="requestLeave"
      />
    </template>

    <ConfirmModal
      v-if="confirmLeave"
      :title="inMatch ? 'Sair da partida?' : 'Sair da sala?'"
      confirm-label="Sair"
      cancel-label="Ficar"
      @confirm="emit('leave')"
      @cancel="confirmLeave = false"
    />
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
    var(--own-max, 56px),
    calc((100vw - 60px) / var(--wl)),
    calc((79dvh - 150px - var(--opponents-height)) / var(--mg))
  );
}

/* Same width as the board below it, so the three slots line up with the tiles. */
.versus-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  width: 100%;
  max-width: 320px;
  padding: 8px 12px 0;
  font-size: 13px;
}

.bar-code {
  letter-spacing: 0.12em;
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
  --tile-gap: 2px;
}

/* Many opponents on a phone: wrap into rows of fixed-width cells so names stay readable. */
.opponents--crowded {
  flex-wrap: wrap;
  /* Column gap: STRIP_GAP in the script. */
  gap: 6px 14px;
}

.opponents--crowded > * {
  width: var(--cell-w, 78px);
}

.side {
  position: absolute;
  top: 48px;
  display: flex;
  gap: 20px;
  --tile-gap: 2px;
}

.side--right {
  left: calc(50% + var(--side-offset, 190px));
}

/* Columns grow outwards (to the left) on the left side. */
.side--left {
  right: calc(50% + var(--side-offset, 190px));
  flex-direction: row-reverse;
}

/* A short column sits in the middle of the side, like a short last row in the results. */
.side-column {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
}

.spectator-grid {
  /* Wraps at --cols (see useBoardGrid); a shorter last row stays centred. */
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: var(--row-gap) var(--col-gap);
  max-width: calc(var(--grid-w) + 32px);
  padding: 16px 16px 0;
}

/* Fixed width, so a long name can't widen a cell and break the wrap. */
.spectator-grid > * {
  width: var(--board-w);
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

.lobby-wrap {
  width: 100%;
  max-width: 420px;
  padding: 16px;
  overflow-y: auto;
}

.lobby-card {
  background: var(--color-modal-bg);
  color: var(--color-text);
  border: 1px solid var(--color-header-border);
  border-radius: 8px;
  padding: 20px;
  width: 100%;
}
</style>
