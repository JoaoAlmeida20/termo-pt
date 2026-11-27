<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Crown, Check, WifiOff, Copy, Eye, Minus, Plus, LogOut } from '@lucide/vue'
import type { LobbyView, LobbySettings, PlayerView } from '../../versus/protocol'
import { BEST_OF, MAX_GUESSES_RANGE, LIMITS, winsNeeded } from '../../versus/protocol'
import { formatDuration } from '../../versus/format'
import { inviteLink } from '../../versus/config'
import OpponentBoard from './OpponentBoard.vue'

const props = defineProps<{
  lobby: LobbyView
  me: PlayerView | null
}>()

const emit = defineEmits<{
  ready: [ready: boolean]
  configure: [settings: Partial<LobbySettings>]
  rename: [name: string]
  leave: []
}>()

const phase = computed(() => props.lobby.phase)
const isHost = computed(() => props.me?.isHost ?? false)
const players = computed(() => props.lobby.players.filter((p) => p.role === 'player'))
const spectators = computed(() => props.lobby.players.filter((p) => p.role === 'spectator'))
const connectedPlayers = computed(() => players.value.filter((p) => p.connected))
const readyCount = computed(() => connectedPlayers.value.filter((p) => p.ready).length)
const canConfigure = computed(() => isHost.value && (phase.value === 'lobby' || phase.value === 'matchOver'))
const showWins = computed(() => props.lobby.settings.bestOf > 1)
const byId = (id: string | null) => props.lobby.players.find((p) => p.id === id) ?? null

const last = computed(() => props.lobby.lastRound)
const roundWinner = computed(() => byId(last.value?.winner ?? null))
const matchWinner = computed(() => byId(props.lobby.matchWinner))

const revealedPlayers = computed(() => {
  const boards = last.value?.boards ?? {}
  return props.lobby.players.filter((p) => boards[p.id])
})

const readyLabel = computed(() => {
  if (props.me?.ready) return 'Cancelar'
  if (phase.value === 'roundOver') return 'Próxima ronda'
  if (phase.value === 'matchOver') return 'Revanche'
  return 'Pronto'
})

const waitingText = computed(() => {
  if (connectedPlayers.value.length < 2) return 'À espera de outro jogador…'
  return `Prontos: ${readyCount.value}/${connectedPlayers.value.length}`
})

// Name editing
const nameDraft = ref(props.me?.name ?? '')
watch(
  () => props.me?.name,
  (n) => {
    if (n && document.activeElement?.id !== 'versus-name') nameDraft.value = n
  },
)
function commitName() {
  const n = nameDraft.value.trim()
  if (n && n !== props.me?.name) emit('rename', n)
}

// Invite
const link = computed(() => inviteLink(props.lobby.code))
const copied = ref(false)
const linkInput = ref<HTMLInputElement | null>(null)
async function copyLink() {
  try {
    await navigator.clipboard.writeText(link.value)
  } catch {
    // no clipboard API (e.g. plain http on the LAN): select it for manual copy
    linkInput.value?.select()
    return
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

function setMaxGuesses(delta: number) {
  const n = props.lobby.settings.maxGuesses + delta
  if (n >= MAX_GUESSES_RANGE[0] && n <= MAX_GUESSES_RANGE[1]) emit('configure', { maxGuesses: n })
}
</script>

<template>
  <div class="panel">
    <!-- Result of the last round / match -->
    <template v-if="(phase === 'roundOver' || phase === 'matchOver') && last">
      <h2 v-if="phase === 'matchOver'" class="title">
        <template v-if="matchWinner">{{ matchWinner.id === me?.id ? 'Venceste a partida!' : `${matchWinner.name} venceu a partida` }}</template>
        <template v-else>Partida empatada</template>
      </h2>
      <h2 v-else class="title">Ronda {{ last.round }}</h2>

      <p class="result">
        <template v-if="roundWinner">
          <strong>{{ roundWinner.id === me?.id ? 'Acertaste' : `${roundWinner.name} acertou` }}</strong>
          em {{ formatDuration(last.timeMs ?? 0) }}
          · {{ last.boards[roundWinner.id]?.length }} {{ last.boards[roundWinner.id]?.length === 1 ? 'tentativa' : 'tentativas' }}
        </template>
        <template v-else>Ninguém acertou</template>
      </p>
      <p class="answer">A palavra era <strong>{{ last.answer }}</strong></p>

      <div class="revealed">
        <OpponentBoard
          v-for="p in revealedPlayers"
          :key="p.id"
          :player="p"
          :revealed="last.boards[p.id]"
          :max-guesses="lobby.settings.maxGuesses"
          :word-length="lobby.settings.wordLength"
          :winner="p.id === last.winner"
          :show-wins="showWins"
        />
      </div>
    </template>

    <template v-else>
      <h2 class="title">Sala {{ lobby.code }}</h2>
      <div class="invite">
        <input ref="linkInput" class="invite-link" :value="link" readonly @focus="($event.target as HTMLInputElement).select()" />
        <button v-blur-on-click class="btn btn--small" @click="copyLink">
          <Copy :size="14" /> {{ copied ? 'Copiado!' : 'Copiar' }}
        </button>
      </div>
    </template>

    <!-- Players -->
    <ul class="players">
      <li v-for="p in players" :key="p.id" class="player" :class="{ 'player--offline': !p.connected }">
        <Crown v-if="p.isHost" :size="14" class="host" aria-label="Anfitrião" />
        <span class="player-name">{{ p.name }}<span v-if="p.id === me?.id" class="you"> (tu)</span></span>
        <span v-if="showWins" class="wins">{{ p.wins }}/{{ winsNeeded(lobby.settings.bestOf) }}</span>
        <WifiOff v-if="!p.connected" :size="14" class="muted" />
        <Check v-else-if="p.ready" :size="16" class="ready" aria-label="Pronto" />
        <span v-else class="muted">…</span>
      </li>
      <li v-for="p in spectators" :key="p.id" class="player player--spectator">
        <Eye :size="14" class="muted" />
        <span class="player-name">{{ p.name }}<span v-if="p.id === me?.id" class="you"> (tu)</span></span>
      </li>
    </ul>

    <!-- Settings -->
    <div v-if="phase === 'lobby' || phase === 'matchOver'" class="settings">
      <div class="setting">
        <span class="setting-label">Rondas</span>
        <div class="segmented">
          <button
            v-for="n in BEST_OF"
            :key="n"
            v-blur-on-click
            :class="{ active: lobby.settings.bestOf === n }"
            :disabled="!canConfigure"
            @click="emit('configure', { bestOf: n })"
          >
            {{ n === 1 ? '1' : `MD${n}` }}
          </button>
        </div>
      </div>
      <div class="setting">
        <span class="setting-label">Tentativas</span>
        <div class="stepper">
          <button v-blur-on-click :disabled="!canConfigure" aria-label="Menos" @click="setMaxGuesses(-1)"><Minus :size="14" /></button>
          <span>{{ lobby.settings.maxGuesses }}</span>
          <button v-blur-on-click :disabled="!canConfigure" aria-label="Mais" @click="setMaxGuesses(1)"><Plus :size="14" /></button>
        </div>
      </div>
      <p v-if="!isHost" class="hint">Só o anfitrião pode mudar as regras.</p>
    </div>

    <div v-if="phase === 'lobby'" class="setting">
      <label class="setting-label" for="versus-name">O teu nome</label>
      <input
        id="versus-name"
        v-model="nameDraft"
        class="name-input"
        :maxlength="LIMITS.nameLength"
        @keydown.stop
        @keydown.enter="($event.target as HTMLInputElement).blur()"
        @blur="commitName"
      />
    </div>

    <!-- Actions -->
    <div class="actions">
      <template v-if="me?.role === 'player'">
        <p class="hint">{{ waitingText }}</p>
        <button v-blur-on-click class="btn btn--primary" :class="{ 'btn--secondary': me.ready }" @click="emit('ready', !me.ready)">
          {{ readyLabel }}
        </button>
      </template>
      <p v-else class="hint">Estás a assistir. Entras como jogador quando houver lugar.</p>
      <button v-blur-on-click class="btn btn--ghost" @click="emit('leave')"><LogOut :size="14" /> Sair</button>
    </div>
  </div>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
}

.title {
  text-align: center;
  font-size: 22px;
}

.result,
.answer {
  text-align: center;
  font-size: 15px;
}

.answer strong {
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.revealed {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  --tile-size: 20px;
  --tile-gap: 2px;
}

.invite {
  display: flex;
  gap: 6px;
}

.invite-link {
  flex: 1;
  min-width: 0;
  font: inherit;
  font-size: 13px;
  padding: 8px;
  border-radius: 4px;
  border: 1px solid var(--color-tile-border);
  background: transparent;
  color: var(--color-text);
}

.players {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.player {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--color-absent) 25%, transparent);
}

.player--offline {
  opacity: 0.6;
}

.player-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.you,
.muted,
.hint {
  opacity: 0.65;
  font-weight: 500;
}

.hint {
  text-align: center;
  font-size: 13px;
}

.host {
  color: var(--color-present);
}

.ready {
  color: var(--color-correct);
}

.wins {
  font-size: 13px;
  opacity: 0.8;
}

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
  padding: 6px 10px;
  font-weight: 700;
  display: flex;
  align-items: center;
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

.name-input {
  font: inherit;
  padding: 6px 8px;
  border-radius: 4px;
  border: 1px solid var(--color-tile-border);
  background: transparent;
  color: var(--color-text);
  width: 60%;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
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

.btn--small {
  padding: 6px 10px;
  font-size: 12px;
  background: var(--color-key-bg);
  color: var(--color-key-text);
}

.btn--primary {
  padding: 12px;
  font-size: 18px;
  background: var(--color-correct);
  color: var(--color-tile-text);
}

.btn--secondary {
  background: var(--color-absent);
}

.btn--ghost {
  padding: 8px;
  font-size: 13px;
  background: none;
  color: var(--color-text);
  opacity: 0.75;
}
</style>
