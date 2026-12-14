<script setup lang="ts">
import { computed } from 'vue'
import { useBoardGrid } from '../../composables/useBoardGrid'
import { winsNeeded, type LobbyView, type LobbySettings, type PlayerView } from '../../versus/protocol'
import { formatDuration } from '../../versus/format'
import OpponentBoard from './OpponentBoard.vue'
import PlayerList from './PlayerList.vue'
import VersusSettings from './VersusSettings.vue'
import VersusActions from './VersusActions.vue'
import { openAnswerDefinition } from '../../composables/useDefinition'

const props = defineProps<{
  lobby: LobbyView
  me: PlayerView | null
}>()

const emit = defineEmits<{
  ready: [ready: boolean]
  configure: [settings: Partial<LobbySettings>]
  kick: [playerId: string]
  leave: []
}>()

const last = computed(() => props.lobby.lastRound!)
const phase = computed(() => props.lobby.phase)
const isHost = computed(() => props.me?.isHost ?? false)
/** Match length and board shape of the round being shown, not the settings for the next match. */
const bestOf = computed(() => last.value.bestOf ?? props.lobby.settings.bestOf)
const showWins = computed(() => bestOf.value > 1)
const maxGuesses = computed(() => last.value.maxGuesses ?? props.lobby.settings.maxGuesses)
const wordLength = computed(() => last.value.wordLength ?? props.lobby.settings.wordLength)

/** A player by id, falling back to the round's record for someone who has since left. */
function playerOrRecord(id: string): PlayerView {
  const live = props.lobby.players.find((p) => p.id === id)
  if (live) return live
  const rec = last.value.players?.[id]
  return {
    id,
    name: rec?.name ?? '?',
    role: 'player',
    connected: false,
    ready: false,
    isHost: false,
    wins: rec?.wins ?? 0,
    inRound: false,
    patterns: [],
    solved: false,
    out: false,
  }
}

const roundWinner = computed(() => (last.value.winner ? playerOrRecord(last.value.winner) : null))
const matchWinner = computed(() => (props.lobby.matchWinner ? playerOrRecord(props.lobby.matchWinner) : null))
/** Winner first, then by fewest guesses. */
const boards = computed(() =>
  Object.keys(last.value.boards)
    .map(playerOrRecord)
    .sort((a, b) => {
      if (a.id === last.value.winner) return -1
      if (b.id === last.value.winner) return 1
      return 0
    }),
)
/** People in the room without a board this round (joined mid-round, or after it). */
const others = computed(() => props.lobby.players.filter((p) => !last.value.boards[p.id]))

const kicker = computed(() => (bestOf.value > 1 ? `Ronda ${last.value.round} · MD${bestOf.value}` : 'Ronda única'))
const guessCount = computed(() => (roundWinner.value ? (last.value.boards[roundWinner.value.id]?.length ?? 0) : 0))

const layout = useBoardGrid({
  count: computed(() => boards.value.length),
  maxGuesses,
  wordLength,
  chrome: computed(() => 50 + 120 + (phase.value === 'matchOver' && isHost.value ? 200 : 130)),
  labelHeight: 44,
})

const settingsSummary = computed(() =>
  phase.value === 'matchOver'
    ? `MD${props.lobby.settings.bestOf} · ${props.lobby.settings.wordLength} letras · ${props.lobby.settings.maxGuesses} tentativas`
    : '',
)
</script>

<template>
  <div class="results" :style="layout">
    <header class="head">
      <p class="kicker">{{ kicker }}</p>
      <h2 v-if="phase === 'matchOver'" class="title">
        <template v-if="matchWinner">{{ matchWinner.id === me?.id ? 'Venceste a partida!' : `${matchWinner.name} venceu a partida` }}</template>
        <template v-else>Partida empatada</template>
      </h2>
      <h2 v-else class="title">
        <template v-if="roundWinner">{{ roundWinner.id === me?.id ? 'Acertaste!' : `${roundWinner.name} acertou` }}</template>
        <template v-else>Ninguém acertou</template>
      </h2>
      <p class="summary">
        <template v-if="roundWinner">
          {{ phase === 'matchOver' ? `${roundWinner.id === me?.id ? 'Acertaste' : `${roundWinner.name} acertou`} em` : 'Em' }}
          {{ formatDuration(last.timeMs ?? 0) }} · {{ guessCount }} {{ guessCount === 1 ? 'tentativa' : 'tentativas' }} ·
        </template>
        A palavra era
        <button v-blur-on-click class="answer" :aria-label="`${last.answer}: ver definição`" @click="openAnswerDefinition(last.answer)">{{ last.answer }}</button>
      </p>
    </header>

    <div class="boards">
      <OpponentBoard
        v-for="p in boards"
        :key="p.id"
        :player="p"
        :revealed="last.boards[p.id]"
        :max-guesses="maxGuesses"
        :word-length="wordLength"
        :winner="p.id === last.winner"
        :wins-needed="showWins ? winsNeeded(bestOf) : 0"
        :ready-state="true"
        :is-me="p.id === me?.id"
        :kickable="isHost && lobby.players.some((x) => x.id === p.id)"
        @kick="emit('kick', p.id)"
      />
    </div>

    <div v-if="others.length" class="others">
      <PlayerList
        :players="others"
        :me-id="me?.id ?? null"
        :can-kick="isHost"
        :show-wins="showWins"
        @kick="emit('kick', $event)"
      />
    </div>

    <footer class="foot">
      <div class="foot-inner">
        <VersusSettings
          v-if="phase === 'matchOver' && isHost"
          compact
          :settings="lobby.settings"
          :editable="true"
          :is-host="true"
          @configure="emit('configure', $event)"
        />
        <VersusActions
          :lobby="lobby"
          :me="me"
          :note="isHost ? '' : settingsSummary"
          @ready="emit('ready', $event)"
          @leave="emit('leave')"
        />
      </div>
    </footer>
  </div>
</template>

<style scoped>
.results {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  padding-top: 16px;
}

.head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0 16px;
  text-align: center;
}

.kicker {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  opacity: 0.65;
}

.title {
  font-size: 26px;
  line-height: 1.2;
}

.summary {
  font-size: 15px;
  font-weight: 500;
}

.answer {
  background: none;
  padding: 0;
  color: var(--color-link);
  font-size: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.boards {
  /* Wraps at --cols (see useBoardGrid); a shorter last row stays centred. */
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: var(--row-gap) var(--col-gap);
  max-width: calc(var(--grid-w) + 32px);
  padding: 0 16px;
}

/* Fixed width, so a long name can't widen a cell and break the wrap. */
.boards > * {
  width: var(--board-w);
}

.others {
  width: 100%;
  max-width: 420px;
  padding: 0 16px;
}

/* Pinned to the bottom so the next action is always in reach. */
.foot {
  position: sticky;
  bottom: 0;
  margin-top: auto;
  width: 100%;
  display: flex;
  justify-content: center;
  background: var(--color-bg);
  border-top: 1px solid var(--color-header-border);
  padding: 12px 16px 14px;
}

.foot-inner {
  width: 100%;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
